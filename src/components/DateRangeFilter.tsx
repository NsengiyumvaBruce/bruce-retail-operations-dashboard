import type { DateRangePreset } from '../types';

interface DateRangeFilterProps {
  preset: DateRangePreset;
  customStart: string;
  customEnd: string;
  onPresetChange: (preset: DateRangePreset) => void;
  onCustomStartChange: (value: string) => void;
  onCustomEndChange: (value: string) => void;
}

const PRESETS: { id: DateRangePreset; label: string }[] = [
  { id: 'all', label: 'All Time' },
  { id: '90d', label: '90 Days' },
  { id: '30d', label: '30 Days' },
  { id: 'month', label: 'This Month' },
  { id: 'custom', label: 'Custom' },
];

export function DateRangeFilter({
  preset,
  customStart,
  customEnd,
  onPresetChange,
  onCustomStartChange,
  onCustomEndChange,
}: DateRangeFilterProps) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <div
        className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-slate-200 bg-slate-100 p-1 sm:gap-1"
        role="group"
        aria-label="Date range filter"
      >
        {PRESETS.map((item) => {
          const active = preset === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onPresetChange(item.id)}
              aria-pressed={active}
              className={`rounded-md px-2 py-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors sm:px-2.5 sm:text-xs ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {preset === 'custom' ? (
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="global-start-date">
            Start date
          </label>
          <input
            id="global-start-date"
            type="date"
            value={customStart}
            onChange={(e) => onCustomStartChange(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
          />
          <span className="text-xs text-slate-400">to</span>
          <label className="sr-only" htmlFor="global-end-date">
            End date
          </label>
          <input
            id="global-end-date"
            type="date"
            value={customEnd}
            onChange={(e) => onCustomEndChange(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
          />
        </div>
      ) : null}
    </div>
  );
}
