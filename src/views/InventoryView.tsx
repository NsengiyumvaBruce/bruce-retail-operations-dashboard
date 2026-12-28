import { useEffect, useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js/auto';
import {
  AlertTriangle,
  Download,
  Eye,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ChartCanvas, ChartPanel } from '../components/ChartCard';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { KpiCard } from '../components/KpiCard';
import { Modal } from '../components/Modal';
import { SortableHeader } from '../components/SortableHeader';
import {
  PRODUCT_CATEGORIES,
  type DerivedInventoryItem,
  type InventoryProduct,
  type ProductCategory,
  type SaleTransaction,
} from '../types';
import {
  formatDateShort,
  formatMarginPercent,
  formatNumber,
  formatRWF,
  validateProductInput,
} from '../utils/calculations';
import { downloadCSV } from '../utils/csv';
import { sortItems, toggleSort, type SortState } from '../utils/tableSort';

type InventorySortKey =
  | 'name'
  | 'category'
  | 'openingStock'
  | 'stockReceived'
  | 'unitsSold'
  | 'currentStock'
  | 'reorderLevel'
  | 'unitCost'
  | 'inventoryValue'
  | 'stockStatus';

interface InventoryViewProps {
  inventory: DerivedInventoryItem[];
  allSales: SaleTransaction[];
  autoOpenAddTrigger?: number;
  onAddProduct: (product: Omit<InventoryProduct, 'id'>) => void;
  onUpdateProduct: (product: InventoryProduct) => void;
  onDeleteProduct: (id: string) => void;
  onAdjustStock: (item: DerivedInventoryItem, delta: number) => void;
}

interface ProductFormState {
  id?: string;
  name: string;
  sku: string;
  category: ProductCategory;
  openingStock: string;
  stockReceived: string;
  reorderLevel: string;
  unitCost: string;
  defaultSellingPrice: string;
}

export function InventoryView({
  inventory,
  allSales,
  autoOpenAddTrigger = 0,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onAdjustStock,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sort, setSort] = useState<SortState<InventorySortKey>>({
    key: 'currentStock',
    direction: 'asc',
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<DerivedInventoryItem | null>(null);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<DerivedInventoryItem | null>(null);
  const [form, setForm] = useState<ProductFormState>({
    name: '',
    sku: '',
    category: 'Electronics',
    openingStock: '0',
    stockReceived: '0',
    reorderLevel: '5',
    unitCost: '',
    defaultSellingPrice: '',
  });

  const handleSort = (key: InventorySortKey) => {
    setSort((prev) =>
      toggleSort(
        prev,
        key,
        key === 'inventoryValue' || key === 'unitsSold' || key === 'unitCost'
          ? 'desc'
          : 'asc',
      ),
    );
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matches = inventory.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && item.stockStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
    return sortItems(matches, sort, {
      name: (i) => i.name,
      category: (i) => i.category,
      openingStock: (i) => i.openingStock,
      stockReceived: (i) => i.stockReceived,
      unitsSold: (i) => i.unitsSold,
      currentStock: (i) => i.currentStock,
      reorderLevel: (i) => i.reorderLevel,
      unitCost: (i) => i.unitCost,
      inventoryValue: (i) => i.inventoryValue,
      stockStatus: (i) => i.stockStatus,
    });
  }, [inventory, search, categoryFilter, statusFilter, sort]);

  const stats = useMemo(() => {
    const totalValue = inventory.reduce((s, i) => s + i.inventoryValue, 0);
    const lowStock = inventory.filter((i) => i.stockStatus === 'LOW STOCK');
    const outOfStock = inventory.filter((i) => i.stockStatus === 'OUT OF STOCK');
    const negative = inventory.filter((i) => i.isNegativeStock);
    const totalUnitsOnHand = inventory.reduce((s, i) => s + Math.max(0, i.currentStock), 0);
    return { totalValue, lowStock, outOfStock, negative, totalUnitsOnHand };
  }, [inventory]);

  const levelChartConfig = useMemo<ChartConfiguration<'bar'>>(
    () => ({
      type: 'bar',
      data: {
        labels: filtered.map((i) =>
          i.name.length > 20 ? `${i.name.slice(0, 19)}…` : i.name,
        ),
        datasets: [
          {
            label: 'Current Stock',
            data: filtered.map((i) => i.currentStock),
            backgroundColor: filtered.map((i) =>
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
            data: filtered.map((i) => i.reorderLevel),
            backgroundColor: '#cbd5e1',
            borderRadius: 4,
          },
        ],
      },
      options: {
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
              title: (items) => filtered[items[0].dataIndex]?.name ?? '',
              afterBody: (items) => {
                const it = filtered[items[0].dataIndex];
                return it
                  ? [`Units sold: ${it.unitsSold}`, `Status: ${it.stockStatus}`]
                  : [];
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { maxRotation: 35, minRotation: 0, font: { size: 10 } },
          },
          y: {
            grid: { color: '#e2e8f0' },
            ticks: { font: { family: '"IBM Plex Mono", monospace', size: 11 } },
          },
        },
      },
    }),
    [filtered],
  );

  const openAddModal = () => {
    setForm({
      name: '',
      sku: `BRL-${100 + inventory.length + 1}`,
      category: 'Electronics',
      openingStock: '10',
      stockReceived: '0',
      reorderLevel: '5',
      unitCost: '',
      defaultSellingPrice: '',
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

  const openEditModal = (item: DerivedInventoryItem) => {
    setForm({
      id: item.id,
      name: item.name,
      sku: item.sku,
      category: item.category,
      openingStock: String(item.openingStock),
      stockReceived: String(item.stockReceived),
      reorderLevel: String(item.reorderLevel),
      unitCost: String(item.unitCost),
      defaultSellingPrice: String(item.defaultSellingPrice),
    });
    setFormErrors([]);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const openingStock = Number(form.openingStock);
    const stockReceived = Number(form.stockReceived);
    const reorderLevel = Number(form.reorderLevel);
    const unitCost = Number(form.unitCost);
    const defaultSellingPrice = Number(form.defaultSellingPrice);

    const errors = validateProductInput({
      name: form.name,
      sku: form.sku,
      openingStock,
      stockReceived,
      reorderLevel,
      unitCost,
      defaultSellingPrice,
    });
    if (errors.length > 0) {
      setFormErrors(errors);
      return;
    }

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim().toUpperCase(),
      category: form.category,
      openingStock,
      stockReceived,
      reorderLevel,
      unitCost,
      defaultSellingPrice,
    };

    if (form.id) {
      onUpdateProduct({ id: form.id, ...payload });
    } else {
      onAddProduct(payload);
    }
    setModalOpen(false);
  };

  const handleExportCSV = () => {
    downloadCSV(
      'bruce-retail-inventory-report.csv',
      [
        'SKU',
        'Product Name',
        'Category',
        'Opening Stock',
        'Stock Received',
        'Units Sold',
        'Current Stock',
        'Reorder Level',
        'Unit Cost (RWF)',
        'Default Price (RWF)',
        'Inventory Value (RWF)',
        'Stock Status',
      ],
      filtered.map((i) => [
        i.sku,
        i.name,
        i.category,
        i.openingStock,
        i.stockReceived,
        i.unitsSold,
        i.currentStock,
        i.reorderLevel,
        i.unitCost,
        i.defaultSellingPrice,
        i.inventoryValue,
        i.stockStatus,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      {stats.negative.length > 0 ? (
        <div
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900"
          role="alert"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          <div>
            <p className="font-semibold">Negative stock discrepancy detected</p>
            <p className="mt-0.5 text-red-800">
              {stats.negative.map((i) => `${i.name} (${i.currentStock})`).join(', ')}. Record
              stock received or verify completed sales quantities immediately.
            </p>
          </div>
        </div>
      ) : null}

      {stats.outOfStock.length > 0 || stats.lowStock.length > 0 ? (
        <div className="flex items-start gap-3 rounded-lg border border-orange-200 bg-orange-50 px-4 py-3 text-xs text-orange-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-700" />
          <div>
            <p className="font-semibold">
              Restocking Alerts: {stats.outOfStock.length} out of stock ·{' '}
              {stats.lowStock.length} low stock
            </p>
            <p className="mt-0.5 text-orange-900">
              {[...stats.outOfStock, ...stats.lowStock]
                .map((i) => `${i.name} (${i.currentStock} left)`)
                .join(' · ')}
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Tracked Products (SKUs)"
          value={formatNumber(inventory.length)}
          helper={`${formatNumber(stats.totalUnitsOnHand)} total units on hand`}
        />
        <KpiCard
          label="Inventory Value (at Cost)"
          value={formatRWF(stats.totalValue)}
          helper="Current positive stock × unit cost"
        />
        <KpiCard
          label="Low Stock SKUs"
          value={formatNumber(stats.lowStock.length)}
          tone={stats.lowStock.length > 0 ? 'warning' : 'positive'}
          helper="At or below reorder level"
        />
        <KpiCard
          label="Out of Stock SKUs"
          value={formatNumber(stats.outOfStock.length)}
          tone={stats.outOfStock.length > 0 ? 'critical' : 'positive'}
          helper="Requires immediate purchase order"
        />
      </div>

      <ChartPanel
        title="Current Stock Levels vs Reorder Level"
        subtitle="Formula: Current Stock = Opening Stock + Stock Received − Units Sold"
        empty={filtered.length === 0}
      >
        <ChartCanvas
          config={levelChartConfig}
          heightClass="h-64"
          ariaLabel="Inventory stock levels compared with reorder levels bar chart"
          testId="chart-inv-levels"
        />
      </ChartPanel>

      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <label htmlFor="inv-search" className="sr-only">
                Search inventory products
              </label>
              <input
                id="inv-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product, SKU, or category…"
                className="w-full rounded-md border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <label htmlFor="inv-cat-filter" className="sr-only">
              Filter by product category
            </label>
            <select
              id="inv-cat-filter"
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
            <label htmlFor="inv-status-filter" className="sr-only">
              Filter by stock status
            </label>
            <select
              id="inv-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="IN STOCK">IN STOCK</option>
              <option value="LOW STOCK">LOW STOCK</option>
              <option value="OUT OF STOCK">OUT OF STOCK</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Product
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-[11px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <SortableHeader label="Product" sortKey="name" sort={sort} onSort={handleSort} className="px-3 py-2.5" />
                <SortableHeader label="Category" sortKey="category" sort={sort} onSort={handleSort} className="px-2 py-2.5" />
                <SortableHeader label="Opening" sortKey="openingStock" sort={sort} onSort={handleSort} align="right" className="px-2 py-2.5" />
                <SortableHeader label="Received" sortKey="stockReceived" sort={sort} onSort={handleSort} align="right" className="px-2 py-2.5" />
                <SortableHeader label="Sold" sortKey="unitsSold" sort={sort} onSort={handleSort} align="right" className="px-2 py-2.5" />
                <SortableHeader label="Current Stock" sortKey="currentStock" sort={sort} onSort={handleSort} align="right" className="px-2 py-2.5" />
                <SortableHeader label="Reorder Level" sortKey="reorderLevel" sort={sort} onSort={handleSort} align="right" className="px-2 py-2.5" />
                <SortableHeader label="Unit Cost" sortKey="unitCost" sort={sort} onSort={handleSort} align="right" className="px-2 py-2.5" />
                <SortableHeader label="Stock Value" sortKey="inventoryValue" sort={sort} onSort={handleSort} align="right" className="px-2 py-2.5" />
                <SortableHeader label="Status" sortKey="stockStatus" sort={sort} onSort={handleSort} className="px-2 py-2.5" />
                <th className="sticky right-0 bg-slate-50 px-3 py-2.5 text-right font-semibold whitespace-nowrap shadow-[-4px_0_8px_-6px_rgba(15,23,42,0.12)]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-xs text-slate-500">
                    No inventory products match your current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="group hover:bg-slate-50/80">
                    <td className="min-w-[165px] px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(item)}
                        className="text-left font-medium text-slate-900 hover:text-blue-700 hover:underline underline-offset-2"
                      >
                        {item.name}
                      </button>
                      <div className="font-mono text-[10px] text-slate-400">{item.sku}</div>
                    </td>
                    <td className="px-2 py-2.5 whitespace-nowrap text-slate-600">
                      {item.category}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums text-slate-600">
                      {item.openingStock}
                    </td>
                    <td className="px-2 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onAdjustStock(item, -1)}
                          disabled={item.stockReceived <= 0}
                          aria-label={`Decrease received stock for ${item.name}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[2ch] text-center font-mono tabular-nums text-slate-900">
                          {item.stockReceived}
                        </span>
                        <button
                          type="button"
                          onClick={() => onAdjustStock(item, 1)}
                          aria-label={`Increase received stock for ${item.name}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      {item.unitsSold}
                    </td>
                    <td
                      className={`px-2 py-2.5 text-right font-mono font-semibold tabular-nums ${
                        item.currentStock <= 0
                          ? 'text-red-700'
                          : item.stockStatus === 'LOW STOCK'
                            ? 'text-orange-700'
                            : 'text-slate-900'
                      }`}
                    >
                      {item.currentStock}
                      {item.isNegativeStock ? ' (!)' : ''}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums text-slate-500">
                      {item.reorderLevel}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-slate-600">
                      {formatRWF(item.unitCost)}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-slate-900">
                      {formatRWF(item.inventoryValue)}
                    </td>
                    <td
                      className={`px-2 py-2.5 font-semibold whitespace-nowrap ${
                        item.stockStatus === 'OUT OF STOCK'
                          ? 'text-red-700'
                          : item.stockStatus === 'LOW STOCK'
                            ? 'text-orange-700'
                            : 'text-green-700'
                      }`}
                    >
                      {item.stockStatus}
                    </td>
                    <td className="sticky right-0 bg-white px-3 py-2.5 text-right whitespace-nowrap shadow-[-4px_0_8px_-6px_rgba(15,23,42,0.12)] group-hover:bg-slate-50">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(item)}
                          aria-label={`View details for ${item.name}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          aria-label={`Edit or restock ${item.name}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Delete product ${item.name}`}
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
      </section>

      <Modal
        open={modalOpen}
        title={form.id ? 'Edit Inventory Product / Log Restock' : 'Add Inventory Product'}
        subtitle="Units sold syncs automatically from completed sales transactions."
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
              <label htmlFor="prod-name" className="mb-1 block text-xs font-medium text-slate-700">
                Product Name
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="prod-sku" className="mb-1 block text-xs font-medium text-slate-700">
                SKU Code
              </label>
              <input
                id="prod-sku"
                type="text"
                required
                value={form.sku}
                onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prod-category" className="mb-1 block text-xs font-medium text-slate-700">
              Product Category
            </label>
            <select
              id="prod-category"
              value={form.category}
              onChange={(e) =>
                setForm((f) => ({ ...f, category: e.target.value as ProductCategory }))
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="prod-opening" className="mb-1 block text-xs font-medium text-slate-700">
                Opening Stock
              </label>
              <input
                id="prod-opening"
                type="number"
                min={0}
                step={1}
                required
                value={form.openingStock}
                onChange={(e) => setForm((f) => ({ ...f, openingStock: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="prod-received" className="mb-1 block text-xs font-medium text-slate-700">
                Stock Received
              </label>
              <input
                id="prod-received"
                type="number"
                min={0}
                step={1}
                required
                value={form.stockReceived}
                onChange={(e) => setForm((f) => ({ ...f, stockReceived: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="prod-reorder" className="mb-1 block text-xs font-medium text-slate-700">
                Reorder Level
              </label>
              <input
                id="prod-reorder"
                type="number"
                min={0}
                step={1}
                required
                value={form.reorderLevel}
                onChange={(e) => setForm((f) => ({ ...f, reorderLevel: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prod-cost" className="mb-1 block text-xs font-medium text-slate-700">
                Unit Cost (RWF)
              </label>
              <input
                id="prod-cost"
                type="number"
                min={1}
                step={1}
                required
                value={form.unitCost}
                onChange={(e) => setForm((f) => ({ ...f, unitCost: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="prod-price" className="mb-1 block text-xs font-medium text-slate-700">
                Default Selling Price (RWF)
              </label>
              <input
                id="prod-price"
                type="number"
                min={1}
                step={1}
                required
                value={form.defaultSellingPrice}
                onChange={(e) =>
                  setForm((f) => ({ ...f, defaultSellingPrice: e.target.value }))
                }
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>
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
              {form.id ? 'Save Changes' : 'Add Product'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={detailTarget !== null}
        title={detailTarget ? detailTarget.name : 'Product Details'}
        subtitle={detailTarget ? `${detailTarget.sku} · ${detailTarget.category}` : undefined}
        onClose={() => setDetailTarget(null)}
        maxWidthClass="max-w-xl"
      >
        {detailTarget ? (() => {
          const liveItem = inventory.find((i) => i.id === detailTarget.id) ?? detailTarget;
          const productSales = allSales
            .filter((s) => s.productId === liveItem.id)
            .sort((a, b) => b.date.localeCompare(a.date));
          const unitMargin =
            liveItem.defaultSellingPrice > 0
              ? ((liveItem.defaultSellingPrice - liveItem.unitCost) /
                  liveItem.defaultSellingPrice) *
                100
              : 0;
          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
                <div>
                  <span className="text-slate-500">Opening</span>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {liveItem.openingStock}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Received</span>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {liveItem.stockReceived}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Sold</span>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {liveItem.unitsSold}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">On Hand</span>
                  <p
                    className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                      liveItem.currentStock <= 0
                        ? 'text-red-700'
                        : liveItem.stockStatus === 'LOW STOCK'
                          ? 'text-orange-700'
                          : 'text-green-700'
                    }`}
                  >
                    {liveItem.currentStock}
                  </p>
                </div>
              </div>

              <dl className="divide-y divide-slate-100 border-y border-slate-200">
                <div className="flex justify-between py-2">
                  <dt className="text-slate-500">Stock Status</dt>
                  <dd className="font-semibold text-slate-900">{liveItem.stockStatus}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-slate-500">Reorder Level</dt>
                  <dd className="font-mono text-slate-900 tabular-nums">{liveItem.reorderLevel} units</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-slate-500">Unit Cost / Selling Price</dt>
                  <dd className="font-mono text-slate-900 tabular-nums">
                    {formatRWF(liveItem.unitCost)} / {formatRWF(liveItem.defaultSellingPrice)} ({formatMarginPercent(unitMargin)} margin)
                  </dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-slate-500">Current Inventory Value</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRWF(liveItem.inventoryValue)}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2.5">
                <span className="font-medium text-slate-700">Quick Stock Adjustment</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAdjustStock(liveItem, -1)}
                    disabled={liveItem.stockReceived <= 0}
                    className="rounded border border-slate-300 px-2.5 py-1 font-mono text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    −1
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdjustStock(liveItem, 5)}
                    className="rounded border border-slate-300 px-2.5 py-1 font-mono text-xs text-slate-700 hover:bg-slate-50"
                  >
                    +5
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdjustStock(liveItem, 10)}
                    className="rounded border border-slate-300 px-2.5 py-1 font-mono text-xs text-slate-700 hover:bg-slate-50"
                  >
                    +10
                  </button>
                </div>
              </div>

              <div>
                <h4 className="mb-2 font-semibold text-slate-900">
                  Linked Order History ({productSales.length})
                </h4>
                {productSales.length === 0 ? (
                  <p className="text-slate-500">No orders recorded for this product yet.</p>
                ) : (
                  <div className="max-h-40 overflow-y-auto rounded-md border border-slate-200">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-1.5">Date</th>
                          <th className="px-2 py-1.5">Order ID</th>
                          <th className="px-2 py-1.5 text-right">Qty</th>
                          <th className="px-3 py-1.5 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {productSales.map((s) => (
                          <tr key={s.id}>
                            <td className="px-3 py-1.5 font-mono text-slate-600 tabular-nums">
                              {formatDateShort(s.date)}
                            </td>
                            <td className="px-2 py-1.5 font-mono text-slate-900">{s.orderId}</td>
                            <td className="px-2 py-1.5 text-right font-mono tabular-nums">{s.quantity}</td>
                            <td className="px-3 py-1.5 text-right">{s.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setDetailTarget(null);
                    setDeleteTarget(liveItem);
                  }}
                  className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDetailTarget(null);
                    openEditModal(liveItem);
                  }}
                  className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Edit Product
                </button>
              </div>
            </div>
          );
        })() : null}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Inventory Product"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}" (${deleteTarget.sku}) from inventory? Existing historical sales records will remain intact.`
            : ''
        }
        confirmLabel="Delete Product"
        onConfirm={() => {
          if (deleteTarget) onDeleteProduct(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
