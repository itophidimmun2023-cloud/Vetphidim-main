import { randomBytes } from 'node:crypto';
import TreatmentRecord, { TREATMENT_ANIMAL_DETAILS } from '../models/TreatmentRecord.js';

const isValidDate = (value) => {
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) ? date : null;
};

export const getTreatments = async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'admin') {
      if (!req.providerProfile) return res.status(404).json({ message: 'Provider profile not found.' });
      filter.providerId = req.providerProfile._id;
    } else if (req.query.providerId) {
      filter.providerId = req.query.providerId;
    }

    if (req.query.wardNumber && Number.isInteger(Number(req.query.wardNumber))) {
      filter.farmerWard = Number(req.query.wardNumber);
    }
    if (req.query.startDate || req.query.endDate) {
      filter.serviceDate = {};
      if (req.query.startDate) {
        const startDate = isValidDate(req.query.startDate);
        if (!startDate) return res.status(400).json({ message: 'Start date is invalid.' });
        filter.serviceDate.$gte = startDate;
      }
      if (req.query.endDate) {
        const endDate = isValidDate(req.query.endDate);
        if (!endDate) return res.status(400).json({ message: 'End date is invalid.' });
        endDate.setHours(23, 59, 59, 999);
        filter.serviceDate.$lte = endDate;
      }
    }

    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const records = await TreatmentRecord.find(filter)
      .sort({ serviceDate: -1, createdAt: -1 })
      .limit(limit)
      .lean();
    return res.json({ data: records });
  } catch {
    return res.status(500).json({ message: 'Failed to load treatment records.' });
  }
};

export const getTreatmentById = async (req, res) => {
  try {
    const record = await TreatmentRecord.findById(req.params.id).lean();
    if (!record) return res.status(404).json({ message: 'Treatment record not found.' });
    if (
      req.user.role === 'admin' &&
      (!req.providerProfile || record.providerId.toString() !== req.providerProfile._id.toString())
    ) {
      return res.status(404).json({ message: 'Treatment record not found.' });
    }
    return res.json(record);
  } catch {
    return res.status(500).json({ message: 'Failed to load treatment record.' });
  }
};

export const createTreatment = async (req, res) => {
  try {
    const provider = req.providerProfile;
    if (!provider) return res.status(404).json({ message: 'Provider profile not found.' });
    const {
      farmerName,
      farmerAddress,
      farmerPhone,
      farmerWard,
      animalType,
      animalDetail,
      problem,
      treatment,
      serviceDate,
    } = req.body;
    const ward = Number(farmerWard);
    const date = isValidDate(serviceDate || new Date());

    if (!String(farmerName || '').trim() || !String(farmerAddress || '').trim() ||
      !String(farmerPhone || '').trim() || !Number.isInteger(ward) || ward < 1 || ward > 14) {
      return res.status(400).json({ message: 'किसानको नाम, ठेगाना, सम्पर्क र वडा (१-१४) आवश्यक छन्।' });
    }
    if (!TREATMENT_ANIMAL_DETAILS[animalType]?.includes(animalDetail)) {
      return res.status(400).json({ message: 'पशुको किसिम र विवरण मिलेको छैन।' });
    }
    if (!['खसी पार्ने', 'उपचार'].includes(problem)) {
      return res.status(400).json({ message: 'समस्या छान्नुहोस्।' });
    }
    if (!String(treatment || '').trim() || String(treatment).length > 2000) {
      return res.status(400).json({ message: 'उपचार विवरण आवश्यक छ (अधिकतम २००० अक्षर)।' });
    }
    if (!date) return res.status(400).json({ message: 'सेवा मिति मान्य छैन।' });

    const record = await TreatmentRecord.create({
      treatmentId: `TR-${Date.now()}-${randomBytes(3).toString('hex').toUpperCase()}`,
      farmerName: String(farmerName).trim(),
      farmerAddress: String(farmerAddress).trim(),
      farmerPhone: String(farmerPhone).trim(),
      farmerWard: ward,
      animalType,
      animalDetail,
      problem,
      treatment: String(treatment).trim(),
      serviceDate: date,
      providerId: provider._id,
      providerName: provider.fullName,
      createdBy: req.user._id,
    });
    return res.status(201).json({ record });
  } catch {
    return res.status(500).json({ message: 'Failed to save treatment record.' });
  }
};
