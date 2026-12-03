import { Compass, Loader2, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { PHIDIM_WARD_OPTIONS } from '../../utils/formatters.js';

export default function FarmerProfilePage() {
  const { farmerProfile, fetchProfile } = useAuth();
  const [form, setForm] = useState({
    fullName: '',
    mobileNumber: '',
    wardNumber: '1',
    villageTole: '',
    address: '',
    latitude: '',
    longitude: '',
  });
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (farmerProfile) {
      setForm({
        fullName: farmerProfile.fullName || '',
        mobileNumber: farmerProfile.mobileNumber || '',
        wardNumber: String(farmerProfile.wardNumber || 1),
        villageTole: farmerProfile.villageTole || '',
        address: farmerProfile.address || '',
        latitude: farmerProfile.latitude ?? '',
        longitude: farmerProfile.longitude ?? '',
      });
    }
  }, [farmerProfile]);

  const handleCaptureGps = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!farmerProfile) return;
    setMessage('');
    try {
      setSaving(true);
      await api.put(`/farmers/${farmerProfile._id}`, {
        fullName: form.fullName,
        mobileNumber: form.mobileNumber,
        wardNumber: Number(form.wardNumber),
        villageTole: form.villageTole,
        address: form.address,
        latitude: form.latitude !== '' ? Number(form.latitude) : undefined,
        longitude: form.longitude !== '' ? Number(form.longitude) : undefined,
      });
      await fetchProfile();
      setMessage('Profile updated successfully.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="My Farmer Profile" breadcrumb="Farmer Portal / Account Settings">
      <div className="max-w-xl bg-white border border-slate-200 rounded-lg p-6">
        {message && (
          <div className="mb-4 p-3 rounded-md bg-green-50 border border-green-200 text-xs text-green-800">
            {message}
          </div>
        )}
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number</label>
              <input
                type="tel"
                required
                value={form.mobileNumber}
                onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phidim Ward Number</label>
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
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between">
            <div className="text-xs">
              <p className="font-medium text-slate-800">Farm GPS Coordinates</p>
              <p className="font-mono-tabular text-slate-500 mt-0.5">
                {form.latitude && form.longitude ? `${form.latitude}, ${form.longitude}` : 'Not saved yet'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCaptureGps}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-green-800 bg-white border border-green-300 rounded-md hover:bg-green-50 cursor-pointer"
            >
              {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Compass className="w-3.5 h-3.5" />}
              <span>Update GPS</span>
            </button>
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
