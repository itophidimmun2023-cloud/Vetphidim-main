import {
  isValidObjectId,
  parsePagination,
  sanitizeString,
  validateCoordinates,
} from '../middleware/validationMiddleware.js';
import Animal from '../models/Animal.js';
import Booking from '../models/Booking.js';
import Provider from '../models/Provider.js';
import { recordAuditLog } from '../services/auditService.js';
import { notifyRole, notifyUser } from '../services/notificationService.js';
import { emitToRole, emitToUser } from '../sockets/socketHandler.js';
import { generateCode } from '../utils/codeGenerator.js';

export const getBookings = async (req, res) => {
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

    if (
      req.query.status &&
      ['Pending', 'Accepted', 'Rejected', 'In Progress', 'Completed', 'Cancelled'].includes(req.query.status)
    ) {
      filter.status = req.query.status;
    }
    if (req.query.wardNumber && !Number.isNaN(Number(req.query.wardNumber))) {
      filter.wardNumber = Number(req.query.wardNumber);
    }

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate('farmerId', 'fullName mobileNumber wardNumber villageTole address')
        .populate('providerId', 'fullName mobileNumber wardNumber serviceAreaName availability')
        .populate('animalId', 'animalId animalType animalName tagNumber breed')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Booking.countDocuments(filter),
    ]);

    res.json({
      data: bookings,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load bookings.' });
  }
};

