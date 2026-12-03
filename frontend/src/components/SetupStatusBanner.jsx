import { AlertCircle, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';

export default function SetupStatusBanner() {
  const { systemStatus } = useAuth();
  const { tText } = useI18n();

  if (!systemStatus.checked) return null;

  const missingItems = [];
  if (!systemStatus.mongoConnected) {
    missingItems.push(tText(systemStatus.mongoStatusReason || 'Database connection unavailable'));
  }

  if (missingItems.length === 0) return null;

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-amber-900">
            {tText('Database Connection Pending')}
          </p>
          <p className="text-xs text-amber-800 mt-0.5">
            {missingItems.join(', ')}
          </p>
        </div>
      </div>
      <Link
        to="/setup-guide"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-900 bg-white border border-amber-300 rounded-md hover:bg-amber-100/60 transition-colors whitespace-nowrap shrink-0"
      >
        <span>{tText('Setup Instructions')}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}
