import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { auth } from '../config/firebase.js';
import api from '../services/api.js';
import { useAuth } from './AuthContext.jsx';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { user, firebaseUser, mongoToken } = useAuth();
  const socketRef = useRef(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [latestToast, setLatestToast] = useState(null);
  const [lastBookingEvent, setLastBookingEvent] = useState(null);
  const [lastProviderEvent, setLastProviderEvent] = useState(null);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get('/notifications?limit=25');
      setNotifications(res.data.data || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // ignore background fetch error
    }
  }, [user]);

  useEffect(() => {
    if (!user || (!mongoToken && (!firebaseUser || !auth))) {
      setNotifications([]);
      setUnreadCount(0);
    } else {
      loadNotifications();
    }

    let active = true;
    const connectSocket = async () => {
      try {
        let token = null;
        if (user && mongoToken) {
          token = mongoToken;
        } else if (user && firebaseUser && auth) {
          token = await firebaseUser.getIdToken();
        }
        if (!active) return;

        if (socketRef.current) {
          socketRef.current.disconnect();
          socketRef.current = null;
        }

        const socketUrl = import.meta.env.VITE_API_URL || window.location.origin;
        const s = io(socketUrl, {
          auth: token ? { token } : {},
          transports: ['websocket', 'polling'],
        });

        s.on('notification:new', (notif) => {
          setNotifications((prev) => {
            if (prev.some((n) => n._id === notif._id)) return prev;
            return [notif, ...prev].slice(0, 40);
          });
          setUnreadCount((c) => c + 1);
          setLatestToast(notif);
          setTimeout(() => {
            setLatestToast((curr) => (curr?._id === notif._id ? null : curr));
          }, 5500);
        });

        s.on('booking:updated', (booking) => {
          setLastBookingEvent({ booking, receivedAt: Date.now() });
        });

        s.on('provider:created', (provider) => {
          setLastProviderEvent({ type: 'created', provider, receivedAt: Date.now() });
        });
        s.on('provider:updated', (provider) => {
          setLastProviderEvent({ type: 'updated', provider, receivedAt: Date.now() });
        });
        s.on('provider:deleted', (provider) => {
          setLastProviderEvent({ type: 'deleted', provider, receivedAt: Date.now() });
        });

        socketRef.current = s;
      } catch {
        // fallback gracefully if socket connection fails
      }
    };

    connectSocket();

    return () => {
      active = false;
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [user, firebaseUser, mongoToken, loadNotifications]);

  const markAsRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  return (
    <SocketContext.Provider
      value={{
        notifications,
        unreadCount,
        latestToast,
        dismissToast: () => setLatestToast(null),
        lastBookingEvent,
        lastProviderEvent,
        loadNotifications,
        markAsRead,
        markAllAsRead,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
