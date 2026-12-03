import { Edit2, Eye, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import DataTable from '../../components/DataTable.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { PHIDIM_WARD_OPTIONS } from '../../utils/formatters.js';

const EMPTY_FORM = {
  fullName: '',
  mobileNumber: '',
  email: '',
  password: '',
  wardNumber: '1',
  villageTole: '',
  address: '',
};

export default function FarmersManagementPage() {
  const [farmers, setFarmers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [detailData, setDetailData] = useState(null);

  const loadFarmers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/farmers?limit=100');
      setFarmers(res.data.data || []);
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to load farmers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFarmers();
  }, [loadFarmers]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (f) => {
    setEditing(f);
    setForm({
      fullName: f.fullName || '',
      mobileNumber: f.mobileNumber || '',
      email: f.email || '',
      password: '',
      wardNumber: String(f.wardNumber || 1),
      villageTole: f.villageTole || '',
      address: f.address || '',
    });
    setError('');
    setModalOpen(true);
  };

  const openDetail = async (f) => {
    try {
      const res = await api.get(`/farmers/${f._id}`);
      setDetailData(res.data);
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to load farmer details.');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      setSaving(true);
      if (editing) {
        await api.put(`/farmers/${editing._id}`, {
          fullName: form.fullName,
          mobileNumber: form.mobileNumber,
          wardNumber: Number(form.wardNumber),
          villageTole: form.villageTole,
          address: form.address,
        });
      } else {
        await api.post('/farmers', {
          ...form,
          wardNumber: Number(form.wardNumber),
        });
      }
      setModalOpen(false);
      await loadFarmers();
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to save farmer.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      setSaving(true);
      await api.delete(`/farmers/${confirmDelete._id}`);
      setConfirmDelete(null);
      await loadFarmers();
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to delete farmer.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'fullName', label: 'Farmer Name', render: (r) => <span className="font-medium text-slate-900">{r.fullName}</span> },
    { key: 'mobileNumber', label: 'Mobile', mono: true },
    { key: 'email', label: 'Email' },
    { key: 'wardNumber', label: 'Ward', render: (r) => `Ward ${r.wardNumber}` },
    { key: 'villageTole', label: 'Village / Tole' },
    {
      key: 'isActive',
      label: 'Status',
      render: (r) => (
        <span className={`text-xs font-medium ${r.isActive ? 'text-green-700' : 'text-red-700'}`}>
          {r.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (r) => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openDetail(r)}
            className="p-1.5 text-slate-600 hover:text-green-700 border border-slate-200 rounded cursor-pointer"
            title="View Animals & Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded cursor-pointer"
            title="Edit Farmer"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(r)}
            className="p-1.5 text-red-600 hover:text-red-800 border border-red-200 rounded cursor-pointer"
            title="Delete Farmer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="Registered Farmers"
      breadcrumb="Super Admin / Farmer Management"
      action={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Farmer</span>
        </button>
      }
    >
      {error && (
        <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
          {error}
        </div>
      )}

      <DataTable
        columns={columns}
        data={farmers}
        loading={loading}
        searchPlaceholder="Search farmer name, mobile, village..."
        emptyTitle="No Farmers Registered"
        emptyMessage="Farmers can self-register or be added by the municipality administrator."
      />

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? 'Edit Farmer Account' : 'Register New Farmer'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={form.mobileNumber}
                    onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              {!editing && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Google / Email *</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="farmer@gmail.com"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      MongoDB Password (Optional for Google sign-in)
                    </label>
                    <input
                      type="password"
                      minLength={8}
                      maxLength={128}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder="8+ chars, or leave blank for Google sign-in"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ward Number *</label>
                  <select
                    value={form.wardNumber}
                    onChange={(e) => setForm({ ...form, wardNumber: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {PHIDIM_WARD_OPTIONS.map((w) => (
                      <option key={w} value={w}>Ward {w}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Village / Tole</label>
                  <input
                    type="text"
                    value={form.villageTole}
                    onChange={(e) => setForm({ ...form, villageTole: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-md cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-green-700 hover:bg-green-800 rounded-md disabled:opacity-60 cursor-pointer">
                  {saving ? 'Saving...' : 'Save Farmer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-xl w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{detailData.farmer.fullName}</h3>
                <p className="text-xs text-slate-500">
                  Ward {detailData.farmer.wardNumber} · {detailData.farmer.mobileNumber} · {detailData.farmer.villageTole || 'Phidim'}
                </p>
              </div>
              <button type="button" onClick={() => setDetailData(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Registered Animals ({detailData.animals.length})
              </p>
              {detailData.animals.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">No domestic animals registered for this farmer yet.</p>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-md max-h-64 overflow-y-auto">
                  {detailData.animals.map((a) => (
                    <div key={a._id} className="p-3 text-xs flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {a.animalType} — {a.breed} {a.animalName ? `(${a.animalName})` : ''}
                        </p>
                        <p className="text-slate-500 mt-0.5">
                          Tag: {a.tagNumber} · Age: {a.age || 'N/A'} · Gender: {a.gender}
                        </p>
                      </div>
                      <span className="font-mono-tabular text-slate-500">{a.animalId}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Farmer Account"
        message={`Are you sure you want to delete ${confirmDelete?.fullName} and all of their registered animal records?`}
        confirmLabel="Delete Farmer"
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </DashboardLayout>
  );
}
