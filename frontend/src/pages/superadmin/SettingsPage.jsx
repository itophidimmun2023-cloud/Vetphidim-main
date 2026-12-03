import { Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';

export default function SettingsPage() {
  const [form, setForm] = useState({
    municipalityName: 'Phidim Municipality',
    province: 'Koshi Province',
    district: 'Panchthar',
    defaultServiceCharge: 150,
    supportPhone: '',
    supportEmail: '',
    reportCertifierName: '',
    reportCertifierPosition: '',
    allowFarmerSelfRegistration: true,
    bookingReminderHours: 24,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    api
      .get('/settings')
      .then((res) => {
        if (res.data.settings) setForm(res.data.settings);
      })
      .catch((err) => {
        setMessage({
          type: 'error',
          text: err.friendlyMessage || 'Failed to load settings.',
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setMessage(null);
    try {
      setSaving(true);
      const payload = {
        municipalityName: form.municipalityName,
        province: form.province,
        district: form.district,
        defaultServiceCharge: form.defaultServiceCharge,
        supportPhone: form.supportPhone,
        supportEmail: form.supportEmail,
        reportCertifierName: form.reportCertifierName || '',
        reportCertifierPosition: form.reportCertifierPosition || '',
        allowFarmerSelfRegistration: form.allowFarmerSelfRegistration,
        bookingReminderHours: form.bookingReminderHours,
      };
      payload.reportCertifierName = payload.reportCertifierName.trim();
      payload.reportCertifierPosition = payload.reportCertifierPosition.trim();
      const { data } = await api.put('/settings', payload);
      if (
        !data.settings
        || data.settings.reportCertifierName !== payload.reportCertifierName
        || data.settings.reportCertifierPosition !== payload.reportCertifierPosition
      ) {
        throw new Error('The server did not confirm the certification details. Restart the backend and try again.');
      }
      setForm((current) => ({ ...current, ...data.settings }));
      setMessage({ type: 'success', text: 'Municipality system settings saved successfully.' });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.friendlyMessage || err.message || 'Failed to update settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="System Settings"
      breadcrumb="Super Admin / Municipal Configuration"
    >
      <div className="max-w-2xl bg-white border border-slate-200 rounded-lg p-6">
        {loading ? (
          <p className="text-sm text-slate-500">Loading settings...</p>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            {message && (
              <div className={`p-3 rounded-md border text-xs ${
                message.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-green-50 border-green-200 text-green-800'
              }`}>
                {message.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Municipality Name</label>
                <input
                  type="text"
                  value={form.municipalityName || ''}
                  onChange={(e) => setForm({ ...form, municipalityName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">District</label>
                <input
                  type="text"
                  value={form.district || ''}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Support Phone</label>
                <input
                  type="text"
                  value={form.supportPhone || ''}
                  onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Support Email</label>
                <input
                  type="email"
                  value={form.supportEmail || ''}
                  onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div className="pt-2">
              <h3 className="text-sm font-semibold text-slate-800 mb-3">प्रतिवेदन प्रमाणीकरण</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">रिपोर्ट प्रमाणित गर्नेको नाम</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={form.reportCertifierName || ''}
                    onChange={(e) => setForm({ ...form, reportCertifierName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">पद</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={form.reportCertifierPosition || ''}
                    onChange={(e) => setForm({ ...form, reportCertifierPosition: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Default AI Service Charge (NPR)</label>
                <input
                  type="number"
                  min={0}
                  value={form.defaultServiceCharge ?? 0}
                  onChange={(e) => setForm({ ...form, defaultServiceCharge: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Booking Reminder Lead Time (Hours)</label>
                <input
                  type="number"
                  min={1}
                  value={form.bookingReminderHours ?? 24}
                  onChange={(e) => setForm({ ...form, bookingReminderHours: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.allowFarmerSelfRegistration)}
                onChange={(e) => setForm({ ...form, allowFarmerSelfRegistration: e.target.checked })}
                className="w-4 h-4 accent-green-700"
              />
              <span className="text-sm text-slate-700">
                Allow farmers to self-register accounts on the portal
              </span>
            </label>

            <div className="pt-4 border-t border-slate-200 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </DashboardLayout>
  );
}
