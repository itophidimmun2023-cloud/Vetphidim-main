import { onAuthStateChanged, signOut } from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { auth, isFirebaseClientConfigured } from '../config/firebase.js';
import api, {
  clearMongoAccessToken,
  getMongoAccessToken,
  setMongoAccessToken,
} from '../services/api.js';

const AuthContext = createContext(null);
const OFFLINE_PROFILE_KEY = 'phidim-offline-profile';

const readOfflineProfile = () => {
  try {
    const stored = window.localStorage.getItem(OFFLINE_PROFILE_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch (error) {
    console.warn('Unable to read the cached offline profile.', error);
    return null;
  }
};

const saveOfflineProfile = (profile) => {
  try {
    const user = profile.user || {};
    const cachedUser = {
      _id: user._id || user.id,
      id: user.id || user._id,
      name: user.name || '',
      email: user.email || '',
      role: user.role || '',
      wardNumber: user.wardNumber || '',
    };
    const provider = profile.providerProfile;
    const cachedProvider = provider
      ? {
          _id: provider._id,
          fullName: provider.fullName || '',
          wardNumber: provider.wardNumber || '',
          serviceAreaName: provider.serviceAreaName || '',
          availability: provider.availability || '',
          latitude: provider.latitude || '',
          longitude: provider.longitude || '',
        }
      : null;
    const cachedProfile = { user: cachedUser, providerProfile: cachedProvider };
    window.localStorage.setItem(OFFLINE_PROFILE_KEY, JSON.stringify(cachedProfile));
    return cachedProfile;
  } catch (error) {
    console.warn('Unable to cache the profile for offline entry.', error);
    return null;
  }
};

const clearOfflineProfile = () => {
  try {
    window.localStorage.removeItem(OFFLINE_PROFILE_KEY);
  } catch (error) {
    console.warn('Unable to remove the cached offline profile.', error);
  }
};

export const AuthProvider = ({ children }) => {
  const [cachedProfile, setCachedProfile] = useState(readOfflineProfile);
  const [offlineSession, setOfflineSession] = useState(
    () => !navigator.onLine && Boolean(cachedProfile?.user?._id)
  );
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [mongoToken, setMongoToken] = useState(() => getMongoAccessToken());
  const [user, setUser] = useState(
    () => (!navigator.onLine ? cachedProfile?.user || null : null)
  );
  const [farmerProfile, setFarmerProfile] = useState(null);
  const [providerProfile, setProviderProfile] = useState(
    () => (!navigator.onLine ? cachedProfile?.providerProfile || null : null)
  );
  const [systemStatus, setSystemStatus] = useState({
    checked: false,
    mongoConfigured: false,
    mongoConnected: false,
    firebaseAdminConfigured: false,
    firebaseClientConfigured: isFirebaseClientConfigured,
  });
  const [loading, setLoading] = useState(true);
  const [needsRegistration, setNeedsRegistration] = useState(false);
  const [authError, setAuthError] = useState('');

  const fetchSystemStatus = useCallback(async () => {
    try {
      const res = await api.get('/system/status');
      setSystemStatus({
        checked: true,
        ...res.data,
        firebaseClientConfigured: isFirebaseClientConfigured,
      });
    } catch {
      setSystemStatus((prev) => ({
        ...prev,
        checked: true,
        firebaseClientConfigured: isFirebaseClientConfigured,
      }));
    }
  }, []);

  const fetchProfile = useCallback(async () => {
    try {
      setAuthError('');
      const res = await api.get('/auth/me');
      setUser(res.data.user);
      setFarmerProfile(res.data.farmerProfile || null);
      setProviderProfile(res.data.providerProfile || null);
      setOfflineSession(false);
      setNeedsRegistration(false);
      setCachedProfile(saveOfflineProfile(res.data));
      return res.data;
    } catch (err) {
      if (err.data?.needsRegistration) {
        clearOfflineProfile();
        setCachedProfile(null);
        setOfflineSession(false);
        setNeedsRegistration(true);
        setUser(null);
      } else if (err.status === 401 || err.status === 403) {
        clearOfflineProfile();
        setCachedProfile(null);
        setOfflineSession(false);
        if (err.status === 401 && getMongoAccessToken()) {
          clearMongoAccessToken();
          setMongoToken(null);
        }
        setAuthError(err.friendlyMessage || 'Failed to verify account profile.');
        setUser(null);
        setFarmerProfile(null);
        setProviderProfile(null);
      } else {
        const currentEmail = auth?.currentUser?.email?.toLowerCase();
        const cachedEmail = cachedProfile?.user?.email?.toLowerCase();
        const cachedAccountMatches = !currentEmail || !cachedEmail || currentEmail === cachedEmail;
        const canUseOfflineProfile =
          cachedProfile?.user?._id &&
          cachedAccountMatches &&
          (!navigator.onLine || !err.response || err.status >= 500);

        if (canUseOfflineProfile) {
          setUser(cachedProfile.user);
          setFarmerProfile(cachedProfile.farmerProfile || null);
          setProviderProfile(cachedProfile.providerProfile || null);
          setOfflineSession(true);
          setAuthError('Оफलाइन अभिलेख प्रविष्टि उपलब्ध छ; इन्टरनेट फर्केपछि पुनः जडान हुनेछ।');
        } else {
          setOfflineSession(false);
          setAuthError(err.friendlyMessage || 'Failed to verify account profile.');
          setUser(null);
          setFarmerProfile(null);
          setProviderProfile(null);
        }
      }
      return null;
    }
  }, [cachedProfile]);

  const startMongoSession = useCallback((token) => {
    clearOfflineProfile();
    setCachedProfile(null);
    setMongoAccessToken(token);
    setMongoToken(token);
  }, []);

  const clearMongoSession = useCallback(() => {
    clearOfflineProfile();
    setCachedProfile(null);
    clearMongoAccessToken();
    setMongoToken(null);
  }, []);

  useEffect(() => {
    fetchSystemStatus();

    if (!auth) {
      if (mongoToken) {
        fetchProfile().finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
      return undefined;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        clearMongoAccessToken();
        setMongoToken(null);
      }
      setFirebaseUser(fbUser);
      if (fbUser || mongoToken) {
        await fetchProfile();
      } else if (!navigator.onLine && cachedProfile?.user?._id) {
        setUser(cachedProfile.user);
        setProviderProfile(cachedProfile.providerProfile || null);
        setOfflineSession(true);
      } else {
        setUser(null);
        setFarmerProfile(null);
        setProviderProfile(null);
        setOfflineSession(false);
        setNeedsRegistration(false);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [cachedProfile, fetchProfile, fetchSystemStatus, mongoToken]);

  useEffect(() => {
    const handleOnline = () => {
      if (auth?.currentUser || getMongoAccessToken()) {
        fetchProfile();
      } else {
        setOfflineSession(false);
        setUser(null);
        setFarmerProfile(null);
        setProviderProfile(null);
      }
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [fetchProfile]);

  const logout = async () => {
    clearOfflineProfile();
    setCachedProfile(null);
    clearMongoSession();
    if (auth) {
      await signOut(auth);
    }
    setFirebaseUser(null);
    setUser(null);
    setFarmerProfile(null);
    setProviderProfile(null);
    setOfflineSession(false);
    setNeedsRegistration(false);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        mongoToken,
        user,
        farmerProfile,
        providerProfile,
        systemStatus,
        loading,
        needsRegistration,
        authError,
        offlineSession,
        fetchProfile,
        fetchSystemStatus,
        startMongoSession,
        clearMongoSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
