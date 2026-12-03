import { AlertCircle, Cloud, CloudOff, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useOfflineServiceQueue } from '../context/OfflineServiceQueueContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';

export default function OfflineQueueStatus() {
  const {
    entries,
    pendingCount,
    failedCount,
    isOnline,
    isSyncing,
    syncError,
    flushQueue,
    retrySubmission,
    removeSubmission,
  } = useOfflineServiceQueue();
  const { tText } = useI18n();
  const [open, setOpen] = useState(false);
  const waitingCount = pendingCount + failedCount;

  const handleRemove = async (entry) => {
    const confirmed = window.confirm(tText('Remove this unsynced record from this device?'));
    if (confirmed) await removeSubmission(entry.token);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={isOnline ? tText('Sync status') : tText('Offline mode')}
        title={isOnline ? tText('Sync status') : tText('Offline mode')}
        className="relative inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
      >
        {isOnline ? <Cloud className="h-4 w-4 text-green-700" /> : <CloudOff className="h-4 w-4 text-amber-700" />}
        <span className="hidden sm:inline">
          {!isOnline ? tText('Offline') : isSyncing ? tText('Syncing') : tText('Sync status')}
        </span>
        {waitingCount > 0 && (
          <span className="min-w-4 rounded-full bg-amber-100 px-1 text-center text-[10px] leading-4 text-amber-900">
            {waitingCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">
                {!isOnline ? tText('Offline mode') : tText('Offline records')}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {!isOnline
                  ? tText('Records sync while the app is open, or when reopened and this account is active.')
                  : tText('Records are stored on this device until successfully synced.')}
              </p>
            </div>
            {entries.some((entry) => entry.status === 'pending') && (
              <button
                type="button"
                onClick={flushQueue}
                disabled={!isOnline || isSyncing}
                className="shrink-0 rounded-md p-2 text-green-700 hover:bg-green-50 disabled:opacity-50"
                aria-label={tText('Sync now')}
                title={tText('Sync now')}
              >
                <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>

          {syncError && (
            <p className="flex items-start gap-2 border-b border-amber-100 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{tText(syncError)}</span>
            </p>
          )}

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {entries.length === 0 ? (
              <p className="px-4 py-5 text-center text-xs text-slate-500">
                {tText('No offline records are waiting to sync.')}
              </p>
            ) : (
              entries.map((entry) => (
                <div key={entry.token} className="px-4 py-3">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {entry.fields?.farmerName || tText('AI service record')}
                    {entry.fields?.serviceDate ? ` · ${entry.fields.serviceDate}` : ''}
                  </p>
                  <p className={`mt-1 text-[11px] ${entry.status === 'failed' ? 'text-red-700' : 'text-amber-800'}`}>
                    {entry.status === 'failed'
                      ? tText(entry.lastError || 'Sync needs attention')
                      : tText(isSyncing ? 'Syncing' : 'Waiting for internet')}
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                    {entry.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => retrySubmission(entry.token)}
                        disabled={!isOnline || isSyncing}
                        className="text-[11px] font-semibold text-green-700 hover:underline disabled:opacity-50"
                      >
                        {tText('Retry sync')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemove(entry)}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-700"
                    >
                      <Trash2 className="h-3 w-3" />
                      {tText('Remove from this device')}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
