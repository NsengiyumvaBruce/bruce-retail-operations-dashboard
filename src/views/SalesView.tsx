import { useEffect, useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js/auto';
import { Download, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ChartCanvas, ChartPanel } from '../components/ChartCard';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { KpiCard } from '../components/KpiCard';
import { Modal } from '../components/Modal';
import { Pagination } from '../components/Pagination';
import { SortableHeader } from '../components/SortableHeader';
import {
  ORDER_STATUSES,
  PRODUCT_CATEGORIES,
  type ComputedSaleTransaction,
  type DerivedInventoryItem,
  type OrderStatus,
  type ProductCategory,
  type SaleTransaction,
} from '../types';
import {
  computeSaleMetrics,
  enrichSales,
  formatCompactRWF,
  formatDateShort,
  formatMarginPercent,
  formatNumber,
  formatRWF,
  generateNextOrderId,
  generateWeeklyOrMonthlySeries,
  validateSaleInput,
} from '../utils/calculations';
import { downloadCSV } from '../utils/csv';
import { paginateItems } from '../utils/executive';
import { sortItems, toggleSort, type SortState } from '../utils/tableSort';

type SaleSortKey =
  | 'date'
  | 'orderId'
  | 'productName'
  | 'category'
  | 'quantity'
  | 'unitSellingPrice'
  | 'totalRevenue'
  | 'unitCost'
  | 'totalProductCost'
  | 'grossProfit'
  | 'status';

interface SalesViewProps {
  sales: SaleTransaction[];
  allSales: SaleTransaction[];
  inventory: DerivedInventoryItem[];
  autoOpenAddTrigger?: number;
  onAddSale: (sale: Omit<SaleTransaction, 'id'>) => void;
  onUpdateSale: (sale: SaleTransaction) => void;
  onDeleteSale: (id: string) => void;
  onQuickStatusChange: (sale: SaleTransaction, status: OrderStatus) => void;
}

interface SaleFormState {
  id?: string;
  date: string;
  orderId: string;
  productId: string;
  quantity: string;
  unitSellingPrice: string;
  unitCost: string;
  status: OrderStatus;
  notes: string;
}

export function SalesView({
  sales,
  allSales,
  inventory,
  autoOpenAddTrigger = 0,
  onAddSale,
  onUpdateSale,
  onDeleteSale,
  onQuickStatusChange,
}: SalesViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sort, setSort] = useState<SortState<SaleSortKey>>({
    key: 'date',
    direction: 'desc',
  });
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<ComputedSaleTransaction | null>(null);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<ComputedSaleTransaction | null>(null);
  const [form, setForm] = useState<SaleFormState>({
    date: '2026-12-26',
    orderId: '',
    productId: '',
    quantity: '1',
    unitSellingPrice: '',
    unitCost: '',
    status: 'Completed',
    notes: '',
  });

  const enriched = useMemo(() => enrichSales(sales), [sales]);

  const handleSort = (key: SaleSortKey) => {
    const defaultDir =
      key === 'date' ||
      key === 'quantity' ||
      key === 'totalRevenue' ||
      key === 'grossProfit' ||
      key === 'unitSellingPrice' ||
      key === 'totalProductCost' ||
      key === 'unitCost'
        ? 'desc'
        : 'asc';
    setSort((prev) => toggleSort(prev, key, defaultDir));
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matches = enriched.filter((s) => {
      if (categoryFilter !== 'ALL' && s.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.orderId.toLowerCase().includes(q) ||
        s.productName.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        (s.notes ?? '').toLowerCase().includes(q)
      );
    });
    return sortItems(matches, sort, {
      date: (s) => `${s.date}-${s.orderId}`,
      orderId: (s) => s.orderId,
      productName: (s) => s.productName,
      category: (s) => s.category,
      quantity: (s) => s.quantity,
      unitSellingPrice: (s) => s.unitSellingPrice,
      totalRevenue: (s) => s.totalRevenue,
      unitCost: (s) => s.unitCost,
      totalProductCost: (s) => s.totalProductCost,
      grossProfit: (s) => s.grossProfit,
      status: (s) => s.status,
    });
  }, [enriched, search, categoryFilter, statusFilter, sort]);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter, statusFilter]);

  const paginated = useMemo(
    () => paginateItems(filtered, page, 12),
    [filtered, page],
  );

  const totals = useMemo(() => {
    const completed = filtered.filter((s) => s.status === 'Completed');
    const revenue = completed.reduce((s, r) => s + r.totalRevenue, 0);
    const cost = completed.reduce((s, r) => s + r.totalProductCost, 0);
    const profit = revenue - cost;
    const units = completed.reduce((s, r) => s + r.quantity, 0);
    return {
      completedCount: completed.length,
      revenue,
      cost,
      profit,
      units,
      margin: revenue > 0 ? (profit / revenue) * 100 : 0,
    };
  }, [filtered]);

  const trendSeries = useMemo(
    () => generateWeeklyOrMonthlySeries(filtered, []),
    [filtered],
  );

  const salesTrendConfig = useMemo<ChartConfiguration<'line'>>(
    () => ({
      type: 'line',
      data: {
        labels: trendSeries.map((t) => t.label),
        datasets: [
          {
            label: 'Completed Revenue (RWF)',
            data: trendSeries.map((t) => t.revenue),
            borderColor: '#1d4ed8',
            backgroundColor: 'rgba(29, 78, 216, 0.08)',
            borderWidth: 2.5,
            tension: 0.25,
            fill: true,
            pointRadius: 4,
          },
          {
            label: 'Gross Profit (RWF)',
            data: trendSeries.map((t) => t.grossProfit),
            borderColor: '#15803d',
            borderWidth: 2,
            tension: 0.25,
            fill: false,
            pointRadius: 3,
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
    [trendSeries],
  );

  const openAddModal = () => {
    const defaultProduct = inventory[0];
    setForm({
      date: '2026-12-26',
      orderId: generateNextOrderId(allSales),
      productId: defaultProduct?.id ?? '',
      quantity: '1',
      unitSellingPrice: defaultProduct ? String(defaultProduct.defaultSellingPrice) : '',
      unitCost: defaultProduct ? String(defaultProduct.unitCost) : '',
      status: 'Completed',
      notes: '',
    });
    setFormErrors([]);
    setModalOpen(true);
  };

  useEffect(() => {
    if (autoOpenAddTrigger > 0) {
      openAddModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenAddTrigger]);

  const openEditModal = (sale: ComputedSaleTransaction) => {
    setForm({
      id: sale.id,
      date: sale.date,
      orderId: sale.orderId,
      productId: sale.productId,
      quantity: String(sale.quantity),
      unitSellingPrice: String(sale.unitSellingPrice),
      unitCost: String(sale.unitCost),
      status: sale.status,
      notes: sale.notes ?? '',
    });
    setFormErrors([]);
    setModalOpen(true);
  };

  const selectedProduct = inventory.find((p) => p.id === form.productId);
  const previewMetrics = computeSaleMetrics(
    Number(form.quantity),
    Number(form.unitSellingPrice),
    Number(form.unitCost),
  );

  const projectedStock = useMemo(() => {
    if (!selectedProduct) return null;
    let available = selectedProduct.currentStock;
    // Add back quantity from existing completed sale if editing the same product
    if (form.id) {
      const existing = allSales.find((s) => s.id === form.id);
      if (existing && existing.status === 'Completed' && existing.productId === selectedProduct.id) {
        available += existing.quantity;
      }
    }
    const qty = Number(form.quantity) || 0;
    return form.status === 'Completed' ? available - qty : available;
  }, [selectedProduct, form.id, form.quantity, form.status, allSales]);

  const handleProductChange = (productId: string) => {
    const prod = inventory.find((p) => p.id === productId);
    setForm((prev) => ({
      ...prev,
      productId,
      unitSellingPrice: prod ? String(prod.defaultSellingPrice) : prev.unitSellingPrice,
      unitCost: prod ? String(prod.unitCost) : prev.unitCost,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const quantity = Number(form.quantity);
    const unitSellingPrice = Number(form.unitSellingPrice);
    const unitCost = Number(form.unitCost);

    const errors = validateSaleInput({
      date: form.date,
      orderId: form.orderId,
      productId: form.productId,
      quantity,
      unitSellingPrice,
      unitCost,
    });
    if (errors.length > 0) {
      setFormErrors(errors);
      return;
    }

    const prod = inventory.find((p) => p.id === form.productId);
    const payload = {
      orderId: form.orderId.trim(),
      date: form.date,
      productId: form.productId,
      productName: prod?.name ?? 'Unknown Product',
      category: (prod?.category ?? 'Electronics') as ProductCategory,
      quantity,
      unitSellingPrice,
      unitCost,
      status: form.status,
      notes: form.notes.trim() || undefined,
    };

    if (form.id) {
      onUpdateSale({ id: form.id, ...payload });
    } else {
      onAddSale(payload);
    }
    setModalOpen(false);
  };

  const handleExportCSV = () => {
    downloadCSV(
      'bruce-retail-sales-report.csv',
      [
        'Date',
        'Order ID',
        'Product Name',
        'Category',
        'Quantity',
        'Unit Selling Price (RWF)',
        'Total Revenue (RWF)',
        'Unit Cost (RWF)',
        'Total Product Cost (RWF)',
        'Gross Profit (RWF)',
        'Status',
        'Notes',
      ],
      filtered.map((s) => [
        s.date,
        s.orderId,
        s.productName,
        s.category,
        s.quantity,
        s.unitSellingPrice,
        s.totalRevenue,
        s.unitCost,
        s.totalProductCost,
        s.grossProfit,
        s.status,
        s.notes ?? '',
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Completed Sales Revenue"
          value={formatRWF(totals.revenue)}
          helper={`${formatNumber(totals.completedCount)} completed orders`}
        />
        <KpiCard
          label="Total Product Cost (COGS)"
          value={formatRWF(totals.cost)}
          helper={`${formatNumber(totals.units)} units sold`}
        />
        <KpiCard
          label="Gross Profit"
          value={formatRWF(totals.profit)}
          tone={totals.profit >= 0 ? 'positive' : 'critical'}
          helper={`Gross margin ${formatMarginPercent(totals.margin)}`}
        />
        <KpiCard
          label="Matching Transactions"
          value={formatNumber(filtered.length)}
          helper={`Showing ${filtered.length} of ${sales.length} in range`}
        />
      </div>

      <ChartPanel
        title="Sales Revenue & Gross Profit Trend"
        subtitle="Automatically updates when transactions are added, edited, or filtered"
        empty={trendSeries.length === 0}
      >
        <ChartCanvas
          config={salesTrendConfig}
          heightClass="h-60"
          ariaLabel="Sales revenue and gross profit trend line chart"
          testId="chart-sales-module-trend"
        />
      </ChartPanel>

      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <label htmlFor="sales-search" className="sr-only">
                Search sales transactions
              </label>
              <input
                id="sales-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search order ID or product…"
                className="w-full rounded-md border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <label htmlFor="sales-cat-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="sales-cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="ALL">All Categories</option>
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <label htmlFor="sales-status-filter" className="sr-only">
              Filter by order status
            </label>
            <select
              id="sales-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Record Sale
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-[11px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <SortableHeader label="Date" sortKey="date" sort={sort} onSort={handleSort} className="px-3 py-2.5" />
                <SortableHeader label="Order ID" sortKey="orderId" sort={sort} onSort={handleSort} className="px-2 py-2.5" />
                <SortableHeader label="Product" sortKey="productName" sort={sort} onSort={handleSort} className="px-2 py-2.5" />
                <SortableHeader label="Category" sortKey="category" sort={sort} onSort={handleSort} className="px-2 py-2.5" />
                <SortableHeader label="Qty" sortKey="quantity" sort={sort} onSort={handleSort} align="right" className="px-2 py-2.5" />
                <SortableHeader label="Unit Price" sortKey="unitSellingPrice" sort={sort} onSort={handleSort} align="right" className="px-2 py-2.5" />
                <SortableHeader label="Revenue" sortKey="totalRevenue" sort={sort} onSort={handleSort} align="right" className="px-2 py-2.5" />
                <SortableHeader label="Unit Cost" sortKey="unitCost" sort={sort} onSort={handleSort} align="right" className="px-2 py-2.5" />
                <SortableHeader label="Total Cost" sortKey="totalProductCost" sort={sort} onSort={handleSort} align="right" className="px-2 py-2.5" />
                <SortableHeader label="Gross Profit" sortKey="grossProfit" sort={sort} onSort={handleSort} align="right" className="px-2 py-2.5" />
                <SortableHeader label="Status" sortKey="status" sort={sort} onSort={handleSort} className="px-2 py-2.5" />
                <th className="sticky right-0 bg-slate-50 px-3 py-2.5 text-right font-semibold whitespace-nowrap shadow-[-4px_0_8px_-6px_rgba(15,23,42,0.12)]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-12 text-center text-xs text-slate-500">
                    <p className="font-medium text-slate-700">No sales transactions found</p>
                    <p className="mt-1">Adjust your search or filters, or record a new transaction.</p>
                    <button
                      type="button"
                      onClick={openAddModal}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Record First Sale
                    </button>
                  </td>
                </tr>
              ) : (
                paginated.items.map((s) => (
                  <tr key={s.id} className="group transition-colors hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 font-mono whitespace-nowrap text-slate-600 tabular-nums">
                      {formatDateShort(s.date)}
                    </td>
                    <td className="px-2 py-2.5 font-mono font-medium whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(s)}
                        className="text-slate-900 underline-offset-2 hover:text-blue-700 hover:underline"
                      >
                        {s.orderId}
                      </button>
                    </td>
                    <td className="max-w-[175px] px-2 py-2.5 font-medium text-slate-900">
                      {s.productName}
                    </td>
                    <td className="px-2 py-2.5 whitespace-nowrap text-slate-600">
                      {s.category}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      {s.quantity}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-slate-600">
                      {formatNumber(s.unitSellingPrice)}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono font-medium tabular-nums whitespace-nowrap text-slate-900">
                      {formatNumber(s.totalRevenue)}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-slate-500">
                      {formatNumber(s.unitCost)}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-slate-600">
                      {formatNumber(s.totalProductCost)}
                    </td>
                    <td
                      className={`px-2 py-2.5 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                        s.grossProfit >= 0 ? 'text-green-700' : 'text-red-700'
                      }`}
                    >
                      {formatNumber(s.grossProfit)}
                    </td>
                    <td className="px-2 py-2.5 whitespace-nowrap">
                      <select
                        aria-label={`Change status for ${s.orderId}`}
                        value={s.status}
                        onChange={(e) =>
                          onQuickStatusChange(s, e.target.value as OrderStatus)
                        }
                        className={`rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium transition-colors hover:border-slate-300 ${
                          s.status === 'Completed'
                            ? 'text-green-700'
                            : s.status === 'Pending'
                              ? 'text-orange-700'
                              : 'text-slate-600'
                        }`}
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st} className="text-slate-900">
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="sticky right-0 bg-white px-3 py-2.5 text-right whitespace-nowrap shadow-[-4px_0_8px_-6px_rgba(15,23,42,0.12)] group-hover:bg-slate-50">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(s)}
                          aria-label={`View details for ${s.orderId}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(s)}
                          aria-label={`Edit sale ${s.orderId}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(s)}
                          aria-label={`Delete sale ${s.orderId}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={paginated.page}
          totalPages={paginated.totalPages}
          startIndex={paginated.startIndex}
          endIndex={paginated.endIndex}
          totalItems={paginated.totalItems}
          itemLabel="transactions"
          onPageChange={setPage}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
          <span>
            Only <span className="font-medium text-green-700">Completed</span> orders deduct inventory stock and contribute to realized revenue and gross profit.
          </span>
          <span className="font-medium text-slate-600">All amounts in RWF</span>
        </div>
      </section>

      <Modal
        open={modalOpen}
        title={form.id ? 'Edit Sales Transaction' : 'Record Sales Transaction'}
        subtitle="Revenue and gross profit calculate automatically from quantity, selling price, and unit cost."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formErrors.length > 0 ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800" role="alert">
              <ul className="list-inside list-disc space-y-1">
                {formErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sale-date" className="mb-1 block text-xs font-medium text-slate-700">
                Transaction Date
              </label>
              <input
                id="sale-date"
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="sale-order-id" className="mb-1 block text-xs font-medium text-slate-700">
                Order ID
              </label>
              <input
                id="sale-order-id"
                type="text"
                required
                value={form.orderId}
                onChange={(e) => setForm((f) => ({ ...f, orderId: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sale-product" className="mb-1 block text-xs font-medium text-slate-700">
                Product
              </label>
              <select
                id="sale-product"
                required
                value={form.productId}
                onChange={(e) => handleProductChange(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">Select product…</option>
                {inventory.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Stock: {p.currentStock})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sale-status" className="mb-1 block text-xs font-medium text-slate-700">
                Order Status
              </label>
              <select
                id="sale-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as OrderStatus }))}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="sale-qty" className="mb-1 block text-xs font-medium text-slate-700">
                Quantity Sold
              </label>
              <input
                id="sale-qty"
                type="number"
                min={1}
                step={1}
                required
                value={form.quantity}
                onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="sale-price" className="mb-1 block text-xs font-medium text-slate-700">
                Unit Price (RWF)
              </label>
              <input
                id="sale-price"
                type="number"
                min={1}
                step={1}
                required
                value={form.unitSellingPrice}
                onChange={(e) => setForm((f) => ({ ...f, unitSellingPrice: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="sale-cost" className="mb-1 block text-xs font-medium text-slate-700">
                Unit Cost (RWF)
              </label>
              <input
                id="sale-cost"
                type="number"
                min={0}
                step={1}
                required
                value={form.unitCost}
                onChange={(e) => setForm((f) => ({ ...f, unitCost: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>
          </div>

          {projectedStock !== null && projectedStock < 0 ? (
            <div className="rounded-md border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-orange-800">
              Warning: Saving this completed order will bring{' '}
              <strong>{selectedProduct?.name}</strong> stock to{' '}
              <strong className="font-mono">{projectedStock}</strong> units. Reconcile
              inventory stock received promptly or set status to Pending.
            </div>
          ) : null}

          <div className="grid grid-cols-3 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
            <div>
              <span className="text-slate-500">Total Revenue</span>
              <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                {formatRWF(previewMetrics.totalRevenue)}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Total Cost</span>
              <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                {formatRWF(previewMetrics.totalProductCost)}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Gross Profit</span>
              <p
                className={`mt-0.5 font-mono font-semibold tabular-nums ${
                  previewMetrics.grossProfit >= 0 ? 'text-green-700' : 'text-red-700'
                }`}
              >
                {formatRWF(previewMetrics.grossProfit)} ({previewMetrics.grossMarginPct.toFixed(1)}%)
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="sale-notes" className="mb-1 block text-xs font-medium text-slate-700">
              Notes (optional)
            </label>
            <input
              id="sale-notes"
              type="text"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Customer reference or delivery note…"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              {form.id ? 'Save Changes' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={detailTarget !== null}
        title={detailTarget ? `Order Details · ${detailTarget.orderId}` : 'Order Details'}
        subtitle={detailTarget ? `${formatDateShort(detailTarget.date)} · ${detailTarget.category}` : undefined}
        onClose={() => setDetailTarget(null)}
        maxWidthClass="max-w-lg"
      >
        {detailTarget ? (() => {
          const linkedProduct = inventory.find((p) => p.id === detailTarget.productId);
          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4 rounded-md border border-slate-200 bg-slate-50 p-4">
                <div>
                  <span className="text-slate-500">Product</span>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {detailTarget.productName}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Order Status</span>
                  <p
                    className={`mt-0.5 text-sm font-semibold ${
                      detailTarget.status === 'Completed'
                        ? 'text-green-700'
                        : detailTarget.status === 'Pending'
                          ? 'text-orange-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {detailTarget.status}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Quantity Sold</span>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {detailTarget.quantity} units
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Current Product Stock</span>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {linkedProduct ? `${linkedProduct.currentStock} (${linkedProduct.stockStatus})` : 'Product removed'}
                  </p>
                </div>
              </div>

              <dl className="divide-y divide-slate-100 border-y border-slate-200">
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500">Unit Selling Price</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">
                    {formatRWF(detailTarget.unitSellingPrice)}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500">Total Revenue</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRWF(detailTarget.totalRevenue)}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500">Unit Cost</dt>
                  <dd className="font-mono text-slate-700 tabular-nums">
                    {formatRWF(detailTarget.unitCost)}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500">Total Product Cost (COGS)</dt>
                  <dd className="font-mono text-slate-700 tabular-nums">
                    {formatRWF(detailTarget.totalProductCost)}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="font-semibold text-slate-900">Gross Profit</dt>
                  <dd
                    className={`font-mono font-semibold tabular-nums ${
                      detailTarget.grossProfit >= 0 ? 'text-green-700' : 'text-red-700'
                    }`}
                  >
                    {formatRWF(detailTarget.grossProfit)} ({formatMarginPercent(detailTarget.grossMarginPct)})
                  </dd>
                </div>
              </dl>

              {detailTarget.notes ? (
                <div>
                  <p className="font-medium text-slate-700">Notes</p>
                  <p className="mt-1 text-slate-600">{detailTarget.notes}</p>
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = detailTarget;
                    setDetailTarget(null);
                    setDeleteTarget(target);
                  }}
                  className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailTarget;
                    setDetailTarget(null);
                    openEditModal(target);
                  }}
                  className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Edit Order
                </button>
              </div>
            </div>
          );
        })() : null}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Sales Transaction"
        message={
          deleteTarget
            ? `Are you sure you want to delete ${deleteTarget.orderId} (${deleteTarget.productName}, ${formatRWF(
                deleteTarget.totalRevenue,
              )})? Inventory quantities will recalculate automatically.`
            : ''
        }
        confirmLabel="Delete Sale"
        onConfirm={() => {
          if (deleteTarget) onDeleteSale(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
