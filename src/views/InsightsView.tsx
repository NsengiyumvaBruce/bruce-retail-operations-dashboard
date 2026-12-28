import { AlertTriangle, CheckCircle2, Info, TrendingUp } from 'lucide-react';
import type { DateBounds, InsightItem, NavView } from '../types';

interface InsightsViewProps {
  bounds: DateBounds;
  insights: InsightItem[];
  onNavigate: (view: NavView) => void;
}

export function InsightsView({ bounds, insights, onNavigate }: InsightsViewProps) {
  const criticalCount = insights.filter((i) => i.severity === 'critical').length;
  const warningCount = insights.filter((i) => i.severity === 'warning').length;
  const positiveCount = insights.filter((i) => i.severity === 'positive').length;

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Automated Business Intelligence ({bounds.label})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Every finding below is calculated directly from current sales, expense, and inventory records — zero fabricated estimates.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium">
            <span className="text-green-700">{positiveCount} positive</span>
            <span className="text-orange-700">{warningCount} watch</span>
            <span className="text-red-700">{criticalCount} critical</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {insights.map((item) => {
          const accentText =
            item.severity === 'critical'
              ? 'text-red-700'
              : item.severity === 'warning'
                ? 'text-orange-700'
                : item.severity === 'positive'
                  ? 'text-green-700'
                  : 'text-slate-700';

          const Icon =
            item.severity === 'critical' || item.severity === 'warning'
              ? AlertTriangle
              : item.severity === 'positive'
                ? CheckCircle2
                : Info;

          return (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <Icon className={`h-4 w-4 shrink-0 ${accentText}`} aria-hidden="true" />
                    <span>{item.category}</span>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-400">{item.metricLabel}</div>
                    <div className={`font-mono text-sm font-semibold tabular-nums ${accentText}`}>
                      {item.metricValue}
                    </div>
                  </div>
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">{item.headline}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.detail}</p>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="text-[11px] font-semibold text-slate-500">
                  Recommended Action
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">
                  {item.recommendation}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Action Matrix Summary */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-slate-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">Management Action Matrix</h3>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="font-medium text-blue-700 hover:underline"
            >
              Open Inventory
            </button>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="font-medium text-blue-700 hover:underline"
            >
              Open Expenses
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-5 py-3 font-semibold">Area</th>
                <th className="px-3 py-3 font-semibold">Priority</th>
                <th className="px-3 py-3 font-semibold">Key Metric</th>
                <th className="px-5 py-3 font-semibold">Next Operational Step</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {insights.map((item) => (
                <tr key={item.id}>
                  <td className="px-5 py-3 font-medium whitespace-nowrap text-slate-900">
                    {item.category}
                  </td>
                  <td
                    className={`px-3 py-3 font-semibold whitespace-nowrap ${
                      item.severity === 'critical'
                        ? 'text-red-700'
                        : item.severity === 'warning'
                          ? 'text-orange-700'
                          : item.severity === 'positive'
                            ? 'text-green-700'
                            : 'text-slate-600'
                    }`}
                  >
                    {item.severity === 'critical'
                      ? 'High (Immediate)'
                      : item.severity === 'warning'
                        ? 'Medium (Review)'
                        : item.severity === 'positive'
                          ? 'Maintain'
                          : 'Monitor'}
                  </td>
                  <td className="px-3 py-3 font-mono whitespace-nowrap tabular-nums text-slate-800">
                    {item.metricValue}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{item.recommendation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
