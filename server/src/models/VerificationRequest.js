import mongoose from 'mongoose';

const verificationRequestSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentType: { type: String, required: true, trim: true, maxlength: 80 },
    documentFilePath: { type: String, required: true },
    notes: { type: String, default: '', trim: true, maxlength: 500 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    reviewNote: { type: String, default: '', maxlength: 300 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

verificationRequestSchema.index({ status: 1, createdAt: -1 });

export const VerificationRequest = mongoose.model('VerificationRequest', verificationRequestSchema);