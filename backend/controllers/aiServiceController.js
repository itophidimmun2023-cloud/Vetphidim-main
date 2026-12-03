import {
  isValidObjectId,
  parsePagination,
  sanitizeString,
} from '../middleware/validationMiddleware.js';
import AIService from '../models/AIService.js';
import Animal from '../models/Animal.js';
import Booking from '../models/Booking.js';
import Farmer from '../models/Farmer.js';
import Provider from '../models/Provider.js';
import { recordAuditLog } from '../services/auditService.js';
import { notifyRole, notifyUser } from '../services/notificationService.js';
import { emitToRole, emitToUser } from '../sockets/socketHandler.js';
import { escapeRegex, generateCode } from '../utils/codeGenerator.js';

const parseOptionalDate = (value) => {
  if (value === undefined || value === null || value === '') return { date: null, valid: true };
  const date = new Date(value);
  return { date, valid: !Number.isNaN(date.getTime()) };
};

export const getAIServices = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (req.user.role === 'farmer') {
      if (!req.farmerProfile) return res.json({ data: [], pagination: { page: 1, limit, total: 0, totalPages: 0 } });
      filter.farmerId = req.farmerProfile._id;
    } else if (req.user.role === 'admin') {
      if (!req.providerProfile) return res.json({ data: [], pagination: { page: 1, limit, total: 0, totalPages: 0 } });
      filter.providerId = req.providerProfile._id;
    } else if (req.user.role === 'superadmin') {
      if (req.query.providerId && isValidObjectId(req.query.providerId)) {
        filter.providerId = req.query.providerId;
      }
      if (req.query.farmerId && isValidObjectId(req.query.farmerId)) {
        filter.farmerId = req.query.farmerId;
      }
    }

    if (req.query.wardNumber && !Number.isNaN(Number(req.query.wardNumber))) {
      filter.farmerWard = Number(req.query.wardNumber);
    }
    if (req.query.animalType && ['Cow', 'Buffalo', 'Goat', 'Other'].includes(req.query.animalType)) {
      filter.animalType = req.query.animalType;
    }
    if (req.query.startDate || req.query.endDate) {
      filter.serviceDate = {};
      if (req.query.startDate) filter.serviceDate.$gte = new Date(req.query.startDate);
      if (req.query.endDate) {
        const end = new Date(req.query.endDate);
        end.setHours(23, 59, 59, 999);
        filter.serviceDate.$lte = end;
      }
    }
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(sanitizeString(req.query.search, 80)), 'i');
      filter.$or = [
        { serviceId: rx },
        { farmerName: rx },
        { providerName: rx },
        { animalTagNumber: rx },
        { semenBreed: rx },
      ];
    }

    const [records, total] = await Promise.all([
      AIService.find(filter).sort({ serviceDate: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
      AIService.countDocuments(filter),
    ]);

    res.json({
      data: records,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load AI service records.' });
  }
};

export const getAIServiceById = async (req, res) => {
  try {
    const record = await AIService.findById(req.params.id).lean();
    if (!record) return res.status(404).json({ message: 'AI service record not found.' });

    if (
      req.user.role === 'admin' &&
      (!req.providerProfile || record.providerId.toString() !== req.providerProfile._id.toString())
    ) {
      return res.status(403).json({ message: 'Access denied to another provider’s service record.' });
    }
    if (
      req.user.role === 'farmer' &&
      (!req.farmerProfile || !record.farmerId || record.farmerId.toString() !== req.farmerProfile._id.toString())
    ) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    res.json({ record });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load AI service record.' });
  }
};

export const createAIService = async (req, res) => {
  let submissionToken = '';
  let provider = null;

  try {
    submissionToken = sanitizeString(req.body.submissionToken, 100);
    provider = req.providerProfile;
    if (req.user.role === 'superadmin' && isValidObjectId(req.body.providerId)) {
      provider = await Provider.findById(req.body.providerId);
    }
    if (!provider) {
      return res.status(400).json({ message: 'Valid AI service provider profile is required.' });
    }

    if (submissionToken) {
      const duplicate = await AIService.findOne({ submissionToken }).lean();
      if (duplicate) {
        if (duplicate.providerId?.toString() !== provider._id.toString()) {
          return res.status(409).json({ message: 'This submission token is already assigned to another provider.' });
        }
        return res.status(200).json({
          record: duplicate,
          deduplicated: true,
          message: 'Duplicate submission prevented; returning existing record.',
        });
      }
    }

    const {
      farmerId,
      farmerName: submittedFarmerName,
      farmerPhone: submittedFarmerPhone,
      farmerAddress: submittedFarmerAddress,
      farmerWard: submittedFarmerWard,
      animalId,
      animalType: submittedAnimalType,
      animalTagNumber: submittedAnimalTagNumber,
      animalBreed: submittedAnimalBreed,
      animalAgeLactation: submittedAnimalAgeLactation,
      animalColor: submittedAnimalColor,
      animalOrigin: submittedAnimalOrigin,
      serviceDate,
      pregnancyCheckDate,
      pregnancyResult,
      attemptCount: submittedAttemptCount,
      probableRepeatDate,
      calvingDate,
      semenBreed,
      semenBatchNumber,
      serviceLocation,
      serviceCharge,
      remarks,
      bookingId,
      status,
    } = req.body;

    if (
      (farmerId && !isValidObjectId(farmerId)) ||
      (animalId && !isValidObjectId(animalId)) ||
      (bookingId && !isValidObjectId(bookingId))
    ) {
      return res.status(400).json({
        message: 'Farmer, animal, or booking reference is invalid.',
      });
    }

    const [farmer, animal] = await Promise.all([
      isValidObjectId(farmerId) ? Farmer.findById(farmerId) : null,
      isValidObjectId(animalId) ? Animal.findById(animalId) : null,
    ]);

    if (isValidObjectId(farmerId) && !farmer) return res.status(404).json({ message: 'Selected farmer not found.' });
    if (isValidObjectId(animalId) && !animal) return res.status(404).json({ message: 'Selected animal not found.' });
    if (animal && !farmer) {
      return res.status(400).json({ message: 'A registered animal must be linked to its registered farmer.' });
    }
    if (animal && animal.farmerId.toString() !== farmer._id.toString()) {
      return res.status(400).json({ message: 'Selected animal does not belong to the selected farmer.' });
    }

    const farmerName = farmer?.fullName || sanitizeString(submittedFarmerName, 120);
    const farmerPhone = farmer?.mobileNumber || sanitizeString(submittedFarmerPhone, 30);
    const farmerWard = farmer?.wardNumber || Number(submittedFarmerWard);
    const farmerAddress = sanitizeString(
      submittedFarmerAddress || farmer?.address || farmer?.villageTole ||
        (farmer ? `Ward ${farmer.wardNumber}, Phidim` : ''),
      250
    );
    if (
      !farmerName ||
      !farmerPhone ||
      !farmerAddress ||
      !Number.isInteger(farmerWard) ||
      farmerWard < 1 ||
      farmerWard > 14
    ) {
      return res.status(400).json({
        message: 'Farmer name, phone, address, and ward number (1-14) are required.',
      });
    }

    const animalType = animal?.animalType || submittedAnimalType;
    const animalTagNumber = animal?.tagNumber || sanitizeString(submittedAnimalTagNumber, 60);
    const animalBreed = animal?.breed || sanitizeString(submittedAnimalBreed, 80);
    const animalAgeLactation = sanitizeString(submittedAnimalAgeLactation || animal?.age, 80);
    const animalColor = sanitizeString(submittedAnimalColor || animal?.color, 80);
    const animalOrigin = ['Local', 'Improved'].includes(submittedAnimalOrigin) ? submittedAnimalOrigin : '';
    const attemptCount = Math.max(1, Number(submittedAttemptCount) || 1);
    const recordServiceLocation = sanitizeString(serviceLocation || farmerAddress, 250);
    const pregnancyCheck = parseOptionalDate(pregnancyCheckDate);
    const pregnancyResultValue = ['Positive', 'Negative'].includes(pregnancyResult) ? pregnancyResult : '';
    if (!['Cow', 'Buffalo', 'Goat', 'Other'].includes(animalType) || !animalBreed || !semenBreed) {
      return res.status(400).json({
        message: 'Animal type, species/breed, and semen breed/type are required.',
      });
    }
    if (!pregnancyCheck.valid) {
      return res.status(400).json({ message: 'Pregnancy examination date must be valid.' });
    }

    const parsedDate = serviceDate ? new Date(serviceDate) : new Date();
    const repeatDate = parseOptionalDate(probableRepeatDate);
    const parsedCalvingDate = parseOptionalDate(calvingDate);
    if (Number.isNaN(parsedDate.getTime()) || !repeatDate.valid || !parsedCalvingDate.valid) {
      return res.status(400).json({ message: 'Service, probable repeat, and calving dates must be valid dates.' });
    }

    let booking = null;
    if (isValidObjectId(bookingId)) {
      if (!farmer || !animal) {
        return res.status(400).json({ message: 'A booking can only be completed with its registered farmer and animal.' });
      }
      booking = await Booking.findById(bookingId);
      if (!booking) return res.status(404).json({ message: 'Linked booking not found.' });
      if (
        booking.farmerId.toString() !== farmer._id.toString() ||
        booking.animalId.toString() !== animal._id.toString()
      ) {
        return res.status(400).json({ message: 'The booking does not match the selected farmer and animal.' });
      }
    }

    let attachmentUrl = '';
    let attachmentName = '';
    if (req.file) {
      const base64 = req.file.buffer.toString('base64');
      attachmentUrl = `data:${req.file.mimetype};base64,${base64}`;
      attachmentName = sanitizeString(req.file.originalname, 120);
    }

    const generatedServiceId = generateCode('AI-PHD');

    const record = await AIService.create({
      serviceId: generatedServiceId,
      farmerId: farmer?._id || null,
      farmerName,
      farmerPhone,
      farmerAddress,
      farmerWard,
      animalId: animal?._id || null,
      animalType,
      animalTagNumber,
      animalBreed,
      animalAgeLactation,
      animalColor,
      animalOrigin,
      attemptCount,
      pregnancyCheckDate: pregnancyCheck.date,
      pregnancyResult: pregnancyResultValue,
      serviceDate: parsedDate,
      probableRepeatDate: repeatDate.date,
      calvingDate: parsedCalvingDate.date,
      providerId: provider._id,
      providerName: provider.fullName,
      semenBreed: sanitizeString(semenBreed, 120),
      semenBatchNumber: sanitizeString(semenBatchNumber, 80),
      serviceLocation: recordServiceLocation,
      serviceCharge: Math.max(0, Number(serviceCharge) || 0),
      remarks: sanitizeString(remarks, 500),
      attachmentUrl,
      attachmentName,
      bookingId: isValidObjectId(bookingId) ? bookingId : null,
      status: status === 'Follow-up Required' ? 'Follow-up Required' : 'Completed',
      submissionToken: submissionToken || undefined,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    if (animal) {
      animal.previousAiHistory.push({
        serviceRecordId: record._id,
        serviceId: record.serviceId,
        serviceDate: record.serviceDate,
        semenBreed: record.semenBreed,
        providerName: provider.fullName,
        remarks: record.remarks,
      });
      animal.updatedBy = req.user._id;
      await animal.save();
    }

    // Update Provider service counter
    await Provider.findByIdAndUpdate(provider._id, {
      $inc: { totalServicesCount: 1 },
    });

    // Update linked booking if provided
    if (booking) {
      booking.status = 'Completed';
      booking.serviceRecordId = record._id;
      booking.statusHistory.push({
        status: 'Completed',
        changedBy: req.user._id,
        note: `AI Service recorded (${record.serviceId})`,
      });
      booking.updatedBy = req.user._id;
      await booking.save();
      emitToUser(farmer.userId, 'booking:updated', booking);
      emitToRole('superadmin', 'booking:updated', booking);
    }

    await recordAuditLog({
      req,
      action: 'AI_SERVICE_RECORDED',
      resourceType: 'AIService',
      resourceId: record._id,
      details: `Service ${record.serviceId} for ${farmerName} (${animalType} ${animalTagNumber || 'manual entry'})`,
    });

    if (farmer?.userId) {
      await notifyUser({
        recipientUserId: farmer.userId,
        recipientRole: 'farmer',
        title: 'AI Service Completed',
        message: `Service ${record.serviceId} completed for ${animalType} (${animalTagNumber || 'manual entry'}) by ${provider.fullName}.`,
        type: 'service',
        relatedId: record._id,
      });
    }

    await notifyRole({
      role: 'superadmin',
      title: 'New AI Service Record Logged',
      message: `${provider.fullName} logged ${record.serviceId} for ${farmerName} (Ward ${farmerWard}).`,
      type: 'service',
      relatedId: record._id,
    });

    emitToRole('superadmin', 'service:created', record);

    res.status(201).json({ record });
  } catch (error) {
    if (error.code === 11000 && submissionToken) {
      let duplicate;
      try {
        duplicate = await AIService.findOne({ submissionToken }).lean();
      } catch (lookupError) {
        return res.status(500).json({
          message: lookupError.message || 'Unable to verify an existing AI service submission.',
        });
      }

      if (duplicate) {
        if (duplicate.providerId?.toString() !== provider?._id?.toString()) {
          return res.status(409).json({ message: 'This submission token is already assigned to another provider.' });
        }
        return res.status(200).json({
          record: duplicate,
          deduplicated: true,
          message: 'Duplicate submission prevented; returning existing record.',
        });
      }
    }
    res.status(500).json({ message: error.message || 'Failed to create AI service record.' });
  }
};

export const updateAIService = async (req, res) => {
  try {
    const record = await AIService.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'AI service record not found.' });

    if (
      req.user.role === 'admin' &&
      (!req.providerProfile || record.providerId.toString() !== req.providerProfile._id.toString())
    ) {
      return res.status(403).json({ message: 'You can only edit your own AI service records.' });
    }

    if (req.body.semenBreed) record.semenBreed = sanitizeString(req.body.semenBreed, 120);
    if (req.body.semenBatchNumber !== undefined) record.semenBatchNumber = sanitizeString(req.body.semenBatchNumber, 80);
    if (req.body.serviceLocation) record.serviceLocation = sanitizeString(req.body.serviceLocation, 250);
    if (req.body.farmerAddress !== undefined) record.farmerAddress = sanitizeString(req.body.farmerAddress, 250);
    if (req.body.animalAgeLactation !== undefined) {
      record.animalAgeLactation = sanitizeString(req.body.animalAgeLactation, 80);
    }
    if (req.body.animalColor !== undefined) record.animalColor = sanitizeString(req.body.animalColor, 80);
    if (req.body.animalOrigin && ['Local', 'Improved'].includes(req.body.animalOrigin)) {
      record.animalOrigin = req.body.animalOrigin;
    }
    if (req.body.attemptCount !== undefined) record.attemptCount = Math.max(1, Number(req.body.attemptCount) || 1);
    if (req.body.pregnancyCheckDate !== undefined) {
      const pregnancyCheckDate = parseOptionalDate(req.body.pregnancyCheckDate);
      if (!pregnancyCheckDate.valid) return res.status(400).json({ message: 'Pregnancy examination date must be valid.' });
      record.pregnancyCheckDate = pregnancyCheckDate.date;
    }
    if (req.body.pregnancyResult !== undefined) {
      record.pregnancyResult = ['Positive', 'Negative'].includes(req.body.pregnancyResult) ? req.body.pregnancyResult : '';
    }
    if (req.body.serviceCharge !== undefined) record.serviceCharge = Math.max(0, Number(req.body.serviceCharge) || 0);
    if (req.body.remarks !== undefined) record.remarks = sanitizeString(req.body.remarks, 500);
    if (req.body.serviceDate) {
      const serviceDate = new Date(req.body.serviceDate);
      if (Number.isNaN(serviceDate.getTime())) {
        return res.status(400).json({ message: 'Service date must be a valid date.' });
      }
      record.serviceDate = serviceDate;
    }
    if (req.body.probableRepeatDate !== undefined) {
      const repeatDate = parseOptionalDate(req.body.probableRepeatDate);
      if (!repeatDate.valid) return res.status(400).json({ message: 'Probable repeat date must be a valid date.' });
      record.probableRepeatDate = repeatDate.date;
    }
    if (req.body.calvingDate !== undefined) {
      const calvingDate = parseOptionalDate(req.body.calvingDate);
      if (!calvingDate.valid) return res.status(400).json({ message: 'Calving date must be a valid date.' });
      record.calvingDate = calvingDate.date;
    }
    if (req.body.status && ['Completed', 'Follow-up Required'].includes(req.body.status)) {
      record.status = req.body.status;
    }

    if (req.file) {
      const base64 = req.file.buffer.toString('base64');
      record.attachmentUrl = `data:${req.file.mimetype};base64,${base64}`;
      record.attachmentName = sanitizeString(req.file.originalname, 120);
    }

    record.updatedBy = req.user._id;
    await record.save();

    await recordAuditLog({
      req,
      action: 'AI_SERVICE_UPDATED',
      resourceType: 'AIService',
      resourceId: record._id,
      details: `Updated AI service record ${record.serviceId}`,
    });

    res.json({ record });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update AI service record.' });
  }
};

export const deleteAIService = async (req, res) => {
  try {
    const record = await AIService.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'AI service record not found.' });

    await AIService.deleteOne({ _id: record._id });
    await Provider.findByIdAndUpdate(record.providerId, {
      $inc: { totalServicesCount: -1 },
    });

    await recordAuditLog({
      req,
      action: 'AI_SERVICE_DELETED',
      resourceType: 'AIService',
      resourceId: record._id,
      details: `Deleted AI service record ${record.serviceId}`,
    });

    res.json({ message: 'AI service record deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete AI service record.' });
  }
};
