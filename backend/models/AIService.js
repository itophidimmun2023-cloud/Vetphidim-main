import mongoose from 'mongoose';

const aiServiceSchema = new mongoose.Schema(
  {
    serviceId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Farmer',
      default: null,
      index: true,
    },
    farmerName: {
      type: String,
      required: true,
      trim: true,
    },
    farmerPhone: {
      type: String,
      required: true,
      trim: true,
    },
    farmerAddress: {
      type: String,
      trim: true,
      default: '',
    },
    farmerWard: {
      type: Number,
      required: true,
      min: 1,
      max: 14,
      index: true,
    },
    animalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Animal',
      default: null,
      index: true,
    },
    animalType: {
      type: String,
      enum: ['Cow', 'Buffalo', 'Goat', 'Other'],
      required: true,
      index: true,
    },
    animalTagNumber: {
      type: String,
      trim: true,
      default: '',
    },
    animalBreed: {
      type: String,
      required: true,
      trim: true,
    },
    animalAgeLactation: {
      type: String,
      trim: true,
      default: '',
    },
    animalColor: {
      type: String,
      trim: true,
      default: '',
    },
    animalOrigin: {
      type: String,
      enum: ['Local', 'Improved', ''],
      default: '',
    },
    attemptCount: {
      type: Number,
      min: 1,
      default: 1,
    },
    pregnancyCheckDate: {
      type: Date,
      default: null,
    },
    pregnancyResult: {
      type: String,
      enum: ['Positive', 'Negative', ''],
      default: '',
    },
    serviceDate: {
      type: Date,
      required: true,
      index: true,
    },
    probableRepeatDate: {
      type: Date,
      default: null,
    },
    calvingDate: {
      type: Date,
      default: null,
    },
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Provider',
      required: true,
      index: true,
    },
    providerName: {
      type: String,
      required: true,
      trim: true,
    },
    semenBreed: {
      type: String,
      required: true,
      trim: true,
    },
    semenBatchNumber: {
      type: String,
      trim: true,
      default: '',
    },
    serviceLocation: {
      type: String,
      required: true,
      trim: true,
    },
    serviceCharge: {
      type: Number,
      default: 0,
      min: 0,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    attachmentUrl: {
      type: String,
      default: '',
    },
    attachmentName: {
      type: String,
      default: '',
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    status: {
      type: String,
      enum: ['Completed', 'Follow-up Required'],
      default: 'Completed',
      index: true,
    },
    submissionToken: {
      type: String,
      unique: true,
      sparse: true,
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
    collection: 'aiServices',
  }
);

export default mongoose.models.AIService || mongoose.model('AIService', aiServiceSchema);
