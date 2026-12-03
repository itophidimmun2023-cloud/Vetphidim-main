import mongoose from 'mongoose';

const providerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    mobileNumber: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    licenseNumber: {
      type: String,
      trim: true,
      default: '',
    },
    specialization: {
      type: String,
      trim: true,
      default: 'Livestock Artificial Insemination Technician',
    },
    wardNumber: {
      type: Number,
      required: true,
      min: 1,
      max: 14,
      index: true,
    },
    assignedWards: {
      type: [Number],
      default: [],
    },
    serviceAreaName: {
      type: String,
      trim: true,
      default: 'Phidim Municipality',
    },
    permanentAddress: {
      type: String,
      trim: true,
      default: '',
    },
    availability: {
      type: String,
      enum: ['Available', 'Busy', 'Unavailable'],
      default: 'Available',
      index: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: [87.7676, 27.1436], // [longitude, latitude] Phidim center
      },
    },
    latitude: {
      type: Number,
      default: 27.1436,
    },
    longitude: {
      type: Number,
      default: 87.7676,
    },
    locationUpdatedAt: {
      type: Date,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    totalServicesCount: {
      type: Number,
      default: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    collection: 'providers',
  }
);

providerSchema.index({ location: '2dsphere' });

export default mongoose.models.Provider || mongoose.model('Provider', providerSchema);
