import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { PHIDIM_WARD_OPTIONS } from '../../utils/formatters.js';

const animalDetails = {
  Goat: ['बोका', 'बाख्रा', 'खसी', 'पाठा वा पाठी'],
  Cow: ['गाई', 'गोरु', 'बाछा वा बाच्छी'],
  Buffalo: ['भैंसी', 'राँगो', 'पाडा वा पाडी'],
  Pig: ['भाले', 'पोथी', 'भुरा वा भुरी'],
  Dog: ['भाले', 'पोथी'],
  Chicken: ['भाले', 'पोथी', 'चल्ला'],
};
const animalNames = {
  Goat: 'बाख्रा',
  Cow: 'गाई',
  Buffalo: 'भैंसी',
  Pig: 'बंगुर',
  Dog: 'कुकुर',
  Chicken: 'कुखुरा',
};
const getToday = () => new Date().toISOString().slice(0, 10);

export default function ProviderTreatmentFormPage() {
  const [form, setForm] = useState({
    farmerName: '',
    farmerAddress: '',
    farmerPhone: '',
    farmerWard: '',
    animalType: 'Goat',
    animalDetail: '',
    problem: '',
    treatment: '',
    serviceDate: getToday(),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(null);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSaved(null);
    try {
      const { data } = await api.post('/treatments', form);
      setSaved(data.record);
      setForm((current) => ({
        ...current,
        farmerName: '',
        farmerAddress: '',
        farmerPhone: '',
        farmerWard: '',
        animalDetail: '',
        problem: '',
        treatment: '',
        serviceDate: getToday(),
      }));
    } catch (requestError) {
      setError(requestError.friendlyMessage || 'उपचार अभिलेख सुरक्षित गर्न सकिएन।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="पशु उपचार अभिलेख" breadcrumb="सेवा प्रदायक / पशु उपचार">
      <div className="max-w-3xl rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
        {saved && (
          <div className="mb-5 flex items-start gap-2 rounded-md border border-green-200 bg-green-50 p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-700" />
            <div>
              <p className="text-sm font-semibold text-green-900">उपचार अभिलेख सुरक्षित भयो · {saved.treatmentId}</p>
              <p className="mt-1 text-xs text-green-800">यो अभिलेख तपाईंको उपचार प्रतिवेदनमा समावेश गरिएको छ।</p>
            </div>
          </div>
        )}
        {error && <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-5">
          <section className="space-y-4">
            <h2 className="border-b border-slate-200 pb-2 text-sm font-semibold text-slate-900">किसानको विवरण</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="किसानको नाम *">
                <input required maxLength={120} value={form.farmerName} onChange={(event) => update('farmerName', event.target.value)} className={inputClass} />
              </Field>
              <Field label="वडा *">
                <select required value={form.farmerWard} onChange={(event) => update('farmerWard', event.target.value)} className={inputClass}>
                  <option value="">वडा छान्नुहोस्</option>
                  {PHIDIM_WARD_OPTIONS.map((ward) => <option key={ward} value={ward}>वडा {ward}</option>)}
                </select>
              </Field>
              <Field label="किसानको ठेगाना *">
                <input required maxLength={250} value={form.farmerAddress} onChange={(event) => update('farmerAddress', event.target.value)} className={inputClass} />
              </Field>
              <Field label="सम्पर्क *">
                <input required type="tel" maxLength={30} value={form.farmerPhone} onChange={(event) => update('farmerPhone', event.target.value)} className={inputClass} />
              </Field>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="border-b border-slate-200 pb-2 text-sm font-semibold text-slate-900">पशुको विवरण</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="किसिम *">
                <select
                  required
                  value={form.animalType}
                  onChange={(event) => setForm((current) => ({ ...current, animalType: event.target.value, animalDetail: '' }))}
                  className={inputClass}
                >
                  {Object.entries(animalNames).map(([type, name]) => <option key={type} value={type}>{name}</option>)}
                </select>
              </Field>
              <Field label={`${animalNames[form.animalType]} अन्तर्गत *`}>
                <select required value={form.animalDetail} onChange={(event) => update('animalDetail', event.target.value)} className={inputClass}>
                  <option value="">पशुको विवरण छान्नुहोस्</option>
                  {animalDetails[form.animalType].map((detail) => <option key={detail} value={detail}>{detail}</option>)}
                </select>
              </Field>
              <Field label="समस्या *">
                <select required value={form.problem} onChange={(event) => update('problem', event.target.value)} className={inputClass}>
                  <option value="">समस्या छान्नुहोस्</option>
                  <option value="खसी पार्ने">खसी पार्ने</option>
                  <option value="उपचार">उपचार</option>
                </select>
              </Field>
              <Field label="सेवा मिति *">
                <input required type="date" value={form.serviceDate} onChange={(event) => update('serviceDate', event.target.value)} className={inputClass} />
              </Field>
              <Field label="उपचार विवरण *" className="sm:col-span-2">
                <textarea required maxLength={2000} rows={5} value={form.treatment} onChange={(event) => update('treatment', event.target.value)} className={`${inputClass} resize-y`} placeholder="पशुका लागि गरिएको उपचारको संक्षिप्त विवरण लेख्नुहोस्" />
              </Field>
            </div>
          </section>

          <button type="submit" disabled={saving} className="rounded-md bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60">
            {saving ? 'सुरक्षित गर्दै...' : 'उपचार अभिलेख सुरक्षित गर्नुहोस्'}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}

const inputClass = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm';
function Field({ label, className = '', children }) {
  return (
    <label className={className}>
      <span className="mb-1.5 block text-xs font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}
