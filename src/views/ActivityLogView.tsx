import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { Pagination } from '../components/Pagination';
import type { ActivityAction, ActivityLogEntry, ActivityOrigin } from '../types';
import { filterActivityLog, formatActivityTimestamp } from '../utils/activityLog';
import { downloadCSV } from '../utils/csv';
import { paginateItems } from '../utils/executive';

interface ActivityLogViewProps {
  entries: ActivityLogEntry[];
}

const ACTION_LABELS: Record<ActivityAction, string> = {
  added: 'Added',
  edited: 'Edited',
  deleted: 'Deleted',
  status_changed: 'Status Changed',
  stock_adjusted: 'Stock Adjusted',
  reset: 'Demo Reset',
};

export function ActivityLogView({ entries }: ActivityLogViewProps) {
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<ActivityAction | 'all'>('all');
  const [originFilter, setOriginFilter] = useState<ActivityOrigin | 'all'>('all');
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () =>
      filterActivityLog(entries, {
        query,
        action: actionFilter,
        origin: originFilter,
      }),
    [entries, query, actionFilter, originFilter],
  );

  const paged = useMemo(() => paginateItems(filtered, page, 12), [filtered, page]);

  const visitorCount = entries.filter((e) => e.origin === 'visitor_action').length;
  const seedCount = entries.filter((e) => e.origin === 'demo_seed').length;

  const handleExportCSV = () => {
    downloadCSV(
      'bruce-retail-activity-log.csv',
      ['Timestamp', 'Action', 'Entity', 'Origin', 'Reference', 'Summary'],
      filtered.map((e) => [
        e.timestamp,
        ACTION_LABELS[e.action],
        e.entity,
        e.origin === 'demo_seed' ? 'Demo Baseline (Fictional)' : 'Visitor Action (Demo)',
        e.reference ?? '',
        e.summary,
      ]),
    );
  };

  return (
    <div className="space-y-4">
      <section className="exec-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Audit &amp; Activity Log
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600">
              Records additions, edits, deletions, status updates, stock adjustments, and demo resets with timestamps.{' '}
              <span className="font-semibold text-slate-800">
                All entries reflect demonstration activity inside this browser — never real commercial transactions.
              </span>
            </p>
            <p className="mt-2 font-mono text-xs text-slate-500 tabular-nums">
              {visitorCount} visitor demo edits · {seedCount} baseline sample records
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search summary, entity, or reference…"
              aria-label="Search activity log"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-8 text-xs text-slate-900"
            />
          </div>

          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value as ActivityAction | 'all');
              setPage(1);
            }}
            aria-label="Filter by action type"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
          >
            <option value="all">All actions</option>
            {(Object.keys(ACTION_LABELS) as ActivityAction[]).map((a) => (
              <option key={a} value={a}>
                {ACTION_LABELS[a]}
              </option>
            ))}
          </select>

          <select
            value={originFilter}
            onChange={(e) => {
              setOriginFilter(e.target.value as ActivityOrigin | 'all');
              setPage(1);
            }}
            aria-label="Filter by record origin"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
          >
            <option value="all">All origins</option>
            <option value="visitor_action">Visitor Action (Demo)</option>
            <option value="demo_seed">Demo Baseline</option>
          </select>
        </div>
      </section>

      <section className="exec-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-5 py-3 font-semibold">Timestamp</th>
                <th className="px-3 py-3 font-semibold">Action</th>
                <th className="px-3 py-3 font-semibold">Origin</th>
                <th className="px-3 py-3 font-semibold">Reference</th>
                <th className="px-5 py-3 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    No activity entries match your filters.
                  </td>
                </tr>
              ) : (
                paged.items.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3 font-mono whitespace-nowrap tabular-nums text-slate-600">
                      {formatActivityTimestamp(entry.timestamp)}
                    </td>
                    <td
                      className={`px-3 py-3 font-semibold whitespace-nowrap ${
                        entry.action === 'deleted'
                          ? 'text-red-700'
                          : entry.action === 'added'
                            ? 'text-green-700'
                            : entry.action === 'reset'
                              ? 'text-orange-700'
                              : 'text-slate-800'
                      }`}
                    >
                      {ACTION_LABELS[entry.action]}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-semibold ${
                          entry.origin === 'demo_seed' ? 'text-slate-500' : 'text-blue-700'
                        }`}
                      >
                        {entry.origin === 'demo_seed'
                          ? 'Demo Baseline'
                          : 'Visitor Action (Demo)'}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono whitespace-nowrap text-slate-600">
                      {entry.reference ?? '—'}
                    </td>
                    <td className="px-5 py-3 text-slate-800">{entry.summary}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={paged.page}
          totalPages={paged.totalPages}
          totalItems={paged.totalItems}
          startIndex={paged.startIndex}
          endIndex={paged.endIndex}
          onPageChange={setPage}
        />
      </section>
    </div>
  );
}
