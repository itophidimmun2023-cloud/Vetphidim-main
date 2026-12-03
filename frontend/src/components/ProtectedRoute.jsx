import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';

export const getRoleDashboardPath = (role) => {
  if (role === 'superadmin') return '/superadmin';
  if (role === 'admin') return '/provider';
  if (role === 'farmer') return '/farmer';
  return '/login';
};

export default function ProtectedRoute({ allowedRoles, children }) {
  const { loading, firebaseUser, mongoToken, user, needsRegistration, offlineSession } = useAuth();
  const { tText } = useI18n();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-green-700 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-600">{tText('Verifying Phidim Municipality session...')}</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser && !mongoToken && !(offlineSession && !navigator.onLine)) {
    return <Navigate to="/login" replace />;
  }

  if (needsRegistration) {
    return <Navigate to="/register" replace />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleDashboardPath(user.role)} replace />;
  }

  return children;
}
