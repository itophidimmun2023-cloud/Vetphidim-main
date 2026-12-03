export default function StatCard({ title, value, subtitle, icon: Icon, tone = 'default' }) {
  const iconColor =
    tone === 'green'
      ? 'text-green-700 bg-green-50'
      : tone === 'amber'
      ? 'text-amber-700 bg-amber-50'
      : tone === 'sky'
      ? 'text-sky-700 bg-sky-50'
      : 'text-slate-700 bg-slate-100';

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 truncate">{title}</p>
        <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono-tabular">
          {value ?? 0}
        </p>
        {subtitle && (
          <p className="mt-1 text-xs text-slate-500 truncate">{subtitle}</p>
        )}
      </div>
      {Icon && (
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${iconColor}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}
