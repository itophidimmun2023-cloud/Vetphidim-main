import { Edit2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import DataTable from '../../components/DataTable.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { formatCurrency, formatDate, STATUS_TEXT_STYLES } from '../../utils/formatters.js';

export default function ProviderHistoryPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/ai-services?limit=100');
      setRecords(res.data.data || []);
    } catch {
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    try {
      setSaving(true);
      await api.put(`/ai-services/${editing._id}`, {
        semenBreed: editing.semenBreed,
        semenBatchNumber: editing.semenBatchNumber,
        serviceLocation: editing.serviceLocation,
        serviceCharge: Number(editing.serviceCharge) || 0,
        remarks: editing.remarks,
        status: editing.status,
      });
      setEditing(null);
      await loadRecords();
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'serviceId', label: 'Service ID', mono: true },
    { key: 'serviceDate', label: 'Date', mono: true, render: (r) => formatDate(r.serviceDate) },
    { key: 'farmerName', label: 'Farmer', render: (r) => <span className="font-medium text-slate-900">{r.farmerName}</span> },
    { key: 'farmerWard', label: 'Ward', render: (r) => `Ward ${r.farmerWard}` },
    { key: 'animalType', label: 'Animal', render: (r) => `${r.animalType} (${r.animalTagNumber})` },
    { key: 'animalAgeLactation', label: 'Age / Lactation', render: (r) => r.animalAgeLactation || '—' },
    { key: 'probableRepeatDate', label: 'Probable Repeat', render: (r) => formatDate(r.probableRepeatDate) },
    { key: 'calvingDate', label: 'Calving Date', render: (r) => formatDate(r.calvingDate) },
    { key: 'semenBreed', label: 'Semen Breed' },
    { key: 'serviceCharge', label: 'Charge', align: 'right', mono: true, render: (r) => formatCurrency(r.serviceCharge) },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <span className={`text-xs ${STATUS_TEXT_STYLES[r.status]}`}>{r.status}</span>,
    },
    {
      key: 'actions',
      label: 'Edit',
      sortable: false,
      render: (r) => (
        <button
          type="button"
          onClick={() => setEditing({ ...r })}
          className="p-1.5 border border-slate-200 rounded text-slate-600 hover:text-slate-900 cursor-pointer"
          title="Edit Service Record"
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="My AI Service History"
      breadcrumb="AI Service Provider / Service Records"
    >
      <DataTable
        columns={columns}
        data={records}
        loading={loading}
        searchPlaceholder="Search Service ID, farmer, animal tag..."
        emptyTitle="No Service History Yet"
        emptyMessage="AI service records you submit will appear here."
      />

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900 font-mono-tabular">
                Edit {editing.serviceId}
              </h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Semen Breed</label>
                <input
                  type="text"
                  required
                  value={editing.semenBreed}
                  onChange={(e) => setEditing({ ...editing, semenBreed: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Batch Number</label>
                <input
                  type="text"
                  value={editing.semenBatchNumber || ''}
                  onChange={(e) => setEditing({ ...editing, semenBatchNumber: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                <input
                  type="text"
                  required
                  value={editing.serviceLocation}
                  onChange={(e) => setEditing({ ...editing, serviceLocation: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Charge (NPR)</label>
                  <input
                    type="number"
                    min={0}
                    value={editing.serviceCharge || 0}
                    onChange={(e) => setEditing({ ...editing, serviceCharge: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={editing.status}
                    onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Completed">Completed</option>
                    <option value="Follow-up Required">Follow-up Required</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Remarks</label>
                <textarea
                  rows={2}
                  value={editing.remarks || ''}
                  onChange={(e) => setEditing({ ...editing, remarks: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="pt-3 flex justify-end gap-2 border-t border-slate-200">
                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-md cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-green-700 rounded-md hover:bg-green-800 cursor-pointer">
                  {saving ? 'Updating...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
