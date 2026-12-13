import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['seeker', 'owner', 'admin'], default: 'seeker', required: true },
    seekerType: { type: String, enum: ['student', 'professional'], default: null },
    city: { type: String, default: '', trim: true, maxlength: 80 },
    institutionOrWorkplace: { type: String, default: '', trim: true, maxlength: 120 },
    bio: { type: String, default: '', trim: true, maxlength: 500 },
    phone: { type: String, default: '', trim: true, maxlength: 20 },
    showProfilePublicly: { type: Boolean, default: true },
    allowDirectContact: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    deletionRequested: { type: Boolean, default: false },
    deletionRequestedAt: { type: Date, default: null },
    ownerVerified: { type: Boolean, default: false },
    resetToken: { type: String, default: null },
    resetTokenExpires: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.index({ role: 1 });
userSchema.index({ isActive: 1 });

export const User = mongoose.model('User', userSchema);