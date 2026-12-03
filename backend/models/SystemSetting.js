import mongoose from 'mongoose';

const systemSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
    },
    municipalityName: {
      type: String,
      default: 'Phidim Municipality',
    },
    province: {
      type: String,
      default: 'Koshi Province',
    },
    district: {
      type: String,
      default: 'Panchthar',
    },
    defaultServiceCharge: {
      type: Number,
      default: 150,
    },
    supportPhone: {
      type: String,
      default: '024-520123',
    },
    supportEmail: {
      type: String,
      default: 'livestock@phidimmun.gov.np',
    },
    reportCertifierName: {
      type: String,
      default: '',
      maxlength: 120,
    },
    reportCertifierPosition: {
      type: String,
      default: '',
      maxlength: 120,
    },
    allowFarmerSelfRegistration: {
      type: Boolean,
      default: true,
    },
    bookingReminderHours: {
      type: Number,
      default: 24,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    collection: 'systemSettings',
  }
);

export default mongoose.models.SystemSetting || mongoose.model('SystemSetting', systemSettingSchema);
