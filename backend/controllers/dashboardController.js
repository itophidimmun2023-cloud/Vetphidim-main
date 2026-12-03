import AIService from '../models/AIService.js';
import Animal from '../models/Animal.js';
import Booking from '../models/Booking.js';
import Farmer from '../models/Farmer.js';
import Provider from '../models/Provider.js';
import TreatmentRecord from '../models/TreatmentRecord.js';

export const getSuperAdminDashboard = async (req, res) => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1, 0, 0, 0, 0);
    const fourteenDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13, 0, 0, 0, 0);

    const [
      totalFarmers,
      totalProviders,
      activeProviders,
      totalAnimals,
      totalServices,
      todayServices,
      monthlyServices,
      pendingBookings,
      monthlyTrendRaw,
      wardDistributionRaw,
      animalStatsRaw,
      providerPerformanceRaw,
      dailyStatsRaw,
      recentActivities,
    ] = await Promise.all([
      Farmer.countDocuments({ isActive: true }),
      Provider.countDocuments(),
      Provider.countDocuments({ isActive: true, availability: 'Available' }),
      Animal.countDocuments({ isActive: true }),
      AIService.countDocuments(),
      AIService.countDocuments({ serviceDate: { $gte: startOfToday } }),
      AIService.countDocuments({ serviceDate: { $gte: startOfMonth } }),
      Booking.countDocuments({ status: 'Pending' }),
      AIService.aggregate([
        { $match: { serviceDate: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { year: { $year: '$serviceDate' }, month: { $month: '$serviceDate' } },
            services: { $sum: 1 },
            revenue: { $sum: '$serviceCharge' },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      AIService.aggregate([
        { $group: { _id: '$farmerWard', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      AIService.aggregate([
        { $group: { _id: '$animalType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      AIService.aggregate([
        { $group: { _id: '$providerName', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      AIService.aggregate([
        { $match: { serviceDate: { $gte: fourteenDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$serviceDate' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      AIService.find()
        .sort({ createdAt: -1 })
        .limit(10)
        .select('serviceId serviceDate farmerName providerName animalType farmerWard status')
        .lean(),
    ]);

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const monthlyTrend = monthlyTrendRaw.map((m) => ({
      month: `${monthNames[m._id.month - 1]} ${m._id.year}`,
      services: m.services,
      revenue: m.revenue,
    }));

    const wardDistribution = wardDistributionRaw.map((w) => ({
      ward: `Ward ${w._id}`,
      wardNumber: w._id,
      services: w.count,
    }));

    const animalStats = animalStatsRaw.map((a) => ({
      animalType: a._id,
      count: a.count,
    }));

    const providerPerformance = providerPerformanceRaw.map((p) => ({
      providerName: p._id,
      services: p.count,
    }));

    const dailyStats = dailyStatsRaw.map((d) => ({
      date: d._id,
      services: d.count,
    }));

    res.json({
      summary: {
        totalFarmers,
        totalProviders,
        activeProviders,
        totalAnimals,
        totalServices,
        todayServices,
        monthlyServices,
        pendingBookings,
      },
      charts: {
        monthlyTrend,
        wardDistribution,
        animalStats,
        providerPerformance,
        dailyStats,
      },
      recentActivities,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load Super Admin dashboard statistics.' });
  }
};

export const getProviderDashboard = async (req, res) => {
  try {
    const provider = req.providerProfile;
    if (!provider) {
      return res.status(404).json({ message: 'Provider profile not found.' });
    }

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const startOfYear = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);

    const [
      todayServices,
      monthlyServices,
      annualServices,
      totalServices,
      pendingBookings,
      acceptedBookings,
      recentBookings,
      recentServices,
      todayTreatments,
      monthlyTreatments,
      totalTreatments,
      recentTreatments,
    ] = await Promise.all([
      AIService.countDocuments({ providerId: provider._id, serviceDate: { $gte: startOfToday } }),
      AIService.countDocuments({ providerId: provider._id, serviceDate: { $gte: startOfMonth } }),
      AIService.countDocuments({ providerId: provider._id, serviceDate: { $gte: startOfYear } }),
      AIService.countDocuments({ providerId: provider._id }),
      Booking.countDocuments({ providerId: provider._id, status: 'Pending' }),
      Booking.countDocuments({ providerId: provider._id, status: { $in: ['Accepted', 'In Progress'] } }),
      Booking.find({ providerId: provider._id, status: { $in: ['Pending', 'Accepted', 'In Progress'] } })
        .populate('farmerId', 'fullName mobileNumber wardNumber villageTole')
        .populate('animalId', 'animalType tagNumber breed')
        .sort({ preferredDate: 1 })
        .limit(8)
        .lean(),
      AIService.find({ providerId: provider._id }).sort({ serviceDate: -1 }).limit(8).lean(),
      TreatmentRecord.countDocuments({ providerId: provider._id, serviceDate: { $gte: startOfToday } }),
      TreatmentRecord.countDocuments({ providerId: provider._id, serviceDate: { $gte: startOfMonth } }),
      TreatmentRecord.countDocuments({ providerId: provider._id }),
      TreatmentRecord.find({ providerId: provider._id }).sort({ serviceDate: -1 }).limit(8).lean(),
    ]);

    res.json({
      provider,
      summary: {
        todayServices,
        monthlyServices,
        annualServices,
        totalServices,
        pendingBookings,
        acceptedBookings,
        todayTreatments,
        monthlyTreatments,
        totalTreatments,
      },
      recentBookings,
      recentServices,
      recentTreatments,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load Provider dashboard statistics.' });
  }
};

export const getFarmerDashboard = async (req, res) => {
  try {
    const farmer = req.farmerProfile;
    if (!farmer) {
      return res.status(404).json({ message: 'Farmer profile not found.' });
    }

    const [
      totalAnimals,
      pendingBookings,
      activeBookings,
      completedServices,
      recentBookings,
      recentServices,
    ] = await Promise.all([
      Animal.countDocuments({ farmerId: farmer._id, isActive: true }),
      Booking.countDocuments({ farmerId: farmer._id, status: 'Pending' }),
      Booking.countDocuments({ farmerId: farmer._id, status: { $in: ['Pending', 'Accepted', 'In Progress'] } }),
      AIService.countDocuments({ farmerId: farmer._id }),
      Booking.find({ farmerId: farmer._id })
        .populate('providerId', 'fullName mobileNumber wardNumber availability')
        .populate('animalId', 'animalType tagNumber breed')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      AIService.find({ farmerId: farmer._id }).sort({ serviceDate: -1 }).limit(6).lean(),
    ]);

    res.json({
      farmer,
      summary: {
        totalAnimals,
        pendingBookings,
        activeBookings,
        completedServices,
      },
      recentBookings,
      recentServices,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load Farmer dashboard statistics.' });
  }
};
