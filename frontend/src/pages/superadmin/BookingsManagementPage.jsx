import { useCallback, useEffect, useState } from 'react';
import DataTable from '../../components/DataTable.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { formatDate, PHIDIM_WARD_OPTIONS, STATUS_TEXT_STYLES } from '../../utils/formatters.js';

export default function BookingsManagementPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [wardFilter, setWardFilter] = useState('');

  const loadBookings = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ limit: '100' });
      if (statusFilter) params.set('status', statusFilter);
      if (wardFilter) params.set('wardNumber', wardFilter);
      const res = await api.get(`/bookings?${params.toString()}`);
      setBookings(res.data.data || []);
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, wardFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const columns = [
    { key: 'bookingCode', label: 'Booking ID', mono: true },
    {
      key: 'farmer',
      label: 'Farmer',
      accessor: (r) => r.farmerId?.fullName || '',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.farmerId?.fullName || '—'}</p>
          <p className="text-xs text-slate-500">Ward {r.wardNumber} · {r.farmerId?.mobileNumber || ''}</p>
        </div>
      ),
    },
    {
      key: 'provider',
      label: 'Provider',
      accessor: (r) => r.providerId?.fullName || '',
      render: (r) => r.providerId?.fullName || '—',
    },
    {
      key: 'animal',
      label: 'Animal',
      accessor: (r) => r.animalId?.animalType || '',
      render: (r) => `${r.animalId?.animalType || ''} (${r.animalId?.tagNumber || '—'})`,
    },
    {
      key: 'preferredDate',
      label: 'Preferred Slot',
      mono: true,
      render: (r) => `${formatDate(r.preferredDate)} ${r.preferredTime}`,
    },
    { key: 'serviceLocation', label: 'Location' },
    {
      key: 'status',
      label: 'Status',
      render: (r) => (
        <span className={`text-xs ${STATUS_TEXT_STYLES[r.status] || 'text-slate-700'}`}>
          {r.status}
        </span>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="Booking Requests"
      breadcrumb="Super Admin / Municipal Booking Monitor"
      action={
        <div className="flex items-center gap-2">
          <select
            value={wardFilter}
            onChange={(e) => setWardFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="">All Wards</option>
            {PHIDIM_WARD_OPTIONS.map((w) => (
              <option key={w} value={w}>Ward {w}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Accepted">Accepted</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Rejected">Rejected</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      }
    >
      <DataTable
        columns={columns}
        data={bookings}
        loading={loading}
        searchPlaceholder="Search booking code, farmer, provider..."
        emptyTitle="No Bookings Found"
        emptyMessage="Farmer booking requests across Phidim Municipality will appear here."
      />
    </DashboardLayout>
  );
}
