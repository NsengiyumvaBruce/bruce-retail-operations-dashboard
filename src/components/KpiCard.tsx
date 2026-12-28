import { TrendingDown, TrendingUp } from 'lucide-react';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import { formatPercent } from '../utils/calculations';

interface KpiCardProps {
  label: string;
  value: string;
  /** Optional raw numeric value for smooth animated transitions when data changes */
  numericValue?: number;
  formatter?: (n: number) => string;
  icon?: React.ComponentType<{ className?: string }>;
  deltaPct?: number | null;
  comparisonText?: string;
  /** When true (e.g. Expenses), an increase is orange/unfavorable and a decrease is green/favorable */
  invertTrend?: boolean;
  tone?: 'default' | 'positive' | 'warning' | 'critical';
  helper?: string;
  /** Optional 0..100 fill ratio for the subtle bottom indicator bar */
  indicatorPercent?: number;
  onClick?: () => void;
}

export function KpiCard({
  label,
  value,
  numericValue,
  formatter,
  icon: Icon,
  deltaPct = null,
  comparisonText,
  invertTrend = false,
  tone = 'default',
  helper,
  indicatorPercent,
  onClick,
}: KpiCardProps) {
  const animated = useAnimatedNumber(numericValue ?? 0);
  const renderedValue =
    numericValue !== undefined && formatter ? formatter(Math.round(animated)) : value;

  const valueColor =
    tone === 'positive'
      ? 'text-green-700'
      : tone === 'warning'
        ? 'text-orange-700'
        : tone === 'critical'
          ? 'text-red-700'
          : 'text-slate-900';

  const iconWrapClass =
    tone === 'positive'
      ? 'bg-green-50 text-green-700'
      : tone === 'warning'
        ? 'bg-orange-50 text-orange-700'
        : tone === 'critical'
          ? 'bg-red-50 text-red-700'
          : 'bg-slate-100 text-slate-700';

  const barColor =
    tone === 'positive'
      ? 'bg-green-600'
      : tone === 'warning'
        ? 'bg-orange-500'
        : tone === 'critical'
          ? 'bg-red-600'
          : 'bg-slate-900';

  const hasDelta = deltaPct !== null && Number.isFinite(deltaPct);
  const isUp = hasDelta && (deltaPct as number) > 0;
  const isGood = hasDelta
    ? invertTrend
      ? (deltaPct as number) <= 0
      : (deltaPct as number) >= 0
    : true;

  const clampedBar =
    indicatorPercent !== undefined
      ? Math.max(4, Math.min(100, indicatorPercent))
      : undefined;

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {Icon ? (
          <span
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconWrapClass}`}
            aria-hidden="true"
          >
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>

      <p
        className={`mt-2.5 font-mono text-xl font-semibold tracking-tight tabular-nums sm:text-[22px] ${valueColor}`}
      >
        {renderedValue}
      </p>

      <div className="mt-2 flex items-center gap-1.5 text-xs">
        {hasDelta ? (
          <>
            <span
              className={`inline-flex items-center gap-1 font-mono font-medium tabular-nums ${
                isGood ? 'text-green-700' : 'text-orange-700'
              }`}
            >
              {isUp ? (
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {formatPercent(deltaPct)}
            </span>
            {comparisonText ? (
              <span className="truncate text-slate-500">{comparisonText}</span>
            ) : null}
          </>
        ) : (
          <span className="truncate text-slate-500">
            {helper ?? comparisonText ?? 'All recorded periods'}
          </span>
        )}
      </div>

      {clampedBar !== undefined ? (
        <div
          className="mt-3.5 h-1 w-full overflow-hidden rounded-full bg-slate-100"
          aria-hidden="true"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
            style={{ width: `${clampedBar}%` }}
          />
        </div>
      ) : null}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="exec-surface exec-surface-hover w-full px-5 py-4 text-left print-break-inside-avoid"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="exec-surface px-5 py-4 print-break-inside-avoid">
      {content}
    </div>
  );
}
