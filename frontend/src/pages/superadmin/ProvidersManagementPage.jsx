import { Edit2, Plus, Power, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import DataTable from '../../components/DataTable.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { PHIDIM_CENTER, PHIDIM_WARD_OPTIONS, STATUS_TEXT_STYLES } from '../../utils/formatters.js';

const EMPTY_FORM = {
  fullName: '',
  email: '',
  password: '',
  mobileNumber: '',
  wardNumber: '1',
  serviceAreaName: 'Phidim Bazaar',
  permanentAddress: '',
  licenseNumber: '',
  specialization: 'Livestock Artificial Insemination Technician',
  availability: 'Available',
  latitude: String(PHIDIM_CENTER.lat),
  longitude: String(PHIDIM_CENTER.lng),
};

export default function ProvidersManagementPage() {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);

  const loadProviders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/providers?limit=100');
      setProviders(res.data.data || []);
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to load AI service providers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  const openCreateModal = () => {
    setEditingProvider(null);
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (p) => {
    setEditingProvider(p);
    setForm({
      fullName: p.fullName || '',
      email: p.email || '',
      password: '',
      mobileNumber: p.mobileNumber || '',
      wardNumber: String(p.wardNumber || 1),
      serviceAreaName: p.serviceAreaName || '',
      permanentAddress: p.permanentAddress || '',
      licenseNumber: p.licenseNumber || '',
      specialization: p.specialization || '',
      availability: p.availability || 'Available',
      latitude: String(p.latitude ?? PHIDIM_CENTER.lat),
      longitude: String(p.longitude ?? PHIDIM_CENTER.lng),
    });
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      setSaving(true);
      const payload = {
        fullName: form.fullName,
        mobileNumber: form.mobileNumber,
        wardNumber: Number(form.wardNumber),
        assignedWards: [Number(form.wardNumber)],
        serviceAreaName: form.serviceAreaName,
        permanentAddress: form.permanentAddress,
        licenseNumber: form.licenseNumber,
        specialization: form.specialization,
        availability: form.availability,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
      };

      if (editingProvider) {
        await api.put(`/providers/${editingProvider._id}`, payload);
      } else {
        await api.post('/providers', {
          ...payload,
          email: form.email,
          password: form.password,
        });
      }
      setModalOpen(false);
      await loadProviders();
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to save provider.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (p) => {
    try {
      await api.put(`/providers/${p._id}`, { isActive: !p.isActive });
      await loadProviders();
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to toggle provider status.');
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      setSaving(true);
      await api.delete(`/providers/${confirmDelete._id}`);
      setConfirmDelete(null);
      await loadProviders();
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to delete provider.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'fullName', label: 'Technician Name', render: (r) => <span className="font-medium text-slate-900">{r.fullName}</span> },
    { key: 'mobileNumber', label: 'Phone', mono: true },
    { key: 'wardNumber', label: 'Ward', render: (r) => `Ward ${r.wardNumber}` },
    { key: 'serviceAreaName', label: 'Service Area' },
    {
      key: 'availability',
      label: 'Availability',
      render: (r) => <span className={`text-xs ${STATUS_TEXT_STYLES[r.availability]}`}>{r.availability}</span>,
    },
    {
      key: 'totalServicesCount',
      label: 'Services',
      align: 'right',
      mono: true,
      render: (r) => r.totalServicesCount || 0,
    },
    {
      key: 'isActive',
      label: 'Account',
      render: (r) => (
        <span className={`text-xs font-medium ${r.isActive ? 'text-green-700' : 'text-red-700'}`}>
          {r.isActive ? 'Active' : 'Deactivated'}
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
            onClick={() => openEditModal(r)}
            className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded cursor-pointer"
            title="Edit Provider"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleToggleActive(r)}
            className="p-1.5 text-slate-600 hover:text-amber-700 border border-slate-200 rounded cursor-pointer"
            title={r.isActive ? 'Deactivate Account' : 'Activate Account'}
          >
            <Power className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(r)}
            className="p-1.5 text-red-600 hover:text-red-800 border border-red-200 rounded cursor-pointer"
            title="Delete Provider"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="AI Service Providers"
      breadcrumb="Super Admin / Provider Management"
      action={
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-green-700 hover:bg-green-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add AI Provider</span>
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
        data={providers}
        loading={loading}
        searchPlaceholder="Search provider name, phone, area..."
        emptyTitle="No AI Service Providers Registered"
        emptyMessage="Add municipality-authorized technicians to enable farmer bookings."
        emptyAction={
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 text-xs font-medium text-white bg-green-700 rounded-md hover:bg-green-800 cursor-pointer"
          >
            Add First Provider
          </button>
        }
      />

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-lg max-w-xl w-full p-6 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                {editingProvider ? 'Edit AI Service Provider' : 'Create AI Service Provider'}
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

              {!editingProvider && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Google / Login Email *</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="technician@gmail.com"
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Primary Ward *</label>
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Availability</label>
                  <select
                    value={form.availability}
                    onChange={(e) => setForm({ ...form, availability: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Available">Available</option>
                    <option value="Busy">Busy</option>
                    <option value="Unavailable">Unavailable</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">License No.</label>
                  <input
                    type="text"
                    value={form.licenseNumber}
                    onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Service Area Name</label>
                  <input
                    type="text"
                    value={form.serviceAreaName}
                    onChange={(e) => setForm({ ...form, serviceAreaName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Specialization</label>
                  <input
                    type="text"
                    value={form.specialization}
                    onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">AI सेवा प्रदायक स्थायी ठेगाना</label>
                <input
                  type="text"
                  value={form.permanentAddress}
                  onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })}
                  placeholder="स्थायी ठेगाना"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    value={form.latitude}
                    onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    value={form.longitude}
                    onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-green-700 hover:bg-green-800 rounded-md disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingProvider ? 'Save Changes' : 'Create Provider'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete AI Service Provider"
        message={`Are you sure you want to permanently remove ${confirmDelete?.fullName}? This deletes their login credentials as well.`}
        confirmLabel="Delete Provider"
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </DashboardLayout>
  );
}
