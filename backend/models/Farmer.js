import mongoose from 'mongoose';

const farmerSchema = new mongoose.Schema(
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
      index: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },
    province: {
      type: String,
      default: 'Koshi',
      trim: true,
    },
    district: {
      type: String,
      default: 'Panchthar',
      trim: true,
    },
    municipality: {
      type: String,
      default: 'Phidim Municipality',
      trim: true,
    },
    wardNumber: {
      type: Number,
      required: true,
      min: 1,
      max: 14,
      index: true,
    },
    villageTole: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: {
        type: [Number],
      },
    },
    latitude: {
      type: Number,
      default: null,
    },
    longitude: {
      type: Number,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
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
    collection: 'farmers',
  }
);

farmerSchema.index({ location: '2dsphere' }, { sparse: true });

export default mongoose.models.Farmer || mongoose.model('Farmer', farmerSchema);
