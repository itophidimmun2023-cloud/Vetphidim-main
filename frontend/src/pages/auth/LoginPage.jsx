import { signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth';
import { ArrowRight, Eye, EyeOff, Lock, Mail, MapPin, ShieldCheck } from 'lucide-react';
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
import phidimMunicipalityLogo from '../../assets/images/Phidim Municipality Logo optimized.jpg';

export default function LoginPage() {
  const {
    user,
    needsRegistration,
    fetchProfile,
    authError,
    startMongoSession,
    clearMongoSession,
  } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      navigate(getRoleDashboardPath(user.role), { replace: true });
    } else if (needsRegistration) {
      navigate('/register', { replace: true });
    }
  }, [user, needsRegistration, navigate]);

  const handleGoogleSignIn = async () => {
    setError('');
    if (!isFirebaseClientConfigured || !auth || !googleProvider) {
      setError('Firebase configuration is missing. Check Setup Instructions.');
      return;
    }

    try {
      setGoogleLoading(true);
      clearMongoSession();
      await signInWithPopup(auth, googleProvider);
      const profile = await fetchProfile();
      if (profile?.user?.role) {
        navigate(getRoleDashboardPath(profile.user.role), { replace: true });
      }
    } catch (err) {
      if (err?.code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed before completing authentication.');
      } else {
        setError(err?.friendlyMessage || err?.message || 'Google sign-in failed. Please try again.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    try {
      setSubmitting(true);
      let profile;
      try {
        const response = await api.post(
          '/auth/password-login',
          { email: email.trim(), password },
          { skipAuth: true }
        );
        if (auth?.currentUser) {
          await signOut(auth);
        }
        startMongoSession(response.data.token);
        profile = await fetchProfile();
      } catch (mongoError) {
        if (mongoError.data?.code !== 'LEGACY_FIREBASE_AUTH') {
          throw mongoError;
        }
        if (!isFirebaseClientConfigured || !auth) {
          setError('This existing account still uses Firebase sign-in, but Firebase is not configured.');
          return;
        }
        clearMongoSession();
        await signInWithEmailAndPassword(auth, email.trim(), password);
        profile = await fetchProfile();
      }

      if (profile?.user?.role) {
        navigate(getRoleDashboardPath(profile.user.role), { replace: true });
      }
    } catch (err) {
      const code = err?.code || '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setError('Invalid email or password. Or use Sign in with Google above.');
      } else {
        setError(err?.friendlyMessage || err?.message || 'Unable to sign in. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LocalizedContent>
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <div className="fixed top-3 right-3 z-30 flex items-center gap-2">
        <PwaInstallButton />
        <LanguageToggle />
      </div>
      {/* Left Visual Municipal Hero Panel */}
      <div className="lg:w-1/2 relative min-h-[260px] lg:min-h-screen bg-green-950 overflow-hidden flex flex-col justify-between p-6 sm:p-10 text-white">
        <img
          src="/src/assets/images/hero_phidim_hills_1796096940233.jpg"
          alt="Terraced green hills and dairy cattle in Phidim Municipality, Panchthar"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-green-950/55 to-slate-950/40" />

        <div className="relative z-10 flex items-center gap-3">
          <img
            src={phidimMunicipalityLogo}
            alt="Phidim Municipality Logo"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-md object-contain bg-white p-0.5 border border-white/20"
          />
          <div>
            <p className="text-sm font-semibold tracking-tight">Phidim Municipality</p>
            <p className="text-xs text-slate-200">Panchthar · Koshi Province, Nepal</p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl my-8 lg:my-0">
          <h1 className="text-2xl sm:text-4xl font-bold leading-tight text-balance">
            Artificial Insemination Service Management System
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-200 leading-relaxed">
            Connecting livestock farmers across all 14 wards of Phidim Municipality with authorized artificial insemination technicians through GPS mapping, real-time booking, and municipal veterinary reporting.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-lg p-3.5">
              <div className="flex items-center gap-2 font-semibold text-white">
                <MapPin className="w-4 h-4 text-green-300" />
                <span>GPS Technician Locator</span>
              </div>
              <p className="mt-1 text-slate-200">
                Find nearest available AI technicians across Wards 1–14 on OpenStreetMap.
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-lg p-3.5">
              <div className="flex items-center gap-2 font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-green-300" />
                <span>Verified Municipal Records</span>
              </div>
              <p className="mt-1 text-slate-200">
                Digital animal tagging, semen batch tracking, and Excel reporting.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-300 flex items-center justify-between gap-4">
          <span>Livestock & Veterinary Service Section</span>
          <Link to="/" className="underline hover:text-white whitespace-nowrap">
            Open Live Provider Map
          </Link>
        </div>
      </div>

      {/* Right Authentication Form */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <SetupStatusBanner />

          <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8">
            <h2 className="text-xl font-bold text-slate-900">Sign in to your account</h2>
            <p className="mt-1 text-sm text-slate-500">
              Farmers, AI Service Providers, and Municipal Administrators sign in with Google or assigned credentials.
            </p>

            {(error || authError) && (
              <div className="mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                {error || authError}
              </div>
            )}

            {/* Primary Google Sign-In */}
            <div className="mt-6">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || submitting}
                className="w-full inline-flex items-center justify-center gap-3 py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold border border-slate-300 rounded-md transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>{googleLoading ? 'Connecting with Google...' : 'Continue with Google'}</span>
              </button>
            </div>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs text-slate-400">or email & password</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-700/20 focus:border-green-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-700/20 focus:border-green-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || googleLoading}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-green-700 hover:bg-green-800 text-white text-sm font-medium rounded-md transition-colors disabled:opacity-60 cursor-pointer"
              >
                <span>{submitting ? 'Signing in...' : 'Sign In with Email'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-6 pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">New livestock farmer in Phidim?</span>
              <Link
                to="/register"
                className="font-semibold text-green-700 hover:text-green-800"
              >
                Register Farmer Account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
    </LocalizedContent>
  );
}
