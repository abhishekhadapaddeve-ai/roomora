import express from 'express';
import {
  Listing,
  ListingPhoto,
  Favourite,
  User,
} from '../models/index.js';
import { authenticate } from '../middleware/auth.js';
import { hydrateListing, withPhotos } from './listings.js';

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    const favs = await Favourite.find({ userId: req.user._id })
      .populate({
        path: 'listingId',
        populate: { path: 'ownerId', select: 'name city ownerVerified phone email allowDirectContact' },
      })
      .sort({ createdAt: -1 })
      .lean();

    const populatedListings = favs
      .map((f) => f.listingId)
      .filter(Boolean);
    const withPhotoListings = await withPhotos(populatedListings);
    const listings = withPhotoListings.map((l) => hydrateListing(l, req.user._id.toString()));
    res.json({ listings });
  } catch (err) {
    console.error('Favourites error:', err);
    res.status(500).json({ error: 'Unable to load saved rooms.' });
  }
});

router.post('/:listingId', authenticate, async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.listingId);
    if (!listing || listing.moderationStatus !== 'approved') {
      return res.status(404).json({ error: 'Listing not found.' });
    }

    await Favourite.findOneAndUpdate(
      { userId: req.user._id, listingId: req.params.listingId },
      { userId: req.user._id, listingId: req.params.listingId },
      { upsert: true, new: true }
    );

    res.status(201).json({ saved: true, listingId: req.params.listingId });
  } catch (err) {
    console.error('Add favourite error:', err);
    res.status(500).json({ error: 'Unable to save room.' });
  }
});

router.delete('/:listingId', authenticate, async (req, res) => {
  try {
    await Favourite.findOneAndDelete({
      userId: req.user._id,
      listingId: req.params.listingId,
    });
    res.json({ saved: false, listingId: req.params.listingId });
  } catch (err) {
    console.error('Remove favourite error:', err);
    res.status(500).json({ error: 'Unable to unsave room.' });
  }
});

export default router;