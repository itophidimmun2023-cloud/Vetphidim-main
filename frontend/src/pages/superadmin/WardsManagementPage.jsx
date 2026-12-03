import { Edit2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import DataTable from '../../components/DataTable.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';

export default function WardsManagementPage() {
  const [wards, setWards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadWards = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/wards');
      setWards(res.data.data || []);
    } catch {
      setWards([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWards();
  }, [loadWards]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    try {
      setSaving(true);
      await api.put(`/wards/${editing._id}`, {
        wardName: editing.wardName,
        officeLocation: editing.officeLocation,
        contactPerson: editing.contactPerson,
        contactPhone: editing.contactPhone,
        totalHouseholds: Number(editing.totalHouseholds) || 0,
        livestockNote: editing.livestockNote,
      });
      setEditing(null);
      await loadWards();
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'wardNumber', label: 'Ward No.', mono: true, render: (r) => `Ward ${r.wardNumber}` },
    { key: 'wardName', label: 'Ward Name', render: (r) => <span className="font-medium text-slate-900">{r.wardName}</span> },
    { key: 'officeLocation', label: 'Office Location' },
    { key: 'contactPerson', label: 'Focal Person', render: (r) => r.contactPerson || '—' },
    { key: 'contactPhone', label: 'Phone', mono: true, render: (r) => r.contactPhone || '—' },
    { key: 'totalHouseholds', label: 'Households', align: 'right', mono: true },
    {
      key: 'actions',
      label: 'Edit',
      sortable: false,
      render: (r) => (
        <button
          type="button"
          onClick={() => setEditing({ ...r })}
          className="p-1.5 border border-slate-200 rounded text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="Phidim Municipality Wards"
      breadcrumb="Super Admin / Ward Information"
    >
      <DataTable
        columns={columns}
        data={wards}
        loading={loading}
        pageSize={14}
        searchPlaceholder="Search ward name or office..."
        emptyTitle="No Wards Found"
        emptyMessage="Phidim Municipality wards will initialize automatically once database is connected."
      />

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Edit Ward {editing.wardNumber}</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Ward Name</label>
                <input
                  type="text"
                  required
                  value={editing.wardName}
                  onChange={(e) => setEditing({ ...editing, wardName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Office Location</label>
                <input
                  type="text"
                  value={editing.officeLocation || ''}
                  onChange={(e) => setEditing({ ...editing, officeLocation: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Focal Person</label>
                  <input
                    type="text"
                    value={editing.contactPerson || ''}
                    onChange={(e) => setEditing({ ...editing, contactPerson: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={editing.contactPhone || ''}
                    onChange={(e) => setEditing({ ...editing, contactPhone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Livestock Households</label>
                <input
                  type="number"
                  min={0}
                  value={editing.totalHouseholds || 0}
                  onChange={(e) => setEditing({ ...editing, totalHouseholds: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="pt-3 flex justify-end gap-2 border-t border-slate-200">
                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-md cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-green-700 rounded-md hover:bg-green-800 cursor-pointer">
                  {saving ? 'Saving...' : 'Save Ward'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
