import express from 'express';
import mongoose from 'mongoose';
import {
  Listing,
  ListingPhoto,
  User,
  Favourite,
  Conversation,
} from '../models/index.js';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';
import { uploadListingPhotos, handleUploadError } from '../middleware/upload.js';
import { cleanString, cleanMultiline, parsePositiveInt, nowIso } from '../utils/sanitize.js';
import { recordAudit } from '../utils/audit.js';
import { config } from '../config/env.js';

const router = express.Router();

const FACILITY_OPTIONS = [
  'Wi-Fi', 'Kitchen', 'Laundry', 'Parking', 'AC', 'Attached Bathroom',
];

function hydrateListing(listing, currentUserId = null) {
  const isSaved = currentUserId ? listing._savedByUser || false : false;
  const savesCount = listing._savesCount || 0;

  // After .populate('ownerId'), the owner document lives at listing.ownerId.
  const owner = listing.ownerId && typeof listing.ownerId === 'object' ? listing.ownerId : null;
  const ownerIdValue = owner ? owner._id : listing.ownerId;

  return {
    id: listing._id.toString(),
    ownerId: ownerIdValue ? ownerIdValue.toString() : null,
    title: listing.title,
    description: listing.description,
    rentMonthly: listing.rentMonthly,
    securityDeposit: listing.securityDeposit,
    city: listing.city,
    locality: listing.locality,
    nearbyLandmarks: listing.nearbyLandmarks,
    collegeArea: listing.collegeArea,
    workplaceArea: listing.workplaceArea,
    approxLat: listing.approxLat,
    approxLng: listing.approxLng,
    roomType: listing.roomType,
    furnishing: listing.furnishing,
    tenantSuitability: listing.tenantSuitability,
    genderPreference: listing.genderPreference,
    availableBeds: listing.availableBeds,
    totalOccupancy: listing.totalOccupancy,
    facilities: listing.facilities,
    availableFrom: listing.availableFrom,
    availabilityStatus: listing.availabilityStatus,
    moderationStatus: listing.moderationStatus,
    moderationReason: listing.moderationReason,
    showContactDetails: listing.showContactDetails,
    contactNote: listing.showContactDetails ? listing.contactNote : '',
    viewsCount: listing.viewsCount,
    savesCount,
    isSaved,
    coverImage: listing.coverImage || null,
    photos: listing.photos || [],
    owner: {
      id: ownerIdValue ? ownerIdValue.toString() : null,
      name: owner?.name || 'Roomora Host',
      verified: Boolean(owner?.ownerVerified),
      city: owner?.city || listing.city,
      phone: listing.showContactDetails && owner?.allowDirectContact ? owner.phone : '',
      email: listing.showContactDetails && owner?.allowDirectContact ? owner.email : '',
    },
    createdAt: listing.createdAt,
    updatedAt: listing.updatedAt,
  };
}

// Attach photos + coverImage onto lean listing docs (each listing gains .photos).
async function withPhotos(listings) {
  if (!listings.length) return listings;
  const ids = listings.map((l) => l._id);
  const photos = await ListingPhoto.find({ listingId: { $in: ids } })
    .sort({ isCover: -1, sortOrder: 1, createdAt: 1 })
    .lean();
  const byListing = new Map();
  for (const p of photos) {
    const key = p.listingId.toString();
    if (!byListing.has(key)) byListing.set(key, []);
    byListing.get(key).push({
      id: p._id.toString(),
      url: p.url,
      isCover: Boolean(p.isCover),
      caption: p.caption,
    });
  }
  return listings.map((l) => {
    const list = byListing.get(l._id.toString()) || [];
    const cover = list.find((p) => p.isCover) || list[0] || null;
    return { ...l, photos: list, coverImage: cover ? cover.url : null };
  });
}

async function activeOwnerIds() {
  const owners = await User.find({ isActive: true }).select('_id').lean();
  return owners.map((o) => o._id);
}

const CITY_CENTROIDS = {
  bengaluru: [12.9716, 77.5946],
  bangalore: [12.9716, 77.5946],
  pune: [18.5204, 73.8567],
  delhi: [28.6139, 77.209],
  'new delhi': [28.6139, 77.209],
  mumbai: [19.076, 72.8777],
  hyderabad: [17.385, 78.4867],
  chennai: [13.0827, 80.2707],
  kolkata: [22.5726, 88.3639],
  noida: [28.5355, 77.391],
  gurugram: [28.4595, 77.0266],
  jaipur: [26.9124, 75.7873],
};

