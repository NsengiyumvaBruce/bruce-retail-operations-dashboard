import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { SortState } from '../utils/tableSort';

interface SortableHeaderProps<K extends string> {
  label: string;
  sortKey: K;
  sort: SortState<K>;
  onSort: (key: K) => void;
  align?: 'left' | 'right';
  className?: string;
}

export function SortableHeader<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  align = 'left',
  className = '',
}: SortableHeaderProps<K>) {
  const active = sort.key === sortKey;
  const ariaSort = active
    ? sort.direction === 'asc'
      ? 'ascending'
      : 'descending'
    : 'none';

  return (
    <th
      aria-sort={ariaSort}
      className={`font-semibold whitespace-nowrap ${
        align === 'right' ? 'text-right' : 'text-left'
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 rounded px-0.5 py-0.5 transition-colors hover:text-slate-900 ${
          active ? 'text-slate-900' : 'text-slate-600'
        } ${align === 'right' ? 'flex-row-reverse' : ''}`}
      >
        <span>{label}</span>
        {active ? (
          sort.direction === 'asc' ? (
            <ArrowUp className="h-3 w-3 shrink-0 text-blue-700" aria-hidden="true" />
          ) : (
            <ArrowDown className="h-3 w-3 shrink-0 text-blue-700" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
        )}
      </button>
    </th>
  );
}
