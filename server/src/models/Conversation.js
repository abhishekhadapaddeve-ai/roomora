import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    listingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
    seekerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    isBlockedByOwner: { type: Boolean, default: false },
    isBlockedBySeeker: { type: Boolean, default: false },
    lastMessageAt: { type: Date, required: true },
  },
  { timestamps: true }
);

conversationSchema.index({ listingId: 1, seekerId: 1 }, { unique: true });
conversationSchema.index({ seekerId: 1, ownerId: 1 });
conversationSchema.index({ lastMessageAt: -1 });

export const Conversation = mongoose.model('Conversation', conversationSchema);