import {
  Activity,
  Building2,
  CalendarClock,
  ClipboardList,
  FileBarChart2,
  LogOut,
  MapPin,
  Menu,
  PawPrint,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import NotificationBell from '../components/NotificationBell.jsx';
import LanguageToggle from '../components/LanguageToggle.jsx';
import LocalizedContent from '../components/LocalizedContent.jsx';
import OfflineQueueStatus from '../components/OfflineQueueStatus.jsx';
import PwaInstallButton from '../components/PwaInstallButton.jsx';
import phidimMunicipalityLogo from '../assets/images/Phidim Municipality Logo optimized.jpg';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';

const NAV_BY_ROLE = {
  superadmin: [
    { to: '/superadmin', labelKey: 'dashboard', icon: Activity, end: true },
    { to: '/superadmin/providers', labelKey: 'providers', icon: UserCheck },
    { to: '/superadmin/farmers', labelKey: 'farmers', icon: Users },
    { to: '/superadmin/animals', labelKey: 'animals', icon: PawPrint },
    { to: '/superadmin/bookings', labelKey: 'bookings', icon: CalendarClock },
    { to: '/superadmin/services', labelKey: 'aiServices', icon: ClipboardList },
    { to: '/superadmin/map', labelKey: 'liveMap', icon: MapPin },
    { to: '/superadmin/reports', labelKey: 'reports', icon: FileBarChart2 },
    { to: '/superadmin/treatment-reports', labelKey: 'treatmentReports', icon: ClipboardList },
    { to: '/superadmin/wards', labelKey: 'wards', icon: Building2 },
    { to: '/superadmin/audit-logs', labelKey: 'auditLogs', icon: ShieldCheck },
    { to: '/superadmin/settings', labelKey: 'settings', icon: Settings },
  ],
  admin: [
    { to: '/provider', labelKey: 'dashboard', icon: Activity, end: true },
    { to: '/provider/location', labelKey: 'myLocation', icon: MapPin },
    { to: '/provider/bookings', labelKey: 'bookings', icon: CalendarClock },
    { to: '/provider/record-service', labelKey: 'logService', icon: ClipboardList },
    { to: '/provider/treatment', labelKey: 'treatmentRecords', icon: PawPrint },
    { to: '/provider/history', labelKey: 'serviceHistory', icon: FileBarChart2 },
    { to: '/provider/reports', labelKey: 'reports', icon: FileBarChart2 },
    { to: '/provider/treatment-reports', labelKey: 'treatmentReports', icon: ClipboardList },
    { to: '/provider/profile', labelKey: 'profile', icon: UserCheck },
  ],
  farmer: [
    { to: '/farmer', labelKey: 'dashboard', icon: Activity, end: true },
    { to: '/farmer/find-providers', labelKey: 'findProviders', icon: MapPin },
    { to: '/farmer/animals', labelKey: 'myAnimals', icon: PawPrint },
    { to: '/farmer/bookings', labelKey: 'myBookings', icon: CalendarClock },
    { to: '/farmer/history', labelKey: 'myServices', icon: ClipboardList },
    { to: '/farmer/profile', labelKey: 'profile', icon: Users },
  ],
};

const ROLE_LABELS = {
  superadmin: 'Super Admin',
  admin: 'AI Service Provider',
  farmer: 'Livestock Farmer',
};

export default function DashboardLayout({ title, breadcrumb, action = null, children }) {
  const { user, logout } = useAuth();
  const { t, tText } = useI18n();
  const { latestToast, dismissToast } = useSocket();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = NAV_BY_ROLE[user?.role] || [];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen min-w-0 bg-slate-50 flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[260px] bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <img
              src={phidimMunicipalityLogo}
              alt={tText('Phidim Municipality Crest')}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded object-contain bg-white border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate font-display">
                {t('appName')}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{tText('Livestock AI Portal')}</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
            aria-label={tText('Close navigation')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-green-50 text-green-800'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{t(item.labelKey)}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 bg-slate-50/60">
          <p className="text-xs font-semibold text-slate-900 truncate">{user?.name}</p>
          <p className="text-[11px] text-slate-500 truncate mt-0.5">
            {tText(ROLE_LABELS[user?.role] || user?.role || '')}
            {user?.wardNumber ? ` · ${tText('Ward ')}${user.wardNumber}` : ''}
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t('logout')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="min-h-16 py-2 bg-white border-b border-slate-200 px-3 sm:px-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sticky top-0 z-20">
          <div className="flex flex-1 items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-md border border-slate-200 text-slate-600 hover:text-slate-900"
              aria-label={tText('Open menu')}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              {breadcrumb && (
                <p className="text-[11px] text-slate-500 truncate">{tText(breadcrumb)}</p>
              )}
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {tText(title)}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <LocalizedContent>{action}</LocalizedContent>
            <PwaInstallButton />
            <OfflineQueueStatus />
            <LanguageToggle />
            <NotificationBell />
          </div>
        </header>

        <main className="flex-1 min-w-0 p-3 sm:p-6 max-w-[1440px] w-full mx-auto">
          <LocalizedContent>{children}</LocalizedContent>
        </main>
      </div>

      {/* Real-time Socket.IO Toast */}
      {latestToast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-white border border-green-200 shadow-lg rounded-lg p-4 flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-green-800">{tText(latestToast.title)}</p>
            <p className="text-xs text-slate-600 mt-1">{tText(latestToast.message)}</p>
          </div>
          <button
            type="button"
            onClick={dismissToast}
            className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
            aria-label={tText('Dismiss notification')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