function approxCoordsForCity(city, locality) {
  const key = (city || '').trim().toLowerCase();
  const base = CITY_CENTROIDS[key];
  if (!base) return { lat: null, lng: null };
  let hash = 0;
  const seed = `${city}:${locality}`;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1000;
  }
  const latOffset = ((hash % 40) - 20) * 0.0025;
  const lngOffset = (((Math.floor(hash / 40)) % 40) - 20) * 0.0025;
  return {
    lat: Number((base[0] + latOffset).toFixed(4)),
    lng: Number((base[1] + lngOffset).toFixed(4)),
  };
}

router.get('/', optionalAuth, async (req, res) => {
  try {
    const {
      q = '',
      city = '',
      collegeArea = '',
      workplaceArea = '',
      minRent = null,
      maxRent = null,
      roomType = '',
      furnishing = '',
      tenantSuitability = '',
      genderPreference = '',
      availability = 'available',
      facilities = '',
      sort = 'newest',
      limit = 50,
    } = req.query;

    const where = {
      moderationStatus: 'approved',
      ownerId: { $in: await activeOwnerIds() },
    };

    if (availability && availability !== 'all') {
      where.availabilityStatus = availability;
    }

    if (q && q.trim()) {
      const term = new RegExp(q.trim(), 'i');
      where.$or = [
        { city: term },
        { locality: term },
        { nearbyLandmarks: term },
        { collegeArea: term },
        { workplaceArea: term },
        { title: term },
      ];
    }

    if (city && city.trim()) {
      where.city = new RegExp(city.trim(), 'i');
    }

    if (collegeArea && collegeArea.trim()) {
      const term = new RegExp(collegeArea.trim(), 'i');
      where.$or = where.$or || [];
      where.$or.push(
        { collegeArea: term },
        { nearbyLandmarks: term },
        { locality: term }
      );
    }

    if (workplaceArea && workplaceArea.trim()) {
      const term = new RegExp(workplaceArea.trim(), 'i');
      where.$or = where.$or || [];
      where.$or.push(
        { workplaceArea: term },
        { nearbyLandmarks: term },
        { locality: term }
      );
    }

    if (minRent !== null && minRent !== '' && Number.isFinite(Number(minRent))) {
      where.rentMonthly = { ...(where.rentMonthly || {}), $gte: Number(minRent) };
    }

    if (maxRent !== null && maxRent !== '' && Number.isFinite(Number(maxRent))) {
      where.rentMonthly = { ...(where.rentMonthly || {}), $lte: Number(maxRent) };
    }

    if (roomType && ['private', 'shared', 'pg'].includes(roomType)) {
      where.roomType = roomType;
    }

    if (furnishing && ['furnished', 'semi-furnished', 'unfurnished'].includes(furnishing)) {
      where.furnishing = furnishing;
    }

    if (tenantSuitability && ['students', 'professionals', 'any'].includes(tenantSuitability)) {
      if (tenantSuitability !== 'any') {
        where.tenantSuitability = { $in: [tenantSuitability, 'any'] };
      }
    }

    if (genderPreference && ['any', 'male', 'female'].includes(genderPreference)) {
      if (genderPreference !== 'any') {
        where.genderPreference = { $in: [genderPreference, 'any'] };
      }
    }

    let sortOrder = { createdAt: -1 };
    if (sort === 'lowest_rent') sortOrder = { rentMonthly: 1, createdAt: -1 };
    else if (sort === 'highest_rent') sortOrder = { rentMonthly: -1, createdAt: -1 };
    else if (sort === 'relevance' && q && q.trim()) {
      sortOrder = { viewsCount: -1, createdAt: -1 };
    }

    const requestedFacilities = Array.isArray(facilities)
      ? facilities
      : String(facilities || '')
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);

    const rawListings = await Listing.find(where)
      .populate('ownerId', 'name city ownerVerified phone email allowDirectContact')
      .sort(sortOrder)
      .limit(Math.min(Number(limit) || 50, 100))
      .lean();

    const listings = await withPhotos(rawListings);

    let result = listings.map((l) => hydrateListing(l, req.user?._id?.toString() || null));

    if (requestedFacilities.length > 0) {
      result = result.filter((r) =>
        requestedFacilities.every((reqFac) =>
          r.facilities.some((item) => item.toLowerCase().includes(reqFac.toLowerCase()))
        )
      );
    }

    const totalCount = result.length;
    const availableCount = result.filter((r) => r.availabilityStatus === 'available').length;

    // Attach save status and save counts
    if (req.user) {
      const favs = await Favourite.find({
        userId: req.user._id,
        listingId: { $in: result.map((r) => r.id) },
      }).lean();
      const favSet = new Set(favs.map((f) => f.listingId.toString()));
      result = result.map((r) => ({ ...r, isSaved: favSet.has(r.id) }));
    }

    const saveCounts = await Favourite.aggregate([
      { $match: { listingId: { $in: result.map((r) => new mongoose.Types.ObjectId(r.id)) } } },
      { $group: { _id: '$listingId', count: { $sum: 1 } } },
    ]);
    const saveMap = new Map(saveCounts.map((s) => [s._id.toString(), s.count]));
    result = result.map((r) => ({ ...r, savesCount: saveMap.get(r.id) || 0 }));

    res.json({
      listings: result,
      totalCount,
      availableCount,
      mapsEnabled: config.maps.enableApproxMaps,
    });
  } catch (err) {
    console.error('Listings search error:', err);
    res.status(500).json({ error: 'Unable to load listings.' });
  }
});

