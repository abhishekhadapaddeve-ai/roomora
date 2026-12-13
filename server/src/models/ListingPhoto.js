import mongoose from 'mongoose';

const listingPhotoSchema = new mongoose.Schema(
  {
    listingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
    url: { type: String, required: true },
    isCover: { type: Boolean, default: false },
    caption: { type: String, default: '', trim: true, maxlength: 80 },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

listingPhotoSchema.index({ listingId: 1, sortOrder: 1 });

export const ListingPhoto = mongoose.model('ListingPhoto', listingPhotoSchema);