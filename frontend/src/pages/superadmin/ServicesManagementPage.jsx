import { Eye, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import DataTable from '../../components/DataTable.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { formatCurrency, formatDate, PHIDIM_WARD_OPTIONS, STATUS_TEXT_STYLES } from '../../utils/formatters.js';

export default function ServicesManagementPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [wardFilter, setWardFilter] = useState('');
  const [animalFilter, setAnimalFilter] = useState('');
  const [selected, setSelected] = useState(null);

  const loadServices = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ limit: '100' });
      if (wardFilter) params.set('wardNumber', wardFilter);
      if (animalFilter) params.set('animalType', animalFilter);
      const res = await api.get(`/ai-services?${params.toString()}`);
      setServices(res.data.data || []);
    } catch {
      setServices([]);
    } finally {
      setLoading(false);
    }
  }, [wardFilter, animalFilter]);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const columns = [
    { key: 'serviceId', label: 'Service ID', mono: true },
    { key: 'serviceDate', label: 'Date', mono: true, render: (r) => formatDate(r.serviceDate) },
    { key: 'farmerName', label: 'Farmer', render: (r) => <span className="font-medium text-slate-900">{r.farmerName}</span> },
    { key: 'farmerWard', label: 'Ward', render: (r) => `Ward ${r.farmerWard}` },
    { key: 'animalType', label: 'Animal', render: (r) => `${({ Cow: 'गाई', Buffalo: 'भैंसी', Goat: 'बाख्रा', Other: 'बंगुर' })[r.animalType] || r.animalType} (${r.animalTagNumber})` },
    { key: 'semenBreed', label: 'Semen Breed' },
    { key: 'providerName', label: 'Provider' },
    { key: 'serviceCharge', label: 'Charge', align: 'right', mono: true, render: (r) => formatCurrency(r.serviceCharge) },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <span className={`text-xs ${STATUS_TEXT_STYLES[r.status]}`}>{r.status}</span>,
    },
    {
      key: 'view',
      label: 'Details',
      sortable: false,
      render: (r) => (
        <button
          type="button"
          onClick={() => setSelected(r)}
          className="p-1.5 border border-slate-200 rounded text-slate-600 hover:text-slate-900 cursor-pointer"
          title="View Full Service Record"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="AI Service Records"
      breadcrumb="Super Admin / Completed Inseminations"
      action={
        <div className="flex items-center gap-2">
          <select
            value={wardFilter}
            onChange={(e) => setWardFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="">All Wards</option>
            {PHIDIM_WARD_OPTIONS.map((w) => (
              <option key={w} value={w}>Ward {w}</option>
            ))}
          </select>
          <select
            value={animalFilter}
            onChange={(e) => setAnimalFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="">All Animals</option>
            <option value="Cow">Cow</option>
            <option value="Buffalo">Buffalo</option>
            <option value="Goat">Goat</option>
            <option value="Other">बंगुर</option>
          </select>
        </div>
      }
    >
      <DataTable
        columns={columns}
        data={services}
        loading={loading}
        searchPlaceholder="Search Service ID, farmer, provider, semen breed..."
        emptyTitle="No AI Service Records"
        emptyMessage="Completed AI service records logged by providers will appear here."
      />

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900 font-mono-tabular">{selected.serviceId}</h3>
                <p className="text-xs text-slate-500">{formatDate(selected.serviceDate)}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div><span className="text-slate-500">Farmer:</span> <strong className="text-slate-900">{selected.farmerName}</strong></div>
              <div><span className="text-slate-500">Phone:</span> <span className="font-mono-tabular">{selected.farmerPhone}</span></div>
              <div><span className="text-slate-500">Address:</span> {selected.farmerAddress || '—'}</div>
              <div><span className="text-slate-500">Ward:</span> Ward {selected.farmerWard}</div>
              <div><span className="text-slate-500">Provider:</span> {selected.providerName}</div>
              <div><span className="text-slate-500">Animal Type:</span> {selected.animalType}</div>
              <div><span className="text-slate-500">Species / Breed:</span> {selected.animalBreed}</div>
              <div><span className="text-slate-500">Tag Number:</span> <span className="font-mono-tabular">{selected.animalTagNumber}</span></div>
              <div><span className="text-slate-500">Age / Lactation:</span> {selected.animalAgeLactation || '—'}</div>
              <div><span className="text-slate-500">Probable Repeatation:</span> {formatDate(selected.probableRepeatDate)}</div>
              <div><span className="text-slate-500">Calving Date:</span> {formatDate(selected.calvingDate)}</div>
              <div><span className="text-slate-500">Semen Breed:</span> {selected.semenBreed}</div>
              <div><span className="text-slate-500">Batch No:</span> {selected.semenBatchNumber || '—'}</div>
              <div><span className="text-slate-500">Location:</span> {selected.serviceLocation}</div>
              <div><span className="text-slate-500">Charge:</span> {formatCurrency(selected.serviceCharge)}</div>
            </div>
            {selected.remarks && (
              <div className="mt-4 p-3 bg-slate-50 rounded border border-slate-200 text-xs text-slate-700">
                <span className="font-semibold">Remarks:</span> {selected.remarks}
              </div>
            )}
            {selected.attachmentUrl && (
              <div className="mt-4">
                <p className="text-xs font-semibold text-slate-700 mb-1.5">Supporting Document / Image</p>
                {selected.attachmentUrl.startsWith('data:image/') ? (
                  <img
                    src={selected.attachmentUrl}
                    alt={selected.attachmentName || 'Supporting attachment'}
                    className="max-h-48 rounded border border-slate-200 object-contain"
                  />
                ) : (
                  <a
                    href={selected.attachmentUrl}
                    download={selected.attachmentName || 'attachment.pdf'}
                    className="text-xs font-medium text-green-700 underline"
                  >
                    Download {selected.attachmentName || 'Attachment'}
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
