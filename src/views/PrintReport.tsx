import type {
  DateBounds,
  DerivedInventoryItem,
  ExpenseRecord,
  FinancialSummary,
  InsightItem,
} from '../types';
import {
  formatMarginPercent,
  formatNumber,
  formatRWF,
  generateExpenseCategoryBreakdown,
} from '../utils/calculations';

interface PrintReportProps {
  bounds: DateBounds;
  summary: FinancialSummary;
  filteredExpenses: ExpenseRecord[];
  inventory: DerivedInventoryItem[];
  insights: InsightItem[];
}

export function PrintReport({
  bounds,
  summary,
  filteredExpenses,
  inventory,
  insights,
}: PrintReportProps) {
  const expCategories = generateExpenseCategoryBreakdown(filteredExpenses);
  const restockItems = inventory
    .filter((i) => i.stockStatus !== 'IN STOCK')
    .sort((a, b) => a.currentStock - b.currentStock);

  return (
    <div className="print-only hidden bg-white text-slate-900">
      <header className="mb-6 border-b-2 border-slate-900 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              BRUCE RETAIL LTD
            </h1>
            <p className="text-sm text-slate-600">
              Business Operations &amp; Financial Management Report
            </p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <p className="font-semibold text-slate-900">Period: {bounds.label}</p>
            <p>Currency: Rwandan Francs (RWF)</p>
            <p>DEMONSTRATION DATA (Fictional)</p>
          </div>
        </div>
      </header>

      <section className="mb-6 grid grid-cols-4 gap-3 print-break-inside-avoid">
        {[
          { label: 'Total Revenue', value: formatRWF(summary.totalRevenue) },
          { label: 'Gross Profit', value: formatRWF(summary.grossProfit) },
          { label: 'Operating Expenses', value: formatRWF(summary.operatingExpenses) },
          { label: 'Net Operating Profit', value: formatRWF(summary.netOperatingProfit) },
          { label: 'Total Orders', value: formatNumber(summary.totalOrders) },
          { label: 'Units Sold', value: formatNumber(summary.unitsSold) },
          { label: 'Avg Order Value', value: formatRWF(summary.averageOrderValue) },
          { label: 'Restock Alerts', value: formatNumber(restockItems.length) },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded border border-slate-300 p-3">
            <p className="text-[11px] text-slate-500">{kpi.label}</p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </section>

      <section className="mb-6 print-break-inside-avoid">
        <h2 className="mb-2 text-sm font-bold text-slate-900">
          Income Statement Summary ({bounds.label})
        </h2>
        <table className="w-full border border-slate-300 text-xs">
          <thead className="bg-slate-100">
            <tr>
              <th className="border-b border-slate-300 px-3 py-2 text-left">Line Item</th>
              <th className="border-b border-slate-300 px-3 py-2 text-right">Amount (RWF)</th>
              <th className="border-b border-slate-300 px-3 py-2 text-right">% of Revenue</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border-b border-slate-200 px-3 py-1.5 font-medium">Total Revenue</td>
              <td className="border-b border-slate-200 px-3 py-1.5 text-right font-mono">{formatRWF(summary.totalRevenue)}</td>
              <td className="border-b border-slate-200 px-3 py-1.5 text-right font-mono">100.0%</td>
            </tr>
            <tr>
              <td className="border-b border-slate-200 px-3 py-1.5 pl-6">Less: Cost of Goods Sold</td>
              <td className="border-b border-slate-200 px-3 py-1.5 text-right font-mono">({formatRWF(summary.costOfGoodsSold)})</td>
              <td className="border-b border-slate-200 px-3 py-1.5 text-right font-mono">
                {summary.totalRevenue > 0 ? formatMarginPercent((summary.costOfGoodsSold / summary.totalRevenue) * 100) : '0.0%'}
              </td>
            </tr>
            <tr className="bg-slate-50 font-semibold">
              <td className="border-b border-slate-300 px-3 py-1.5">Gross Profit</td>
              <td className="border-b border-slate-300 px-3 py-1.5 text-right font-mono">{formatRWF(summary.grossProfit)}</td>
              <td className="border-b border-slate-300 px-3 py-1.5 text-right font-mono">{formatMarginPercent(summary.grossProfitMargin)}</td>
            </tr>
            {expCategories.map((c) => (
              <tr key={c.label}>
                <td className="border-b border-slate-200 px-3 py-1 pl-6">{c.label}</td>
                <td className="border-b border-slate-200 px-3 py-1 text-right font-mono">({formatRWF(c.value)})</td>
                <td className="border-b border-slate-200 px-3 py-1 text-right font-mono">
                  {summary.totalRevenue > 0 ? formatMarginPercent((c.value / summary.totalRevenue) * 100) : '0.0%'}
                </td>
              </tr>
            ))}
            <tr className="bg-slate-100 font-bold">
              <td className="px-3 py-2">Net Operating Profit</td>
              <td className="px-3 py-2 text-right font-mono">{formatRWF(summary.netOperatingProfit)}</td>
              <td className="px-3 py-2 text-right font-mono">{formatMarginPercent(summary.netProfitMargin)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      {restockItems.length > 0 ? (
        <section className="mb-6 print-break-inside-avoid">
          <h2 className="mb-2 text-sm font-bold text-slate-900">Restocking Action List</h2>
          <table className="w-full border border-slate-300 text-xs">
            <thead className="bg-slate-100">
              <tr>
                <th className="border-b border-slate-300 px-3 py-1.5 text-left">SKU</th>
                <th className="border-b border-slate-300 px-3 py-1.5 text-left">Product</th>
                <th className="border-b border-slate-300 px-3 py-1.5 text-right">Current Stock</th>
                <th className="border-b border-slate-300 px-3 py-1.5 text-right">Reorder Level</th>
                <th className="border-b border-slate-300 px-3 py-1.5 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {restockItems.map((i) => (
                <tr key={i.id}>
                  <td className="border-b border-slate-200 px-3 py-1.5 font-mono">{i.sku}</td>
                  <td className="border-b border-slate-200 px-3 py-1.5">{i.name}</td>
                  <td className="border-b border-slate-200 px-3 py-1.5 text-right font-mono">{i.currentStock}</td>
                  <td className="border-b border-slate-200 px-3 py-1.5 text-right font-mono">{i.reorderLevel}</td>
                  <td className="border-b border-slate-200 px-3 py-1.5 font-semibold">{i.stockStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <section className="print-break-inside-avoid">
        <h2 className="mb-2 text-sm font-bold text-slate-900">Key Management Insights</h2>
        <ul className="space-y-2 text-xs">
          {insights.map((ins) => (
            <li key={ins.id} className="border-b border-slate-200 pb-2">
              <p className="font-semibold">
                {ins.category}: {ins.headline} ({ins.metricValue})
              </p>
              <p className="text-slate-600">{ins.recommendation}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
