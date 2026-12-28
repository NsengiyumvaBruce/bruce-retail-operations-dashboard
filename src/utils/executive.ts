import type {
  DerivedInventoryItem,
  ExpenseRecord,
  SaleTransaction,
} from '../types';

export interface ActivityItem {
  id: string;
  kind: 'sale' | 'expense';
  date: string;
  title: string;
  subtitle: string;
  amount: number;
  statusLabel: string;
  tone: 'positive' | 'warning' | 'neutral';
}

export interface ProductCatalogRow extends DerivedInventoryItem {
  unitMarginRWF: number;
  unitMarginPct: number;
  revenueGenerated: number;
  completedOrdersCount: number;
}

export interface PaginationResult<T> {
  items: T[];
  page: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  totalItems: number;
}

export function paginateItems<T>(
  list: readonly T[],
  requestedPage: number,
  pageSize: number,
): PaginationResult<T> {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = list.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const page = Math.min(Math.max(1, Math.floor(requestedPage)), totalPages);
  const start = (page - 1) * safeSize;
  const end = Math.min(start + safeSize, totalItems);
  return {
    items: list.slice(start, end),
    page,
    totalPages,
    startIndex: totalItems === 0 ? 0 : start + 1,
    endIndex: end,
    totalItems,
  };
}

export function buildRecentActivity(
  sales: readonly SaleTransaction[],
  expenses: readonly ExpenseRecord[],
  limit = 6,
): ActivityItem[] {
  const saleItems: ActivityItem[] = sales.map((s) => ({
    id: `act-sale-${s.id}`,
    kind: 'sale',
    date: s.date,
    title: `${s.productName} (${s.quantity})`,
    subtitle: `${s.orderId} · ${s.category}`,
    amount: s.quantity * s.unitSellingPrice,
    statusLabel: s.status,
    tone:
      s.status === 'Completed'
        ? 'positive'
        : s.status === 'Pending'
          ? 'warning'
          : 'neutral',
  }));

  const expenseItems: ActivityItem[] = expenses.map((e) => ({
    id: `act-exp-${e.id}`,
    kind: 'expense',
    date: e.date,
    title: e.description,
    subtitle: `${e.category} · ${e.paymentMethod}`,
    amount: e.amount,
    statusLabel: 'Expense',
    tone: 'warning',
  }));

  return [...saleItems, ...expenseItems]
    .sort((a, b) => {
      const cmp = b.date.localeCompare(a.date);
      if (cmp !== 0) return cmp;
      return a.kind === 'sale' ? -1 : 1;
    })
    .slice(0, Math.max(0, limit));
}

export function computeProductCatalogMetrics(
  inventory: readonly DerivedInventoryItem[],
  sales: readonly SaleTransaction[],
): ProductCatalogRow[] {
  const stats = new Map<string, { revenue: number; orders: number }>();

  for (const s of sales) {
    if (s.status !== 'Completed') continue;
    const prev = stats.get(s.productId) ?? { revenue: 0, orders: 0 };
    stats.set(s.productId, {
      revenue: prev.revenue + s.quantity * s.unitSellingPrice,
      orders: prev.orders + 1,
    });
  }

  return inventory.map((item) => {
    const unitMarginRWF = item.defaultSellingPrice - item.unitCost;
    const unitMarginPct =
      item.defaultSellingPrice > 0
        ? (unitMarginRWF / item.defaultSellingPrice) * 100
        : 0;
    const productStats = stats.get(item.id) ?? { revenue: 0, orders: 0 };
    return {
      ...item,
      unitMarginRWF,
      unitMarginPct,
      revenueGenerated: productStats.revenue,
      completedOrdersCount: productStats.orders,
    };
  });
}