router.get('/meta', async (_req, res) => {
  try {
    const totalAvailable = await Listing.countDocuments({
      moderationStatus: 'approved',
      availabilityStatus: 'available',
    });

    const cities = await Listing.aggregate([
      { $match: { moderationStatus: 'approved', availabilityStatus: 'available' } },
      { $group: { _id: '$city', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    const localities = await Listing.aggregate([
      { $match: { moderationStatus: 'approved', availabilityStatus: 'available' } },
      { $group: { _id: { locality: '$locality', city: '$city' } } },
      { $sort: { '_id.locality': 1 } },
    ]);

    const colleges = await Listing.distinct('collegeArea', {
      moderationStatus: 'approved',
      collegeArea: { $ne: '' },
    });

    const workplaces = await Listing.distinct('workplaceArea', {
      moderationStatus: 'approved',
      workplaceArea: { $ne: '' },
    });

    res.json({
      totalAvailable,
      cities: cities.map((c) => ({ city: c._id, count: c.count })),
      localities: localities.map((l) => ({ locality: l._id.locality, city: l._id.city })),
      colleges: colleges.filter(Boolean).sort(),
      workplaces: workplaces.filter(Boolean).sort(),
      mapsEnabled: config.maps.enableApproxMaps,
    });
  } catch (err) {
    console.error('Listings meta error:', err);
    res.status(500).json({ error: 'Unable to load metadata.' });
  }
});

router.get('/owner/mine', authenticate, requireRole('owner'), async (req, res) => {
  try {
    const rawListings = await Listing.find({ ownerId: req.user._id })
      .populate('ownerId', 'name city ownerVerified phone email allowDirectContact')
      .sort({ updatedAt: -1 })
      .lean();

    const listings = await withPhotos(rawListings);

    const enriched = await Promise.all(listings.map(async (l) => {
      const hydrated = hydrateListing(l, req.user._id.toString());
      const enquiriesCount = await Conversation.countDocuments({ listingId: l._id });
      return { ...hydrated, enquiriesCount };
    }));

    const stats = {
      totalListings: enriched.length,
      availableListings: enriched.filter((l) => l.availabilityStatus === 'available').length,
      totalViews: enriched.reduce((sum, l) => sum + l.viewsCount, 0),
      totalSaves: enriched.reduce((sum, l) => sum + l.savesCount, 0),
      totalEnquiries: enriched.reduce((sum, l) => sum + l.enquiriesCount, 0),
    };

    res.json({ listings: enriched, stats });
  } catch (err) {
    console.error('Owner listings error:', err);
    res.status(500).json({ error: 'Unable to load owner listings.' });
  }
});

router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id)
      .populate('ownerId', 'name city ownerVerified phone email allowDirectContact isActive')
      .lean();

    if (!listing || !listing.ownerId?.isActive) {
      return res.status(404).json({ error: 'Listing not found.' });
    }

    const isOwnerOrAdmin =
      req.user && (req.user._id.toString() === listing.ownerId._id.toString() || req.user.role === 'admin');

    if (listing.moderationStatus !== 'approved' && !isOwnerOrAdmin) {
      return res.status(404).json({ error: 'This listing is currently unavailable.' });
    }

    if (!isOwnerOrAdmin) {
      listing.viewsCount = (listing.viewsCount || 0) + 1;
      await Listing.findByIdAndUpdate(req.params.id, { viewsCount: listing.viewsCount });
    }

    const [listingWithPhotos] = await withPhotos([listing]);
    const hydrated = hydrateListing(listingWithPhotos, req.user?._id?.toString() || null);

    const similarRaw = await Listing.find({
      _id: { $ne: listing._id },
      moderationStatus: 'approved',
      availabilityStatus: 'available',
      ownerId: { $in: await activeOwnerIds() },
      $or: [
        { city: listing.city },
        { roomType: listing.roomType },
      ],
    })
      .populate('ownerId', 'name city ownerVerified phone email allowDirectContact')
      .sort({ createdAt: -1 })
      .limit(3)
      .lean();

    const similarListings = await withPhotos(similarRaw);

    res.json({
      listing: hydrated,
      similarListings: similarListings.map((l) => hydrateListing(l, req.user?._id?.toString() || null)),
      mapsEnabled: config.maps.enableApproxMaps,
    });
  } catch (err) {
    console.error('Listing detail error:', err);
    res.status(500).json({ error: 'Unable to load listing.' });
  }
});

