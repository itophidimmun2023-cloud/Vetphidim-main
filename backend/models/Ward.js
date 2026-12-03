import mongoose from 'mongoose';

const wardSchema = new mongoose.Schema(
  {
    wardNumber: {
      type: Number,
      required: true,
      unique: true,
      min: 1,
      max: 14,
      index: true,
    },
    wardName: {
      type: String,
      required: true,
      trim: true,
    },
    officeLocation: {
      type: String,
      trim: true,
      default: '',
    },
    contactPerson: {
      type: String,
      trim: true,
      default: '',
    },
    contactPhone: {
      type: String,
      trim: true,
      default: '',
    },
    totalHouseholds: {
      type: Number,
      default: 0,
    },
    livestockNote: {
      type: String,
      trim: true,
      default: '',
    },
    coordinates: {
      lat: { type: Number, default: 27.1436 },
      lng: { type: Number, default: 87.7676 },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    collection: 'wards',
  }
);

export default mongoose.models.Ward || mongoose.model('Ward', wardSchema);
