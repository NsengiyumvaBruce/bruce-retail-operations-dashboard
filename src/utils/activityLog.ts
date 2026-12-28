import type {
  ActivityAction,
  ActivityEntity,
  ActivityLogEntry,
  ActivityOrigin,
} from '../types';

export const MAX_ACTIVITY_ENTRIES = 200;

export function createActivityEntry(params: {
  action: ActivityAction;
  entity: ActivityEntity;
  summary: string;
  origin?: ActivityOrigin;
  reference?: string;
  timestamp?: string;
}): ActivityLogEntry {
  return {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: params.timestamp ?? new Date().toISOString(),
    action: params.action,
    entity: params.entity,
    summary: params.summary,
    origin: params.origin ?? 'visitor_action',
    reference: params.reference,
  };
}

export function appendActivityLog(
  existing: ActivityLogEntry[],
  entry: ActivityLogEntry,
  maxEntries = MAX_ACTIVITY_ENTRIES,
): ActivityLogEntry[] {
  return [entry, ...existing].slice(0, maxEntries);
}

/**
 * Baseline seed entries clearly marked as demonstration records so visitors can
 * distinguish sample history from their own live edits.
 */
export function createSeedActivityLog(): ActivityLogEntry[] {
  return [
    {
      id: 'act-seed-1',
      timestamp: '2026-12-26T08:00:00.000Z',
      action: 'added',
      entity: 'system',
      summary:
        'Loaded BRUCE RETAIL LTD demonstration dataset (36 sales, 18 expenses, 12 products).',
      origin: 'demo_seed',
      reference: 'DEMO-BASELINE',
    },
    {
      id: 'act-seed-2',
      timestamp: '2026-12-25T14:20:00.000Z',
      action: 'added',
      entity: 'order',
      summary: 'Sample pending order ORD-2026-1036 created (Executive Ballpoint Box × 5).',
      origin: 'demo_seed',
      reference: 'ORD-2026-1036',
    },
    {
      id: 'act-seed-3',
      timestamp: '2026-12-24T09:15:00.000Z',
      action: 'added',
      entity: 'expense',
      summary: 'Sample expense recorded: December retail staff payroll and bonus (RWF 390,000).',
      origin: 'demo_seed',
      reference: 'exp-1018',
    },
  ];
}

export function filterActivityLog(
  entries: ActivityLogEntry[],
  filters: {
    query?: string;
    action?: ActivityAction | 'all';
    origin?: ActivityOrigin | 'all';
  },
): ActivityLogEntry[] {
  const q = (filters.query ?? '').trim().toLowerCase();
  return entries.filter((entry) => {
    if (filters.action && filters.action !== 'all' && entry.action !== filters.action) {
      return false;
    }
    if (filters.origin && filters.origin !== 'all' && entry.origin !== filters.origin) {
      return false;
    }
    if (!q) return true;
    return (
      entry.summary.toLowerCase().includes(q) ||
      entry.entity.toLowerCase().includes(q) ||
      (entry.reference ?? '').toLowerCase().includes(q)
    );
  });
}

export function formatActivityTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
