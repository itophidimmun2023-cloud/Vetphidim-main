import { Phone } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import LeafletMap from '../../components/LeafletMap.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { PHIDIM_WARD_OPTIONS, STATUS_TEXT_STYLES } from '../../utils/formatters.js';

export default function LiveMapMonitorPage() {
  const { lastProviderEvent } = useSocket();
  const [providers, setProviders] = useState([]);
  const [wardFilter, setWardFilter] = useState('');
  const [availFilter, setAvailFilter] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const loadProviders = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (wardFilter) params.set('wardNumber', wardFilter);
      if (availFilter) params.set('availability', availFilter);
      const res = await api.get(`/providers?${params.toString()}`);
      setProviders(res.data.data || []);
    } catch {
      setProviders([]);
    }
  }, [wardFilter, availFilter]);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  useEffect(() => {
    if (!lastProviderEvent?.provider) return;
    const { type, provider } = lastProviderEvent;
    setProviders((prev) => {
      if (type === 'deleted') {
        return prev.filter((item) => item._id !== provider._id);
      }
      const matchesWard =
        !wardFilter ||
        Number(provider.wardNumber) === Number(wardFilter) ||
        (Array.isArray(provider.assignedWards) &&
          provider.assignedWards.includes(Number(wardFilter)));
      const matchesAvail = !availFilter || provider.availability === availFilter;
      if (!matchesWard || !matchesAvail) {
        return prev.filter((item) => item._id !== provider._id);
      }
      const exists = prev.some((item) => item._id === provider._id);
      if (exists) {
        return prev.map((item) =>
          item._id === provider._id ? { ...item, ...provider } : item
        );
      }
      return [provider, ...prev];
    });
  }, [lastProviderEvent, wardFilter, availFilter]);

  return (
    <DashboardLayout
      title="Service Provider Map Monitor"
      breadcrumb="Super Admin / Geospatial Coverage"
      action={
        <div className="flex items-center gap-2">
          <select
            value={wardFilter}
            onChange={(e) => setWardFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="">All Wards (1-14)</option>
            {PHIDIM_WARD_OPTIONS.map((w) => (
              <option key={w} value={w}>Ward {w}</option>
            ))}
          </select>
          <select
            value={availFilter}
            onChange={(e) => setAvailFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="">All Status</option>
            <option value="Available">Available</option>
            <option value="Busy">Busy</option>
            <option value="Unavailable">Unavailable</option>
          </select>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <LeafletMap
            providers={providers}
            selectedProviderId={selectedId}
            heightClass="h-[520px]"
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col max-h-[520px]">
          <div className="px-4 py-3 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Registered Technicians ({providers.length})
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
            {providers.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                No providers match the selected filter.
              </p>
            ) : (
              providers.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => setSelectedId(p._id)}
                  className={`w-full text-left p-4 hover:bg-slate-50 transition-colors cursor-pointer ${
                    selectedId === p._id ? 'bg-green-50/50' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{p.fullName}</p>
                    <span className={`text-xs shrink-0 ${STATUS_TEXT_STYLES[p.availability]}`}>
                      {p.availability}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Ward {p.wardNumber} · {p.serviceAreaName || 'Phidim'}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="font-mono-tabular text-slate-500">
                      {Number(p.latitude).toFixed(4)}, {Number(p.longitude).toFixed(4)}
                    </span>
                    <a
                      href={`tel:${p.mobileNumber}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-green-700 font-medium hover:underline"
                    >
                      <Phone className="w-3 h-3" />
                      <span>{p.mobileNumber}</span>
                    </a>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
