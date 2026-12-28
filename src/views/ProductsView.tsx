import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Eye,
  Package,
  Pencil,
  Percent,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { KpiCard } from '../components/KpiCard';
import { Modal } from '../components/Modal';
import { Pagination } from '../components/Pagination';
import { SortableHeader } from '../components/SortableHeader';
import {
  PRODUCT_CATEGORIES,
  type DerivedInventoryItem,
  type InventoryProduct,
  type ProductCategory,
  type SaleTransaction,
} from '../types';
import {
  formatMarginPercent,
  formatNumber,
  formatRWF,
  validateProductInput,
} from '../utils/calculations';
import { downloadCSV } from '../utils/csv';
import {
  computeProductCatalogMetrics,
  paginateItems,
  type ProductCatalogRow,
} from '../utils/executive';
import { sortItems, toggleSort, type SortState } from '../utils/tableSort';

interface ProductsViewProps {
  inventory: DerivedInventoryItem[];
  allSales: SaleTransaction[];
  autoOpenAddTrigger?: number;
  onAddProduct: (product: Omit<InventoryProduct, 'id'>) => void;
  onUpdateProduct: (product: InventoryProduct) => void;
  onDeleteProduct: (id: string) => void;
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

const PAGE_SIZE = 10;

export function ProductsView({
  inventory,
  allSales,
  autoOpenAddTrigger = 0,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
}: ProductsViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [sort, setSort] = useState<SortState<keyof ProductCatalogRow>>({
    key: 'revenueGenerated',
    direction: 'desc',
  });
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [form, setForm] = useState<ProductFormState>({
    name: '',
    sku: '',
    category: 'Electronics',
    openingStock: '10',
    stockReceived: '0',
    reorderLevel: '5',
    unitCost: '',
    defaultSellingPrice: '',
  });
  const [detailTarget, setDetailTarget] = useState<ProductCatalogRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductCatalogRow | null>(null);

  const catalog = useMemo(
    () => computeProductCatalogMetrics(inventory, allSales),
    [inventory, allSales],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = catalog.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
    return sortItems(matched, sort, {
      id: (p) => p.id,
      name: (p) => p.name,
      sku: (p) => p.sku,
      category: (p) => p.category,
      openingStock: (p) => p.openingStock,
      stockReceived: (p) => p.stockReceived,
      reorderLevel: (p) => p.reorderLevel,
      unitCost: (p) => p.unitCost,
      defaultSellingPrice: (p) => p.defaultSellingPrice,
      unitsSold: (p) => p.unitsSold,
      currentStock: (p) => p.currentStock,
      stockStatus: (p) => p.stockStatus,
      isNegativeStock: (p) => (p.isNegativeStock ? 1 : 0),
      inventoryValue: (p) => p.inventoryValue,
      reorderDeficit: (p) => p.reorderDeficit,
      unitMarginRWF: (p) => p.unitMarginRWF,
      unitMarginPct: (p) => p.unitMarginPct,
      revenueGenerated: (p) => p.revenueGenerated,
      completedOrdersCount: (p) => p.completedOrdersCount,
    });
  }, [catalog, search, categoryFilter, sort]);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter]);

  const paginated = useMemo(
    () => paginateItems(filtered, page, PAGE_SIZE),
    [filtered, page],
  );

  const summary = useMemo(() => {
    const totalRevenue = catalog.reduce((s, p) => s + p.revenueGenerated, 0);
    const avgMargin =
      catalog.length > 0
        ? catalog.reduce((s, p) => s + p.unitMarginPct, 0) / catalog.length
        : 0;
    const topProduct = [...catalog].sort((a, b) => b.revenueGenerated - a.revenueGenerated)[0];
    return { totalRevenue, avgMargin, topProduct };
  }, [catalog]);

  const handleSort = (key: keyof ProductCatalogRow) => {
    setSort((prev) => toggleSort(prev, key, 'desc'));
  };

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

  const openEditModal = (item: ProductCatalogRow) => {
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
      'bruce-retail-products.csv',
      [
        'SKU',
        'Product Name',
        'Category',
        'Unit Cost (RWF)',
        'Selling Price (RWF)',
        'Unit Margin (RWF)',
        'Margin (%)',
        'Units Sold',
        'Revenue (RWF)',
        'Stock On Hand',
      ],
      filtered.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.unitCost,
        p.defaultSellingPrice,
        p.unitMarginRWF,
        Number(p.unitMarginPct.toFixed(1)),
        p.unitsSold,
        p.revenueGenerated,
        p.currentStock,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Products"
          value={formatNumber(catalog.length)}
          icon={Package}
          helper={`${PRODUCT_CATEGORIES.length} retail categories`}
        />
        <KpiCard
          label="Avg Unit Margin"
          value={formatMarginPercent(summary.avgMargin)}
          icon={Percent}
          tone="positive"
          helper="Average markup across catalog"
        />
        <KpiCard
          label="Catalog Revenue"
          value={formatRWF(summary.totalRevenue)}
          icon={Wallet}
          helper="All-time completed sales"
        />
        <KpiCard
          label="Top Selling Product"
          value={summary.topProduct ? formatRWF(summary.topProduct.revenueGenerated) : '—'}
          icon={TrendingUp}
          helper={summary.topProduct?.name ?? 'No sales recorded yet'}
        />
      </div>

      <section className="exec-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[210px] flex-1 max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search products"
                placeholder="Search product name or SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <label htmlFor="catalog-cat-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="catalog-cat-filter"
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
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0c192c] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Product
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <SortableHeader label="Product" sortKey="name" sort={sort} onSort={handleSort} className="px-4 py-3" />
                <SortableHeader label="Category" sortKey="category" sort={sort} onSort={handleSort} className="px-3 py-3" />
                <SortableHeader label="Unit Cost" sortKey="unitCost" sort={sort} onSort={handleSort} align="right" className="px-3 py-3" />
                <SortableHeader label="Selling Price" sortKey="defaultSellingPrice" sort={sort} onSort={handleSort} align="right" className="px-3 py-3" />
                <SortableHeader label="Margin" sortKey="unitMarginPct" sort={sort} onSort={handleSort} align="right" className="px-3 py-3" />
                <SortableHeader label="Units Sold" sortKey="unitsSold" sort={sort} onSort={handleSort} align="right" className="px-3 py-3" />
                <SortableHeader label="Revenue" sortKey="revenueGenerated" sort={sort} onSort={handleSort} align="right" className="px-3 py-3" />
                <SortableHeader label="Stock" sortKey="currentStock" sort={sort} onSort={handleSort} align="right" className="px-3 py-3" />
                <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                    <p className="font-medium text-slate-700">No products match your search</p>
                    <p className="mt-1">Try another keyword or add a new product to the catalog.</p>
                  </td>
                </tr>
              ) : (
                paginated.items.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(item)}
                        className="text-left font-medium text-slate-900 underline-offset-2 hover:text-blue-700 hover:underline"
                      >
                        {item.name}
                      </button>
                      <div className="font-mono text-[10px] text-slate-400">{item.sku}</div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-slate-600">
                      {item.category}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-slate-600">
                      {formatNumber(item.unitCost)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-medium tabular-nums whitespace-nowrap text-slate-900">
                      {formatNumber(item.defaultSellingPrice)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-green-700">
                      {formatMarginPercent(item.unitMarginPct)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-900">
                      {formatNumber(item.unitsSold)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-medium tabular-nums whitespace-nowrap text-slate-900">
                      {formatNumber(item.revenueGenerated)}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        item.stockStatus === 'OUT OF STOCK'
                          ? 'text-red-700'
                          : item.stockStatus === 'LOW STOCK'
                            ? 'text-orange-700'
                            : 'text-slate-900'
                      }`}
                    >
                      {item.currentStock}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(item)}
                          title="View product details"
                          aria-label={`View product ${item.name}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          title="Edit product"
                          aria-label={`Edit product ${item.name}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          title="Delete product"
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

        <Pagination
          page={paginated.page}
          totalPages={paginated.totalPages}
          startIndex={paginated.startIndex}
          endIndex={paginated.endIndex}
          totalItems={paginated.totalItems}
          itemLabel="products"
          onPageChange={setPage}
        />
      </section>

      <Modal
        open={modalOpen}
        title={form.id ? 'Edit Product' : 'Add New Product'}
        subtitle="Set SKU, category, pricing, and initial inventory levels."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formErrors.length > 0 ? (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formErrors.map((err) => (
                <p key={err}>{err}</p>
              ))}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cat-prod-name" className="mb-1 block text-xs font-medium text-slate-700">
                Product Name
              </label>
              <input
                id="cat-prod-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="cat-prod-sku" className="mb-1 block text-xs font-medium text-slate-700">
                SKU Code
              </label>
              <input
                id="cat-prod-sku"
                type="text"
                required
                value={form.sku}
                onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cat-prod-category" className="mb-1 block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                id="cat-prod-category"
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
            <div>
              <label htmlFor="cat-prod-reorder" className="mb-1 block text-xs font-medium text-slate-700">
                Reorder Level (units)
              </label>
              <input
                id="cat-prod-reorder"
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
              <label htmlFor="cat-prod-cost" className="mb-1 block text-xs font-medium text-slate-700">
                Unit Cost (RWF)
              </label>
              <input
                id="cat-prod-cost"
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
              <label htmlFor="cat-prod-price" className="mb-1 block text-xs font-medium text-slate-700">
                Default Selling Price (RWF)
              </label>
              <input
                id="cat-prod-price"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cat-prod-opening" className="mb-1 block text-xs font-medium text-slate-700">
                Opening Stock
              </label>
              <input
                id="cat-prod-opening"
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
              <label htmlFor="cat-prod-received" className="mb-1 block text-xs font-medium text-slate-700">
                Stock Received
              </label>
              <input
                id="cat-prod-received"
                type="number"
                min={0}
                step={1}
                required
                value={form.stockReceived}
                onChange={(e) => setForm((f) => ({ ...f, stockReceived: e.target.value }))}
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
              className="rounded-md bg-[#0c192c] px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              {form.id ? 'Save Changes' : 'Save Product'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={detailTarget !== null}
        title={detailTarget ? detailTarget.name : 'Product Details'}
        subtitle={detailTarget ? `${detailTarget.sku} · ${detailTarget.category}` : undefined}
        onClose={() => setDetailTarget(null)}
        maxWidthClass="max-w-lg"
      >
        {detailTarget ? (
          <div className="space-y-4 text-xs">
            <dl className="divide-y divide-slate-100 border-y border-slate-200">
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Unit Cost</dt>
                <dd className="font-mono font-medium text-slate-900 tabular-nums">
                  {formatRWF(detailTarget.unitCost)}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Selling Price</dt>
                <dd className="font-mono font-medium text-slate-900 tabular-nums">
                  {formatRWF(detailTarget.defaultSellingPrice)}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Unit Profit Margin</dt>
                <dd className="font-mono font-semibold text-green-700 tabular-nums">
                  {formatRWF(detailTarget.unitMarginRWF)} ({formatMarginPercent(detailTarget.unitMarginPct)})
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Total Completed Revenue</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatRWF(detailTarget.revenueGenerated)} ({detailTarget.completedOrdersCount} orders)
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Stock On Hand / Reorder Level</dt>
                <dd className="font-mono font-medium text-slate-900 tabular-nums">
                  {detailTarget.currentStock} / {detailTarget.reorderLevel} ({detailTarget.stockStatus})
                </dd>
              </div>
            </dl>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = detailTarget;
                  setDetailTarget(null);
                  openEditModal(target);
                }}
                className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Edit Product
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = detailTarget;
                  setDetailTarget(null);
                  setDeleteTarget(target);
                }}
                className="rounded-md bg-red-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-800"
              >
                Delete
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Product"
        message={`Remove ${deleteTarget?.name ?? 'this product'} from the product catalog and inventory? Existing historical sales records remain preserved.`}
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
