import { ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import LocalizedContent from './LocalizedContent.jsx';
import { useI18n } from '../context/I18nContext.jsx';

export default function DataTable({
  columns,
  data = [],
  loading = false,
  searchPlaceholder = 'Search records...',
  emptyTitle = 'No records found',
  emptyMessage = 'There are no matching items to display yet.',
  emptyAction = null,
  pageSize = 10,
  serverPagination = null,
  onPageChange = null,
  onSearchChange = null,
}) {
  const { lang, tText } = useI18n();
  const [localSearch, setLocalSearch] = useState('');
  const [sortKey, setSortKey] = useState('');
  const [sortDir, setSortDir] = useState('asc');
  const [localPage, setLocalPage] = useState(1);

  const handleSort = (key) => {
    if (!key) return;
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const processed = useMemo(() => {
    let rows = [...data];
    if (!onSearchChange && localSearch.trim()) {
      const q = localSearch.toLowerCase();
      rows = rows.filter((row) =>
        columns.some((col) => {
          const val = col.accessor ? col.accessor(row) : row[col.key];
          return String(val ?? '').toLowerCase().includes(q);
        })
      );
    }

    if (sortKey) {
      const colDef = columns.find((c) => c.key === sortKey);
      rows.sort((a, b) => {
        const va = colDef?.accessor ? colDef.accessor(a) : a[sortKey];
        const vb = colDef?.accessor ? colDef.accessor(b) : b[sortKey];
        const sa = String(va ?? '');
        const sb = String(vb ?? '');
        const cmp = sa.localeCompare(sb, undefined, { numeric: true });
        return sortDir === 'asc' ? cmp : -cmp;
      });
    }
    return rows;
  }, [data, columns, localSearch, onSearchChange, sortKey, sortDir]);

  const totalPages = serverPagination
    ? Math.max(1, serverPagination.totalPages || 1)
    : Math.max(1, Math.ceil(processed.length / pageSize));
  const currentPage = serverPagination ? serverPagination.page : Math.min(localPage, totalPages);

  const visibleRows = serverPagination
    ? processed
    : processed.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handlePageMove = (next) => {
    if (serverPagination && onPageChange) {
      onPageChange(next);
    } else {
      setLocalPage(next);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => {
              setLocalSearch(e.target.value);
              setLocalPage(1);
              if (onSearchChange) onSearchChange(e.target.value);
            }}
            placeholder={tText(searchPlaceholder)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-700/20 focus:border-green-700"
          />
        </div>
        <div className="text-xs text-slate-500 tabular-nums">
          {serverPagination
            ? lang === 'ne'
              ? `${new Intl.NumberFormat('ne-NP').format(serverPagination.total)} जम्मा अभिलेख`
              : `${serverPagination.total} total records`
            : lang === 'ne'
              ? `${new Intl.NumberFormat('ne-NP').format(processed.length)} अभिलेख`
              : `${processed.length} records`}
        </div>
      </div>

      <div className="max-w-full overflow-x-auto">
        <table className="w-full min-w-max text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`py-3 px-4 whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {col.sortable !== false ? (
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>                      {tText(col.label)}</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {loading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  {columns.map((col) => (
                    <td key={col.key} className="py-3 px-4">
                      <div className="h-4 bg-slate-100 rounded animate-pulse w-3/4" />
                    </td>
                  ))}
                </tr>
              ))
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-12 px-4 text-center">
                  <p className="text-sm font-medium text-slate-900">{tText(emptyTitle)}</p>
                  <p className="mt-1 text-xs text-slate-500">{tText(emptyMessage)}</p>
                  {emptyAction && <div className="mt-4"><LocalizedContent>{emptyAction}</LocalizedContent></div>}
                </td>
              </tr>
            ) : (
              visibleRows.map((row, rIdx) => (
                <tr key={row._id || row.id || rIdx} className="hover:bg-slate-50/80 transition-colors">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`py-3 px-4 text-slate-700 ${
                        col.align === 'right' ? 'text-right tabular-nums' : ''
                      } ${col.mono ? 'font-mono-tabular' : ''}`}
                    >
                      {col.render ? (
                        <LocalizedContent>{col.render(row)}</LocalizedContent>
                      ) : (
                        tText(String(row[col.key] ?? '—'))
                      )}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span className="tabular-nums">
            {lang === 'ne'
              ? `पृष्ठ ${new Intl.NumberFormat('ne-NP').format(currentPage)} मध्ये ${new Intl.NumberFormat('ne-NP').format(totalPages)}`
              : `Page ${currentPage} of ${totalPages}`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => handlePageMove(currentPage - 1)}
              className="p-1.5 border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              aria-label={tText('Previous page')}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => handlePageMove(currentPage + 1)}
              className="p-1.5 border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              aria-label={tText('Next page')}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
