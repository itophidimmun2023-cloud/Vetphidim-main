import { adDateToBs } from './nepaliDate.js';

const getKathmanduDate = (date) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  const bsDate = adDateToBs(getKathmanduDate(d));
  return bsDate ? bsDate.format('YYYY/MM/DD', 'np') : `AD ${getKathmanduDate(d)}`;
};

export const formatDateTime = (dateStr) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  const date = formatDate(d);
  const time = d.toLocaleTimeString('ne-NP', {
    timeZone: 'Asia/Kathmandu',
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${date} ${time}`;
};

export const formatCurrency = (amount) => {
  const num = Number(amount) || 0;
  return `NPR ${num.toLocaleString('en-IN')}`;
};

export const PHIDIM_CENTER = { lat: 27.1436, lng: 87.7676 };

export const PHIDIM_WARD_OPTIONS = Array.from({ length: 14 }, (_, i) => i + 1);

export const STATUS_TEXT_STYLES = {
  Pending: 'text-amber-700 font-medium',
  Accepted: 'text-emerald-700 font-medium',
  'In Progress': 'text-sky-700 font-medium',
  Completed: 'text-green-700 font-semibold',
  Rejected: 'text-red-700 font-medium',
  Cancelled: 'text-slate-500 font-medium',
  Available: 'text-green-700 font-semibold',
  Busy: 'text-amber-700 font-medium',
  Unavailable: 'text-red-700 font-medium',
  'Follow-up Required': 'text-amber-700 font-medium',
};