function validateListingPayload(body, isPatch = false) {
  const errors = [];
  if (!isPatch || body.title !== undefined) {
    const t = cleanString(body.title, 120);
    if (t.length < 6) errors.push('Title must be at least 6 characters.');
  }
  if (!isPatch || body.description !== undefined) {
    const d = cleanMultiline(body.description, 2500);
    if (d.length < 20) errors.push('Description must be at least 20 characters.');
  }
  if (!isPatch || body.rentMonthly !== undefined) {
    const r = Number(body.rentMonthly);
    if (!Number.isFinite(r) || r < 500 || r > 500000) {
      errors.push('Monthly rent must be between ₹500 and ₹5,00,000.');
    }
  }
  if (!isPatch || body.city !== undefined) {
    if (cleanString(body.city, 80).length < 2) errors.push('City is required.');
  }
  if (!isPatch || body.locality !== undefined) {
    if (cleanString(body.locality, 100).length < 2) errors.push('Locality is required.');
  }
  return errors;
}

router.post('/', authenticate, requireRole('owner'), async (req, res) => {
  const errors = validateListingPayload(req.body, false);
  if (errors.length) {
    return res.status(400).json({ error: errors[0], errors });
  }

  const city = cleanString(req.body.city, 80);
  const locality = cleanString(req.body.locality, 100);
  const coords = approxCoordsForCity(city, locality);
  const facilities = Array.isArray(req.body.facilities)
    ? req.body.facilities.map((f) => cleanString(String(f), 40)).filter(Boolean).slice(0, 15)
    : [];

  const roomType = ['private', 'shared', 'pg'].includes(req.body.roomType) ? req.body.roomType : 'private';
  const furnishing = ['furnished', 'semi-furnished', 'unfurnished'].includes(req.body.furnishing)
    ? req.body.furnishing
    : 'furnished';
  const tenantSuitability = ['students', 'professionals', 'any'].includes(req.body.tenantSuitability)
    ? req.body.tenantSuitability
    : 'any';
  const genderPreference = ['any', 'male', 'female'].includes(req.body.genderPreference)
    ? req.body.genderPreference
    : 'any';

  const totalOccupancy = Math.max(1, parsePositiveInt(req.body.totalOccupancy, 1, 12));
  const availableBeds = Math.min(totalOccupancy, Math.max(1, parsePositiveInt(req.body.availableBeds, 1, 12)));

  const listing = await Listing.create({
    ownerId: req.user._id,
    title: cleanString(req.body.title, 120),
    description: cleanMultiline(req.body.description, 2500),
    rentMonthly: parsePositiveInt(req.body.rentMonthly, 8000, 500000),
    securityDeposit: parsePositiveInt(req.body.securityDeposit, 0, 2000000),
    city,
    locality,
    nearbyLandmarks: cleanString(req.body.nearbyLandmarks, 200),
    collegeArea: cleanString(req.body.collegeArea, 120),
    workplaceArea: cleanString(req.body.workplaceArea, 120),
    approxLat: coords.lat,
    approxLng: coords.lng,
    roomType,
    furnishing,
    tenantSuitability,
    genderPreference,
    availableBeds,
    totalOccupancy,
    facilities,
    availableFrom: cleanString(req.body.availableFrom || new Date().toISOString().slice(0, 10), 20),
    availabilityStatus: 'available',
    moderationStatus: 'approved',
    showContactDetails: req.body.showContactDetails === true,
    contactNote: cleanString(req.body.contactNote, 160),
  });

  await recordAudit({
    actorId: req.user._id,
    action: 'listing_created',
    targetType: 'listing',
    targetId: listing._id,
    reason: 'Owner created a new room listing',
  });

  const populated = await Listing.findById(listing._id)
    .populate('ownerId', 'name city ownerVerified phone email allowDirectContact')
    .lean();

  const [withPhoto] = await withPhotos([populated]);
  res.status(201).json({ listing: hydrateListing(withPhoto, req.user._id.toString()) });
});

