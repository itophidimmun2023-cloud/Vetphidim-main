import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import api from '../services/api.js';
import {
  createServiceFormData,
  listOfflineServiceSubmissions,
  removeOfflineServiceSubmission,
  saveOfflineServiceSubmission,
  updateOfflineServiceSubmission,
} from '../services/offlineServiceQueue.js';

const OfflineServiceQueueContext = createContext(null);

const userIdFromProfile = (user) => String(user?._id || user?.id || '');

export const OfflineServiceQueueProvider = ({ children }) => {
  const { user, firebaseUser, mongoToken, offlineSession } = useAuth();
  const userId = userIdFromProfile(user);
  const [entries, setEntries] = useState([]);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const syncingRef = useRef(false);

  const refreshQueue = useCallback(async () => {
    if (!userId) {
      setEntries([]);
      return [];
    }
    const items = await listOfflineServiceSubmissions(userId);
    items.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    setEntries(items);
    return items;
  }, [userId]);

  const flushQueue = useCallback(async () => {
    if (
      !navigator.onLine ||
      !userId ||
      offlineSession ||
      (!firebaseUser && !mongoToken) ||
      syncingRef.current
    ) {
      return;
    }

    syncingRef.current = true;
    setIsSyncing(true);
    setSyncError('');

    try {
      const queued = await listOfflineServiceSubmissions(userId);
      for (const submission of queued) {
        if (submission.status !== 'pending') continue;
        if (!navigator.onLine) break;

        try {
          await api.post(
            '/ai-services',
            createServiceFormData(submission),
            { headers: { 'Content-Type': 'multipart/form-data' } }
          );
          await removeOfflineServiceSubmission(submission.token);
        } catch (error) {
          const status = error.status;
          const permanentClientError =
            status >= 400 && status < 500 && status !== 408 && status !== 429;
          const message = error.friendlyMessage || 'सेवा अभिलेख समक्रमण हुन सकेन।';
          await updateOfflineServiceSubmission(submission.token, {
            status: permanentClientError ? 'failed' : 'pending',
            lastError: message,
            attempts: (submission.attempts || 0) + 1,
          });
          setSyncError(message);
          if (!permanentClientError || status === 401 || status === 403) break;
        }
      }
      await refreshQueue();
    } catch (error) {
      setSyncError(error.message || 'अफलाइन अभिलेख पढ्न वा समक्रमण गर्न सकिएन।');
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
    }
  }, [firebaseUser, mongoToken, offlineSession, refreshQueue, userId]);

  const enqueueSubmission = useCallback(async ({ token, fields, attachment }) => {
    if (!userId) {
      throw new Error('अफलाइन अभिलेख सुरक्षित गर्न प्रयोगकर्ता विवरण उपलब्ध छैन।');
    }

    await saveOfflineServiceSubmission({
      token,
      ownerUserId: userId,
      fields,
      attachment: attachment || null,
      attachmentName: attachment?.name || '',
      status: 'pending',
      attempts: 0,
      lastError: '',
      createdAt: new Date().toISOString(),
    });
    setSyncError('');
    await refreshQueue();
    if (navigator.onLine && !offlineSession) void flushQueue();
  }, [flushQueue, offlineSession, refreshQueue, userId]);

  const retrySubmission = useCallback(async (token) => {
    try {
      await updateOfflineServiceSubmission(token, { status: 'pending', lastError: '' });
      await refreshQueue();
      await flushQueue();
    } catch (error) {
      setSyncError(error.message || 'अफलाइन अभिलेख पुनः समक्रमण गर्न सकिएन।');
    }
  }, [flushQueue, refreshQueue]);

  const removeSubmission = useCallback(async (token) => {
    try {
      await removeOfflineServiceSubmission(token);
      await refreshQueue();
    } catch (error) {
      setSyncError(error.message || 'अफलाइन अभिलेख हटाउन सकिएन।');
    }
  }, [refreshQueue]);

  useEffect(() => {
    refreshQueue().catch((error) => {
      setSyncError(error.message || 'अफलाइन अभिलेख पढ्न सकिएन।');
    });
  }, [refreshQueue]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      flushQueue();
    };
    const handleOffline = () => setIsOnline(false);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) flushQueue();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [flushQueue]);

  useEffect(() => {
    if (isOnline && userId && !offlineSession) flushQueue();
  }, [flushQueue, isOnline, offlineSession, userId]);

  const value = {
    entries,
    pendingCount: entries.filter((entry) => entry.status === 'pending').length,
    failedCount: entries.filter((entry) => entry.status === 'failed').length,
    isOnline,
    isSyncing,
    syncError,
    enqueueSubmission,
    flushQueue,
    retrySubmission,
    removeSubmission,
  };

  return (
    <OfflineServiceQueueContext.Provider value={value}>
      {children}
    </OfflineServiceQueueContext.Provider>
  );
};

export const useOfflineServiceQueue = () => useContext(OfflineServiceQueueContext);
