import { Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { PHIDIM_WARD_OPTIONS } from '../../utils/formatters.js';

export default function ProviderProfilePage() {
  const { providerProfile, fetchProfile } = useAuth();
  const [form, setForm] = useState({
    fullName: '',
    mobileNumber: '',
    wardNumber: '1',
    licenseNumber: '',
    specialization: '',
    serviceAreaName: '',
    permanentAddress: '',
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (providerProfile) {
      setForm({
        fullName: providerProfile.fullName || '',
        mobileNumber: providerProfile.mobileNumber || '',
        wardNumber: String(providerProfile.wardNumber || 1),
        licenseNumber: providerProfile.licenseNumber || '',
        specialization: providerProfile.specialization || '',
        serviceAreaName: providerProfile.serviceAreaName || '',
        permanentAddress: providerProfile.permanentAddress || '',
      });
    }
  }, [providerProfile]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!providerProfile) return;
    setMessage('');
    try {
      setSaving(true);
      await api.put(`/providers/${providerProfile._id}`, {
        ...form,
        wardNumber: Number(form.wardNumber),
      });
      await fetchProfile();
      setMessage('Provider profile updated successfully.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="My Technician Profile" breadcrumb="AI Service Provider / Profile">
      <div className="max-w-xl bg-white border border-slate-200 rounded-lg p-6">
        {message && (
          <div className="mb-4 p-3 rounded-md bg-green-50 border border-green-200 text-xs text-green-800">
            {message}
          </div>
        )}
        <form onSubmit={handleSave} className="space-y-4">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Primary Ward</label>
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
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">License Number</label>
              <input
                type="text"
                value={form.licenseNumber}
                onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Service Area</label>
              <input
                type="text"
                value={form.serviceAreaName}
                onChange={(e) => setForm({ ...form, serviceAreaName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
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
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">AI सेवा प्रदायक स्थायी ठेगाना</label>
            <input
              type="text"
              value={form.permanentAddress}
              onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })}
              placeholder="Provider permanent address"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="pt-3 border-t border-slate-200 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Update Profile'}</span>
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
