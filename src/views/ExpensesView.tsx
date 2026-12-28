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
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  type ExpenseCategory,
  type ExpenseRecord,
  type PaymentMethod,
} from '../types';
import {
  formatCompactRWF,
  formatDateShort,
  formatNumber,
  formatRWF,
  generateExpenseCategoryBreakdown,
  validateExpenseInput,
} from '../utils/calculations';
import { downloadCSV } from '../utils/csv';
import { paginateItems } from '../utils/executive';
import { sortItems, toggleSort, type SortState } from '../utils/tableSort';

type ExpenseSortKey = 'date' | 'category' | 'description' | 'paymentMethod' | 'amount';

interface ExpensesViewProps {
  expenses: ExpenseRecord[];
  autoOpenAddTrigger?: number;
  onAddExpense: (expense: Omit<ExpenseRecord, 'id'>) => void;
  onUpdateExpense: (expense: ExpenseRecord) => void;
  onDeleteExpense: (id: string) => void;
}

interface ExpenseFormState {
  id?: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: string;
  paymentMethod: PaymentMethod;
}

const EXPENSE_COLORS = [
  '#0f172a',
  '#ea580c',
  '#d97706',
  '#1d4ed8',
  '#475569',
  '#dc2626',
  '#0d9488',
  '#94a3b8',
];

