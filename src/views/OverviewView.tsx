import { useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js/auto';
import {
  ArrowRight,
  Boxes,
  Percent,
  Plus,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { ChartCanvas, ChartPanel } from '../components/ChartCard';
import { KpiCard } from '../components/KpiCard';
import { VisitorGuide, type GuideProgress } from '../components/VisitorGuide';
import type {
  BusinessAlert,
  DateBounds,
  DerivedInventoryItem,
  ExpenseRecord,
  InsightItem,
  NavView,
  PeriodKPIs,
  SaleTransaction,
} from '../types';
import {
  formatCompactRWF,
  formatDateShort,
  formatMarginPercent,
  formatNumber,
  formatRWF,
  generateCategorySalesBreakdown,
  generateProductSalesBreakdown,
  generateWeeklyOrMonthlySeries,
} from '../utils/calculations';
import { buildRecentActivity } from '../utils/executive';

interface OverviewViewProps {
  bounds: DateBounds;
  kpis: PeriodKPIs;
  filteredSales: SaleTransaction[];
  filteredExpenses: ExpenseRecord[];
  inventory: DerivedInventoryItem[];
  insights: InsightItem[];
  alerts: BusinessAlert[];
  guideProgress: GuideProgress;
  onNavigate: (view: NavView) => void;
  onOpenReportsTab: (tab: 'statement' | 'alerts' | 'insights' | 'activity') => void;
  onOpenQuickAdd: (kind: 'sale' | 'expense' | 'product') => void;
  onRequestResetDemo: () => void;
}

const CATEGORY_COLORS = ['#0c192c', '#1d4ed8', '#15803d', '#ea580c', '#64748b'];

export function OverviewView({
  bounds,
  kpis,
  filteredSales,
  filteredExpenses,
  inventory,
  insights,
  alerts,
  guideProgress,
  onNavigate,
  onOpenReportsTab,
  onOpenQuickAdd,
  onRequestResetDemo,
}: OverviewViewProps) {
  const [productMetric, setProductMetric] = useState<'revenue' | 'units'>('revenue');

  const series = useMemo(
    () => generateWeeklyOrMonthlySeries(filteredSales, filteredExpenses),
    [filteredSales, filteredExpenses],
  );

  const productBreakdown = useMemo(() => {
    const base = generateProductSalesBreakdown(filteredSales);
    const sorted = [...base].sort((a, b) =>
      productMetric === 'revenue'
        ? b.value - a.value
        : (b.secondaryValue ?? 0) - (a.secondaryValue ?? 0),
    );
    return sorted.slice(0, 7);
  }, [filteredSales, productMetric]);

  const categoryBreakdown = useMemo(
    () => generateCategorySalesBreakdown(filteredSales),
    [filteredSales],
  );

  const recentActivity = useMemo(
    () => buildRecentActivity(filteredSales, filteredExpenses, 6),
    [filteredSales, filteredExpenses],
  );

  const restockItems = useMemo(
    () =>
      inventory
        .filter((i) => i.stockStatus !== 'IN STOCK')
        .sort((a, b) => a.currentStock - b.currentStock),
    [inventory],
  );

  const healthyCount = inventory.length - kpis.restockCount;
  const healthyRatioPct =
    inventory.length > 0 ? Math.round((healthyCount / inventory.length) * 100) : 100;

  const salesTrendConfig = useMemo<ChartConfiguration<'line'>>(
    () => ({
      type: 'line',
      data: {
        labels: series.map((s) => s.label),
        datasets: [
          {
            label: 'Revenue (RWF)',
            data: series.map((s) => s.revenue),
            borderColor: '#1d4ed8',
            backgroundColor: 'rgba(29, 78, 216, 0.08)',
            borderWidth: 2.5,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: '#1d4ed8',
            tension: 0.28,
            fill: true,
          },
          {
            label: 'Net Profit (RWF)',
            data: series.map((s) => s.netProfit),
            borderColor: '#15803d',
            backgroundColor: 'transparent',
            borderWidth: 2,
            borderDash: [4, 4],
            pointRadius: 3,
            pointHoverRadius: 5,
            pointBackgroundColor: '#15803d',
            tension: 0.28,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, font: { size: 11 } },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${formatRWF(Number(ctx.parsed.y))}`,
            },
          },
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            beginAtZero: true,
            grid: { color: '#e2e8f0' },
            ticks: {
              callback: (v) => formatCompactRWF(Number(v)),
              font: { family: '"IBM Plex Mono", monospace', size: 11 },
            },
          },
        },
      },
    }),
    [series],
  );

  const revenueVsExpenseConfig = useMemo<ChartConfiguration<'bar'>>(
    () => ({
      type: 'bar',
      data: {
        labels: series.map((s) => s.label),
        datasets: [
          {
            label: 'Revenue',
            data: series.map((s) => s.revenue),
            backgroundColor: '#0c192c',
            borderRadius: 4,
            barPercentage: 0.72,
          },
          {
            label: 'Expenses',
            data: series.map((s) => s.expenses),
            backgroundColor: '#ea580c',
            borderRadius: 4,
            barPercentage: 0.72,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: { boxWidth: 10, boxHeight: 10, font: { size: 11 } },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${formatRWF(Number(ctx.parsed.y))}`,
            },
          },
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            beginAtZero: true,
            grid: { color: '#e2e8f0' },
            ticks: {
              callback: (v) => formatCompactRWF(Number(v)),
              font: { family: '"IBM Plex Mono", monospace', size: 11 },
            },
          },
        },
      },
    }),
    [series],
  );

  const salesByCategoryConfig = useMemo<ChartConfiguration<'doughnut'>>(
    () => ({
      type: 'doughnut',
      data: {
        labels: categoryBreakdown.map((c) => c.label),
        datasets: [
          {
            data: categoryBreakdown.map((c) => c.value),
            backgroundColor: CATEGORY_COLORS,
            borderColor: '#ffffff',
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { boxWidth: 10, boxHeight: 10, padding: 10, font: { size: 11 } },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const total = categoryBreakdown.reduce((s, x) => s + x.value, 0);
                const val = Number(ctx.parsed);
                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                return `${ctx.label}: ${formatRWF(val)} (${pct}%)`;
              },
            },
          },
        },
      },
    }),
    [categoryBreakdown],
  );

  const salesByProductConfig = useMemo<ChartConfiguration<'bar'>>(
    () => ({
      type: 'bar',
      data: {
        labels: productBreakdown.map((p) =>
          p.label.length > 26 ? `${p.label.slice(0, 25)}…` : p.label,
        ),
        datasets: [
          {
            label: productMetric === 'revenue' ? 'Revenue (RWF)' : 'Units Sold',
            data: productBreakdown.map((p) =>
              productMetric === 'revenue' ? p.value : (p.secondaryValue ?? 0),
            ),
            backgroundColor: productMetric === 'revenue' ? '#0c192c' : '#1d4ed8',
            borderRadius: 4,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (items) => productBreakdown[items[0].dataIndex]?.label ?? '',
              label: (ctx) => {
                const item = productBreakdown[ctx.dataIndex];
                return productMetric === 'revenue'
                  ? `${formatRWF(item.value)} (${formatNumber(item.secondaryValue ?? 0)} units)`
                  : `${formatNumber(item.secondaryValue ?? 0)} units (${formatRWF(item.value)})`;
              },
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            grid: { color: '#e2e8f0' },
            ticks: {
              callback: (v) =>
                productMetric === 'revenue'
                  ? formatCompactRWF(Number(v))
                  : formatNumber(Number(v)),
              font: { family: '"IBM Plex Mono", monospace', size: 10 },
            },
          },
          y: { grid: { display: false }, ticks: { font: { size: 11 } } },
        },
      },
    }),
    [productBreakdown, productMetric],
  );

  const sortedInventory = useMemo(
    () => [...inventory].sort((a, b) => a.currentStock - b.currentStock),
    [inventory],
  );

  const inventoryLevelConfig = useMemo<ChartConfiguration<'bar'>>(
    () => ({
      type: 'bar',
      data: {
        labels: sortedInventory.map((i) =>
          i.name.length > 26 ? `${i.name.slice(0, 25)}…` : i.name,
        ),
        datasets: [
          {
            label: 'Current Stock',
            data: sortedInventory.map((i) => i.currentStock),
            backgroundColor: sortedInventory.map((i) =>
              i.stockStatus === 'OUT OF STOCK'
                ? '#dc2626'
                : i.stockStatus === 'LOW STOCK'
                  ? '#ea580c'
                  : '#16a34a',
            ),
            borderRadius: 4,
          },
          {
            label: 'Reorder Level',
            data: sortedInventory.map((i) => i.reorderLevel),
            backgroundColor: '#cbd5e1',
            borderRadius: 4,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            onClick: () => {},
            labels: {
              boxWidth: 10,
              boxHeight: 10,
              font: { size: 11 },
              generateLabels: () => [
                { text: 'In Stock', fillStyle: '#16a34a', strokeStyle: '#16a34a', lineWidth: 0 },
                { text: 'Low Stock', fillStyle: '#ea580c', strokeStyle: '#ea580c', lineWidth: 0 },
                { text: 'Out of Stock', fillStyle: '#dc2626', strokeStyle: '#dc2626', lineWidth: 0 },
                { text: 'Reorder Level', fillStyle: '#cbd5e1', strokeStyle: '#cbd5e1', lineWidth: 0 },
              ],
            },
          },
          tooltip: {
            callbacks: {
              title: (items) => sortedInventory[items[0].dataIndex]?.name ?? '',
              afterBody: (items) => {
                const item = sortedInventory[items[0].dataIndex];
                return item ? [`Status: ${item.stockStatus}`] : [];
              },
            },
          },
        },
        scales: {
          x: {
            grid: { color: '#e2e8f0' },
            ticks: { font: { family: '"IBM Plex Mono", monospace', size: 10 } },
          },
          y: { grid: { display: false }, ticks: { font: { size: 11 } } },
        },
      },
    }),
    [sortedInventory],
  );

  const compText = kpis.previousSummary ? bounds.comparisonLabel : bounds.label;
  const expenseRatioPct =
    kpis.revenue.value > 0
      ? Math.round((kpis.expenses.value / kpis.revenue.value) * 100)
      : 0;
  const netMarginBar = Math.max(
    4,
    Math.min(100, Math.abs(kpis.currentSummary.netProfitMargin) * 2.5),
  );
  const completedOrdersPct =
    kpis.currentSummary.allOrdersCount > 0
      ? Math.round((kpis.totalOrders.value / kpis.currentSummary.allOrdersCount) * 100)
      : 100;

  return (
    <div className="space-y-6">
      {/* Quick executive actions bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-600">
          {kpis.outOfStockCount > 0 ? (
            <>
              <span className="font-semibold text-red-700">
                Attention needed:
              </span>{' '}
              {kpis.outOfStockCount} out of stock and {kpis.lowStockCount} low stock items.
            </>
          ) : kpis.lowStockCount > 0 ? (
            <>
              <span className="font-semibold text-orange-700">Watchlist:</span>{' '}
              {kpis.lowStockCount} items are approaching reorder level.
            </>
          ) : (
            <>All {inventory.length} tracked products are comfortably stocked.</>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenQuickAdd('sale')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0c192c] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Sale
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickAdd('expense')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Expense
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickAdd('product')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Product
          </button>
        </div>
      </div>

      {/* 6 Primary Executive KPI Cards */}
      <section aria-label="Key performance indicators">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <KpiCard
            label="Total Revenue"
            value={formatRWF(kpis.revenue.value)}
            numericValue={kpis.revenue.value}
            formatter={formatRWF}
            icon={Wallet}
            deltaPct={kpis.revenue.percentChange}
            comparisonText={compText}
            helper={`Completed orders · ${bounds.label}`}
            indicatorPercent={kpis.revenue.value > 0 ? 100 : 8}
            onClick={() => onNavigate('sales')}
          />
          <KpiCard
            label="Total Expenses"
            value={formatRWF(kpis.expenses.value)}
            numericValue={kpis.expenses.value}
            formatter={formatRWF}
            icon={Receipt}
            deltaPct={kpis.expenses.percentChange}
            comparisonText={compText}
            invertTrend
            tone="warning"
            helper={`${expenseRatioPct}% of revenue · ${bounds.label}`}
            indicatorPercent={expenseRatioPct}
            onClick={() => onNavigate('expenses')}
          />
          <KpiCard
            label="Net Profit"
            value={formatRWF(kpis.netProfit.value)}
            numericValue={kpis.netProfit.value}
            formatter={formatRWF}
            icon={TrendingUp}
            deltaPct={kpis.netProfit.percentChange}
            comparisonText={compText}
            tone={kpis.netProfit.value >= 0 ? 'positive' : 'critical'}
            helper={`Gross profit ${formatCompactRWF(kpis.grossProfit.value)}`}
            indicatorPercent={netMarginBar}
            onClick={() => onOpenReportsTab('statement')}
          />
          <KpiCard
            label="Profit Margin"
            value={formatMarginPercent(kpis.currentSummary.netProfitMargin)}
            icon={Percent}
            tone={kpis.currentSummary.netProfitMargin >= 0 ? 'positive' : 'critical'}
            helper={`Gross margin ${formatMarginPercent(kpis.currentSummary.grossProfitMargin)} · Avg order ${formatCompactRWF(kpis.averageOrderValue.value)}`}
            indicatorPercent={Math.max(0, Math.min(100, kpis.currentSummary.grossProfitMargin))}
            onClick={() => onOpenReportsTab('statement')}
          />
          <KpiCard
            label="Total Orders"
            value={formatNumber(kpis.totalOrders.value)}
            numericValue={kpis.totalOrders.value}
            formatter={formatNumber}
            icon={ShoppingBag}
            deltaPct={kpis.totalOrders.percentChange}
            comparisonText={compText}
            helper={`${kpis.currentSummary.pendingOrdersCount} pending · ${kpis.currentSummary.cancelledOrdersCount} cancelled · ${formatNumber(kpis.unitsSold.value)} units`}
            indicatorPercent={completedOrdersPct}
            onClick={() => onNavigate('orders')}
          />
          <KpiCard
            label="Inventory Status"
            value={`${healthyCount} / ${inventory.length} In Stock`}
            icon={Boxes}
            tone={
              kpis.outOfStockCount > 0
                ? 'critical'
                : kpis.lowStockCount > 0
                  ? 'warning'
                  : 'positive'
            }
            helper={`${kpis.outOfStockCount} out of stock · ${kpis.lowStockCount} low stock`}
            indicatorPercent={healthyRatioPct}
            onClick={() => onNavigate('inventory')}
          />
        </div>
      </section>

      {/* Primary Hero Row: Sales Performance + Recent Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <ChartPanel
            title="Sales Performance & Net Profit"
            subtitle="Track completed revenue alongside operating profit over time"
            empty={series.length === 0}
            action={
              <button
                type="button"
                onClick={() => onOpenReportsTab('statement')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
              >
                Full Report
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            }
          >
            <ChartCanvas
              config={salesTrendConfig}
              heightClass="h-[300px]"
              ariaLabel="Sales revenue and net profit performance line chart"
              testId="chart-revenue-trend"
            />
          </ChartPanel>
        </div>

        <section className="exec-surface flex flex-col p-5 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Recent Activity</h3>
              <p className="mt-0.5 text-xs text-slate-500">Latest sales and expenses</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
            >
              All orders
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          {recentActivity.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-md bg-slate-50 px-4 py-10 text-center text-xs text-slate-500">
              No transactions recorded for this period.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {recentActivity.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-1 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{item.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {formatDateShort(item.date)} · {item.statusLabel}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono font-semibold tabular-nums whitespace-nowrap ${
                      item.kind === 'expense'
                        ? 'text-orange-700'
                        : item.tone === 'positive'
                          ? 'text-green-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {item.kind === 'expense' ? '−' : '+'}
                    {formatCompactRWF(item.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Focused Visual Analytics Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartPanel
          title="Revenue vs Expenses"
          subtitle="Compare total income with operating costs"
          empty={series.length === 0}
        >
          <ChartCanvas
            config={revenueVsExpenseConfig}
            heightClass="h-64"
            ariaLabel="Revenue versus operating expenses bar chart"
            testId="chart-profit-vs-expenses"
          />
        </ChartPanel>

        <ChartPanel
          title="Sales by Category"
          subtitle="Share of completed revenue by line"
          empty={categoryBreakdown.length === 0}
        >
          <ChartCanvas
            config={salesByCategoryConfig}
            heightClass="h-64"
            ariaLabel="Sales by product category donut chart"
            testId="chart-sales-category"
          />
        </ChartPanel>

        <ChartPanel
          title="Top Products"
          subtitle={
            productMetric === 'revenue'
              ? 'Highest revenue-generating items'
              : 'Fastest-selling items by units'
          }
          empty={productBreakdown.length === 0}
          action={
            <div
              role="group"
              aria-label="Sales by product metric"
              className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-medium"
            >
              <button
                type="button"
                onClick={() => setProductMetric('revenue')}
                aria-pressed={productMetric === 'revenue'}
                className={`rounded px-2 py-1 transition-colors whitespace-nowrap ${
                  productMetric === 'revenue'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Revenue
              </button>
              <button
                type="button"
                onClick={() => setProductMetric('units')}
                aria-pressed={productMetric === 'units'}
                className={`rounded px-2 py-1 transition-colors whitespace-nowrap ${
                  productMetric === 'units'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Units
              </button>
            </div>
          }
        >
          <ChartCanvas
            config={salesByProductConfig}
            heightClass="h-64"
            ariaLabel={
              productMetric === 'revenue'
                ? 'Sales revenue by product horizontal bar chart'
                : 'Units sold by product horizontal bar chart'
            }
            testId="chart-sales-product"
          />
        </ChartPanel>
      </div>

      {/* Inventory Health + Priorities & Management Takeaways */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChartPanel
            title="Inventory Health"
            subtitle="Current stock balance compared with reorder levels"
            empty={inventory.length === 0}
            action={
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
              >
                Manage Inventory
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            }
          >
            <ChartCanvas
              config={inventoryLevelConfig}
              heightClass="h-[390px]"
              ariaLabel="Current inventory levels versus reorder threshold bar chart"
              testId="chart-inventory-levels"
            />
          </ChartPanel>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5">
          <section className="exec-surface p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Restocking Priority</h3>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            {restockItems.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                All products are currently above their reorder levels.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-2 font-medium">Product</th>
                      <th className="py-2 px-2 text-right font-medium">Stock</th>
                      <th className="py-2 pl-2 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {restockItems.slice(0, 5).map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5 pr-2 font-medium text-slate-900">
                          {item.name}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-900">
                          {item.currentStock} / {item.reorderLevel}
                        </td>
                        <td
                          className={`py-2.5 pl-2 text-right font-medium whitespace-nowrap ${
                            item.stockStatus === 'OUT OF STOCK'
                              ? 'text-red-700'
                              : 'text-orange-700'
                          }`}
                        >
                          {item.stockStatus}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="exec-surface p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Business Alerts ({alerts.length})
              </h3>
              <button
                type="button"
                onClick={() => onOpenReportsTab('alerts')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
              >
                All alerts
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            {alerts.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                No active business alerts right now.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {alerts.slice(0, 3).map((alert) => (
                  <li key={alert.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-slate-900">{alert.title}</span>
                      <span
                        className={`shrink-0 font-mono font-semibold tabular-nums ${
                          alert.severity === 'critical'
                            ? 'text-red-700'
                            : alert.severity === 'warning'
                              ? 'text-orange-700'
                              : 'text-blue-700'
                        }`}
                      >
                        {alert.metricValue}
                      </span>
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-500">
                      {alert.recommendation}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="exec-surface p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Key Takeaways</h3>
              <button
                type="button"
                onClick={() => onOpenReportsTab('insights')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
              >
                All insights
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <ul className="divide-y divide-slate-100 text-xs">
              {insights.slice(0, 3).map((item) => (
                <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-slate-900">{item.headline}</span>
                    <span
                      className={`shrink-0 font-mono font-semibold tabular-nums ${
                        item.severity === 'critical'
                          ? 'text-red-700'
                          : item.severity === 'warning'
                            ? 'text-orange-700'
                            : item.severity === 'positive'
                              ? 'text-green-700'
                              : 'text-slate-700'
                      }`}
                    >
                      {item.metricValue}
                    </span>
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-500">
                    {item.recommendation}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {/* Collapsible Visitor Guide tucked cleanly at bottom */}
      <VisitorGuide
        progress={guideProgress}
        onNavigate={onNavigate}
        onOpenQuickAdd={onOpenQuickAdd}
        onRequestResetDemo={onRequestResetDemo}
      />
    </div>
  );
}
