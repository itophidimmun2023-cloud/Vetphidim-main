import {
  Activity,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  PawPrint,
  UserCheck,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import StatCard from '../../components/StatCard.jsx';
import { useI18n } from '../../context/I18nContext.jsx';
import api from '../../services/api.js';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import { formatDate, STATUS_TEXT_STYLES } from '../../utils/formatters.js';
import { toNepaliDigits } from '../../utils/nepaliDate.js';

const PIE_COLORS = ['#15803d', '#0369a1', '#b45309', '#64748b'];

export default function SuperAdminDashboard() {
  const { lang, tText } = useI18n();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await api.get('/dashboard/superadmin');
        setData(res.data);
      } catch (err) {
        setError(err.friendlyMessage || 'Failed to load dashboard statistics.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const summary = data?.summary || {};
  const charts = data?.charts || {};
  const recent = data?.recentActivities || [];
  const nepaliMonths = {
    Jan: 'जनवरी',
    Feb: 'फेब्रुअरी',
    Mar: 'मार्च',
    Apr: 'अप्रिल',
    May: 'मे',
    Jun: 'जुन',
    Jul: 'जुलाई',
    Aug: 'अगस्ट',
    Sep: 'सेप्टेम्बर',
    Oct: 'अक्टोबर',
    Nov: 'नोभेम्बर',
    Dec: 'डिसेम्बर',
  };
  const monthlyTrend = (charts.monthlyTrend || []).map((entry) => {
    if (lang !== 'ne') return entry;
    const [month, year] = entry.month.split(' ');
    return {
      ...entry,
      month: `${nepaliMonths[month] || month} ${toNepaliDigits(year || '')}`,
    };
  });
  const wardDistribution = (charts.wardDistribution || []).map((entry) =>
    lang === 'ne'
      ? { ...entry, ward: `वडा नं. ${toNepaliDigits(entry.wardNumber)}` }
      : entry,
  );
  const animalStats = (charts.animalStats || []).map((entry) => ({
    ...entry,
    localizedAnimalType: tText(entry.animalType),
  }));
  const formatChartCount = (value) =>
    lang === 'ne' ? new Intl.NumberFormat('ne-NP').format(value) : value;

  return (
    <DashboardLayout
      title="Municipality Overview"
      breadcrumb="Phidim Municipality / Super Admin Dashboard"
    >
      {error && (
        <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* 8 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="Total Farmers"
          value={loading ? '—' : summary.totalFarmers}
          subtitle="Registered livestock households"
          icon={Users}
          tone="green"
        />
        <StatCard
          title="Total AI Service Providers"
          value={loading ? '—' : summary.totalProviders}
          subtitle="Authorized technicians"
          icon={UserCheck}
          tone="sky"
        />
        <StatCard
          title="Active Providers"
          value={loading ? '—' : summary.activeProviders}
          subtitle="Currently available for dispatch"
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          title="Total Registered Animals"
          value={loading ? '—' : summary.totalAnimals}
          subtitle="Cows, Buffaloes, Goats"
          icon={PawPrint}
        />
        <StatCard
          title="Total AI Services"
          value={loading ? '—' : summary.totalServices}
          subtitle="Cumulative completed records"
          icon={ClipboardList}
          tone="green"
        />
        <StatCard
          title="Today's AI Services"
          value={loading ? '—' : summary.todayServices}
          subtitle="Logged today"
          icon={Activity}
          tone="sky"
        />
        <StatCard
          title="Monthly AI Services"
          value={loading ? '—' : summary.monthlyServices}
          subtitle="Current calendar month"
          icon={CalendarDays}
        />
        <StatCard
          title="Pending Bookings"
          value={loading ? '—' : summary.pendingBookings}
          subtitle="Awaiting technician response"
          icon={CalendarClock}
          tone="amber"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-slate-900">Monthly AI Service Trends</h2>
          <p className="text-xs text-slate-500 mt-0.5">Last 6 months of completed services</p>
          <div className="h-64 mt-4">
            {charts.monthlyTrend?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="services" name={tText('Service count')} stroke="#15803d" fill="#dcfce7" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                {tText('No monthly service data recorded yet.')}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-slate-900">Ward-wise Service Distribution</h2>
          <p className="text-xs text-slate-500 mt-0.5">AI services across Phidim Wards 1–14</p>
          <div className="h-64 mt-4">
            {charts.wardDistribution?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={wardDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="ward" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="services" name={tText('Service count')} fill="#15803d" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                {tText('No ward-wise service records yet.')}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-slate-900">Animal-wise Insemination Statistics</h2>
          <p className="text-xs text-slate-500 mt-0.5">Breakdown by livestock species</p>
          <div className="h-64 mt-4">
            {charts.animalStats?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={animalStats}
                    dataKey="count"
                    nameKey="localizedAnimalType"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label={({ localizedAnimalType, count }) =>
                      `${localizedAnimalType} (${formatChartCount(count)})`
                    }
                  >
                    {animalStats.map((entry, index) => (
                      <Cell key={entry.animalType} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                {tText('No animal-wise insemination records yet.')}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-slate-900">Provider-wise Performance</h2>
          <p className="text-xs text-slate-500 mt-0.5">Total completed services per technician</p>
          <div className="h-64 mt-4">
            {charts.providerPerformance?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.providerPerformance} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis dataKey="providerName" type="category" width={120} tick={{ fontSize: 11, fill: '#334155' }} />
                  <Tooltip />
                  <Bar dataKey="services" name={tText('Service count')} fill="#0369a1" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                {tText('No provider service history yet.')}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Daily Service Stats */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 mb-6">
        <h2 className="text-sm font-semibold text-slate-900">Daily Service Statistics (Last 14 Days)</h2>
        <div className="h-56 mt-4">
          {charts.dailyStats?.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.dailyStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Line type="monotone" dataKey="services" name={tText('Service count')} stroke="#15803d" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              {tText('No daily service activity recorded in the last 14 days.')}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activities Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Recent AI Service Activities</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Service ID</th>
                <th className="py-3 px-4">Farmer Name</th>
                <th className="py-3 px-4">Provider Name</th>
                <th className="py-3 px-4">Animal Type</th>
                <th className="py-3 px-4">Ward</th>
                <th className="py-3 px-4">Service Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {recent.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                    {tText('No AI service activities recorded yet.')}
                  </td>
                </tr>
              ) : (
                recent.map((row) => (
                  <tr key={row._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600">
                      {formatDate(row.serviceDate)}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-slate-900">
                      {row.serviceId}
                    </td>
                    <td className="py-3 px-4 text-slate-900 font-medium">{row.farmerName}</td>
                    <td className="py-3 px-4 text-slate-700">{row.providerName}</td>
                    <td className="py-3 px-4 text-slate-700">                    {tText(row.animalType)}</td>
                    <td className="py-3 px-4 tabular-nums text-slate-700">{tText('Ward ')}{row.farmerWard}</td>
                    <td className={`py-3 px-4 text-xs ${STATUS_TEXT_STYLES[row.status] || 'text-slate-700'}`}>
                      {tText(row.status)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