router.patch('/:id', authenticate, requireRole('owner'), async (req, res) => {
  const existing = await Listing.findById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Listing not found.' });
  if (existing.ownerId.toString() !== req.user._id.toString()) {
    return res.status(403).json({ error: 'You can only edit your own listings.' });
  }

  const errors = validateListingPayload(req.body, true);
  if (errors.length) {
    return res.status(400).json({ error: errors[0], errors });
  }

  const city = req.body.city !== undefined ? cleanString(req.body.city, 80) : existing.city;
  const locality = req.body.locality !== undefined ? cleanString(req.body.locality, 100) : existing.locality;
  const coords = approxCoordsForCity(city, locality);

  const facilities = req.body.facilities !== undefined
    ? (Array.isArray(req.body.facilities)
      ? req.body.facilities.map((f) => cleanString(String(f), 40)).filter(Boolean).slice(0, 15)
      : existing.facilities)
    : existing.facilities;

  const totalOccupancy = req.body.totalOccupancy !== undefined
    ? Math.max(1, parsePositiveInt(req.body.totalOccupancy, 1, 12))
    : existing.totalOccupancy;
  const availableBeds = req.body.availableBeds !== undefined
    ? Math.min(totalOccupancy, Math.max(0, parsePositiveInt(req.body.availableBeds, 1, 12)))
    : Math.min(totalOccupancy, existing.availableBeds);

  const updateData = {
    title: req.body.title !== undefined ? cleanString(req.body.title, 120) : existing.title,
    description: req.body.description !== undefined ? cleanMultiline(req.body.description, 2500) : existing.description,
    rentMonthly: req.body.rentMonthly !== undefined ? parsePositiveInt(req.body.rentMonthly, existing.rentMonthly, 500000) : existing.rentMonthly,
    securityDeposit: req.body.securityDeposit !== undefined ? parsePositiveInt(req.body.securityDeposit, existing.securityDeposit, 2000000) : existing.securityDeposit,
    city,
    locality,
    nearbyLandmarks: req.body.nearbyLandmarks !== undefined ? cleanString(req.body.nearbyLandmarks, 200) : existing.nearbyLandmarks,
    collegeArea: req.body.collegeArea !== undefined ? cleanString(req.body.collegeArea, 120) : existing.collegeArea,
    workplaceArea: req.body.workplaceArea !== undefined ? cleanString(req.body.workplaceArea, 120) : existing.workplaceArea,
    approxLat: coords.lat,
    approxLng: coords.lng,
    roomType: ['private', 'shared', 'pg'].includes(req.body.roomType) ? req.body.roomType : existing.roomType,
    furnishing: ['furnished', 'semi-furnished', 'unfurnished'].includes(req.body.furnishing) ? req.body.furnishing : existing.furnishing,
    tenantSuitability: ['students', 'professionals', 'any'].includes(req.body.tenantSuitability) ? req.body.tenantSuitability : existing.tenantSuitability,
    genderPreference: ['any', 'male', 'female'].includes(req.body.genderPreference) ? req.body.genderPreference : existing.genderPreference,
    availableBeds,
    totalOccupancy,
    facilities,
    availableFrom: req.body.availableFrom !== undefined ? cleanString(req.body.availableFrom, 20) : existing.availableFrom,
    showContactDetails: req.body.showContactDetails !== undefined ? req.body.showContactDetails : existing.showContactDetails,
    contactNote: req.body.contactNote !== undefined ? cleanString(req.body.contactNote, 160) : existing.contactNote,
  };

  const updated = await Listing.findByIdAndUpdate(req.params.id, updateData, { new: true })
    .populate('ownerId', 'name city ownerVerified phone email allowDirectContact')
    .lean();

  await recordAudit({
    actorId: req.user._id,
    action: 'listing_updated',
    targetType: 'listing',
    targetId: existing._id,
    reason: 'Owner updated listing details',
  });

  const [updatedWithPhotos] = await withPhotos([updated]);
  res.json({ listing: hydrateListing(updatedWithPhotos, req.user._id.toString()) });
});

