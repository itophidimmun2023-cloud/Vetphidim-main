import { Check, ClipboardPlus, Phone, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DataTable from '../../components/DataTable.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { formatDate, STATUS_TEXT_STYLES } from '../../utils/formatters.js';

export default function ProviderBookingsPage() {
  const { lastBookingEvent } = useSocket();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [updating, setUpdating] = useState(false);

  const loadBookings = useCallback(async () => {
    try {
      setLoading(true);
      const q = statusFilter ? `?status=${statusFilter}&limit=100` : '?limit=100';
      const res = await api.get(`/bookings${q}`);
      setBookings(res.data.data || []);
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings, lastBookingEvent]);

  const updateStatus = async (bookingId, status, note = '') => {
    try {
      setUpdating(true);
      await api.put(`/bookings/${bookingId}/status`, { status, note });
      setRejectModal(null);
      setRejectReason('');
      await loadBookings();
    } finally {
      setUpdating(false);
    }
  };

  const columns = [
    { key: 'bookingCode', label: 'Booking ID', mono: true },
    {
      key: 'farmer',
      label: 'Farmer & Contact',
      accessor: (r) => r.farmerId?.fullName || '',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.farmerId?.fullName}</p>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
            <span>Ward {r.wardNumber}</span>
            <span aria-hidden="true">·</span>
            <a href={`tel:${r.farmerId?.mobileNumber}`} className="inline-flex items-center gap-1 text-green-700 font-medium hover:underline">
              <Phone className="w-3 h-3" />
              <span>{r.farmerId?.mobileNumber}</span>
            </a>
          </div>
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
      label: 'Requested Slot',
      mono: true,
      render: (r) => `${formatDate(r.preferredDate)} ${r.preferredTime}`,
    },
    { key: 'serviceLocation', label: 'Location' },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <span className={`text-xs ${STATUS_TEXT_STYLES[r.status]}`}>{r.status}</span>,
    },
    {
      key: 'actions',
      label: 'Workflow Actions',
      sortable: false,
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {r.status === 'Pending' && (
            <>
              <button
                type="button"
                disabled={updating}
                onClick={() => updateStatus(r._id, 'Accepted')}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-green-700 hover:bg-green-800 rounded cursor-pointer"
              >
                <Check className="w-3 h-3" />
                <span>Accept</span>
              </button>
              <button
                type="button"
                disabled={updating}
                onClick={() => setRejectModal(r)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-white border border-red-300 hover:bg-red-50 rounded cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>Reject</span>
              </button>
            </>
          )}
          {r.status === 'Accepted' && (
            <button
              type="button"
              disabled={updating}
              onClick={() => updateStatus(r._id, 'In Progress')}
              className="px-2.5 py-1 text-xs font-medium text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded cursor-pointer"
            >
              Start Service
            </button>
          )}
          {['Accepted', 'In Progress'].includes(r.status) && (
            <button
              type="button"
              onClick={() =>
                navigate('/provider/record-service', {
                  state: {
                    bookingId: r._id,
                    farmerId: r.farmerId?._id,
                    animalId: r.animalId?._id,
                    serviceLocation: r.serviceLocation,
                  },
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer"
            >
              <ClipboardPlus className="w-3 h-3" />
              <span>Log AI Service</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="Farmer Booking Requests"
      breadcrumb="AI Service Provider / Booking Queue"
      action={
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
        >
          <option value="">All Bookings</option>
          <option value="Pending">Pending</option>
          <option value="Accepted">Accepted</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
          <option value="Rejected">Rejected</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      }
    >
      <DataTable
        columns={columns}
        data={bookings}
        loading={loading}
        searchPlaceholder="Search farmer name, booking code, location..."
        emptyTitle="No Booking Requests"
        emptyMessage="Incoming farmer booking requests assigned to you will appear here in real time."
      />

      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6">
            <h3 className="text-base font-semibold text-slate-900">Decline Booking Request</h3>
            <p className="text-xs text-slate-500 mt-1">
              Provide a brief reason for {rejectModal.farmerId?.fullName}.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Currently assigned to Ward 7 emergency call."
              className="mt-3 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="px-4 py-2 text-xs border border-slate-300 rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updating}
                onClick={() => updateStatus(rejectModal._id, 'Rejected', rejectReason)}
                className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
              >
                {updating ? 'Submitting...' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
