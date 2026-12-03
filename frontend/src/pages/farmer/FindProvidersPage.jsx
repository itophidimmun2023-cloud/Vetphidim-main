import { CalendarPlus, Compass, Loader2, Phone, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LeafletMap from '../../components/LeafletMap.jsx';
import NepaliDatePicker from '../../components/NepaliDatePicker.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { PHIDIM_WARD_OPTIONS, STATUS_TEXT_STYLES } from '../../utils/formatters.js';
import { getTodayAdDate } from '../../utils/nepaliDate.js';

export default function FindProvidersPage() {
  const { farmerProfile } = useAuth();
  const { lastProviderEvent } = useSocket();
  const navigate = useNavigate();

  const [providers, setProviders] = useState([]);
  const [animals, setAnimals] = useState([]);
  const [userLocation, setUserLocation] = useState(
    farmerProfile?.latitude && farmerProfile?.longitude
      ? { lat: farmerProfile.latitude, lng: farmerProfile.longitude }
      : null
  );
  const [wardFilter, setWardFilter] = useState('');
  const [availFilter, setAvailFilter] = useState('');
  const [selectedProviderId, setSelectedProviderId] = useState(null);
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(true);

  const [bookingProvider, setBookingProvider] = useState(null);
  const [bookingForm, setBookingForm] = useState({
    animalId: '',
    preferredDate: getTodayAdDate(),
    preferredTime: '09:00',
    serviceLocation: farmerProfile?.villageTole
      ? `${farmerProfile.villageTole}, Ward ${farmerProfile.wardNumber}`
      : farmerProfile?.wardNumber
      ? `Ward ${farmerProfile.wardNumber}, Phidim`
      : '',
    remarks: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadProviders = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (userLocation) {
        params.set('lat', String(userLocation.lat));
        params.set('lng', String(userLocation.lng));
      }
      if (wardFilter) params.set('wardNumber', wardFilter);
      if (availFilter) params.set('availability', availFilter);
      const res = await api.get(`/providers/nearby?${params.toString()}`);
      setProviders(res.data.data || []);
    } catch {
      setProviders([]);
    } finally {
      setLoading(false);
    }
  }, [userLocation, wardFilter, availFilter]);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  useEffect(() => {
    if (!lastProviderEvent?.provider) return;
    const { type, provider } = lastProviderEvent;
    setProviders((prev) => {
      if (type === 'deleted' || provider.isActive === false) {
        return prev.filter((item) => item._id !== provider._id);
      }
      const matchesWard =
        !wardFilter ||
        Number(provider.wardNumber) === Number(wardFilter) ||
        (Array.isArray(provider.assignedWards) &&
          provider.assignedWards.includes(Number(wardFilter)));
      const matchesAvail = !availFilter || provider.availability === availFilter;
      if (!matchesWard || !matchesAvail) {
        return prev.filter((item) => item._id !== provider._id);
      }
      const exists = prev.some((item) => item._id === provider._id);
      if (exists) {
        return prev.map((item) =>
          item._id === provider._id ? { ...item, ...provider } : item
        );
      }
      return [provider, ...prev];
    });
  }, [lastProviderEvent, wardFilter, availFilter]);

  useEffect(() => {
    api.get('/animals?limit=100').then((res) => setAnimals(res.data.data || [])).catch(() => {});
  }, []);

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setLocating(false);
      },
      () => {
        setError('Could not access GPS location. Showing all registered providers in Phidim.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const openBookingModal = (provider) => {
    setError('');
    setBookingProvider(provider);
    setBookingForm((prev) => ({
      ...prev,
      animalId: animals[0]?._id || '',
      serviceLocation:
        prev.serviceLocation ||
        (farmerProfile?.villageTole
          ? `${farmerProfile.villageTole}, Ward ${farmerProfile.wardNumber}`
          : 'Phidim Municipality'),
    }));
  };

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (!bookingProvider) return;
    setError('');
    try {
      setSubmitting(true);
      await api.post('/bookings', {
        providerId: bookingProvider._id,
        animalId: bookingForm.animalId,
        preferredDate: bookingForm.preferredDate,
        preferredTime: bookingForm.preferredTime,
        serviceLocation: bookingForm.serviceLocation,
        remarks: bookingForm.remarks,
        latitude: userLocation?.lat,
        longitude: userLocation?.lng,
      });
      setBookingProvider(null);
      setSuccessMsg(`Booking request submitted to ${bookingProvider.fullName}.`);
      setTimeout(() => navigate('/farmer/bookings'), 1200);
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to submit booking request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Find Nearby AI Technicians"
      breadcrumb="Farmer Portal / GPS Provider Locator"
      action={
        <button
          type="button"
          onClick={handleDetectGps}
          disabled={locating}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer whitespace-nowrap disabled:opacity-60"
        >
          {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Compass className="w-3.5 h-3.5" />}
          <span>{locating ? 'Locating...' : 'Use My GPS'}</span>
        </button>
      }
    >
      {error && (
        <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}
      {successMsg && (
        <div className="mb-4 p-3 rounded-md bg-green-50 border border-green-200 text-xs text-green-800">
          {successMsg}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={wardFilter}
            onChange={(e) => setWardFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="">All Wards (1-14)</option>
            {PHIDIM_WARD_OPTIONS.map((w) => (
              <option key={w} value={w}>Ward {w}</option>
            ))}
          </select>
          <select
            value={availFilter}
            onChange={(e) => setAvailFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="">All Availability</option>
            <option value="Available">Available Only</option>
            <option value="Busy">Busy</option>
          </select>
        </div>
        <span className="text-xs text-slate-500">
          {userLocation ? 'Sorted nearest to your GPS coordinates' : 'Click "Use My GPS" to sort by nearest distance'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <LeafletMap
            providers={providers}
            userLocation={userLocation}
            selectedProviderId={selectedProviderId}
            onBookProvider={openBookingModal}
            heightClass="h-[460px]"
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col max-h-[460px]">
          <div className="px-4 py-3 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              AI Service Providers ({providers.length})
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
            {loading ? (
              <p className="p-6 text-xs text-slate-500 text-center">Loading nearby providers...</p>
            ) : providers.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                No providers matched your selected ward or availability filter.
              </p>
            ) : (
              providers.map((p) => (
                <div
                  key={p._id}
                  onClick={() => setSelectedProviderId(p._id)}
                  className={`p-4 hover:bg-slate-50 transition-colors cursor-pointer ${
                    selectedProviderId === p._id ? 'bg-green-50/40' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{p.fullName}</p>
                    <span className={`text-xs shrink-0 ${STATUS_TEXT_STYLES[p.availability]}`}>
                      {p.availability}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Ward {p.wardNumber} · {p.serviceAreaName || 'Phidim'}
                    {p.distanceKm !== undefined && p.distanceKm !== null ? ` · ${p.distanceKm} km away` : ''}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <a
                      href={`tel:${p.mobileNumber}`}
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call Now</span>
                    </a>
                    <button
                      type="button"
                      disabled={p.availability === 'Unavailable'}
                      onClick={(e) => {
                        e.stopPropagation();
                        openBookingModal(p);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-green-700 hover:bg-green-800 rounded-md disabled:opacity-40 cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      <span>Book Service</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Booking Modal */}
      {bookingProvider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Book AI Service</h3>
                <p className="text-xs text-slate-500">Technician: {bookingProvider.fullName} (Ward {bookingProvider.wardNumber})</p>
              </div>
              <button type="button" onClick={() => setBookingProvider(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {animals.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-slate-700">
                  You need to register at least one domestic animal before submitting a booking request.
                </p>
                <Link
                  to="/farmer/animals"
                  className="inline-block px-4 py-2 text-xs font-medium text-white bg-green-700 rounded-md hover:bg-green-800"
                >
                  Register an Animal Now
                </Link>
              </div>
            ) : (
              <form onSubmit={handleBookingSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Select Animal *</label>
                  <select
                    required
                    value={bookingForm.animalId}
                    onChange={(e) => setBookingForm({ ...bookingForm, animalId: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {animals.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.animalType} — Tag: {a.tagNumber} ({a.breed})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Date *</label>
                    <NepaliDatePicker
                      required
                      value={bookingForm.preferredDate}
                      onChange={(value) => setBookingForm({ ...bookingForm, preferredDate: value })}
                      ariaLabel="Preferred date in Bikram Sambat"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Time *</label>
                    <input
                      type="time"
                      required
                      value={bookingForm.preferredTime}
                      onChange={(e) => setBookingForm({ ...bookingForm, preferredTime: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Service Location *</label>
                  <input
                    type="text"
                    required
                    value={bookingForm.serviceLocation}
                    onChange={(e) => setBookingForm({ ...bookingForm, serviceLocation: e.target.value })}
                    placeholder="Tole / Ward / Farm Landmark"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Remarks (Optional)</label>
                  <textarea
                    rows={2}
                    value={bookingForm.remarks}
                    onChange={(e) => setBookingForm({ ...bookingForm, remarks: e.target.value })}
                    placeholder="When heat signs started, landmark directions..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>

                <div className="pt-3 flex justify-end gap-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setBookingProvider(null)}
                    className="px-4 py-2 text-sm border border-slate-300 rounded-md cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 text-sm font-medium text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Submitting...' : 'Confirm Booking'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