router.patch('/:id/status', authenticate, requireRole('owner'), async (req, res) => {
  const existing = await Listing.findById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Listing not found.' });
  if (existing.ownerId.toString() !== req.user._id.toString()) {
    return res.status(403).json({ error: 'You can only update your own listings.' });
  }

  const status = req.body.availabilityStatus;
  if (!['available', 'paused', 'unavailable'].includes(status)) {
    return res.status(400).json({ error: 'Invalid availability status.' });
  }

  existing.availabilityStatus = status;
  await existing.save();

  res.json({ id: existing._id, availabilityStatus: status });
});

router.delete('/:id', authenticate, requireRole('owner'), async (req, res) => {
  const existing = await Listing.findById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Listing not found.' });
  if (existing.ownerId.toString() !== req.user._id.toString()) {
    return res.status(403).json({ error: 'You can only delete your own listings.' });
  }

  const photos = await ListingPhoto.find({ listingId: existing._id });
  const fs = await import('fs');
  const path = await import('path');
  for (const p of photos) {
    if (p.url.startsWith('/uploads/listings/')) {
      const filePath = path.join(config.uploadsDir, 'listings', path.basename(p.url));
      fs.rmSync(filePath, { force: true });
    }
  }

  await ListingPhoto.deleteMany({ listingId: existing._id });
  await Listing.findByIdAndDelete(existing._id);

  res.json({ message: 'Listing deleted successfully.' });
});

router.post(
  '/:id/photos',
  authenticate,
  requireRole('owner'),
  uploadListingPhotos.array('photos', 6),
  handleUploadError,
  async (req, res) => {
    const existing = await Listing.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Listing not found.' });
    if (existing.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You can only upload photos to your own listings.' });
    }
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'Please select at least one valid JPG, PNG, or WebP photograph.' });
    }

    const currentPhotos = await ListingPhoto.find({ listingId: existing._id });
    const hasCover = currentPhotos.some((p) => p.isCover === true);

    const inserted = [];

    for (let index = 0; index < req.files.length; index += 1) {
      const file = req.files[index];
      // Local disk storage exposes /uploads/...; Cloudinary exposes a full URL in file.path.
      const url = config.storageMode === 'cloudinary' && file.path
        ? file.path
        : `/uploads/listings/${file.filename}`;
      const isCover = !hasCover && index === 0;

      const photo = await ListingPhoto.create({
        listingId: existing._id,
        url,
        isCover,
        caption: cleanString(file.originalname, 80),
        sortOrder: currentPhotos.length + index,
      });

      inserted.push({
        id: photo._id.toString(),
        url,
        isCover: Boolean(isCover),
      });
    }

    res.status(201).json({ photos: inserted });
  }
);

router.patch('/:id/photos/:photoId/cover', authenticate, requireRole('owner'), async (req, res) => {
  const existing = await Listing.findById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Listing not found.' });
  if (existing.ownerId.toString() !== req.user._id.toString()) {
    return res.status(403).json({ error: 'You can only manage your own listing photos.' });
  }

  await ListingPhoto.updateMany({ listingId: existing._id }, { isCover: false });
  await ListingPhoto.findByIdAndUpdate(req.params.photoId, { isCover: true });

  res.json({ message: 'Cover photo updated.' });
});

router.delete('/:id/photos/:photoId', authenticate, requireRole('owner'), async (req, res) => {
  const existing = await Listing.findById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Listing not found.' });
  if (existing.ownerId.toString() !== req.user._id.toString()) {
    return res.status(403).json({ error: 'You can only manage your own listing photos.' });
  }

  const photo = await ListingPhoto.findById(req.params.photoId);
  if (!photo || photo.listingId.toString() !== existing._id.toString()) {
    return res.status(404).json({ error: 'Photo not found.' });
  }

  if (photo.url.startsWith('/uploads/listings/')) {
    const fs = await import('fs');
    const path = await import('path');
    const filePath = path.join(config.uploadsDir, 'listings', path.basename(photo.url));
    fs.rmSync(filePath, { force: true });
  }

  await ListingPhoto.findByIdAndDelete(photo._id);

  const remaining = await ListingPhoto.find({ listingId: existing._id }).sort({ sortOrder: 1 });
  if (remaining.length > 0 && !remaining.some((p) => p.isCover === true)) {
    await ListingPhoto.findByIdAndUpdate(remaining[0]._id, { isCover: true });
  }

  res.json({ message: 'Photo removed.' });
});

export { hydrateListing, withPhotos };
export default router;