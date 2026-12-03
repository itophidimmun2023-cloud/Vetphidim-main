import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { useI18n } from '../context/I18nContext.jsx';
import { PHIDIM_CENTER } from '../utils/formatters.js';

const createPinIcon = (colorHex, labelText = '') => {
  return L.divIcon({
    className: 'custom-phidim-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="width:26px;height:26px;border-radius:9999px;background:${colorHex};border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px;font-weight:700;">${labelText}</div>
      <div style="width:2px;height:6px;background:${colorHex};"></div>
    </div>`,
    iconSize: [26, 32],
    iconAnchor: [0, 0],
    popupAnchor: [0, -32],
  });
};

const AVAILABILITY_COLORS = {
  Available: '#15803d',
  Busy: '#b45309',
  Unavailable: '#b91c1c',
};

export default function LeafletMap({
  providers = [],
  userLocation = null,
  selectedPosition = null,
  selectable = false,
  onLocationSelect = null,
  onBookProvider = null,
  selectedProviderId = null,
  heightClass = 'h-[440px]',
}) {
  const { lang, tText } = useI18n();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const hasFittedBoundsRef = useRef(false);
  const lastUserLocKeyRef = useRef('');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter = selectedPosition
      ? [selectedPosition.lat, selectedPosition.lng]
      : userLocation
      ? [userLocation.lat, userLocation.lng]
      : [PHIDIM_CENTER.lat, PHIDIM_CENTER.lng];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 13,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e) => {
      if (selectable && onLocationSelect) {
        onLocationSelect({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [selectable, onLocationSelect]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds = [];

    if (userLocation && userLocation.lat && userLocation.lng) {
      const userMarker = L.marker([userLocation.lat, userLocation.lng], {
        icon: createPinIcon('#0369a1', 'U'),
      });
      const el = document.createElement('div');
      el.className = 'text-xs font-medium text-slate-900';
      el.textContent = tText('Your Location (GPS)');
      userMarker.bindPopup(el);
      userMarker.addTo(group);
      bounds.push([userLocation.lat, userLocation.lng]);
    }

    if (selectedPosition && selectedPosition.lat && selectedPosition.lng) {
      const pickMarker = L.marker([selectedPosition.lat, selectedPosition.lng], {
        icon: createPinIcon('#15803d', 'P'),
      });
      const el = document.createElement('div');
      el.className = 'text-xs';
      const title = document.createElement('p');
      title.className = 'font-semibold text-slate-900';
      title.textContent = tText('Selected Service Location');
      const coords = document.createElement('p');
      coords.className = 'text-slate-600 mt-0.5';
      coords.textContent = `${Number(selectedPosition.lat).toFixed(5)}, ${Number(selectedPosition.lng).toFixed(5)}`;
      el.appendChild(title);
      el.appendChild(coords);
      pickMarker.bindPopup(el);
      pickMarker.addTo(group);
      bounds.push([selectedPosition.lat, selectedPosition.lng]);
    }

    providers.forEach((p) => {
      if (!p.latitude || !p.longitude) return;
      const color = AVAILABILITY_COLORS[p.availability] || '#475569';
      const marker = L.marker([p.latitude, p.longitude], {
        icon: createPinIcon(color, `${lang === 'ne' ? 'व' : 'W'}${p.wardNumber || ''}`),
      });

      const wrapper = document.createElement('div');
      wrapper.style.minWidth = '210px';

      const nameEl = document.createElement('p');
      nameEl.style.fontWeight = '700';
      nameEl.style.fontSize = '13px';
      nameEl.style.color = '#0f172a';
      nameEl.style.margin = '0 0 4px 0';
      nameEl.textContent = p.fullName;
      wrapper.appendChild(nameEl);

      const metaEl = document.createElement('p');
      metaEl.style.fontSize = '11px';
      metaEl.style.color = '#475569';
      metaEl.style.margin = '0 0 6px 0';
      metaEl.textContent = `${tText('Ward ')}${p.wardNumber} · ${tText(p.availability)}${
        p.distanceKm !== undefined && p.distanceKm !== null ? ` · ${p.distanceKm} ${tText('km')}` : ''
      }`;
      wrapper.appendChild(metaEl);

      if (p.serviceAreaName) {
        const areaEl = document.createElement('p');
        areaEl.style.fontSize = '11px';
        areaEl.style.color = '#334155';
        areaEl.style.margin = '0 0 8px 0';
        areaEl.textContent = p.serviceAreaName;
        wrapper.appendChild(areaEl);
      }

      const actions = document.createElement('div');
      actions.style.display = 'flex';
      actions.style.gap = '6px';
      actions.style.marginTop = '6px';

      const callLink = document.createElement('a');
      callLink.href = `tel:${p.mobileNumber}`;
      callLink.textContent = tText('Call Now');
      callLink.style.padding = '5px 10px';
      callLink.style.borderRadius = '4px';
      callLink.style.border = '1px solid #cbd5e1';
      callLink.style.fontSize = '11px';
      callLink.style.fontWeight = '600';
      callLink.style.color = '#0f172a';
      callLink.style.textDecoration = 'none';
      actions.appendChild(callLink);

      if (onBookProvider && p.availability !== 'Unavailable') {
        const bookBtn = document.createElement('button');
        bookBtn.type = 'button';
        bookBtn.textContent = tText('Book AI Service');
        bookBtn.style.padding = '5px 10px';
        bookBtn.style.borderRadius = '4px';
        bookBtn.style.background = '#15803d';
        bookBtn.style.color = '#ffffff';
        bookBtn.style.border = 'none';
        bookBtn.style.fontSize = '11px';
        bookBtn.style.fontWeight = '600';
        bookBtn.style.cursor = 'pointer';
        bookBtn.addEventListener('click', () => onBookProvider(p));
        actions.appendChild(bookBtn);
      }

      wrapper.appendChild(actions);
      marker.bindPopup(wrapper);
      marker.addTo(group);
      bounds.push([p.latitude, p.longitude]);

      if (selectedProviderId && p._id === selectedProviderId) {
        map.flyTo([p.latitude, p.longitude], 15, { duration: 0.6 });
        marker.openPopup();
      }
    });

    const userLocKey = userLocation?.lat && userLocation?.lng ? `${userLocation.lat},${userLocation.lng}` : '';
    const userLocChanged = userLocKey !== lastUserLocKeyRef.current;
    if (userLocChanged) {
      lastUserLocKeyRef.current = userLocKey;
    }

    if (!selectedProviderId && bounds.length > 0 && (!hasFittedBoundsRef.current || userLocChanged)) {
      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
      } else {
        map.setView(bounds[0], 14);
      }
      hasFittedBoundsRef.current = true;
    }
  }, [providers, userLocation, selectedPosition, selectedProviderId, onBookProvider, lang, tText]);

  return (
    <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      {selectable && (
        <div className="bg-white border-t border-slate-200 px-3 py-2 text-xs text-slate-600 flex items-center justify-between">
          <span>{tText('Click anywhere on the OpenStreetMap to manually pin your service location.')}</span>
        </div>
      )}
    </div>
  );
}
