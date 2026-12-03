import mongoose from 'mongoose';

export const TREATMENT_ANIMAL_DETAILS = {
  Goat: ['बोका', 'बाख्रा', 'खसी', 'पाठा वा पाठी'],
  Cow: ['गाई', 'गोरु', 'बाछा वा बाच्छी'],
  Buffalo: ['भैंसी', 'राँगो', 'पाडा वा पाडी'],
  Pig: ['भाले', 'पोथी', 'भुरा वा भुरी'],
  Dog: ['भाले', 'पोथी'],
  Chicken: ['भाले', 'पोथी', 'चल्ला'],
};

const treatmentRecordSchema = new mongoose.Schema(
  {
    treatmentId: { type: String, required: true, unique: true, index: true },
    farmerName: { type: String, required: true, trim: true, maxlength: 120 },
    farmerAddress: { type: String, required: true, trim: true, maxlength: 250 },
    farmerPhone: { type: String, required: true, trim: true, maxlength: 30 },
    farmerWard: { type: Number, required: true, min: 1, max: 14, index: true },
    animalType: { type: String, enum: Object.keys(TREATMENT_ANIMAL_DETAILS), required: true },
    animalDetail: {
      type: String,
      required: true,
      validate: {
        validator(value) {
          return TREATMENT_ANIMAL_DETAILS[this.animalType]?.includes(value) || false;
        },
        message: 'Animal detail does not match the selected animal type.',
      },
    },
    problem: { type: String, enum: ['खसी पार्ने', 'उपचार'], required: true },
    treatment: { type: String, required: true, trim: true, maxlength: 2000 },
    serviceDate: { type: Date, required: true, index: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true, index: true },
    providerName: { type: String, required: true, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    collection: 'treatmentRecords',
  }
);

export default mongoose.models.TreatmentRecord || mongoose.model('TreatmentRecord', treatmentRecordSchema);