export const createBooking = async (req, res) => {
  try {
    if (!req.farmerProfile) {
      return res.status(403).json({ message: 'Only registered farmers can create AI bookings.' });
    }

    const { providerId, animalId, preferredDate, preferredTime, serviceLocation, remarks } = req.body;

    if (!isValidObjectId(providerId) || !isValidObjectId(animalId) || !preferredDate || !preferredTime || !serviceLocation) {
      return res.status(400).json({
        message: 'Provider, animal, preferred date, preferred time, and service location are required.',
      });
    }

    const [provider, animal] = await Promise.all([
      Provider.findOne({ _id: providerId, isActive: true }),
      Animal.findOne({ _id: animalId, farmerId: req.farmerProfile._id, isActive: true }),
    ]);

    if (!provider) return res.status(404).json({ message: 'Selected AI service provider not found.' });
    if (!animal) return res.status(404).json({ message: 'Selected animal not found in your registered list.' });

    const coords =
      req.body.latitude !== undefined && req.body.longitude !== undefined
        ? validateCoordinates(req.body.latitude, req.body.longitude)
        : null;

    const booking = await Booking.create({
      bookingCode: generateCode('BKG'),
      farmerId: req.farmerProfile._id,
      providerId: provider._id,
      animalId: animal._id,
      wardNumber: req.farmerProfile.wardNumber,
      preferredDate: new Date(preferredDate),
      preferredTime: sanitizeString(preferredTime, 40),
      serviceLocation: sanitizeString(serviceLocation, 250),
      coordinates: coords || { lat: req.farmerProfile.latitude, lng: req.farmerProfile.longitude },
      remarks: sanitizeString(remarks, 500),
      status: 'Pending',
      statusHistory: [
        {
          status: 'Pending',
          changedBy: req.user._id,
          note: 'Booking submitted by farmer',
        },
      ],
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    const populated = await Booking.findById(booking._id)
      .populate('farmerId', 'fullName mobileNumber wardNumber villageTole')
      .populate('providerId', 'fullName mobileNumber wardNumber serviceAreaName')
      .populate('animalId', 'animalId animalType animalName tagNumber breed')
      .lean();

    await recordAuditLog({
      req,
      action: 'BOOKING_CREATED',
      resourceType: 'Booking',
      resourceId: booking._id,
      details: `Booking ${booking.bookingCode} requested with provider ${provider.fullName}`,
    });

    // Notify farmer (confirmation)
    await notifyUser({
      recipientUserId: req.user._id,
      recipientRole: 'farmer',
      title: 'Booking Request Submitted',
      message: `Your AI booking (${booking.bookingCode}) with ${provider.fullName} has been submitted.`,
      type: 'booking',
      relatedId: booking._id,
    });

    // Notify provider in real time
    await notifyUser({
      recipientUserId: provider.userId,
      recipientRole: 'admin',
      title: 'New AI Service Booking Request',
      message: `${req.farmerProfile.fullName} (Ward ${req.farmerProfile.wardNumber}) requested AI service for ${animal.animalType} (${animal.tagNumber}).`,
      type: 'booking',
      relatedId: booking._id,
    });

    // Notify Super Admin
    await notifyRole({
      role: 'superadmin',
      title: 'New AI Booking Submitted',
      message: `${req.farmerProfile.fullName} booked ${provider.fullName} for ${animal.animalType}.`,
      type: 'booking',
      relatedId: booking._id,
    });

    emitToUser(provider.userId, 'booking:updated', populated);
    emitToRole('superadmin', 'booking:updated', populated);

    res.status(201).json({ booking: populated });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create booking request.' });
  }
};

export const updateBookingStatus = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('farmerId', 'userId fullName mobileNumber wardNumber')
      .populate('providerId', 'userId fullName mobileNumber')
      .populate('animalId', 'animalType tagNumber breed');

    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    const nextStatus = req.body.status;
    const note = sanitizeString(req.body.note || req.body.rejectionReason || '', 300);

    if (!['Pending', 'Accepted', 'Rejected', 'In Progress', 'Completed', 'Cancelled'].includes(nextStatus)) {
      return res.status(400).json({ message: 'Invalid booking status.' });
    }

    // Role authorization checks
    if (req.user.role === 'farmer') {
      if (!req.farmerProfile || booking.farmerId._id.toString() !== req.farmerProfile._id.toString()) {
        return res.status(403).json({ message: 'Access denied.' });
      }
      if (nextStatus !== 'Cancelled' || booking.status !== 'Pending') {
        return res.status(400).json({ message: 'Farmers can only cancel Pending booking requests.' });
      }
    } else if (req.user.role === 'admin') {
      if (!req.providerProfile || booking.providerId._id.toString() !== req.providerProfile._id.toString()) {
        return res.status(403).json({ message: 'You can only update bookings assigned to you.' });
      }
      if (!['Accepted', 'Rejected', 'In Progress', 'Completed'].includes(nextStatus)) {
        return res.status(400).json({ message: 'Invalid status transition for provider.' });
      }
    }

    booking.status = nextStatus;
    if (nextStatus === 'Rejected' && note) {
      booking.rejectionReason = note;
    }
    booking.statusHistory.push({
      status: nextStatus,
      changedBy: req.user._id,
      note,
    });
    booking.updatedBy = req.user._id;
    await booking.save();

    const updated = await Booking.findById(booking._id)
      .populate('farmerId', 'userId fullName mobileNumber wardNumber villageTole')
      .populate('providerId', 'userId fullName mobileNumber wardNumber serviceAreaName')
      .populate('animalId', 'animalId animalType animalName tagNumber breed')
      .lean();

    await recordAuditLog({
      req,
      action: 'BOOKING_STATUS_UPDATED',
      resourceType: 'Booking',
      resourceId: booking._id,
      details: `Booking ${booking.bookingCode} changed to ${nextStatus}`,
    });

    // Dispatch notifications
    if (nextStatus === 'Cancelled') {
      await notifyUser({
        recipientUserId: booking.providerId.userId,
        recipientRole: 'admin',
        title: 'Booking Cancelled by Farmer',
        message: `${booking.farmerId.fullName} cancelled booking ${booking.bookingCode}.`,
        type: 'booking',
        relatedId: booking._id,
      });
    } else {
      const statusMessages = {
        Accepted: `Your booking ${booking.bookingCode} was accepted by ${booking.providerId.fullName}.`,
        Rejected: `Your booking ${booking.bookingCode} was declined${note ? `: ${note}` : '.'}`,
        'In Progress': `${booking.providerId.fullName} has started your AI service (${booking.bookingCode}).`,
        Completed: `AI service for booking ${booking.bookingCode} has been marked completed.`,
      };
      if (statusMessages[nextStatus]) {
        await notifyUser({
          recipientUserId: booking.farmerId.userId,
          recipientRole: 'farmer',
          title: `Booking ${nextStatus}`,
          message: statusMessages[nextStatus],
          type: 'booking',
          relatedId: booking._id,
        });
      }
    }

    emitToUser(booking.farmerId.userId, 'booking:updated', updated);
    emitToUser(booking.providerId.userId, 'booking:updated', updated);
    emitToRole('superadmin', 'booking:updated', updated);

    res.json({ booking: updated });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update booking status.' });
  }
};

export const deleteBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    if (
      req.user.role === 'farmer' &&
      (!req.farmerProfile || booking.farmerId.toString() !== req.farmerProfile._id.toString())
    ) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    if (req.user.role !== 'superadmin' && booking.status !== 'Pending') {
      return res.status(400).json({ message: 'Only pending bookings can be deleted.' });
    }

    await Booking.deleteOne({ _id: booking._id });
    res.json({ message: 'Booking deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete booking.' });
  }
};
