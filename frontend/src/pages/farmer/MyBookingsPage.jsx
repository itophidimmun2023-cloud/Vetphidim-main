import { Phone, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import DataTable from '../../components/DataTable.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { formatDate, STATUS_TEXT_STYLES } from '../../utils/formatters.js';

export default function MyBookingsPage() {
  const { lastBookingEvent } = useSocket();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/bookings?limit=100');
      setBookings(res.data.data || []);
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings, lastBookingEvent]);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    try {
      setCancelling(true);
      await api.put(`/bookings/${cancelTarget._id}/status`, {
        status: 'Cancelled',
        note: 'Cancelled by farmer',
      });
      setCancelTarget(null);
      await loadBookings();
    } finally {
      setCancelling(false);
    }
  };

  const columns = [
    { key: 'bookingCode', label: 'Booking ID', mono: true },
    {
      key: 'provider',
      label: 'AI Service Provider',
      accessor: (r) => r.providerId?.fullName || '',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.providerId?.fullName}</p>
          {r.providerId?.mobileNumber && (
            <a
              href={`tel:${r.providerId.mobileNumber}`}
              className="inline-flex items-center gap-1 text-xs text-green-700 hover:underline mt-0.5"
            >
              <Phone className="w-3 h-3" />
              <span>{r.providerId.mobileNumber}</span>
            </a>
          )}
        </div>
      ),
    },
    {
      key: 'animal',
      label: 'Animal',
      accessor: (r) => r.animalId?.animalType || '',
      render: (r) => `${r.animalId?.animalType || ''} (${r.animalId?.tagNumber || '—'})`,
    },
    {
      key: 'preferredDate',
      label: 'Scheduled Date',
      mono: true,
      render: (r) => `${formatDate(r.preferredDate)} ${r.preferredTime}`,
    },
    { key: 'serviceLocation', label: 'Location' },
    {
      key: 'status',
      label: 'Status',
      render: (r) => (
        <div>
          <span className={`text-xs ${STATUS_TEXT_STYLES[r.status]}`}>{r.status}</span>
          {r.rejectionReason && (
            <p className="text-[11px] text-red-600 mt-0.5">{r.rejectionReason}</p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Action',
      sortable: false,
      render: (r) =>
        r.status === 'Pending' ? (
          <button
            type="button"
            onClick={() => setCancelTarget(r)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded hover:bg-red-50 cursor-pointer"
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>Cancel</span>
          </button>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
  ];

  return (
    <DashboardLayout
      title="My Booking Requests"
      breadcrumb="Farmer Portal / Bookings"
    >
      <DataTable
        columns={columns}
        data={bookings}
        loading={loading}
        searchPlaceholder="Search booking code, provider, animal..."
        emptyTitle="No Bookings Found"
        emptyMessage="Use Find AI Providers to schedule an artificial insemination technician."
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Booking Request"
        message={`Are you sure you want to cancel booking ${cancelTarget?.bookingCode}?`}
        confirmLabel="Cancel Booking"
        loading={cancelling}
        onConfirm={handleCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </DashboardLayout>
  );
}
