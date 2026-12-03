import { signInWithPopup } from 'firebase/auth';
import {
  CalendarPlus,
  Compass,
  Globe,
  LayoutDashboard,
  List,
  Loader2,
  LogIn,
  Map as MapIcon,
  MapPin,
  Phone,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LeafletMap from '../components/LeafletMap.jsx';
import LocalizedContent from '../components/LocalizedContent.jsx';
import PwaInstallButton from '../components/PwaInstallButton.jsx';
import NepaliDatePicker from '../components/NepaliDatePicker.jsx';
import { getRoleDashboardPath } from '../components/ProtectedRoute.jsx';
import { auth, googleProvider, isFirebaseClientConfigured } from '../config/firebase.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import phidimMunicipalityLogo from '../assets/images/Phidim Municipality Logo optimized.jpg';
import api from '../services/api.js';
import { PHIDIM_WARD_OPTIONS, STATUS_TEXT_STYLES } from '../utils/formatters.js';
import { getTodayAdDate } from '../utils/nepaliDate.js';

export default function PublicLiveMapPage() {
  const { user, farmerProfile, fetchProfile, needsRegistration } = useAuth();
  const { lang, toggleLanguage } = useI18n();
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
  const [mobileView, setMobileView] = useState('both'); // 'both' | 'map' | 'list'
  const [selectedProviderId, setSelectedProviderId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Booking / Sign-in Modal State
  const [bookingProvider, setBookingProvider] = useState(null);
  const [authPromptProvider, setAuthPromptProvider] = useState(null);
  const pendingBookProviderRef = useRef(null);
  const [bookingForm, setBookingForm] = useState({
    animalId: '',
    preferredDate: getTodayAdDate(),
    preferredTime: '09:00',
    serviceLocation: '',
    remarks: '',
  });
  const [submitting, setSubmitting] = useState(false);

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
      const res = await api.get(`/providers/public?${params.toString()}`);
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

  // Apply real-time Socket.IO provider GPS / availability updates immediately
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
    if (user?.role === 'farmer') {
      api
        .get('/animals?limit=100')
        .then((res) => {
          const loaded = res.data.data || [];
          setAnimals(loaded);
          if (pendingBookProviderRef.current) {
            const target = pendingBookProviderRef.current;
            pendingBookProviderRef.current = null;
            setBookingProvider(target);
            setBookingForm((prev) => ({
              ...prev,
              animalId: loaded[0]?._id || '',
              serviceLocation:
                prev.serviceLocation ||
                (farmerProfile?.villageTole
                  ? `${farmerProfile.villageTole}, Ward ${farmerProfile.wardNumber}`
                  : farmerProfile?.wardNumber
                  ? `Ward ${farmerProfile.wardNumber}, Phidim`
                  : 'Phidim Municipality'),
            }));
          }
        })
        .catch(() => {});
    } else {
      setAnimals([]);
    }
  }, [user, farmerProfile]);

  useEffect(() => {
    if (needsRegistration) {
      navigate('/register');
    }
  }, [needsRegistration, navigate]);

  const counts = useMemo(() => {
    const available = providers.filter((p) => p.availability === 'Available').length;
    const busy = providers.filter((p) => p.availability === 'Busy').length;
    return { total: providers.length, available, busy };
  }, [providers]);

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
        setError('Could not access GPS location. Displaying all registered Phidim technicians.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleGoogleSignIn = async (redirectAfter = true) => {
    setError('');
    if (!isFirebaseClientConfigured || !auth || !googleProvider) {
      setError('Google sign-in is currently unavailable.');
      return;
    }
    try {
      setGoogleLoading(true);
      await signInWithPopup(auth, googleProvider);
      const profile = await fetchProfile();
      if (!redirectAfter && authPromptProvider && profile?.user?.role === 'farmer') {
        pendingBookProviderRef.current = authPromptProvider;
      }
      setAuthPromptProvider(null);
      if (profile?.user?.role && (redirectAfter || profile.user.role !== 'farmer')) {
        navigate(getRoleDashboardPath(profile.user.role));
      }
    } catch (err) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        setError(err?.friendlyMessage || err?.message || 'Google sign-in failed.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleBookClick = (provider) => {
    setError('');
    if (!user) {
      setAuthPromptProvider(provider);
      return;
    }
    if (user.role !== 'farmer') {
      navigate(getRoleDashboardPath(user.role));
      return;
    }
    setBookingProvider(provider);
    setBookingForm((prev) => ({
      ...prev,
      animalId: animals[0]?._id || '',
      serviceLocation:
        prev.serviceLocation ||
        (farmerProfile?.villageTole
          ? `${farmerProfile.villageTole}, Ward ${farmerProfile.wardNumber}`
          : farmerProfile?.wardNumber
          ? `Ward ${farmerProfile.wardNumber}, Phidim`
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

  const showMap = mobileView === 'both' || mobileView === 'map';
  const showList = mobileView === 'both' || mobileView === 'list';

  return (
    <LocalizedContent>
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Municipal Portal Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-0 sm:h-16 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={phidimMunicipalityLogo}
              alt="Phidim Municipality Logo"
              referrerPolicy="no-referrer"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-md object-contain bg-white border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">
                {lang === 'ne' ? 'फिदिम नगरपालिका — कृत्रिम गर्भाधान सेवा' : 'Phidim Municipality AI Service'}
              </p>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                {lang === 'ne'
                  ? 'वडा १–१४ प्रत्यक्ष प्राविधिक नक्सा तथा बुकिङ'
                  : 'Farmer Map & Technician Directory · Wards 1–14'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PwaInstallButton />
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'नेपाली' : 'EN'}</span>
            </button>

            {user ? (
              <Link
                to={getRoleDashboardPath(user.role)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md whitespace-nowrap"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>{user.role === 'farmer' ? 'Farmer Dashboard' : 'Admin Dashboard'}</span>
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleGoogleSignIn(true)}
                  disabled={googleLoading}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                  </svg>
                  <span>{googleLoading ? 'Connecting...' : 'Google'}</span>
                </button>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </Link>
                <Link
                  to="/register"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Register Farmer</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6">
        {/* Intro & Quick Summary */}
        <div className="mb-4 sm:mb-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-lg sm:text-2xl font-bold text-slate-900">
              {lang === 'ne'
                ? 'नजिकैका कृत्रिम गर्भाधान प्राविधिकहरू (प्रत्यक्ष नक्सा)'
                : 'Real-Time AI Service Providers Map'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {lang === 'ne'
                ? 'नक्सामा उपलब्ध प्राविधिकको स्थान हेर्नुहोस्, सिधै फोन गर्नुहोस् वा सेवा बुक गर्नुहोस्।'
                : 'Find available AI technicians across Phidim Municipality, call directly, or book through the app.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
            <div className="bg-white border border-slate-200 rounded-md px-3 py-2 flex items-center gap-3">
              <span className="text-slate-600">
                Total: <strong className="text-slate-900 tabular-nums">{counts.total}</strong>
              </span>
              <span className="text-green-700 font-medium">
                Available: <strong className="tabular-nums">{counts.available}</strong>
              </span>
              <span className="text-amber-700 font-medium">
                Busy: <strong className="tabular-nums">{counts.busy}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={handleDetectGps}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Compass className="w-3.5 h-3.5" />}
              <span>{locating ? 'Locating GPS...' : 'Use My GPS'}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="mb-4 p-3 rounded-md bg-green-50 border border-green-200 text-xs text-green-800">
            {successMsg}
          </div>
        )}

        {/* Filter & Mobile View Bar */}
        <div className="bg-white border border-slate-200 rounded-lg p-3 sm:p-3.5 mb-4 sm:mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={wardFilter}
              onChange={(e) => setWardFilter(e.target.value)}
              className="flex-1 sm:flex-none px-3 py-2 sm:py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="">All Wards (1–14)</option>
              {PHIDIM_WARD_OPTIONS.map((w) => (
                <option key={w} value={w}>
                  Ward {w}
                </option>
              ))}
            </select>
            <select
              value={availFilter}
              onChange={(e) => setAvailFilter(e.target.value)}
              className="flex-1 sm:flex-none px-3 py-2 sm:py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="">All Status</option>
              <option value="Available">Available Only</option>
              <option value="Busy">Busy</option>
              <option value="Unavailable">Unavailable</option>
            </select>
          </div>

          {/* Mobile View Toggle (hidden on lg where side-by-side displays) */}
          <div className="grid grid-cols-3 lg:hidden border border-slate-300 rounded-md overflow-hidden text-xs font-medium">
            <button
              type="button"
              onClick={() => setMobileView('both')}
              className={`py-1.5 px-2 text-center cursor-pointer ${
                mobileView === 'both' ? 'bg-green-700 text-white' : 'bg-white text-slate-700'
              }`}
            >
              Map &amp; List
            </button>
            <button
              type="button"
              onClick={() => setMobileView('map')}
              className={`py-1.5 px-2 inline-flex items-center justify-center gap-1 border-x border-slate-300 cursor-pointer ${
                mobileView === 'map' ? 'bg-green-700 text-white' : 'bg-white text-slate-700'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Map</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileView('list')}
              className={`py-1.5 px-2 inline-flex items-center justify-center gap-1 cursor-pointer ${
                mobileView === 'list' ? 'bg-green-700 text-white' : 'bg-white text-slate-700'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Providers</span>
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-green-700 inline-block" />
              Available
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-700 inline-block" />
              Busy
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-700 inline-block" />
              Unavailable
            </span>
          </div>
        </div>

        {/* Map + Real-Time Provider List */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
          <div className={`lg:col-span-2 ${showMap ? 'block' : 'hidden lg:block'}`}>
            <LeafletMap
              providers={providers}
              userLocation={userLocation}
              selectedProviderId={selectedProviderId}
              onBookProvider={handleBookClick}
              heightClass="h-[340px] sm:h-[460px] lg:h-[520px]"
            />
          </div>

          <div
            className={`bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col lg:max-h-[520px] ${
              showList ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Available Providers ({providers.length})
              </h2>
              <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                <MapPin className="w-3 h-3 text-green-700" />
                Real-Time
              </span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
              {loading ? (
                <p className="p-6 text-xs text-slate-500 text-center">Loading service providers...</p>
              ) : providers.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <p className="text-xs text-slate-600">
                    No active AI service providers matched your selected filter yet.
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Technicians authorized from the Backend Admin Dashboard appear here automatically in real time.
                  </p>
                </div>
              ) : (
                providers.map((p) => (
                  <div
                    key={p._id}
                    onClick={() => {
                      setSelectedProviderId(p._id);
                      if (mobileView === 'list') setMobileView('both');
                    }}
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
                      Ward {p.wardNumber} · {p.serviceAreaName || 'Phidim Municipality'}
                      {p.distanceKm !== undefined && p.distanceKm !== null ? ` · ${p.distanceKm} km away` : ''}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono-tabular mt-1">
                      {p.mobileNumber} · GPS {Number(p.latitude).toFixed(4)}, {Number(p.longitude).toFixed(4)}
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <a
                        href={`tel:${p.mobileNumber}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                      >
                        <Phone className="w-3.5 h-3.5 text-green-700" />
                        <span>Call Now</span>
                      </a>
                      <button
                        type="button"
                        disabled={p.availability === 'Unavailable'}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBookClick(p);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md disabled:opacity-40 cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>Book AI</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Sign-In Prompt Modal when an unauthenticated farmer clicks Book */}
      {authPromptProvider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-green-700" />
                <h3 className="text-base font-semibold text-slate-900">Sign In to Book AI Service</h3>
              </div>
              <button
                type="button"
                onClick={() => setAuthPromptProvider(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              Sign in with your Google account or register as a Phidim livestock farmer to submit an AI booking request to{' '}
              <strong className="text-slate-900">{authPromptProvider.fullName}</strong> (Ward {authPromptProvider.wardNumber}).
            </p>
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => handleGoogleSignIn(false)}
                disabled={googleLoading}
                className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold border border-slate-300 rounded-md cursor-pointer"
              >
                <span>{googleLoading ? 'Connecting with Google...' : 'Continue with Google'}</span>
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center py-2 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  Email Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center py-2 px-3 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-md"
                >
                  Register Farmer
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Authenticated Farmer Booking Modal */}
      {bookingProvider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Book AI Service</h3>
                <p className="text-xs text-slate-500">
                  Technician: {bookingProvider.fullName} (Ward {bookingProvider.wardNumber})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingProvider(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {animals.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-slate-700">
                  Register at least one domestic animal before submitting a booking request.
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
    </div>
    </LocalizedContent>
  );
}
