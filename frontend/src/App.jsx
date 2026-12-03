import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { I18nProvider } from './context/I18nContext.jsx';
import { OfflineServiceQueueProvider } from './context/OfflineServiceQueueContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';

import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';
import PublicLiveMapPage from './pages/PublicLiveMapPage.jsx';
import SetupGuidePage from './pages/SetupGuidePage.jsx';

import AnimalsManagementPage from './pages/superadmin/AnimalsManagementPage.jsx';
import AuditLogsPage from './pages/superadmin/AuditLogsPage.jsx';
import BookingsManagementPage from './pages/superadmin/BookingsManagementPage.jsx';
import FarmersManagementPage from './pages/superadmin/FarmersManagementPage.jsx';
import LiveMapMonitorPage from './pages/superadmin/LiveMapMonitorPage.jsx';
import ProvidersManagementPage from './pages/superadmin/ProvidersManagementPage.jsx';
import ReportsPage from './pages/superadmin/ReportsPage.jsx';
import ServicesManagementPage from './pages/superadmin/ServicesManagementPage.jsx';
import SettingsPage from './pages/superadmin/SettingsPage.jsx';
import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard.jsx';
import WardsManagementPage from './pages/superadmin/WardsManagementPage.jsx';

import ProviderBookingsPage from './pages/admin/ProviderBookingsPage.jsx';
import ProviderDashboard from './pages/admin/ProviderDashboard.jsx';
import ProviderHistoryPage from './pages/admin/ProviderHistoryPage.jsx';
import ProviderLocationPage from './pages/admin/ProviderLocationPage.jsx';
import ProviderProfilePage from './pages/admin/ProviderProfilePage.jsx';
import ProviderServiceFormPage from './pages/admin/ProviderServiceFormPage.jsx';
import ProviderTreatmentFormPage from './pages/admin/ProviderTreatmentFormPage.jsx';
import TreatmentReportsPage from './pages/shared/TreatmentReportsPage.jsx';

import FarmerDashboard from './pages/farmer/FarmerDashboard.jsx';
import FarmerProfilePage from './pages/farmer/FarmerProfilePage.jsx';
import FindProvidersPage from './pages/farmer/FindProvidersPage.jsx';
import MyAnimalsPage from './pages/farmer/MyAnimalsPage.jsx';
import MyBookingsPage from './pages/farmer/MyBookingsPage.jsx';
import MyServiceHistoryPage from './pages/farmer/MyServiceHistoryPage.jsx';

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <OfflineServiceQueueProvider>
          <SocketProvider>
            <BrowserRouter>
              <Routes>
              <Route path="/" element={<PublicLiveMapPage />} />
              <Route path="/map" element={<PublicLiveMapPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/setup-guide" element={<SetupGuidePage />} />

              {/* Super Admin Routes */}
              <Route
                path="/superadmin"
                element={
                  <ProtectedRoute allowedRoles={['superadmin']}>
                    <SuperAdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/superadmin/providers"
                element={
                  <ProtectedRoute allowedRoles={['superadmin']}>
                    <ProvidersManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/superadmin/farmers"
                element={
                  <ProtectedRoute allowedRoles={['superadmin']}>
                    <FarmersManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/superadmin/animals"
                element={
                  <ProtectedRoute allowedRoles={['superadmin']}>
                    <AnimalsManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/superadmin/bookings"
                element={
                  <ProtectedRoute allowedRoles={['superadmin']}>
                    <BookingsManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/superadmin/services"
                element={
                  <ProtectedRoute allowedRoles={['superadmin']}>
                    <ServicesManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/superadmin/map"
                element={
                  <ProtectedRoute allowedRoles={['superadmin']}>
                    <LiveMapMonitorPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/superadmin/reports"
                element={
                  <ProtectedRoute allowedRoles={['superadmin']}>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/superadmin/treatment-reports"
                element={
                  <ProtectedRoute allowedRoles={['superadmin']}>
                    <TreatmentReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/superadmin/wards"
                element={
                  <ProtectedRoute allowedRoles={['superadmin']}>
                    <WardsManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/superadmin/audit-logs"
                element={
                  <ProtectedRoute allowedRoles={['superadmin']}>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/superadmin/settings"
                element={
                  <ProtectedRoute allowedRoles={['superadmin']}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* AI Service Provider (Admin) Routes */}
              <Route
                path="/provider"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <ProviderDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/provider/location"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <ProviderLocationPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/provider/bookings"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <ProviderBookingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/provider/record-service"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <ProviderServiceFormPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/provider/treatment"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <ProviderTreatmentFormPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/provider/reports"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/provider/treatment-reports"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <TreatmentReportsPage providerMode />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/provider/history"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <ProviderHistoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/provider/profile"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <ProviderProfilePage />
                  </ProtectedRoute>
                }
              />

              {/* Farmer Routes */}
              <Route
                path="/farmer"
                element={
                  <ProtectedRoute allowedRoles={['farmer']}>
                    <FarmerDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/farmer/find-providers"
                element={
                  <ProtectedRoute allowedRoles={['farmer']}>
                    <FindProvidersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/farmer/animals"
                element={
                  <ProtectedRoute allowedRoles={['farmer']}>
                    <MyAnimalsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/farmer/bookings"
                element={
                  <ProtectedRoute allowedRoles={['farmer']}>
                    <MyBookingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/farmer/history"
                element={
                  <ProtectedRoute allowedRoles={['farmer']}>
                    <MyServiceHistoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/farmer/profile"
                element={
                  <ProtectedRoute allowedRoles={['farmer']}>
                    <FarmerProfilePage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </SocketProvider>
        </OfflineServiceQueueProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
