import { Compass, Loader2, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import LeafletMap from '../../components/LeafletMap.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { PHIDIM_CENTER } from '../../utils/formatters.js';

export default function ProviderLocationPage() {
  const { providerProfile, fetchProfile } = useAuth();
  const [providers, setProviders] = useState([]);
  const [coords, setCoords] = useState({
    lat: providerProfile?.latitude || PHIDIM_CENTER.lat,
    lng: providerProfile?.longitude || PHIDIM_CENTER.lng,
  });
  const [serviceAreaName, setServiceAreaName] = useState(providerProfile?.serviceAreaName || '');
  const [availability, setAvailability] = useState(providerProfile?.availability || 'Available');
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (providerProfile) {
      setCoords({
        lat: providerProfile.latitude || PHIDIM_CENTER.lat,
        lng: providerProfile.longitude || PHIDIM_CENTER.lng,
      });
      setServiceAreaName(providerProfile.serviceAreaName || '');
      setAvailability(providerProfile.availability || 'Available');
    }
    api.get('/providers?limit=100').then((res) => setProviders(res.data.data || [])).catch(() => {});
  }, [providerProfile]);

  const handleGetGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setError('');
    setMessage('');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setLocating(false);
        setMessage('GPS coordinates captured. Click "Save Service Location" to update your fixed station.');
      },
      () => {
        setLocating(false);
        setError('Permission denied or GPS unavailable. You can click on the map to set your location manually.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      setSaving(true);
      await api.put('/providers/location', {
        latitude: Number(coords.lat),
        longitude: Number(coords.lng),
        serviceAreaName,
        availability,
      });
      await fetchProfile();
      const res = await api.get('/providers?limit=100');
      setProviders(res.data.data || []);
      setMessage('Service location and availability updated in Phidim directory.');
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to update location.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="Set Service Location & Availability"
      breadcrumb="AI Service Provider / GPS Station Setup"
      action={
        <button
          type="button"
          onClick={handleGetGps}
          disabled={locating}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-green-700 hover:bg-green-800 rounded-md cursor-pointer whitespace-nowrap disabled:opacity-60"
        >
          {locating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4" />}
          <span>{locating ? 'Getting GPS...' : 'Set My Service Location'}</span>
        </button>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <LeafletMap
            providers={providers}
            selectedPosition={coords}
            selectable={true}
            onLocationSelect={(pos) => {
              setCoords(pos);
              setMessage('Map pin placed. Click "Save Service Location" to persist.');
            }}
            heightClass="h-[480px]"
          />
        </div>

        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 h-fit">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Fixed Service Station Coordinates</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Farmers find you by proximity to these coordinates. Click "Set My Service Location" for GPS or click directly on the map.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
          )}
          {message && (
            <div className="p-3 rounded-md bg-green-50 border border-green-200 text-xs text-green-800">{message}</div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                required
                value={coords.lat}
                onChange={(e) => setCoords({ ...coords, lat: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                required
                value={coords.lng}
                onChange={(e) => setCoords({ ...coords, lng: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Service Area / Center Name</label>
            <input
              type="text"
              value={serviceAreaName}
              onChange={(e) => setServiceAreaName(e.target.value)}
              placeholder="e.g., Phidim Bazaar Veterinary Desk"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Availability Status</label>
            <select
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="Available">Available</option>
              <option value="Busy">Busy</option>
              <option value="Unavailable">Unavailable</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-green-700 hover:bg-green-800 text-white text-sm font-medium rounded-md cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Service Location'}</span>
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
