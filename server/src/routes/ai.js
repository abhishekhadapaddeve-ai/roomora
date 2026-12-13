import express from 'express';
import {
  Listing,
} from '../models/index.js';
import { optionalAuth } from '../middleware/auth.js';
import { config } from '../config/env.js';
import { cleanMultiline } from '../utils/sanitize.js';

const router = express.Router();

function parseNaturalQuery(prompt) {
  const text = prompt.toLowerCase();
  const filters = {};

  const maxRentMatch =
    text.match(/(?:under|below|max|less than|within|upto|up to)\s*₹?\s*([\d,]+)/i) ||
    text.match(/₹\s*([\d,]+)/i);
  if (maxRentMatch) {
    const val = Number(maxRentMatch[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val >= 500) filters.maxRent = val;
  }

  if (/\bfurnished\b/.test(text) && !/\bunfurnished\b/.test(text)) {
    filters.furnishing = 'furnished';
  } else if (/\bunfurnished\b/.test(text)) {
    filters.furnishing = 'unfurnished';
  } else if (/\bsemi[- ]?furnished\b/.test(text)) {
    filters.furnishing = 'semi-furnished';
  }

  if (/\bshared\b|\broommate\b|\btwin\b/.test(text)) filters.roomType = 'shared';
  else if (/\bpg\b|\bpaying guest\b|\bhostel\b/.test(text)) filters.roomType = 'pg';
  else if (/\bprivate\b|\bsingle\b/.test(text)) filters.roomType = 'private';

  if (/\bstudent\b|\bcollege\b|\buniversity\b|\bcampus\b/.test(text)) {
    filters.tenantSuitability = 'students';
  } else if (/\bprofessional\b|\bworking\b|\boffice\b|\btech park\b|\bworkplace\b/.test(text)) {
    filters.tenantSuitability = 'professionals';
  }

  const facilityMap = [
    ['wi-fi', 'Wi-Fi'],
    ['wifi', 'Wi-Fi'],
    ['internet', 'Wi-Fi'],
    ['kitchen', 'Kitchen'],
    ['laundry', 'Laundry'],
    ['parking', 'Parking'],
    ['ac', 'AC'],
    ['air conditioning', 'AC'],
    ['attached bathroom', 'Attached Bathroom'],
    ['bathroom', 'Attached Bathroom'],
  ];
  const matchedFacilities = new Set();
  for (const [needle, label] of facilityMap) {
    if (new RegExp(`\\b${needle}\\b`, 'i').test(text)) {
      matchedFacilities.add(label);
    }
  }
  if (matchedFacilities.size > 0) {
    filters.facilities = Array.from(matchedFacilities).join(',');
  }

  const cities = ['bengaluru', 'bangalore', 'pune', 'delhi', 'mumbai', 'hyderabad', 'chennai', 'noida', 'gurugram', 'jaipur'];
  for (const c of cities) {
    if (text.includes(c)) {
      filters.city = c === 'bangalore' ? 'Bengaluru' : c[0].toUpperCase() + c.slice(1);
      break;
    }
  }

  const knownLocalities = [
    'koramangala', 'hsr layout', 'indiranagar', 'whitefield', 'electronic city',
    'kothrud', 'hinjewadi', 'viman nagar', 'shivajinagar',
    'north campus', 'mukherjee nagar', 'hauz khas', 'malviya nagar',
    'madhapur', 'gachibowli', 'powai', 'andheri', 'adyar', 'guindy',
  ];
  for (const loc of knownLocalities) {
    if (text.includes(loc)) {
      filters.q = loc;
      break;
    }
  }

  return filters;
}

router.get('/status', (_req, res) => {
  const configured = Boolean(config.ai.provider && config.ai.apiKey);
  res.json({
    configured,
    provider: configured ? config.ai.provider : null,
    notice: configured
      ? `External AI provider (${config.ai.provider}) is configured server-side.`
      : 'External AI provider is not configured (set AI_PROVIDER and AI_API_KEY in server/.env). Roomora still converts your natural-language query into live database filters without inventing any listings.',
  });
});

router.post('/assist', optionalAuth, async (req, res) => {
  const prompt = cleanMultiline(req.body.prompt, 600);
  const selectedListingIds = Array.isArray(req.body.listingIds) ? req.body.listingIds.slice(0, 3) : [];

  if (!prompt || prompt.length < 3) {
    return res.status(400).json({ error: 'Please ask a question about rooms, rent, or comparing listings.' });
  }

  const aiConfigured = Boolean(config.ai.provider && config.ai.apiKey);
  const lower = prompt.toLowerCase();

  const shareMatch = lower.match(/(?:if|with|between|for)\s*(\d+|two|three|four|five)\s*(?:people|roommates|friends|persons)/i);
  const wordNum = { two: 2, three: 3, four: 4, five: 5 };
  if (shareMatch && /cost|split|share|rent|per person|each/i.test(lower)) {
    const people = wordNum[shareMatch[1]] || Number(shareMatch[1]) || 2;
    let baseRent = null;
    let listingRef = null;

    if (selectedListingIds.length > 0) {
      const row = await Listing.findById(selectedListingIds[0]);
      if (row) {
        baseRent = row.rentMonthly;
        listingRef = row;
      }
    }
    if (!baseRent) {
      const amountMatch = prompt.match(/₹?\s*([\d,]{4,6})/);
      if (amountMatch) baseRent = Number(amountMatch[1].replace(/,/g, ''));
    }

    if (baseRent && people > 0) {
      const perPerson = Math.round(baseRent / people);
      return res.json({
        aiConfigured,
        mode: 'cost_explanation',
        summary: listingRef
          ? `For "${listingRef.title}" (${listingRef.locality}, ${listingRef.city}) with base rent ₹${baseRent.toLocaleString('en-IN')}/month split equally among ${people} people, each person's base rent share is ₹${perPerson.toLocaleString('en-IN')}/month (excluding electricity, water, Wi-Fi, and maintenance).`
          : `Splitting ₹${baseRent.toLocaleString('en-IN')}/month equally among ${people} roommates comes to ₹${perPerson.toLocaleString('en-IN')} per person (before utilities like electricity, water, internet, and maintenance).`,
        filtersApplied: {},
        listings: [],
        configurationNotice: aiConfigured
          ? null
          : 'AI provider API key is not configured on the server; this breakdown was computed directly from your inputs and live database records.',
      });
    }
  }

  if (lower.includes('compare') && selectedListingIds.length >= 2) {
    const rows = await Listing.find({ _id: { $in: selectedListingIds }, moderationStatus: 'approved' })
      .populate('ownerId', 'name city ownerVerified phone email allowDirectContact')
      .lean();

    if (rows.length >= 2) {
      const cheapest = [...rows].sort((a, b) => a.rentMonthly - b.rentMonthly)[0];
      return res.json({
        aiConfigured,
        mode: 'comparison',
        summary: `Comparing ${rows.length} real listings from the Roomora database: "${cheapest.title}" in ${cheapest.locality} has the lowest monthly rent at ₹${cheapest.rentMonthly.toLocaleString('en-IN')}. See full side-by-side differences below or open the Compare page.`,
        filtersApplied: {},
        listings: rows.map((l) => ({
          id: l._id,
          title: l.title,
          city: l.city,
          locality: l.locality,
          rentMonthly: l.rentMonthly,
          roomType: l.roomType,
          furnishing: l.furnishing,
          facilities: l.facilities,
        })),
        configurationNotice: aiConfigured
          ? null
          : 'AI provider API key is not configured on the server; comparison reflects exact stored listing attributes.',
      });
    }
  }

  const filters = parseNaturalQuery(prompt);
  const where = {
    moderationStatus: 'approved',
    availabilityStatus: 'available',
  };

  if (filters.city) where.city = new RegExp(filters.city, 'i');
  if (filters.q) {
    const term = new RegExp(filters.q, 'i');
    where.$or = [{ city: term }, { locality: term }, { nearbyLandmarks: term }, { collegeArea: term }, { workplaceArea: term }, { title: term }];
  }
  if (filters.furnishing) where.furnishing = filters.furnishing;
  if (filters.roomType) where.roomType = filters.roomType;
  if (filters.maxRent) where.rentMonthly = { $lte: filters.maxRent };
  if (filters.tenantSuitability && filters.tenantSuitability !== 'any') {
    where.tenantSuitability = { $in: [filters.tenantSuitability, 'any'] };
  }
  if (filters.facilities) {
    const facList = filters.facilities.split(',').map((f) => f.trim());
    where.facilities = { $all: facList };
  }

  const listings = await Listing.find(where)
    .populate('ownerId', 'name city ownerVerified')
    .sort({ rentMonthly: 1, createdAt: -1 })
    .limit(6)
    .lean();

  const totalCount = await Listing.countDocuments(where);

  let summary = '';
  if (totalCount === 0) {
    summary = 'No currently available rooms in our database matched all of those criteria. Try raising your maximum budget, broadening the locality, or clearing some facility filters.';
  } else {
    const filterBits = [];
    if (filters.city) filterBits.push(`in ${filters.city}`);
    if (filters.q) filterBits.push(`near "${filters.q}"`);
    if (filters.furnishing) filterBits.push(filters.furnishing);
    if (filters.roomType) filterBits.push(`${filters.roomType} room`);
    if (filters.maxRent) filterBits.push(`under ₹${Number(filters.maxRent).toLocaleString('en-IN')}`);
    if (filters.facilities) filterBits.push(`with ${filters.facilities}`);
    summary = `Found ${totalCount} available room${totalCount === 1 ? '' : 's'} in our database${filterBits.length ? ' matching ' + filterBits.join(', ') : ''}. All results below come directly from verified Roomora database records.`;
  }

  res.json({
    aiConfigured,
    mode: 'search',
    summary,
    filtersApplied: filters,
    totalMatches: totalCount,
    listings: listings.map((l) => ({
      id: l._id,
      title: l.title,
      city: l.city,
      locality: l.locality,
      rentMonthly: l.rentMonthly,
      roomType: l.roomType,
      furnishing: l.furnishing,
      facilities: l.facilities,
      owner: {
        name: l.ownerId?.name || 'Roomora Host',
        verified: Boolean(l.ownerId?.ownerVerified),
      },
    })),
    configurationNotice: aiConfigured
      ? null
      : 'External LLM phrasing is disabled because AI_PROVIDER / AI_API_KEY are not configured in server/.env. Results shown are real database matches.',
  });
});

export default router;