import { isValidObjectId, parsePagination, sanitizeString } from '../middleware/validationMiddleware.js';
import Animal from '../models/Animal.js';
import Farmer from '../models/Farmer.js';
import { recordAuditLog } from '../services/auditService.js';
import { escapeRegex, generateCode } from '../utils/codeGenerator.js';

export const getAnimals = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = { isActive: true };

    if (req.user.role === 'farmer') {
      if (!req.farmerProfile) return res.json({ data: [], pagination: { page: 1, limit, total: 0, totalPages: 0 } });
      filter.farmerId = req.farmerProfile._id;
    } else if (req.query.farmerId && isValidObjectId(req.query.farmerId)) {
      filter.farmerId = req.query.farmerId;
    }

    if (req.query.animalType && ['Cow', 'Buffalo', 'Goat', 'Other'].includes(req.query.animalType)) {
      filter.animalType = req.query.animalType;
    }

    if (req.query.search) {
      const rx = new RegExp(escapeRegex(sanitizeString(req.query.search, 80)), 'i');
      filter.$or = [{ animalId: rx }, { animalName: rx }, { tagNumber: rx }, { breed: rx }];
    }

    const [animals, total] = await Promise.all([
      Animal.find(filter)
        .populate('farmerId', 'fullName mobileNumber wardNumber villageTole')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Animal.countDocuments(filter),
    ]);

    res.json({
      data: animals,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load animals.' });
  }
};

export const createAnimal = async (req, res) => {
  try {
    let targetFarmerId = null;

    if (req.user.role === 'farmer') {
      if (!req.farmerProfile) return res.status(404).json({ message: 'Farmer profile not found.' });
      targetFarmerId = req.farmerProfile._id;
    } else {
      if (!isValidObjectId(req.body.farmerId)) {
        return res.status(400).json({ message: 'Valid farmerId is required.' });
      }
      const farmerExists = await Farmer.findById(req.body.farmerId);
      if (!farmerExists) return res.status(404).json({ message: 'Farmer not found.' });
      targetFarmerId = farmerExists._id;
    }

    const animalType = req.body.animalType;
    const tagNumber = sanitizeString(req.body.tagNumber, 60);
    const breed = sanitizeString(req.body.breed, 80);

    if (!['Cow', 'Buffalo', 'Goat', 'Other'].includes(animalType) || !tagNumber || !breed) {
      return res.status(400).json({
        message: 'Animal type (Cow/Buffalo/Goat/Other), tag number, and breed are required.',
      });
    }

    const animal = await Animal.create({
      animalId: generateCode('ANM'),
      farmerId: targetFarmerId,
      animalType,
      animalName: sanitizeString(req.body.animalName, 80),
      tagNumber,
      breed,
      age: sanitizeString(req.body.age, 40),
      gender: ['Female', 'Male'].includes(req.body.gender) ? req.body.gender : 'Female',
      color: sanitizeString(req.body.color, 60),
      registrationDate: req.body.registrationDate ? new Date(req.body.registrationDate) : new Date(),
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    await recordAuditLog({
      req,
      action: 'ANIMAL_REGISTERED',
      resourceType: 'Animal',
      resourceId: animal._id,
      details: `Registered ${animalType} (${tagNumber})`,
    });

    res.status(201).json({ animal });
  } catch (error) {
    res.status(500).json({ message: 'Failed to register animal.' });
  }
};

export const updateAnimal = async (req, res) => {
  try {
    const animal = await Animal.findById(req.params.id);
    if (!animal) return res.status(404).json({ message: 'Animal not found.' });

    if (
      req.user.role === 'farmer' &&
      (!req.farmerProfile || animal.farmerId.toString() !== req.farmerProfile._id.toString())
    ) {
      return res.status(403).json({ message: 'You can only update your own animals.' });
    }

    if (req.user.role === 'superadmin' && req.body.farmerId !== undefined) {
      if (!isValidObjectId(req.body.farmerId)) {
        return res.status(400).json({ message: 'Valid farmerId is required.' });
      }
      const farmer = await Farmer.findById(req.body.farmerId);
      if (!farmer) return res.status(404).json({ message: 'Farmer not found.' });
      animal.farmerId = farmer._id;
    }

    if (req.body.animalType && ['Cow', 'Buffalo', 'Goat', 'Other'].includes(req.body.animalType)) {
      animal.animalType = req.body.animalType;
    }
    if (req.body.animalName !== undefined) animal.animalName = sanitizeString(req.body.animalName, 80);
    if (req.body.tagNumber) animal.tagNumber = sanitizeString(req.body.tagNumber, 60);
    if (req.body.breed) animal.breed = sanitizeString(req.body.breed, 80);
    if (req.body.age !== undefined) animal.age = sanitizeString(req.body.age, 40);
    if (req.body.gender && ['Female', 'Male'].includes(req.body.gender)) animal.gender = req.body.gender;
    if (req.body.color !== undefined) animal.color = sanitizeString(req.body.color, 60);

    animal.updatedBy = req.user._id;
    await animal.save();

    await recordAuditLog({
      req,
      action: 'ANIMAL_UPDATED',
      resourceType: 'Animal',
      resourceId: animal._id,
      details: `Updated animal ${animal.animalId}`,
    });

    res.json({ animal });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update animal.' });
  }
};

export const deleteAnimal = async (req, res) => {
  try {
    const animal = await Animal.findById(req.params.id);
    if (!animal) return res.status(404).json({ message: 'Animal not found.' });

    if (
      req.user.role === 'farmer' &&
      (!req.farmerProfile || animal.farmerId.toString() !== req.farmerProfile._id.toString())
    ) {
      return res.status(403).json({ message: 'You can only remove your own animals.' });
    }

    animal.isActive = false;
    animal.updatedBy = req.user._id;
    await animal.save();

    await recordAuditLog({
      req,
      action: 'ANIMAL_REMOVED',
      resourceType: 'Animal',
      resourceId: animal._id,
      details: `Deactivated animal ${animal.animalId}`,
    });

    res.json({ message: 'Animal removed successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete animal.' });
  }
};
