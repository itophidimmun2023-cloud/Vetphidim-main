import { CalendarClock, CheckCircle2, MapPin, PawPrint, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatCard from '../../components/StatCard.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { formatDate, STATUS_TEXT_STYLES } from '../../utils/formatters.js';

export default function FarmerDashboard() {
  const { lastBookingEvent } = useSocket();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/dashboard/farmer');
      setData(res.data);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, lastBookingEvent]);

  const summary = data?.summary || {};

  return (
    <DashboardLayout
      title="Farmer Portal"
      breadcrumb="Phidim Municipality / Livestock Farmer"
      action={
        <Link
          to="/farmer/find-providers"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-green-700 hover:bg-green-800 rounded-md whitespace-nowrap"
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>Book AI Service</span>
        </Link>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="My Registered Animals"
          value={loading ? '—' : summary.totalAnimals}
          subtitle="Cows, Buffaloes, Goats"
          icon={PawPrint}
          tone="green"
        />
        <StatCard
          title="Pending Bookings"
          value={loading ? '—' : summary.pendingBookings}
          subtitle="Awaiting technician confirmation"
          icon={CalendarClock}
          tone="amber"
        />
        <StatCard
          title="Active Bookings"
          value={loading ? '—' : summary.activeBookings}
          subtitle="Scheduled / In Progress"
          icon={MapPin}
          tone="sky"
        />
        <StatCard
          title="Completed AI Services"
          value={loading ? '—' : summary.completedServices}
          subtitle="Total service records"
          icon={CheckCircle2}
          tone="green"
        />
      </div>

      {/* Quick Action Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Link
          to="/farmer/find-providers"
          className="bg-white border border-slate-200 hover:border-green-600 rounded-lg p-5 flex items-center justify-between transition-colors"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Find Nearby AI Technicians</h2>
            <p className="text-xs text-slate-500 mt-1">
              Open the GPS map to view available technicians, call directly, or book an AI service.
            </p>
          </div>
          <MapPin className="w-6 h-6 text-green-700 shrink-0" />
        </Link>

        <Link
          to="/farmer/animals"
          className="bg-white border border-slate-200 hover:border-green-600 rounded-lg p-5 flex items-center justify-between transition-colors"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Register Domestic Animals</h2>
            <p className="text-xs text-slate-500 mt-1">
              Add your cows, buffaloes, or goats with tag numbers before booking a technician.
            </p>
          </div>
          <Plus className="w-6 h-6 text-green-700 shrink-0" />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recent Booking Requests</h3>
            <Link to="/farmer/bookings" className="text-xs font-medium text-green-700 hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-slate-200">
            {!data?.recentBookings?.length ? (
              <p className="p-6 text-xs text-slate-500 text-center">No bookings yet.</p>
            ) : (
              data.recentBookings.map((b) => (
                <div key={b._id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {b.providerId?.fullName || 'Technician'}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {b.animalId?.animalType} ({b.animalId?.tagNumber}) · {formatDate(b.preferredDate)} {b.preferredTime}
                    </p>
                  </div>
                  <span className={`text-xs shrink-0 ${STATUS_TEXT_STYLES[b.status]}`}>{b.status}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Previous AI Services</h3>
            <Link to="/farmer/history" className="text-xs font-medium text-green-700 hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-slate-200">
            {!data?.recentServices?.length ? (
              <p className="p-6 text-xs text-slate-500 text-center">No completed AI services recorded yet.</p>
            ) : (
              data.recentServices.map((s) => (
                <div key={s._id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {s.animalType} ({s.animalTagNumber}) · {s.semenBreed}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Provider: {s.providerName}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-mono-tabular text-slate-700">{s.serviceId}</p>
                    <p className="text-[11px] text-slate-500 font-mono-tabular">{formatDate(s.serviceDate)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
