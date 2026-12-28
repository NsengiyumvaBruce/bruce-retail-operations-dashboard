import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Eye,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { KpiCard } from '../components/KpiCard';
import { Modal } from '../components/Modal';
import { Pagination } from '../components/Pagination';
import { SortableHeader } from '../components/SortableHeader';
import {
  ORDER_STATUSES,
  type ComputedSaleTransaction,
  type DerivedInventoryItem,
  type OrderStatus,
  type SaleTransaction,
} from '../types';
import {
  enrichSales,
  formatDateShort,
  formatNumber,
  formatRWF,
  generateNextOrderId,
  validateSaleInput,
} from '../utils/calculations';
import { downloadCSV } from '../utils/csv';
import { paginateItems } from '../utils/executive';
import { sortItems, toggleSort, type SortState } from '../utils/tableSort';

interface OrdersViewProps {
  sales: SaleTransaction[];
  allSales: SaleTransaction[];
  inventory: DerivedInventoryItem[];
  onAddSale: (sale: Omit<SaleTransaction, 'id'>) => void;
  onQuickStatusChange: (sale: SaleTransaction, status: OrderStatus) => void;
  onDeleteSale: (id: string) => void;
}

const PAGE_SIZE = 10;

export function OrdersView({
  sales,
  allSales,
  inventory,
  onAddSale,
  onQuickStatusChange,
  onDeleteSale,
}: OrdersViewProps) {
  const [statusTab, setStatusTab] = useState<'ALL' | OrderStatus>('ALL');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortState<keyof ComputedSaleTransaction>>({
    key: 'date',
    direction: 'desc',
  });
  const [page, setPage] = useState(1);

  const [detailTarget, setDetailTarget] = useState<ComputedSaleTransaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ComputedSaleTransaction | null>(null);
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [productId, setProductId] = useState(inventory[0]?.id ?? '');
  const [quantity, setQuantity] = useState('1');
  const [status, setStatus] = useState<OrderStatus>('Pending');
  const [date, setDate] = useState('2026-12-28');
  const [notes, setNotes] = useState('');

  const computed = useMemo(() => enrichSales(sales), [sales]);

  const counts = useMemo(() => {
    let completed = 0;
    let pending = 0;
    let cancelled = 0;
    for (const s of computed) {
      if (s.status === 'Completed') completed += 1;
      else if (s.status === 'Pending') pending += 1;
      else cancelled += 1;
    }
    return { all: computed.length, completed, pending, cancelled };
  }, [computed]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = computed.filter((s) => {
      if (statusTab !== 'ALL' && s.status !== statusTab) return false;
      if (!q) return true;
      return (
        s.orderId.toLowerCase().includes(q) ||
        s.productName.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
    return sortItems(matched, sort, {
      orderId: (s) => s.orderId,
      date: (s) => `${s.date}-${s.orderId}`,
      productName: (s) => s.productName,
      category: (s) => s.category,
      quantity: (s) => s.quantity,
      unitSellingPrice: (s) => s.unitSellingPrice,
      unitCost: (s) => s.unitCost,
      totalRevenue: (s) => s.totalRevenue,
      totalProductCost: (s) => s.totalProductCost,
      grossProfit: (s) => s.grossProfit,
      grossMarginPct: (s) => s.grossMarginPct,
      status: (s) => s.status,
      id: (s) => s.id,
      productId: (s) => s.productId,
      notes: (s) => s.notes ?? '',
    });
  }, [computed, statusTab, search, sort]);

  useEffect(() => {
    setPage(1);
  }, [statusTab, search]);

  const paginated = useMemo(
    () => paginateItems(filtered, page, PAGE_SIZE),
    [filtered, page],
  );

  const handleSort = (key: keyof ComputedSaleTransaction) => {
    setSort((prev) => toggleSort(prev, key, 'desc'));
  };

  const openNewOrder = () => {
    const fallbackProduct = inventory[0]?.id ?? '';
    setProductId(fallbackProduct);
    setQuantity('1');
    setStatus('Pending');
    setDate(new Date().toISOString().slice(0, 10));
    setNotes('');
    setFormErrors([]);
    setNewOrderOpen(true);
  };

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedProduct = inventory.find((p) => p.id === productId);
    const qty = Number(quantity);
    const unitSellingPrice = selectedProduct?.defaultSellingPrice ?? 0;
    const unitCost = selectedProduct?.unitCost ?? 0;

    const nextOrderId = generateNextOrderId(allSales);
    const errors = validateSaleInput({
      orderId: nextOrderId,
      date,
      productId,
      quantity: qty,
      unitSellingPrice,
      unitCost,
    });
    if (errors.length > 0 || !selectedProduct) {
      setFormErrors(errors.length > 0 ? errors : ['Please select a valid product.']);
      return;
    }

    onAddSale({
      orderId: nextOrderId,
      date,
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      category: selectedProduct.category,
      quantity: qty,
      unitSellingPrice,
      unitCost,
      status,
      notes: notes.trim() || undefined,
    });
    setNewOrderOpen(false);
  };

  const handleExportCSV = () => {
    downloadCSV(
      'bruce-retail-orders.csv',
      ['Order ID', 'Date', 'Product', 'Category', 'Quantity', 'Order Total (RWF)', 'Status'],
      filtered.map((o) => [
        o.orderId,
        o.date,
        o.productName,
        o.category,
        o.quantity,
        o.totalRevenue,
        o.status,
      ]),
    );
  };

  const selectedProductPreview = inventory.find((p) => p.id === productId);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Orders"
          value={formatNumber(counts.all)}
          icon={ClipboardList}
          helper="All recorded orders in range"
        />
        <KpiCard
          label="Completed"
          value={formatNumber(counts.completed)}
          icon={CheckCircle2}
          tone="positive"
          helper="Fulfilled and counted in revenue"
        />
        <KpiCard
          label="Pending"
          value={formatNumber(counts.pending)}
          icon={Clock}
          tone={counts.pending > 0 ? 'warning' : 'default'}
          helper="Awaiting fulfillment confirmation"
        />
        <KpiCard
          label="Cancelled"
          value={formatNumber(counts.cancelled)}
          icon={XCircle}
          helper="Excluded from stock and revenue"
        />
      </div>

      <section className="exec-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Filter orders by status"
              className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium"
            >
              {(['ALL', ...ORDER_STATUSES] as const).map((tab) => {
                const count =
                  tab === 'ALL'
                    ? counts.all
                    : tab === 'Completed'
                      ? counts.completed
                      : tab === 'Pending'
                        ? counts.pending
                        : counts.cancelled;
                const active = statusTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusTab(tab)}
                    aria-pressed={active}
                    className={`rounded px-2.5 py-1.5 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab === 'ALL' ? 'All' : tab} ({count})
                  </button>
                );
              })}
            </div>

            <div className="relative min-w-[200px]">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search orders"
                placeholder="Search order ID or item..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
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
              onClick={openNewOrder}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0c192c] px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Order
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <SortableHeader label="Order ID" sortKey="orderId" sort={sort} onSort={handleSort} className="px-4 py-3" />
                <SortableHeader label="Date" sortKey="date" sort={sort} onSort={handleSort} className="px-3 py-3" />
                <SortableHeader label="Product" sortKey="productName" sort={sort} onSort={handleSort} className="px-3 py-3" />
                <SortableHeader label="Qty" sortKey="quantity" sort={sort} onSort={handleSort} align="right" className="px-3 py-3" />
                <SortableHeader label="Order Total (RWF)" sortKey="totalRevenue" sort={sort} onSort={handleSort} align="right" className="px-3 py-3" />
                <SortableHeader label="Status" sortKey="status" sort={sort} onSort={handleSort} className="px-3 py-3" />
                <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <p className="font-medium text-slate-700">No orders found</p>
                    <p className="mt-1">Try switching status filters or create a new order.</p>
                  </td>
                </tr>
              ) : (
                paginated.items.map((o) => (
                  <tr key={o.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-medium whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(o)}
                        className="text-slate-900 underline-offset-2 hover:text-blue-700 hover:underline"
                      >
                        {o.orderId}
                      </button>
                    </td>
                    <td className="px-3 py-3 font-mono whitespace-nowrap text-slate-600 tabular-nums">
                      {formatDateShort(o.date)}
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-900">
                      {o.productName}
                      <span className="ml-2 text-[11px] font-normal text-slate-400">
                        {o.category}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-900">
                      {o.quantity}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-medium tabular-nums whitespace-nowrap text-slate-900">
                      {formatRWF(o.totalRevenue)}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <select
                        aria-label={`Order status for ${o.orderId}`}
                        value={o.status}
                        onChange={(e) => onQuickStatusChange(o, e.target.value as OrderStatus)}
                        className={`rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium ${
                          o.status === 'Completed'
                            ? 'text-green-700'
                            : o.status === 'Pending'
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
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(o)}
                          title="View order details"
                          aria-label={`View order ${o.orderId}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(o)}
                          title="Delete order"
                          aria-label={`Delete order ${o.orderId}`}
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
          itemLabel="orders"
          onPageChange={setPage}
        />
      </section>

      <Modal
        open={newOrderOpen}
        title="Create New Order"
        subtitle="Orders marked Completed deduct inventory and count toward realized revenue immediately."
        onClose={() => setNewOrderOpen(false)}
      >
        <form onSubmit={handleCreateOrder} className="space-y-4">
          {formErrors.length > 0 ? (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formErrors.map((err) => (
                <p key={err}>{err}</p>
              ))}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ord-date" className="mb-1 block text-xs font-medium text-slate-700">
                Order Date
              </label>
              <input
                id="ord-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="ord-status" className="mb-1 block text-xs font-medium text-slate-700">
                Initial Status
              </label>
              <select
                id="ord-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as OrderStatus)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ord-product" className="mb-1 block text-xs font-medium text-slate-700">
              Product
            </label>
            <select
              id="ord-product"
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {inventory.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.currentStock} in stock · {formatRWF(p.defaultSellingPrice)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ord-qty" className="mb-1 block text-xs font-medium text-slate-700">
              Quantity
            </label>
            <input
              id="ord-qty"
              type="number"
              min={1}
              step={1}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
            />
            {selectedProductPreview ? (
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                Estimated total:{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {formatRWF(selectedProductPreview.defaultSellingPrice * Math.max(0, Number(quantity) || 0))}
                </span>
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="ord-notes" className="mb-1 block text-xs font-medium text-slate-700">
              Notes (optional)
            </label>
            <input
              id="ord-notes"
              type="text"
              placeholder="e.g. Delivery requested before 4 PM"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setNewOrderOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#0c192c] px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Save Order
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={detailTarget !== null}
        title={detailTarget ? `Order ${detailTarget.orderId}` : 'Order Details'}
        subtitle={detailTarget ? formatDateShort(detailTarget.date) : undefined}
        onClose={() => setDetailTarget(null)}
        maxWidthClass="max-w-lg"
      >
        {detailTarget ? (
          <div className="space-y-4 text-xs">
            <dl className="divide-y divide-slate-100 border-y border-slate-200">
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Product</dt>
                <dd className="font-medium text-slate-900">{detailTarget.productName}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Quantity</dt>
                <dd className="font-mono text-slate-900 tabular-nums">{detailTarget.quantity}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Order Total</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatRWF(detailTarget.totalRevenue)}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Gross Profit</dt>
                <dd className="font-mono font-semibold text-green-700 tabular-nums">
                  {formatRWF(detailTarget.grossProfit)}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Status</dt>
                <dd className="font-semibold text-slate-900">{detailTarget.status}</dd>
              </div>
              {detailTarget.notes ? (
                <div className="py-2.5">
                  <dt className="text-slate-500">Notes</dt>
                  <dd className="mt-1 text-slate-800">{detailTarget.notes}</dd>
                </div>
              ) : null}
            </dl>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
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
                Delete Order
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Order"
        message={`Delete order ${deleteTarget?.orderId ?? ''}? Completed order deletion automatically recalculates revenue, profit, and inventory stock.`}
        confirmLabel="Delete Order"
        onConfirm={() => {
          if (deleteTarget) onDeleteSale(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
