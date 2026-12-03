import { signInWithPopup } from 'firebase/auth';
import { ArrowLeft, Compass, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getRoleDashboardPath } from '../../components/ProtectedRoute.jsx';
import SetupStatusBanner from '../../components/SetupStatusBanner.jsx';
import LanguageToggle from '../../components/LanguageToggle.jsx';
import PwaInstallButton from '../../components/PwaInstallButton.jsx';
import LocalizedContent from '../../components/LocalizedContent.jsx';
import { auth, googleProvider, isFirebaseClientConfigured } from '../../config/firebase.js';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../services/api.js';
import { PHIDIM_WARD_OPTIONS } from '../../utils/formatters.js';
import phidimMunicipalityLogo from '../../assets/images/Phidim Municipality Logo optimized.jpg';

export default function RegisterPage() {
  const {
    firebaseUser,
    user,
    needsRegistration,
    fetchProfile,
    startMongoSession,
    clearMongoSession,
  } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    mobileNumber: '',
    email: '',
    password: '',
    confirmPassword: '',
    wardNumber: '1',
    villageTole: '',
    address: '',
    latitude: '',
    longitude: '',
  });
  const [capturingGps, setCapturingGps] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      navigate(getRoleDashboardPath(user.role), { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (firebaseUser) {
      setForm((prev) => ({
        ...prev,
        fullName: prev.fullName || firebaseUser.displayName || '',
        email: firebaseUser.email || prev.email,
      }));
    }
  }, [firebaseUser]);

  const handleGoogleConnect = async () => {
    setError('');
    if (!isFirebaseClientConfigured || !auth || !googleProvider) {
      setError('Firebase configuration is missing.');
      return;
    }
    try {
      setGoogleLoading(true);
      clearMongoSession();
      await signInWithPopup(auth, googleProvider);
      await fetchProfile();
    } catch (err) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        setError(err?.friendlyMessage || err?.message || 'Google authentication failed.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setCapturingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setCapturingGps(false);
      },
      () => {
        setError('Unable to read GPS coordinates. You can leave GPS blank and register.');
        setCapturingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.fullName.trim() || !form.mobileNumber.trim()) {
      setError('Full name and mobile number are required.');
      return;
    }

    if (!firebaseUser) {
      if (!form.email.trim() || form.password.length < 8 || form.password.length > 128) {
        setError('Valid email and password (8-128 characters) are required, or continue with Google.');
        return;
      }
      if (form.password !== form.confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    try {
      setSubmitting(true);
      const registrationData = {
        fullName: form.fullName.trim(),
        mobileNumber: form.mobileNumber.trim(),
        wardNumber: Number(form.wardNumber),
        villageTole: form.villageTole.trim(),
        address: form.address.trim(),
        latitude: form.latitude ? Number(form.latitude) : undefined,
        longitude: form.longitude ? Number(form.longitude) : undefined,
      };

      if (firebaseUser) {
        await api.post('/auth/register-farmer', registrationData);
      } else {
        const response = await api.post(
          '/auth/register-farmer-password',
          {
            ...registrationData,
            email: form.email.trim(),
            password: form.password,
          },
          { skipAuth: true }
        );
        startMongoSession(response.data.token);
      }

      await fetchProfile();
      navigate('/farmer', { replace: true });
    } catch (err) {
      setError(err?.friendlyMessage || err?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LocalizedContent>
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6">
      <div className="fixed top-3 right-3 z-30 flex items-center gap-2">
        <PwaInstallButton />
        <LanguageToggle />
      </div>
      <div className="max-w-2xl mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Sign In</span>
          </Link>
          <span className="text-xs font-medium text-slate-500">Phidim Municipality · Panchthar</span>
        </div>

        <SetupStatusBanner />

        <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8">
          <div className="flex items-center gap-3 pb-5 border-b border-slate-200">
            <img
              src={phidimMunicipalityLogo}
              alt="Phidim Municipality Logo"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded object-contain bg-white border border-slate-200"
            />
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {needsRegistration || firebaseUser ? 'Complete Your Farmer Profile' : 'Farmer Account Registration'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Register to book artificial insemination services for your livestock in Phidim Municipality.
              </p>
            </div>
          </div>

          {!firebaseUser && (
            <div className="mt-5">
              <button
                type="button"
                onClick={handleGoogleConnect}
                disabled={googleLoading}
                className="w-full inline-flex items-center justify-center gap-3 py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold border border-slate-300 rounded-md transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                </svg>
                <span>{googleLoading ? 'Connecting Google Account...' : 'Register with Google Account'}</span>
              </button>
              <div className="my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs text-slate-400">or create with email</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>
            </div>
          )}

          {firebaseUser && (
            <div className="mt-4 p-3 rounded-md bg-green-50 border border-green-200 text-xs text-green-900">
              Signed in as <strong>{firebaseUser.email}</strong>. Fill in your Phidim Municipality ward and contact details below to finish.
            </div>
          )}

          {error && (
            <div className="mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="e.g., Ram Bahadur Limbu"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-700/20 focus:border-green-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={form.mobileNumber}
                  onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                  placeholder="98XXXXXXXX"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-700/20 focus:border-green-700"
                />
              </div>
            </div>

            {!firebaseUser && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="farmer@example.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-700/20 focus:border-green-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Password * (8-128 characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Min 8 characters"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-700/20 focus:border-green-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Confirm Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    placeholder="Repeat password"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-700/20 focus:border-green-700"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Ward Number (Phidim) *
                </label>
                <select
                  value={form.wardNumber}
                  onChange={(e) => setForm({ ...form, wardNumber: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-green-700/20 focus:border-green-700"
                >
                  {PHIDIM_WARD_OPTIONS.map((w) => (
                    <option key={w} value={w}>
                      Ward {w}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Village / Tole
                </label>
                <input
                  type="text"
                  value={form.villageTole}
                  onChange={(e) => setForm({ ...form, villageTole: e.target.value })}
                  placeholder="e.g., Pallotar / Thakle"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-700/20 focus:border-green-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Full Address
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Phidim, Panchthar"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-700/20 focus:border-green-700"
                />
              </div>
            </div>

            <div className="p-4 rounded-md bg-slate-50 border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-800">Farm GPS Coordinates (Optional)</p>
                  <p className="text-[11px] text-slate-500">
                    Helps calculate distance to nearby AI technicians.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCaptureGps}
                  disabled={capturingGps}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-green-800 bg-white border border-green-300 rounded-md hover:bg-green-50 cursor-pointer whitespace-nowrap"
                >
                  {capturingGps ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Compass className="w-3.5 h-3.5" />}
                  <span>{capturingGps ? 'Locating...' : 'Capture GPS'}</span>
                </button>
              </div>
              {(form.latitude || form.longitude) && (
                <p className="mt-2 text-xs font-mono-tabular text-slate-700">
                  Captured: {form.latitude}, {form.longitude}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-green-700 hover:bg-green-800 text-white text-sm font-medium rounded-md transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Creating Account...' : 'Complete Farmer Registration'}
            </button>
          </form>
        </div>
      </div>
    </div>
    </LocalizedContent>
  );
}
