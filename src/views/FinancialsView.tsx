import { useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js/auto';
import { Download, FileDown, Printer } from 'lucide-react';
import { ChartCanvas, ChartPanel } from '../components/ChartCard';
import { KpiCard } from '../components/KpiCard';
import type {
  ComparisonGranularity,
  DateBounds,
  ExpenseRecord,
  FinancialSummary,
  SaleTransaction,
} from '../types';
import {
  formatCompactRWF,
  formatMarginPercent,
  formatPercent,
  formatRWF,
  generateExpenseCategoryBreakdown,
  generateMonthlySeries,
  generateWeeklyOrMonthlySeries,
} from '../utils/calculations';
import { buildPeriodComparison } from '../utils/comparisons';
import { downloadCSV } from '../utils/csv';

interface FinancialsViewProps {
  bounds: DateBounds;
  summary: FinancialSummary;
  filteredSales: SaleTransaction[];
  filteredExpenses: ExpenseRecord[];
  allSales: SaleTransaction[];
  allExpenses: ExpenseRecord[];
  onPrintReport: () => void;
  onExportPdf: () => void;
  pdfExporting?: boolean;
}

export function FinancialsView({
  bounds,
  summary,
  filteredSales,
  filteredExpenses,
  allSales,
  allExpenses,
  onPrintReport,
  onExportPdf,
  pdfExporting = false,
}: FinancialsViewProps) {
  const [chartScope, setChartScope] = useState<'period' | 'all'>('period');
  const [comparisonGranularity, setComparisonGranularity] =
    useState<ComparisonGranularity>('monthly');

  const comparison = useMemo(
    () => buildPeriodComparison(allSales, allExpenses, comparisonGranularity),
    [allSales, allExpenses, comparisonGranularity],
  );

  const expenseByCategory = useMemo(
    () => generateExpenseCategoryBreakdown(filteredExpenses),
    [filteredExpenses],
  );

  const monthlySeries = useMemo(
    () => generateMonthlySeries(allSales, allExpenses),
    [allSales, allExpenses],
  );

  const chartSeries = useMemo(
    () =>
      chartScope === 'period'
        ? generateWeeklyOrMonthlySeries(filteredSales, filteredExpenses)
        : monthlySeries,
    [chartScope, filteredSales, filteredExpenses, monthlySeries],
  );

  const comparisonConfig = useMemo<ChartConfiguration<'bar'>>(
    () => ({
      type: 'bar',
      data: {
        labels: chartSeries.map((m) => m.label),
        datasets: [
          {
            label: 'Gross Profit',
            data: chartSeries.map((m) => m.grossProfit),
            backgroundColor: '#16a34a',
            borderRadius: 4,
          },
          {
            label: 'Operating Expenses',
            data: chartSeries.map((m) => m.expenses),
            backgroundColor: '#ea580c',
            borderRadius: 4,
          },
          {
            label: 'Net Operating Profit',
            data: chartSeries.map((m) => m.netProfit),
            backgroundColor: '#0f172a',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { boxWidth: 10, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${formatRWF(Number(ctx.parsed.y))}`,
            },
          },
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            grid: { color: '#e2e8f0' },
            ticks: {
              callback: (v) => formatCompactRWF(Number(v)),
              font: { family: '"IBM Plex Mono", monospace', size: 11 },
            },
          },
        },
      },
    }),
    [chartSeries],
  );

  const marginsConfig = useMemo<ChartConfiguration<'line'>>(
    () => ({
      type: 'line',
      data: {
        labels: chartSeries.map((m) => m.label),
        datasets: [
          {
            label: 'Gross Profit Margin (%)',
            data: chartSeries.map((m) =>
              m.revenue > 0 ? Number(((m.grossProfit / m.revenue) * 100).toFixed(1)) : 0,
            ),
            borderColor: '#16a34a',
            backgroundColor: '#16a34a',
            borderWidth: 2.5,
            tension: 0.2,
            pointRadius: 4,
          },
          {
            label: 'Net Profit Margin (%)',
            data: chartSeries.map((m) =>
              m.revenue > 0 ? Number(((m.netProfit / m.revenue) * 100).toFixed(1)) : 0,
            ),
            borderColor: '#1d4ed8',
            backgroundColor: '#1d4ed8',
            borderWidth: 2.5,
            tension: 0.2,
            pointRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { boxWidth: 10, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${Number(ctx.parsed.y).toFixed(1)}%`,
            },
          },
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            grid: { color: '#e2e8f0' },
            ticks: {
              callback: (v) => `${v}%`,
              font: { family: '"IBM Plex Mono", monospace', size: 11 },
            },
          },
        },
      },
    }),
    [chartSeries],
  );

  const handleExportCSV = () => {
    const rows: (string | number)[][] = [
      ['Total Revenue', summary.totalRevenue, '100.0%'],
      ['Cost of Goods Sold (COGS)', summary.costOfGoodsSold, summary.totalRevenue > 0 ? `${((summary.costOfGoodsSold / summary.totalRevenue) * 100).toFixed(1)}%` : '0.0%'],
      ['Gross Profit', summary.grossProfit, formatMarginPercent(summary.grossProfitMargin)],
      ...expenseByCategory.map((e) => [
        `Expense: ${e.label}`,
        e.value,
        summary.totalRevenue > 0 ? `${((e.value / summary.totalRevenue) * 100).toFixed(1)}%` : '0.0%',
      ]),
      ['Total Operating Expenses', summary.operatingExpenses, summary.totalRevenue > 0 ? `${((summary.operatingExpenses / summary.totalRevenue) * 100).toFixed(1)}%` : '0.0%'],
      ['Net Operating Profit', summary.netOperatingProfit, formatMarginPercent(summary.netProfitMargin)],
    ];
    downloadCSV(
      'bruce-retail-financial-statement.csv',
      ['Line Item', 'Amount (RWF)', '% of Revenue'],
      rows,
    );
  };

  const pctOfRev = (val: number) =>
    summary.totalRevenue > 0 ? `${((val / summary.totalRevenue) * 100).toFixed(1)}%` : '0.0%';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total Revenue" value={formatRWF(summary.totalRevenue)} helper={bounds.label} />
        <KpiCard
          label="Gross Profit"
          value={formatRWF(summary.grossProfit)}
          tone={summary.grossProfit >= 0 ? 'positive' : 'critical'}
          helper={`Gross Margin: ${formatMarginPercent(summary.grossProfitMargin)}`}
        />
        <KpiCard
          label="Operating Expenses"
          value={formatRWF(summary.operatingExpenses)}
          tone="warning"
          helper={`${pctOfRev(summary.operatingExpenses)} of completed revenue`}
        />
        <KpiCard
          label="Net Operating Profit"
          value={formatRWF(summary.netOperatingProfit)}
          tone={summary.netOperatingProfit >= 0 ? 'positive' : 'critical'}
          helper={`Net Margin: ${formatMarginPercent(summary.netProfitMargin)}`}
        />
      </div>

      {/* Profit & Loss Statement */}
      <section className="exec-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Income Statement (Profit &amp; Loss) — {bounds.label}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Gross profit measures product trading margin; net operating profit deducts all operating expenses.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onPrintReport}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print
            </button>
            <button
              type="button"
              onClick={onExportPdf}
              disabled={pdfExporting}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              {pdfExporting ? 'Generating PDF…' : 'Export PDF'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <th className="px-5 py-3 font-semibold">Line Item</th>
                <th className="px-5 py-3 text-right font-semibold">Amount (RWF)</th>
                <th className="px-5 py-3 text-right font-semibold">% of Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              <tr>
                <td className="px-5 py-3 font-medium text-slate-900">Total Completed Revenue</td>
                <td className="px-5 py-3 text-right font-mono font-medium tabular-nums text-slate-900">
                  {formatRWF(summary.totalRevenue)}
                </td>
                <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-600">
                  {summary.totalRevenue > 0 ? '100.0%' : '0.0%'}
                </td>
              </tr>
              <tr>
                <td className="px-5 py-3 pl-9 text-slate-600">Less: Cost of Goods Sold (COGS)</td>
                <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-600">
                  ({formatRWF(summary.costOfGoodsSold)})
                </td>
                <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-500">
                  {pctOfRev(summary.costOfGoodsSold)}
                </td>
              </tr>
              <tr className="border-y border-slate-200 bg-slate-50/70">
                <td className="px-5 py-3.5 font-semibold text-slate-900">
                  Gross Profit (Revenue − COGS)
                </td>
                <td
                  className={`px-5 py-3.5 text-right font-mono font-semibold tabular-nums ${
                    summary.grossProfit >= 0 ? 'text-green-700' : 'text-red-700'
                  }`}
                >
                  {formatRWF(summary.grossProfit)}
                </td>
                <td className="px-5 py-3.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                  {formatMarginPercent(summary.grossProfitMargin)}
                </td>
              </tr>

              <tr>
                <td colSpan={3} className="px-5 pt-4 pb-2 text-xs font-semibold text-slate-500">
                  Operating Expenses Breakdown
                </td>
              </tr>
              {expenseByCategory.length === 0 ? (
                <tr>
                  <td className="px-5 py-2 pl-9 text-xs text-slate-400" colSpan={3}>
                    No operating expenses recorded for this period.
                  </td>
                </tr>
              ) : (
                expenseByCategory.map((item) => (
                  <tr key={item.label}>
                    <td className="px-5 py-2 pl-9 text-slate-600">{item.label}</td>
                    <td className="px-5 py-2 text-right font-mono tabular-nums text-orange-700">
                      ({formatRWF(item.value)})
                    </td>
                    <td className="px-5 py-2 text-right font-mono tabular-nums text-slate-500">
                      {pctOfRev(item.value)}
                    </td>
                  </tr>
                ))
              )}

              <tr className="border-t border-slate-200">
                <td className="px-5 py-3 font-medium text-slate-900">Total Operating Expenses</td>
                <td className="px-5 py-3 text-right font-mono font-medium tabular-nums text-orange-700">
                  ({formatRWF(summary.operatingExpenses)})
                </td>
                <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-600">
                  {pctOfRev(summary.operatingExpenses)}
                </td>
              </tr>

              <tr className="border-t-2 border-slate-900 bg-slate-50">
                <td className="px-5 py-4 font-bold text-slate-900">
                  Net Operating Profit (Gross Profit − Expenses)
                </td>
                <td
                  className={`px-5 py-4 text-right font-mono text-base font-bold tabular-nums ${
                    summary.netOperatingProfit >= 0 ? 'text-green-700' : 'text-red-700'
                  }`}
                >
                  {formatRWF(summary.netOperatingProfit)}
                </td>
                <td
                  className={`px-5 py-4 text-right font-mono font-bold tabular-nums ${
                    summary.netProfitMargin >= 0 ? 'text-green-700' : 'text-red-700'
                  }`}
                >
                  {formatMarginPercent(summary.netProfitMargin)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Profitability Charts</h3>
          <div
            role="group"
            aria-label="Financial charts scope"
            className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs font-medium"
          >
            <button
              type="button"
              onClick={() => setChartScope('period')}
              aria-pressed={chartScope === 'period'}
              className={`rounded px-2.5 py-1 transition-colors whitespace-nowrap ${
                chartScope === 'period'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Selected Period
            </button>
            <button
              type="button"
              onClick={() => setChartScope('all')}
              aria-pressed={chartScope === 'all'}
              className={`rounded px-2.5 py-1 transition-colors whitespace-nowrap ${
                chartScope === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Months
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartPanel
            title="Gross Profit vs Operating Expenses vs Net Profit"
            subtitle={
              chartScope === 'period'
                ? `Financial comparison for ${bounds.label}`
                : 'Monthly financial comparison across all recorded data'
            }
            empty={chartSeries.length === 0}
          >
            <ChartCanvas
              config={comparisonConfig}
              heightClass="h-64"
              ariaLabel="Comparison of gross profit, operating expenses, and net profit"
              testId="chart-fin-comparison"
            />
          </ChartPanel>
          <ChartPanel
            title="Gross & Net Profit Margins (%)"
            subtitle={
              chartScope === 'period'
                ? `Profitability efficiency for ${bounds.label}`
                : 'Monthly profitability efficiency trends'
            }
            empty={chartSeries.length === 0}
          >
            <ChartCanvas
              config={marginsConfig}
              heightClass="h-64"
              ariaLabel="Gross and net profit margin percentage line chart"
              testId="chart-fin-margins"
            />
          </ChartPanel>
        </div>
      </div>

      {/* Period Comparison Table (Monthly / Quarterly / Yearly) */}
      <section className="exec-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Period Comparisons</h3>
            <p className="mt-0.5 text-xs text-slate-500">{comparison.note}</p>
          </div>
          <div
            role="group"
            aria-label="Comparison period granularity"
            className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium"
          >
            {(['monthly', 'quarterly', 'yearly'] as ComparisonGranularity[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setComparisonGranularity(g)}
                aria-pressed={comparisonGranularity === g}
                className={`rounded px-2.5 py-1 capitalize transition-colors whitespace-nowrap ${
                  comparisonGranularity === g
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-5 py-3 font-semibold">Period</th>
                <th className="px-3 py-3 text-right font-semibold">Orders</th>
                <th className="px-3 py-3 text-right font-semibold">Revenue</th>
                <th className="px-3 py-3 text-right font-semibold">Rev Δ</th>
                <th className="px-3 py-3 text-right font-semibold">COGS</th>
                <th className="px-3 py-3 text-right font-semibold">Gross Profit</th>
                <th className="px-3 py-3 text-right font-semibold">Op. Expenses</th>
                <th className="px-3 py-3 text-right font-semibold">Net Profit</th>
                <th className="px-5 py-3 text-right font-semibold">Net Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {comparison.rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-slate-500">
                    No financial records available for comparison.
                  </td>
                </tr>
              ) : (
                comparison.rows.map((m) => (
                  <tr key={m.key} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3 font-medium whitespace-nowrap text-slate-900">
                      {m.label}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600">
                      {m.orders}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-900">
                      {formatRWF(m.revenue)}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-mono whitespace-nowrap tabular-nums ${
                        m.revenueChangePct === null
                          ? 'text-slate-400'
                          : m.revenueChangePct >= 0
                            ? 'text-green-700'
                            : 'text-orange-700'
                      }`}
                    >
                      {formatPercent(m.revenueChangePct)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600">
                      {formatRWF(m.cogs)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-green-700">
                      {formatRWF(m.grossProfit)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-orange-700">
                      {formatRWF(m.expenses)}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-mono font-semibold tabular-nums ${
                        m.netProfit >= 0 ? 'text-green-700' : 'text-red-700'
                      }`}
                    >
                      {formatRWF(m.netProfit)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatMarginPercent(m.netMarginPct)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
