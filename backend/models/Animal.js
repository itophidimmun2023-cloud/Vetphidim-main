import mongoose from 'mongoose';

const animalHistoryEntrySchema = new mongoose.Schema(
  {
    serviceRecordId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AIService',
    },
    serviceId: String,
    serviceDate: Date,
    semenBreed: String,
    providerName: String,
    remarks: String,
  },
  { _id: false }
);

const animalSchema = new mongoose.Schema(
  {
    animalId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Farmer',
      required: true,
      index: true,
    },
    animalType: {
      type: String,
      enum: ['Cow', 'Buffalo', 'Goat', 'Other'],
      required: true,
      index: true,
    },
    animalName: {
      type: String,
      trim: true,
      default: '',
    },
    tagNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    breed: {
      type: String,
      required: true,
      trim: true,
    },
    age: {
      type: String,
      trim: true,
      default: '',
    },
    gender: {
      type: String,
      enum: ['Female', 'Male'],
      default: 'Female',
    },
    color: {
      type: String,
      trim: true,
      default: '',
    },
    previousAiHistory: {
      type: [animalHistoryEntrySchema],
      default: [],
    },
    registrationDate: {
      type: Date,
      default: Date.now,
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
    collection: 'animals',
  }
);

export default mongoose.models.Animal || mongoose.model('Animal', animalSchema);
