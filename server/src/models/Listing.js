import mongoose from 'mongoose';

const listingSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 2500 },
    rentMonthly: { type: Number, required: true, min: 500, max: 500000 },
    securityDeposit: { type: Number, default: 0, min: 0, max: 2000000 },
    city: { type: String, required: true, trim: true, maxlength: 80, index: true },
    locality: { type: String, required: true, trim: true, maxlength: 100, index: true },
    nearbyLandmarks: { type: String, default: '', trim: true, maxlength: 200 },
    collegeArea: { type: String, default: '', trim: true, maxlength: 120, index: true },
    workplaceArea: { type: String, default: '', trim: true, maxlength: 120, index: true },
    approxLat: { type: Number, default: null },
    approxLng: { type: Number, default: null },
    roomType: { type: String, enum: ['private', 'shared', 'pg'], default: 'private', required: true },
    furnishing: { type: String, enum: ['furnished', 'semi-furnished', 'unfurnished'], default: 'furnished', required: true },
    tenantSuitability: { type: String, enum: ['students', 'professionals', 'any'], default: 'any', required: true },
    genderPreference: { type: String, enum: ['any', 'male', 'female'], default: 'any', required: true },
    availableBeds: { type: Number, default: 1, min: 0, max: 12 },
    totalOccupancy: { type: Number, default: 1, min: 1, max: 12 },
    facilities: { type: [String], default: [], validate: (arr) => arr.length <= 15 },
    availableFrom: { type: String, required: true, maxlength: 20 },
    availabilityStatus: {
      type: String,
      enum: ['available', 'paused', 'unavailable'],
      default: 'available',
      required: true,
      index: true,
    },
    moderationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'hidden'],
      default: 'approved',
      required: true,
      index: true,
    },
    moderationReason: { type: String, default: '', maxlength: 300 },
    showContactDetails: { type: Boolean, default: false },
    contactNote: { type: String, default: '', maxlength: 160 },
    viewsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

listingSchema.index({ city: 1, locality: 1, availabilityStatus: 1, moderationStatus: 1, rentMonthly: 1 });
listingSchema.index({ collegeArea: 1, workplaceArea: 1 });

export const Listing = mongoose.model('Listing', listingSchema);