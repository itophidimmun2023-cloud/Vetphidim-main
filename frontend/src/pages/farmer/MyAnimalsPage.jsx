import { Edit2, History, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import DataTable from '../../components/DataTable.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { formatDate } from '../../utils/formatters.js';

const EMPTY_FORM = {
  animalType: 'Cow',
  animalName: '',
  tagNumber: '',
  breed: '',
  age: '',
  gender: 'Female',
  color: '',
};

export default function MyAnimalsPage() {
  const [animals, setAnimals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [historyAnimal, setHistoryAnimal] = useState(null);
  const [error, setError] = useState('');

  const loadAnimals = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/animals?limit=100');
      setAnimals(res.data.data || []);
    } catch {
      setAnimals([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnimals();
  }, [loadAnimals]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (a) => {
    setEditing(a);
    setForm({
      animalType: a.animalType,
      animalName: a.animalName || '',
      tagNumber: a.tagNumber,
      breed: a.breed,
      age: a.age || '',
      gender: a.gender || 'Female',
      color: a.color || '',
    });
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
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
      setError(err.friendlyMessage || 'Failed to save animal.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      setSaving(true);
      await api.delete(`/animals/${confirmDelete._id}`);
      setConfirmDelete(null);
      await loadAnimals();
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'animalId', label: 'Animal ID', mono: true },
    { key: 'animalType', label: 'Type', render: (r) => <span className="font-medium text-slate-900">{r.animalType}</span> },
    { key: 'animalName', label: 'Name', render: (r) => r.animalName || '—' },
    { key: 'tagNumber', label: 'Tag Number', mono: true },
    { key: 'breed', label: 'Breed' },
    { key: 'age', label: 'Age', render: (r) => r.age || '—' },
    {
      key: 'history',
      label: 'AI History',
      sortable: false,
      render: (r) => (
        <button
          type="button"
          onClick={() => setHistoryAnimal(r)}
          className="inline-flex items-center gap-1 text-xs font-medium text-green-700 hover:underline cursor-pointer"
        >
          <History className="w-3.5 h-3.5" />
          <span>{r.previousAiHistory?.length || 0} records</span>
        </button>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (r) => (
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => openEdit(r)} className="p-1.5 border border-slate-200 rounded text-slate-600 hover:text-slate-900 cursor-pointer">
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setConfirmDelete(r)} className="p-1.5 border border-red-200 rounded text-red-600 hover:text-red-800 cursor-pointer">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="My Domestic Animals"
      breadcrumb="Farmer Portal / Livestock Registry"
      action={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Register Animal</span>
        </button>
      }
    >
      <DataTable
        columns={columns}
        data={animals}
        loading={loading}
        searchPlaceholder="Search tag number, breed, name..."
        emptyTitle="No Animals Registered"
        emptyMessage="Register your cattle, buffaloes, or goats to request AI services."
        emptyAction={
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 text-xs font-medium text-white bg-green-700 rounded-md hover:bg-green-800 cursor-pointer"
          >
            Register First Animal
          </button>
        }
      />

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? 'Edit Animal Details' : 'Register Domestic Animal'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {error && (
              <div className="mt-3 p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
            )}
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Animal Type *</label>
                  <select
                    value={form.animalType}
                    onChange={(e) => setForm({ ...form, animalType: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Cow">Cow</option>
                    <option value="Buffalo">Buffalo</option>
                    <option value="Goat">Goat</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tag Number *</label>
                  <input
                    type="text"
                    required
                    value={form.tagNumber}
                    onChange={(e) => setForm({ ...form, tagNumber: e.target.value })}
                    placeholder="e.g., PHD-1024"
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Breed *</label>
                  <input
                    type="text"
                    required
                    value={form.breed}
                    onChange={(e) => setForm({ ...form, breed: e.target.value })}
                    placeholder="e.g., Jersey Cross / Murrah"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Animal Name (Optional)</label>
                  <input
                    type="text"
                    value={form.animalName}
                    onChange={(e) => setForm({ ...form, animalName: e.target.value })}
                    placeholder="e.g., Laxmi"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Age</label>
                  <input
                    type="text"
                    value={form.age}
                    onChange={(e) => setForm({ ...form, age: e.target.value })}
                    placeholder="e.g., 3.5 yrs"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Color</label>
                  <input
                    type="text"
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    placeholder="e.g., Brown"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-200">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-md cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-green-700 rounded-md hover:bg-green-800 cursor-pointer">
                  {saving ? 'Saving...' : 'Save Animal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {historyAnimal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  AI History — {historyAnimal.animalType} ({historyAnimal.tagNumber})
                </h3>
                <p className="text-xs text-slate-500">{historyAnimal.breed}</p>
              </div>
              <button type="button" onClick={() => setHistoryAnimal(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 max-h-72 overflow-y-auto divide-y divide-slate-200">
              {!historyAnimal.previousAiHistory?.length ? (
                <p className="py-6 text-xs text-slate-500 text-center">No AI services recorded for this animal yet.</p>
              ) : (
                historyAnimal.previousAiHistory.map((h, i) => (
                  <div key={i} className="py-3 text-xs">
                    <div className="flex justify-between font-semibold text-slate-900">
                      <span>{h.semenBreed}</span>
                      <span className="font-mono-tabular text-slate-500">{formatDate(h.serviceDate)}</span>
                    </div>
                    <p className="text-slate-600 mt-0.5">Provider: {h.providerName} · {h.serviceId}</p>
                    {h.remarks && <p className="text-slate-500 mt-0.5">{h.remarks}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Remove Registered Animal"
        message={`Remove ${confirmDelete?.animalType} (Tag: ${confirmDelete?.tagNumber}) from your active livestock list?`}
        confirmLabel="Remove"
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </DashboardLayout>
  );
}
