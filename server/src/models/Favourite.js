import mongoose from 'mongoose';

const favouriteSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    listingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
  },
  { timestamps: true }
);

favouriteSchema.index({ userId: 1, listingId: 1 }, { unique: true });

export const Favourite = mongoose.model('Favourite', favouriteSchema);
