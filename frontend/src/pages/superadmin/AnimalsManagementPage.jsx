import { Edit2, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import DataTable from '../../components/DataTable.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { formatDate } from '../../utils/formatters.js';

const EMPTY_FORM = {
  farmerId: '',
  animalType: 'Cow',
  animalName: '',
  tagNumber: '',
  breed: '',
  age: '',
  gender: 'Female',
  color: '',
};

export default function AnimalsManagementPage() {
  const [animals, setAnimals] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadAnimals = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ limit: '100' });
      if (typeFilter) params.set('animalType', typeFilter);
      const res = await api.get(`/animals?${params.toString()}`);
      setAnimals(res.data.data || []);
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to load domestic animals.');
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    loadAnimals();
  }, [loadAnimals]);

  useEffect(() => {
    api.get('/farmers?limit=100')
      .then((res) => setFarmers(res.data.data || []))
      .catch((err) => setError(err.friendlyMessage || 'Failed to load farmers.'));
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (animal) => {
    setEditing(animal);
    setForm({
      farmerId: animal.farmerId?._id || '',
      animalType: animal.animalType,
      animalName: animal.animalName || '',
      tagNumber: animal.tagNumber || '',
      breed: animal.breed || '',
      age: animal.age || '',
      gender: animal.gender || 'Female',
      color: animal.color || '',
    });
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError('');
    try {
      setSaving(true);
      if (editing) {
        await api.put(`/animals/${editing._id}`, form);
      } else {
        await api.post('/animals', form);
      }
      setModalOpen(false);
      await loadAnimals();
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to save domestic animal.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setError('');
    try {
      setSaving(true);
      await api.delete(`/animals/${confirmDelete._id}`);
      setConfirmDelete(null);
      await loadAnimals();
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to remove domestic animal.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'animalId', label: 'Animal ID', mono: true },
    { key: 'animalType', label: 'Type', render: (animal) => <span className="font-medium text-slate-900">{animal.animalType}</span> },
    { key: 'tagNumber', label: 'Tag Number', mono: true },
    { key: 'breed', label: 'Breed' },
    { key: 'gender', label: 'Gender' },
    {
      key: 'farmer',
      label: 'Owner (Farmer)',
      accessor: (animal) => animal.farmerId?.fullName || '',
      render: (animal) => (
        <div>
          <p className="font-medium text-slate-900">{animal.farmerId?.fullName || '—'}</p>
          <p className="text-xs text-slate-500">
            Ward {animal.farmerId?.wardNumber || '—'} · {animal.farmerId?.mobileNumber || ''}
          </p>
        </div>
      ),
    },
    {
      key: 'aiCount',
      label: 'AI History',
      align: 'right',
      mono: true,
      accessor: (animal) => animal.previousAiHistory?.length || 0,
      render: (animal) => `${animal.previousAiHistory?.length || 0} times`,
    },
    {
      key: 'registrationDate',
      label: 'Registered',
      mono: true,
      render: (animal) => formatDate(animal.registrationDate || animal.createdAt),
    },
    {
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (animal) => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openEdit(animal)}
            aria-label={`Edit ${animal.animalType} ${animal.tagNumber}`}
            className="rounded border border-slate-200 p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(animal)}
            aria-label={`Delete ${animal.animalType} ${animal.tagNumber}`}
            className="rounded border border-red-200 p-1.5 text-red-600 hover:text-red-800 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="Registered Domestic Animals"
      breadcrumb="Super Admin / Livestock Registry"
      action={
        <div className="flex items-center gap-2">
          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md bg-white"
          >
            <option value="">All Animal Types</option>
            <option value="Cow">Cow</option>
            <option value="Buffalo">Buffalo</option>
            <option value="Goat">Goat</option>
            <option value="Other">Other</option>
          </select>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-green-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-green-800 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Animal
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          {error}
        </div>
      )}
      <DataTable
        columns={columns}
        data={animals}
        loading={loading}
        searchPlaceholder="Search by tag number, breed, animal ID..."
        emptyTitle="No Registered Animals"
        emptyMessage="Domestic animals registered by farmers will appear here."
        emptyAction={
          <button
            type="button"
            onClick={openCreate}
            className="rounded-md bg-green-700 px-4 py-2 text-xs font-medium text-white hover:bg-green-800 cursor-pointer"
          >
            Add First Animal
          </button>
        }
      />

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? 'Edit Domestic Animal' : 'Add Domestic Animal'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close animal form"
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {error && (
              <div className="mt-3 rounded border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
                {error}
              </div>
            )}
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Owner (Farmer) *</label>
                <select
                  required
                  value={form.farmerId}
                  onChange={(event) => setForm({ ...form, farmerId: event.target.value })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select a farmer</option>
                  {farmers.map((farmer) => (
                    <option key={farmer._id} value={farmer._id}>
                      {farmer.fullName} (Ward {farmer.wardNumber} · {farmer.mobileNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Animal Type *</label>
                  <select
                    value={form.animalType}
                    onChange={(event) => setForm({ ...form, animalType: event.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Cow">Cow</option>
                    <option value="Buffalo">Buffalo</option>
                    <option value="Goat">Goat</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Tag Number *</label>
                  <input
                    type="text"
                    required
                    value={form.tagNumber}
                    onChange={(event) => setForm({ ...form, tagNumber: event.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Breed *</label>
                  <input
                    type="text"
                    required
                    value={form.breed}
                    onChange={(event) => setForm({ ...form, breed: event.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Animal Name</label>
                  <input
                    type="text"
                    value={form.animalName}
                    onChange={(event) => setForm({ ...form, animalName: event.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Age</label>
                  <input
                    type="text"
                    value={form.age}
                    onChange={(event) => setForm({ ...form, age: event.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Gender</label>
                  <select
                    value={form.gender}
                    onChange={(event) => setForm({ ...form, gender: event.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Color</label>
                  <input
                    type="text"
                    value={form.color}
                    onChange={(event) => setForm({ ...form, color: event.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-md border border-slate-300 px-4 py-2 text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Animal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Domestic Animal"
        message={`Remove ${confirmDelete?.animalType} (Tag: ${confirmDelete?.tagNumber}) from the active livestock registry?`}
        confirmLabel="Delete Animal"
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </DashboardLayout>
  );
}
