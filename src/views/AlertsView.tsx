import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Info,
  PackageX,
  Receipt,
  TrendingDown,
} from 'lucide-react';
import type { BusinessAlert, BusinessAlertCategory, NavView } from '../types';

interface AlertsViewProps {
  alerts: BusinessAlert[];
  onNavigate: (view: NavView) => void;
}

const CATEGORY_META: Record<
  BusinessAlertCategory | 'all',
  { label: string; icon?: React.ComponentType<{ className?: string }> }
> = {
  all: { label: 'All Alerts' },
  inventory: { label: 'Low Inventory', icon: PackageX },
  expense: { label: 'Unusual Expenses', icon: Receipt },
  sales: { label: 'Declining Sales', icon: TrendingDown },
  order: { label: 'Pending Orders', icon: ClipboardList },
};

export function AlertsView({ alerts, onNavigate }: AlertsViewProps) {
  const [category, setCategory] = useState<BusinessAlertCategory | 'all'>('all');

  const filtered = useMemo(
    () => (category === 'all' ? alerts : alerts.filter((a) => a.category === category)),
    [alerts, category],
  );

  const criticalCount = alerts.filter((a) => a.severity === 'critical').length;
  const warningCount = alerts.filter((a) => a.severity === 'warning').length;
  const infoCount = alerts.filter((a) => a.severity === 'info').length;

  return (
    <div className="space-y-5">
      <section className="exec-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Automated Business Alerts
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Automatically flags low stock, unusual expenses, declining sales, and pending orders directly from your live records.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium tabular-nums">
            <span className="text-red-700">{criticalCount} critical</span>
            <span className="text-orange-700">{warningCount} warning</span>
            <span className="text-blue-700">{infoCount} info</span>
          </div>
        </div>

        <div
          role="group"
          aria-label="Filter alerts by category"
          className="mt-4 flex flex-wrap items-center gap-1.5"
        >
          {(Object.keys(CATEGORY_META) as (BusinessAlertCategory | 'all')[]).map((key) => {
            const count =
              key === 'all' ? alerts.length : alerts.filter((a) => a.category === key).length;
            const active = category === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(key)}
                aria-pressed={active}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#0c192c] bg-[#0c192c] text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {CATEGORY_META[key].label} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {filtered.length === 0 ? (
        <section className="exec-surface flex flex-col items-center justify-center px-6 py-12 text-center">
          <CheckCircle2 className="h-8 w-8 text-green-700" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-semibold text-slate-900">
            No alerts in this category
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Current records show no flagged issues here. New alerts appear automatically if stock drops, expenses spike, sales decline, or orders remain pending.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((alert) => {
            const Icon =
              alert.severity === 'critical' || alert.severity === 'warning'
                ? AlertTriangle
                : Info;
            const accent =
              alert.severity === 'critical'
                ? 'text-red-700'
                : alert.severity === 'warning'
                  ? 'text-orange-700'
                  : 'text-blue-700';

            return (
              <article key={alert.id} className="exec-surface flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                      <Icon className={`h-4 w-4 shrink-0 ${accent}`} aria-hidden="true" />
                      <span className="uppercase tracking-wide text-[11px]">
                        {CATEGORY_META[alert.category].label} · {alert.severity}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-slate-400">{alert.metricLabel}</div>
                      <div className={`font-mono text-sm font-semibold tabular-nums ${accent}`}>
                        {alert.metricValue}
                      </div>
                    </div>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-slate-900">{alert.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{alert.detail}</p>
                </div>

                <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-slate-500">Recommendation</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
                      {alert.recommendation}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(alert.targetView)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    {alert.actionLabel}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