export function ExpensesView({
  expenses,
  autoOpenAddTrigger = 0,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
}: ExpensesViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [sort, setSort] = useState<SortState<ExpenseSortKey>>({
    key: 'date',
    direction: 'desc',
  });
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<ExpenseRecord | null>(null);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseRecord | null>(null);
  const [form, setForm] = useState<ExpenseFormState>({
    date: '2026-12-26',
    category: 'Marketing',
    description: '',
    amount: '',
    paymentMethod: 'Mobile Money (MTN MoMo)',
  });

  const handleSort = (key: ExpenseSortKey) => {
    setSort((prev) =>
      toggleSort(prev, key, key === 'date' || key === 'amount' ? 'desc' : 'asc'),
    );
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matches = expenses.filter((e) => {
      if (categoryFilter !== 'ALL' && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.description.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.paymentMethod.toLowerCase().includes(q)
      );
    });
    return sortItems(matches, sort, {
      date: (e) => e.date,
      category: (e) => e.category,
      description: (e) => e.description,
      paymentMethod: (e) => e.paymentMethod,
      amount: (e) => e.amount,
    });
  }, [expenses, search, categoryFilter, sort]);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter]);

  const paginated = useMemo(
    () => paginateItems(filtered, page, 12),
    [filtered, page],
  );

  const breakdown = useMemo(
    () => generateExpenseCategoryBreakdown(filtered),
    [filtered],
  );

  const methodBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filtered) {
      map.set(e.paymentMethod, (map.get(e.paymentMethod) ?? 0) + e.amount);
    }
    return Array.from(map.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  }, [filtered]);

  const totalAmount = useMemo(
    () => filtered.reduce((s, e) => s + e.amount, 0),
    [filtered],
  );
  const avgAmount = filtered.length > 0 ? totalAmount / filtered.length : 0;
  const largestCategory = breakdown[0];

  const pieConfig = useMemo<ChartConfiguration<'pie'>>(
    () => ({
      type: 'pie',
      data: {
        labels: breakdown.map((b) => b.label),
        datasets: [
          {
            data: breakdown.map((b) => b.value),
            backgroundColor: EXPENSE_COLORS,
            borderColor: '#ffffff',
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right', labels: { boxWidth: 10, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const val = Number(ctx.parsed);
                const pct = totalAmount > 0 ? ((val / totalAmount) * 100).toFixed(1) : '0.0';
                return `${ctx.label}: ${formatRWF(val)} (${pct}%)`;
              },
            },
          },
        },
      },
    }),
    [breakdown, totalAmount],
  );

  const methodConfig = useMemo<ChartConfiguration<'bar'>>(
    () => ({
      type: 'bar',
      data: {
        labels: methodBreakdown.map((m) => m.label),
        datasets: [
          {
            label: 'Total Paid (RWF)',
            data: methodBreakdown.map((m) => m.value),
            backgroundColor: '#ea580c',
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
              label: (ctx) => formatRWF(Number(ctx.parsed.x)),
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            grid: { color: '#e2e8f0' },
            ticks: {
              callback: (v) => formatCompactRWF(Number(v)),
              font: { family: '"IBM Plex Mono", monospace', size: 10 },
            },
          },
          y: { grid: { display: false }, ticks: { font: { size: 11 } } },
        },
      },
    }),
    [methodBreakdown],
  );

  const openAddModal = () => {
    setForm({
      date: '2026-12-26',
      category: 'Marketing',
      description: '',
      amount: '',
      paymentMethod: 'Mobile Money (MTN MoMo)',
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

  const openEditModal = (exp: ExpenseRecord) => {
    setForm({
      id: exp.id,
      date: exp.date,
      category: exp.category,
      description: exp.description,
      amount: String(exp.amount),
      paymentMethod: exp.paymentMethod,
    });
    setFormErrors([]);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(form.amount);
    const errors = validateExpenseInput({
      date: form.date,
      description: form.description,
      amount,
    });
    if (errors.length > 0) {
      setFormErrors(errors);
      return;
    }

    const payload = {
      date: form.date,
      category: form.category,
      description: form.description.trim(),
      amount,
      paymentMethod: form.paymentMethod,
    };

    if (form.id) {
      onUpdateExpense({ id: form.id, ...payload });
    } else {
      onAddExpense(payload);
    }
    setModalOpen(false);
  };

  const handleExportCSV = () => {
    downloadCSV(
      'bruce-retail-expenses-report.csv',
      ['Date', 'Category', 'Description', 'Amount (RWF)', 'Payment Method'],
      filtered.map((e) => [e.date, e.category, e.description, e.amount, e.paymentMethod]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Operating Expenses"
          value={formatRWF(totalAmount)}
          tone="warning"
          helper={`${formatNumber(filtered.length)} matching records`}
        />
        <KpiCard
          label="Largest Category"
          value={largestCategory ? largestCategory.label : '—'}
          helper={
            largestCategory && totalAmount > 0
              ? `${formatRWF(largestCategory.value)} (${((largestCategory.value / totalAmount) * 100).toFixed(1)}%)`
              : 'No records'
          }
        />
        <KpiCard
          label="Average Expense Entry"
          value={formatRWF(avgAmount)}
          helper="Per recorded voucher"
        />
        <KpiCard
          label="Active Categories"
          value={formatNumber(breakdown.length)}
          helper={`Of ${EXPENSE_CATEGORIES.length} standard categories`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartPanel
          title="Expenses by Category"
          subtitle="Share of operating spend across categories"
          empty={breakdown.length === 0}
        >
          <ChartCanvas
            config={pieConfig}
            heightClass="h-64"
            ariaLabel="Expenses by category pie chart"
            testId="chart-exp-pie"
          />
        </ChartPanel>
        <ChartPanel
          title="Spend by Payment Method"
          subtitle="Cash, mobile money, bank transfer, and card usage"
          empty={methodBreakdown.length === 0}
        >
          <ChartCanvas
            config={methodConfig}
            heightClass="h-64"
            ariaLabel="Operating expenses by payment method bar chart"
            testId="chart-exp-methods"
          />
        </ChartPanel>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <label htmlFor="expenses-search" className="sr-only">
                Search expenses
              </label>
              <input
                id="expenses-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search description or method…"
                className="w-full rounded-md border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <label htmlFor="expenses-cat-filter" className="sr-only">
              Filter by expense category
            </label>
            <select
              id="expenses-cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="ALL">All Categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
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
              Record Expense
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <SortableHeader label="Date" sortKey="date" sort={sort} onSort={handleSort} className="px-4 py-3" />
                <SortableHeader label="Category" sortKey="category" sort={sort} onSort={handleSort} className="px-3 py-3" />
                <SortableHeader label="Description" sortKey="description" sort={sort} onSort={handleSort} className="px-3 py-3" />
                <SortableHeader label="Payment Method" sortKey="paymentMethod" sort={sort} onSort={handleSort} className="px-3 py-3" />
                <SortableHeader label="Amount (RWF)" sortKey="amount" sort={sort} onSort={handleSort} align="right" className="px-3 py-3" />
                <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    <p className="font-medium text-slate-700">No expense records found</p>
                    <p className="mt-1">Try changing filters or record a new operating expense.</p>
                  </td>
                </tr>
              ) : (
                paginated.items.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono whitespace-nowrap text-slate-600 tabular-nums">
                      {formatDateShort(exp.date)}
                    </td>
                    <td className="px-3 py-3 font-medium whitespace-nowrap text-slate-900">
                      {exp.category}
                    </td>
                    <td className="px-3 py-3 text-slate-700">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(exp)}
                        className="text-left hover:text-blue-700 hover:underline underline-offset-2"
                      >
                        {exp.description}
                      </button>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-slate-600">
                      {exp.paymentMethod}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-orange-700">
                      {formatRWF(exp.amount)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(exp)}
                          aria-label={`View details for ${exp.description}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(exp)}
                          aria-label={`Edit expense ${exp.description}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(exp)}
                          aria-label={`Delete expense ${exp.description}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700"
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
          itemLabel="expenses"
          onPageChange={setPage}
        />
      </section>

      <Modal
        open={modalOpen}
        title={form.id ? 'Edit Expense Record' : 'Record Operating Expense'}
        subtitle="Changes immediately recalculate Net Operating Profit and expense breakdown charts."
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
              <label htmlFor="exp-date" className="mb-1 block text-xs font-medium text-slate-700">
                Expense Date
              </label>
              <input
                id="exp-date"
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="exp-category" className="mb-1 block text-xs font-medium text-slate-700">
                Expense Category
              </label>
              <select
                id="exp-category"
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value as ExpenseCategory }))
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="exp-desc" className="mb-1 block text-xs font-medium text-slate-700">
              Description
            </label>
            <input
              id="exp-desc"
              type="text"
              required
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="e.g., Storefront electricity bill"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="exp-amount" className="mb-1 block text-xs font-medium text-slate-700">
                Amount (RWF)
              </label>
              <input
                id="exp-amount"
                type="number"
                min={1}
                step={1}
                required
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="exp-method" className="mb-1 block text-xs font-medium text-slate-700">
                Payment Method
              </label>
              <select
                id="exp-method"
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm((f) => ({ ...f, paymentMethod: e.target.value as PaymentMethod }))
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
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
              {form.id ? 'Save Changes' : 'Save Expense'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={detailTarget !== null}
        title="Expense Voucher Details"
        subtitle={detailTarget ? `${formatDateShort(detailTarget.date)} · ${detailTarget.category}` : undefined}
        onClose={() => setDetailTarget(null)}
        maxWidthClass="max-w-md"
      >
        {detailTarget ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
              <span className="text-slate-500">Description</span>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {detailTarget.description}
              </p>
            </div>
            <dl className="divide-y divide-slate-100 border-y border-slate-200">
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Category</dt>
                <dd className="font-medium text-slate-900">{detailTarget.category}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Payment Method</dt>
                <dd className="font-medium text-slate-900">{detailTarget.paymentMethod}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Share of Filtered Spend</dt>
                <dd className="font-mono text-slate-700 tabular-nums">
                  {totalAmount > 0 ? `${((detailTarget.amount / totalAmount) * 100).toFixed(1)}%` : '0.0%'}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="font-semibold text-slate-900">Amount</dt>
                <dd className="font-mono text-sm font-semibold text-orange-700 tabular-nums">
                  {formatRWF(detailTarget.amount)}
                </dd>
              </div>
            </dl>
            <div className="flex items-center justify-end gap-2 pt-1">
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
                Edit Expense
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Expense Record"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.description}" (${formatRWF(
                deleteTarget.amount,
              )})?`
            : ''
        }
        confirmLabel="Delete Expense"
        onConfirm={() => {
          if (deleteTarget) onDeleteExpense(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
