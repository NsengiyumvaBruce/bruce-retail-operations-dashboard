import type {
  BreakdownItem,
  ComputedSaleTransaction,
  DateBounds,
  DateRangePreset,
  DerivedInventoryItem,
  ExpenseCategory,
  ExpenseRecord,
  FinancialSummary,
  InsightItem,
  InventoryProduct,
  MetricDelta,
  PeriodKPIs,
  SaleTransaction,
  StockStatus,
  TimeSeriesPoint,
} from '../types';

export function formatRWF(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}RWF ${Math.abs(rounded).toLocaleString('en-US')}`;
}

export function formatCompactRWF(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(0)}k`;
  }
  return `${sign}${Math.round(abs)}`;
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function formatPercent(value: number | null, decimals = 1): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(decimals)}%`;
}

export function formatMarginPercent(value: number): string {
  if (!Number.isFinite(value)) return '0.0%';
  return `${value.toFixed(1)}%`;
}

export function formatDateShort(dateStr: string): string {
  const parsed = parseISODate(dateStr);
  if (!parsed) return dateStr;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function parseISODate(dateStr: string): Date | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [y, m, d] = parts;
  return new Date(Date.UTC(y, m - 1, d));
}

function toISODate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function computeSaleMetrics(
  quantity: number,
  unitSellingPrice: number,
  unitCost: number,
): {
  totalRevenue: number;
  totalProductCost: number;
  grossProfit: number;
  grossMarginPct: number;
} {
  const qty = Math.max(0, Number(quantity) || 0);
  const price = Math.max(0, Number(unitSellingPrice) || 0);
  const cost = Math.max(0, Number(unitCost) || 0);
  const totalRevenue = qty * price;
  const totalProductCost = qty * cost;
  const grossProfit = totalRevenue - totalProductCost;
  const grossMarginPct =
    totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
  return { totalRevenue, totalProductCost, grossProfit, grossMarginPct };
}

export function enrichSales(
  sales: SaleTransaction[],
): ComputedSaleTransaction[] {
  return sales.map((sale) => ({
    ...sale,
    ...computeSaleMetrics(sale.quantity, sale.unitSellingPrice, sale.unitCost),
  }));
}

export function deriveInventory(
  products: InventoryProduct[],
  sales: SaleTransaction[],
): DerivedInventoryItem[] {
  const soldByProduct = new Map<string, number>();
  for (const sale of sales) {
    if (sale.status === 'Completed') {
      soldByProduct.set(
        sale.productId,
        (soldByProduct.get(sale.productId) ?? 0) + sale.quantity,
      );
    }
  }

  return products.map((product) => {
    const unitsSold = soldByProduct.get(product.id) ?? 0;
    const currentStock = product.openingStock + product.stockReceived - unitsSold;
    const isNegativeStock = currentStock < 0;
    let stockStatus: StockStatus = 'IN STOCK';
    if (currentStock <= 0) {
      stockStatus = 'OUT OF STOCK';
    } else if (currentStock <= product.reorderLevel) {
      stockStatus = 'LOW STOCK';
    }
    const inventoryValue = Math.max(0, currentStock) * product.unitCost;
    const reorderDeficit =
      currentStock <= product.reorderLevel
        ? Math.max(0, product.reorderLevel * 2 - currentStock)
        : 0;

    return {
      ...product,
      unitsSold,
      currentStock,
      stockStatus,
      isNegativeStock,
      inventoryValue,
      reorderDeficit,
    };
  });
}

export function getReferenceDate(
  sales: SaleTransaction[],
  expenses: ExpenseRecord[],
  fallback = '2026-12-26',
): string {
  let latest = '';
  for (const s of sales) {
    if (s.date > latest) latest = s.date;
  }
  for (const e of expenses) {
    if (e.date > latest) latest = e.date;
  }
  return latest || fallback;
}

export function getDateBounds(
  preset: DateRangePreset,
  referenceDateStr: string,
  customStart?: string,
  customEnd?: string,
): DateBounds {
  const ref = parseISODate(referenceDateStr) ?? parseISODate('2026-12-26')!;

  if (preset === 'all') {
    return {
      preset,
      start: null,
      end: null,
      prevStart: null,
      prevEnd: null,
      label: 'All recorded periods',
      comparisonLabel: 'Full dataset',
    };
  }

  if (preset === '30d') {
    const end = toISODate(ref);
    const startDate = addDays(ref, -29);
    const start = toISODate(startDate);
    const prevEndDate = addDays(startDate, -1);
    const prevStartDate = addDays(prevEndDate, -29);
    return {
      preset,
      start,
      end,
      prevStart: toISODate(prevStartDate),
      prevEnd: toISODate(prevEndDate),
      label: 'Last 30 days',
      comparisonLabel: 'vs prior 30 days',
    };
  }

  if (preset === '90d') {
    const end = toISODate(ref);
    const startDate = addDays(ref, -89);
    const start = toISODate(startDate);
    const prevEndDate = addDays(startDate, -1);
    const prevStartDate = addDays(prevEndDate, -89);
    return {
      preset,
      start,
      end,
      prevStart: toISODate(prevStartDate),
      prevEnd: toISODate(prevEndDate),
      label: 'Last 90 days',
      comparisonLabel: 'vs prior 90 days',
    };
  }

  if (preset === 'month') {
    const y = ref.getUTCFullYear();
    const m = ref.getUTCMonth();
    const startDate = new Date(Date.UTC(y, m, 1));
    const endDate = new Date(Date.UTC(y, m + 1, 0));
    const prevStartDate = new Date(Date.UTC(y, m - 1, 1));
    const prevEndDate = new Date(Date.UTC(y, m, 0));
    const monthName = startDate.toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const prevMonthName = prevStartDate.toLocaleDateString('en-GB', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return {
      preset,
      start: toISODate(startDate),
      end: toISODate(endDate),
      prevStart: toISODate(prevStartDate),
      prevEnd: toISODate(prevEndDate),
      label: monthName,
      comparisonLabel: `vs ${prevMonthName}`,
    };
  }

  // Custom date range
  const validStart = customStart && parseISODate(customStart) ? customStart : null;
  const validEnd = customEnd && parseISODate(customEnd) ? customEnd : null;
  if (validStart && validEnd && validStart <= validEnd) {
    const startD = parseISODate(validStart)!;
    const endD = parseISODate(validEnd)!;
    const spanDays = Math.max(
      1,
      Math.round((endD.getTime() - startD.getTime()) / 86_400_000) + 1,
    );
    const prevEndD = addDays(startD, -1);
    const prevStartD = addDays(prevEndD, -(spanDays - 1));
    return {
      preset,
      start: validStart,
      end: validEnd,
      prevStart: toISODate(prevStartD),
      prevEnd: toISODate(prevEndD),
      label: `${formatDateShort(validStart)} – ${formatDateShort(validEnd)}`,
      comparisonLabel: `vs prior ${spanDays}d`,
    };
  }

  return {
    preset,
    start: validStart,
    end: validEnd,
    prevStart: null,
    prevEnd: null,
    label: 'Custom range',
    comparisonLabel: 'Select start & end dates',
  };
}

export function filterByDateRange<T extends { date: string }>(
  items: T[],
  start: string | null,
  end: string | null,
): T[] {
  return items.filter((item) => {
    if (start && item.date < start) return false;
    if (end && item.date > end) return false;
    return true;
  });
}

export function calculateFinancialSummary(
  sales: SaleTransaction[],
  expenses: ExpenseRecord[],
): FinancialSummary {
  let totalRevenue = 0;
  let costOfGoodsSold = 0;
  let totalOrders = 0;
  let pendingOrdersCount = 0;
  let cancelledOrdersCount = 0;
  let unitsSold = 0;

  for (const sale of sales) {
    const qty = Number.isFinite(sale.quantity) ? Math.max(0, sale.quantity) : 0;
    const price = Number.isFinite(sale.unitSellingPrice) ? Math.max(0, sale.unitSellingPrice) : 0;
    const cost = Number.isFinite(sale.unitCost) ? Math.max(0, sale.unitCost) : 0;
    if (sale.status === 'Completed') {
      totalRevenue += qty * price;
      costOfGoodsSold += qty * cost;
      totalOrders += 1;
      unitsSold += qty;
    } else if (sale.status === 'Pending') {
      pendingOrdersCount += 1;
    } else if (sale.status === 'Cancelled') {
      cancelledOrdersCount += 1;
    }
  }

  const operatingExpenses = expenses.reduce(
    (sum, e) => sum + (Number.isFinite(e.amount) ? Math.max(0, e.amount) : 0),
    0,
  );
  const grossProfit = totalRevenue - costOfGoodsSold;
  const netOperatingProfit = grossProfit - operatingExpenses;
  const grossProfitMargin =
    totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
  const netProfitMargin =
    totalRevenue > 0 ? (netOperatingProfit / totalRevenue) * 100 : 0;
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  return {
    totalRevenue,
    costOfGoodsSold,
    grossProfit,
    operatingExpenses,
    netOperatingProfit,
    grossProfitMargin,
    netProfitMargin,
    totalOrders,
    allOrdersCount: sales.length,
    pendingOrdersCount,
    cancelledOrdersCount,
    unitsSold,
    averageOrderValue,
  };
}

function makeDelta(current: number, previous: number | null): MetricDelta {
  if (previous === null || previous === 0) {
    return { value: current, previous, percentChange: null };
  }
  const percentChange = ((current - previous) / Math.abs(previous)) * 100;
  return { value: current, previous, percentChange };
}

export function calculatePeriodKPIs(
  allSales: SaleTransaction[],
  allExpenses: ExpenseRecord[],
  inventory: DerivedInventoryItem[],
  bounds: DateBounds,
): PeriodKPIs {
  const currentSales = filterByDateRange(allSales, bounds.start, bounds.end);
  const currentExpenses = filterByDateRange(allExpenses, bounds.start, bounds.end);
  const currentSummary = calculateFinancialSummary(currentSales, currentExpenses);

  let previousSummary: FinancialSummary | null = null;

  if (bounds.prevStart && bounds.prevEnd) {
    const prevSales = filterByDateRange(allSales, bounds.prevStart, bounds.prevEnd);
    const prevExpenses = filterByDateRange(
      allExpenses,
      bounds.prevStart,
      bounds.prevEnd,
    );
    if (prevSales.length > 0 || prevExpenses.length > 0) {
      previousSummary = calculateFinancialSummary(prevSales, prevExpenses);
    }
  } else if (bounds.preset === 'all') {
    // Compare latest recorded month against prior month when viewing all periods
    const months = getUniqueMonths(allSales, allExpenses);
    if (months.length >= 2) {
      const latestMonth = months[months.length - 1];
      const priorMonth = months[months.length - 2];
      const curM = calculateFinancialSummary(
        allSales.filter((s) => s.date.startsWith(latestMonth)),
        allExpenses.filter((e) => e.date.startsWith(latestMonth)),
      );
      const prevM = calculateFinancialSummary(
        allSales.filter((s) => s.date.startsWith(priorMonth)),
        allExpenses.filter((e) => e.date.startsWith(priorMonth)),
      );
      // Store monthly comparison on delta only when computing month-over-month note?
      // Better: keep PeriodKPIs strictly truthful for the active range!
      void curM;
      void prevM;
      previousSummary = null;
    }
  }

  const lowStockCount = inventory.filter((i) => i.stockStatus === 'LOW STOCK').length;
  const outOfStockCount = inventory.filter(
    (i) => i.stockStatus === 'OUT OF STOCK',
  ).length;

  return {
    revenue: makeDelta(
      currentSummary.totalRevenue,
      previousSummary?.totalRevenue ?? null,
    ),
    expenses: makeDelta(
      currentSummary.operatingExpenses,
      previousSummary?.operatingExpenses ?? null,
    ),
    grossProfit: makeDelta(
      currentSummary.grossProfit,
      previousSummary?.grossProfit ?? null,
    ),
    netProfit: makeDelta(
      currentSummary.netOperatingProfit,
      previousSummary?.netOperatingProfit ?? null,
    ),
    totalOrders: makeDelta(
      currentSummary.totalOrders,
      previousSummary?.totalOrders ?? null,
    ),
    unitsSold: makeDelta(
      currentSummary.unitsSold,
      previousSummary?.unitsSold ?? null,
    ),
    averageOrderValue: makeDelta(
      currentSummary.averageOrderValue,
      previousSummary?.averageOrderValue ?? null,
    ),
    restockCount: lowStockCount + outOfStockCount,
    outOfStockCount,
    lowStockCount,
    currentSummary,
    previousSummary,
  };
}

export function getUniqueMonths(
  sales: SaleTransaction[],
  expenses: ExpenseRecord[],
): string[] {
  const set = new Set<string>();
  for (const s of sales) {
    if (s.date.length >= 7) set.add(s.date.slice(0, 7));
  }
  for (const e of expenses) {
    if (e.date.length >= 7) set.add(e.date.slice(0, 7));
  }
  return Array.from(set).sort();
}

export function generateMonthlySeries(
  sales: SaleTransaction[],
  expenses: ExpenseRecord[],
): TimeSeriesPoint[] {
  const months = getUniqueMonths(sales, expenses);
  return months.map((monthKey) => {
    const [y, m] = monthKey.split('-').map(Number);
    const label = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const mSales = sales.filter((s) => s.date.startsWith(monthKey));
    const mExpenses = expenses.filter((e) => e.date.startsWith(monthKey));
    const summary = calculateFinancialSummary(mSales, mExpenses);
    return {
      key: monthKey,
      label,
      revenue: summary.totalRevenue,
      cogs: summary.costOfGoodsSold,
      grossProfit: summary.grossProfit,
      expenses: summary.operatingExpenses,
      netProfit: summary.netOperatingProfit,
      orders: summary.totalOrders,
    };
  });
}

export function generateWeeklyOrMonthlySeries(
  sales: SaleTransaction[],
  expenses: ExpenseRecord[],
): TimeSeriesPoint[] {
  const months = getUniqueMonths(sales, expenses);
  if (months.length >= 2) {
    return generateMonthlySeries(sales, expenses);
  }
  // If viewing a single month or shorter window, bucket by week of date range
  const allDates = [
    ...sales.map((s) => s.date),
    ...expenses.map((e) => e.date),
  ].sort();
  if (allDates.length === 0) return [];

  const buckets = new Map<string, { label: string; sales: SaleTransaction[]; expenses: ExpenseRecord[] }>();
  const getWeekStart = (dateStr: string): string => {
    const d = parseISODate(dateStr);
    if (!d) return dateStr;
    const day = d.getUTCDay();
    const diff = (day === 0 ? -6 : 1) - day;
    return toISODate(addDays(d, diff));
  };

  for (const s of sales) {
    const wk = getWeekStart(s.date);
    if (!buckets.has(wk)) {
      buckets.set(wk, {
        label: `Wk ${formatDateShort(wk).slice(0, 6)}`,
        sales: [],
        expenses: [],
      });
    }
    buckets.get(wk)!.sales.push(s);
  }

  for (const e of expenses) {
    const wk = getWeekStart(e.date);
    if (!buckets.has(wk)) {
      buckets.set(wk, {
        label: `Wk ${formatDateShort(wk).slice(0, 6)}`,
        sales: [],
        expenses: [],
      });
    }
    buckets.get(wk)!.expenses.push(e);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, bucket]) => {
      const summary = calculateFinancialSummary(bucket.sales, bucket.expenses);
      return {
        key,
        label: bucket.label,
        revenue: summary.totalRevenue,
        cogs: summary.costOfGoodsSold,
        grossProfit: summary.grossProfit,
        expenses: summary.operatingExpenses,
        netProfit: summary.netOperatingProfit,
        orders: summary.totalOrders,
      };
    });
}

export function generateProductSalesBreakdown(
  sales: SaleTransaction[],
): BreakdownItem[] {
  const map = new Map<string, { revenue: number; units: number }>();
  for (const sale of sales) {
    if (sale.status !== 'Completed') continue;
    const existing = map.get(sale.productName) ?? { revenue: 0, units: 0 };
    existing.revenue += sale.quantity * sale.unitSellingPrice;
    existing.units += sale.quantity;
    map.set(sale.productName, existing);
  }
  return Array.from(map.entries())
    .map(([label, data]) => ({
      label,
      value: data.revenue,
      secondaryValue: data.units,
    }))
    .sort((a, b) => b.value - a.value);
}

export function generateCategorySalesBreakdown(
  sales: SaleTransaction[],
): BreakdownItem[] {
  const map = new Map<string, { revenue: number; units: number }>();
  for (const sale of sales) {
    if (sale.status !== 'Completed') continue;
    const existing = map.get(sale.category) ?? { revenue: 0, units: 0 };
    existing.revenue += sale.quantity * sale.unitSellingPrice;
    existing.units += sale.quantity;
    map.set(sale.category, existing);
  }
  return Array.from(map.entries())
    .map(([label, data]) => ({
      label,
      value: data.revenue,
      secondaryValue: data.units,
    }))
    .sort((a, b) => b.value - a.value);
}

export function generateExpenseCategoryBreakdown(
  expenses: ExpenseRecord[],
): BreakdownItem[] {
  const map = new Map<ExpenseCategory, { total: number; count: number }>();
  for (const exp of expenses) {
    const existing = map.get(exp.category) ?? { total: 0, count: 0 };
    existing.total += exp.amount;
    existing.count += 1;
    map.set(exp.category, existing);
  }
  return Array.from(map.entries())
    .map(([label, data]) => ({
      label,
      value: data.total,
      count: data.count,
    }))
    .sort((a, b) => b.value - a.value);
}

export function generateBusinessInsights(
  allSales: SaleTransaction[],
  allExpenses: ExpenseRecord[],
  inventory: DerivedInventoryItem[],
  filteredSales: SaleTransaction[],
  filteredExpenses: ExpenseRecord[],
): InsightItem[] {
  const insights: InsightItem[] = [];
  const financials = calculateFinancialSummary(filteredSales, filteredExpenses);
  const completedFiltered = filteredSales.filter((s) => s.status === 'Completed');

  // 1. Best-selling product (by revenue & by units)
  const productBreakdown = generateProductSalesBreakdown(filteredSales);
  if (productBreakdown.length > 0) {
    const topRev = productBreakdown[0];
    const share =
      financials.totalRevenue > 0
        ? (topRev.value / financials.totalRevenue) * 100
        : 0;
    insights.push({
      id: 'ins-top-product',
      category: 'Top Products',
      severity: 'positive',
      headline: `${topRev.label} leads total sales revenue`,
      detail: `Generated ${formatRWF(topRev.value)} across ${formatNumber(
        topRev.secondaryValue ?? 0,
      )} units sold (${share.toFixed(1)}% of completed revenue).`,
      metricLabel: 'Top revenue share',
      metricValue: `${share.toFixed(1)}%`,
      recommendation:
        'Protect stock availability for this SKU and prioritize supplier lead-time agreements before peak weeks.',
    });

    const topUnits = [...productBreakdown].sort(
      (a, b) => (b.secondaryValue ?? 0) - (a.secondaryValue ?? 0),
    )[0];
    if (topUnits && topUnits.label !== topRev.label) {
      insights.push({
        id: 'ins-fastest-unit',
        category: 'Top Products',
        severity: 'positive',
        headline: `${topUnits.label} is the fastest-moving item by volume`,
        detail: `Moved ${formatNumber(topUnits.secondaryValue ?? 0)} units generating ${formatRWF(
          topUnits.value,
        )} in completed sales.`,
        metricLabel: 'Units sold',
        metricValue: formatNumber(topUnits.secondaryValue ?? 0),
        recommendation:
          'Consider bundling this high-velocity item with slower-moving higher-margin products to raise average order value.',
      });
    }
  }

  // 2. Highest-revenue product category
  const categoryBreakdown = generateCategorySalesBreakdown(filteredSales);
  if (categoryBreakdown.length > 0) {
    const topCat = categoryBreakdown[0];
    const share =
      financials.totalRevenue > 0
        ? (topCat.value / financials.totalRevenue) * 100
        : 0;
    insights.push({
      id: 'ins-top-category',
      category: 'Top Categories',
      severity: 'positive',
      headline: `${topCat.label} is the top-performing category`,
      detail: `Contributed ${formatRWF(topCat.value)} (${share.toFixed(
        1,
      )}% of total revenue) across ${formatNumber(topCat.secondaryValue ?? 0)} units.`,
      metricLabel: 'Category revenue',
      metricValue: formatRWF(topCat.value),
      recommendation:
        'Allocate prime shelf space and seasonal promotions to strengthen core margin performance in this category.',
    });
  }

  // Month-over-month comparisons using full dataset if >= 2 months exist
  const months = getUniqueMonths(allSales, allExpenses);
  if (months.length >= 2) {
    const latestMonth = months[months.length - 1];
    const prevMonth = months[months.length - 2];

    const latestMonthLabel = new Date(
      Date.UTC(Number(latestMonth.slice(0, 4)), Number(latestMonth.slice(5, 7)) - 1, 1),
    ).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
    const prevMonthLabel = new Date(
      Date.UTC(Number(prevMonth.slice(0, 4)), Number(prevMonth.slice(5, 7)) - 1, 1),
    ).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

    const prevSales = allSales.filter(
      (s) => s.status === 'Completed' && s.date.startsWith(prevMonth),
    );
    const curSales = allSales.filter(
      (s) => s.status === 'Completed' && s.date.startsWith(latestMonth),
    );

    // 3. Products with declining sales
    const prevUnitsMap = new Map<string, number>();
    const curUnitsMap = new Map<string, number>();
    const nameMap = new Map<string, string>();
    for (const s of prevSales) {
      prevUnitsMap.set(s.productId, (prevUnitsMap.get(s.productId) ?? 0) + s.quantity);
      nameMap.set(s.productId, s.productName);
    }
    for (const s of curSales) {
      curUnitsMap.set(s.productId, (curUnitsMap.get(s.productId) ?? 0) + s.quantity);
      nameMap.set(s.productId, s.productName);
    }

    const declines: { name: string; prev: number; cur: number; pct: number }[] = [];
    for (const [prodId, prevQty] of prevUnitsMap.entries()) {
      const curQty = curUnitsMap.get(prodId) ?? 0;
      if (prevQty > 0 && curQty < prevQty) {
        const pct = ((curQty - prevQty) / prevQty) * 100;
        declines.push({
          name: nameMap.get(prodId) ?? prodId,
          prev: prevQty,
          cur: curQty,
          pct,
        });
      }
    }
    declines.sort((a, b) => a.pct - b.pct);
    if (declines.length > 0) {
      const listSummary = declines
        .slice(0, 3)
        .map((d) => `${d.name} (${d.prev} to ${d.cur} units, ${d.pct.toFixed(0)}%)`)
        .join('; ');
      insights.push({
        id: 'ins-declining-products',
        category: 'Declining Sales',
        severity: 'warning',
        headline: `${declines.length} ${
          declines.length === 1 ? 'product shows' : 'products show'
        } declining unit volume`,
        detail: `Comparing ${latestMonthLabel} against ${prevMonthLabel}: ${listSummary}.`,
        metricLabel: 'Steepest drop',
        metricValue: `${declines[0].pct.toFixed(1)}%`,
        recommendation:
          'Check whether drops stem from stockouts, local price competition, or seasonal demand shifts before discounting.',
      });
    }

    // 4. Increasing expenses by category
    const prevExp = allExpenses.filter((e) => e.date.startsWith(prevMonth));
    const curExp = allExpenses.filter((e) => e.date.startsWith(latestMonth));
    const prevExpCat = new Map<string, number>();
    const curExpCat = new Map<string, number>();
    for (const e of prevExp) prevExpCat.set(e.category, (prevExpCat.get(e.category) ?? 0) + e.amount);
    for (const e of curExp) curExpCat.set(e.category, (curExpCat.get(e.category) ?? 0) + e.amount);

    const expIncreases: { cat: string; prev: number; cur: number; diff: number }[] = [];
    for (const [cat, curAmt] of curExpCat.entries()) {
      const prevAmt = prevExpCat.get(cat) ?? 0;
      if (curAmt > prevAmt) {
        expIncreases.push({ cat, prev: prevAmt, cur: curAmt, diff: curAmt - prevAmt });
      }
    }
    expIncreases.sort((a, b) => b.diff - a.diff);

    if (expIncreases.length > 0) {
      const top = expIncreases[0];
      const pctText =
        top.prev > 0
          ? ` (+${(((top.cur - top.prev) / top.prev) * 100).toFixed(1)}%)`
          : ' (new spend)';
      insights.push({
        id: 'ins-expense-increase',
        category: 'Expense Trends',
        severity: 'warning',
        headline: `${top.cat} recorded the largest monthly expense increase`,
        detail: `Rose from ${formatRWF(top.prev)} in ${prevMonthLabel} to ${formatRWF(
          top.cur,
        )} in ${latestMonthLabel}${pctText}.`,
        metricLabel: 'Added spend',
        metricValue: `+${formatRWF(top.diff)}`,
        recommendation:
          'Review invoices and supplier rates for this category to verify incremental return and control recurring cost creep.',
      });
    }

    // 5. Profitability change between last two months
    const prevSummary = calculateFinancialSummary(
      allSales.filter((s) => s.date.startsWith(prevMonth)),
      prevExp,
    );
    const curSummary = calculateFinancialSummary(
      allSales.filter((s) => s.date.startsWith(latestMonth)),
      curExp,
    );
    const marginDelta = curSummary.netProfitMargin - prevSummary.netProfitMargin;
    const netDiff = curSummary.netOperatingProfit - prevSummary.netOperatingProfit;
    insights.push({
      id: 'ins-profitability-trend',
      category: 'Profitability',
      severity: netDiff >= 0 ? 'positive' : 'warning',
      headline: `Net operating profit ${netDiff >= 0 ? 'improved' : 'decreased'} in ${latestMonthLabel}`,
      detail: `Net profit moved from ${formatRWF(
        prevSummary.netOperatingProfit,
      )} (${prevSummary.netProfitMargin.toFixed(1)}% margin) to ${formatRWF(
        curSummary.netOperatingProfit,
      )} (${curSummary.netProfitMargin.toFixed(1)}% margin).`,
      metricLabel: 'Net margin change',
      metricValue: `${marginDelta >= 0 ? '+' : ''}${marginDelta.toFixed(1)} pp`,
      recommendation:
        netDiff >= 0
          ? 'Maintain discipline on operating expenses as revenue scales so margin gains carry into the next quarter.'
          : 'Examine cost of goods sold and monthly expense growth to restore target operating margin.',
    });
  }

  // 6. Low-stock / Out-of-stock / Negative stock alerts
  const negativeItems = inventory.filter((i) => i.isNegativeStock);
  const outItems = inventory.filter((i) => i.stockStatus === 'OUT OF STOCK' && !i.isNegativeStock);
  const lowItems = inventory.filter((i) => i.stockStatus === 'LOW STOCK');

  if (negativeItems.length > 0) {
    insights.push({
      id: 'ins-negative-stock',
      category: 'Inventory Alert',
      severity: 'critical',
      headline: `${negativeItems.length} ${
        negativeItems.length === 1 ? 'SKU shows' : 'SKUs show'
      } negative stock balance`,
      detail: `Immediate stock reconciliation required for: ${negativeItems
        .map((i) => `${i.name} (${i.currentStock})`)
        .join(', ')}.`,
      metricLabel: 'Flagged SKUs',
      metricValue: formatNumber(negativeItems.length),
      recommendation:
        'Audit physical warehouse counts and record unlogged stock receipts immediately to correct overselling.',
    });
  }

  if (outItems.length > 0) {
    insights.push({
      id: 'ins-out-of-stock',
      category: 'Inventory Alert',
      severity: 'critical',
      headline: `${outItems.length} ${
        outItems.length === 1 ? 'product is' : 'products are'
      } completely out of stock`,
      detail: `Zero units available for: ${outItems
        .map((i) => i.name)
        .join(', ')}. Active demand may be lost until replenished.`,
      metricLabel: 'Out of stock',
      metricValue: formatNumber(outItems.length),
      recommendation:
        'Issue emergency purchase orders for depleted items, prioritizing top revenue contributors first.',
    });
  }

  if (lowItems.length > 0) {
    insights.push({
      id: 'ins-low-stock',
      category: 'Inventory Alert',
      severity: 'warning',
      headline: `${lowItems.length} ${
        lowItems.length === 1 ? 'product is' : 'products are'
      } at or below reorder level`,
      detail: `Approaching depletion: ${lowItems
        .map((i) => `${i.name} (${i.currentStock} left / reorder ${i.reorderLevel})`)
        .join('; ')}.`,
      metricLabel: 'Low stock SKUs',
      metricValue: formatNumber(lowItems.length),
      recommendation:
        'Consolidate restocking orders across these items to qualify for supplier bulk freight savings.',
    });
  }

  // 7. Operational focus: Expense-to-Revenue ratio & pending/cancelled orders
  if (financials.totalRevenue > 0) {
    const opexRatio = (financials.operatingExpenses / financials.totalRevenue) * 100;
    const isHigh = opexRatio > 38;
    insights.push({
      id: 'ins-opex-ratio',
      category: 'Operational Focus',
      severity: isHigh ? 'warning' : 'neutral',
      headline: `Operating expenses consume ${opexRatio.toFixed(1)}% of completed revenue`,
      detail: `Total expenses are ${formatRWF(
        financials.operatingExpenses,
      )} against gross profit of ${formatRWF(financials.grossProfit)}.${
        financials.pendingOrdersCount > 0 || financials.cancelledOrdersCount > 0
          ? ` Open pipeline notes: ${financials.pendingOrdersCount} pending and ${financials.cancelledOrdersCount} cancelled orders.`
          : ''
      }`,
      metricLabel: 'OpEx / Revenue',
      metricValue: `${opexRatio.toFixed(1)}%`,
      recommendation: isHigh
        ? 'Target fixed-overhead efficiency and increase average order value to bring expenses below 35% of sales.'
        : 'Operating overhead is well covered by gross profit; track pending orders to accelerate cash conversion.',
    });
  } else if (completedFiltered.length === 0) {
    insights.push({
      id: 'ins-empty',
      category: 'Operational Focus',
      severity: 'neutral',
      headline: 'No completed sales in the selected period',
      detail: 'Expand the date range or record completed transactions to generate performance insights.',
      metricLabel: 'Orders',
      metricValue: '0',
      recommendation: 'Use the Sales Management view to add or complete pending orders.',
    });
  }

  return insights;
}

export function isValidCalendarDate(dateStr: string): boolean {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

const MAX_SAFE_RWF_AMOUNT = 1_000_000_000_000;
const MAX_SAFE_QUANTITY = 1_000_000;

export function validateSaleInput(input: {
  date: string;
  orderId: string;
  productId: string;
  quantity: number;
  unitSellingPrice: number;
  unitCost: number;
}): string[] {
  const errors: string[] = [];
  if (!isValidCalendarDate(input.date)) {
    errors.push('Enter a valid transaction date (YYYY-MM-DD).');
  }
  if (!input.orderId.trim()) {
    errors.push('Order ID is required.');
  }
  if (!input.productId) {
    errors.push('Select a product.');
  }
  if (
    !Number.isFinite(input.quantity) ||
    input.quantity <= 0 ||
    !Number.isInteger(input.quantity) ||
    input.quantity > MAX_SAFE_QUANTITY
  ) {
    errors.push('Quantity sold must be a positive whole number (up to 1,000,000).');
  }
  if (
    !Number.isFinite(input.unitSellingPrice) ||
    input.unitSellingPrice <= 0 ||
    input.unitSellingPrice > MAX_SAFE_RWF_AMOUNT
  ) {
    errors.push('Unit selling price must be a realistic positive amount.');
  }
  if (
    !Number.isFinite(input.unitCost) ||
    input.unitCost < 0 ||
    input.unitCost > MAX_SAFE_RWF_AMOUNT
  ) {
    errors.push('Unit cost must be zero or a realistic positive amount.');
  }
  return errors;
}

export function validateExpenseInput(input: {
  date: string;
  description: string;
  amount: number;
}): string[] {
  const errors: string[] = [];
  if (!isValidCalendarDate(input.date)) {
    errors.push('Enter a valid expense date (YYYY-MM-DD).');
  }
  if (!input.description.trim()) {
    errors.push('Enter a short expense description.');
  }
  if (
    !Number.isFinite(input.amount) ||
    input.amount <= 0 ||
    input.amount > MAX_SAFE_RWF_AMOUNT
  ) {
    errors.push('Expense amount must be a realistic amount greater than zero.');
  }
  return errors;
}

export function validateProductInput(input: {
  name: string;
  sku: string;
  openingStock: number;
  stockReceived: number;
  reorderLevel: number;
  unitCost: number;
  defaultSellingPrice: number;
}): string[] {
  const errors: string[] = [];
  if (!input.name.trim()) {
    errors.push('Product name is required.');
  }
  if (!input.sku.trim()) {
    errors.push('SKU code is required.');
  }
  if (
    !Number.isFinite(input.openingStock) ||
    input.openingStock < 0 ||
    !Number.isInteger(input.openingStock) ||
    input.openingStock > MAX_SAFE_QUANTITY
  ) {
    errors.push('Opening stock must be a non-negative whole number.');
  }
  if (
    !Number.isFinite(input.stockReceived) ||
    input.stockReceived < 0 ||
    !Number.isInteger(input.stockReceived) ||
    input.stockReceived > MAX_SAFE_QUANTITY
  ) {
    errors.push('Stock received must be a non-negative whole number.');
  }
  if (
    !Number.isFinite(input.reorderLevel) ||
    input.reorderLevel < 0 ||
    !Number.isInteger(input.reorderLevel) ||
    input.reorderLevel > MAX_SAFE_QUANTITY
  ) {
    errors.push('Reorder level must be a non-negative whole number.');
  }
  if (
    !Number.isFinite(input.unitCost) ||
    input.unitCost <= 0 ||
    input.unitCost > MAX_SAFE_RWF_AMOUNT
  ) {
    errors.push('Unit cost must be greater than zero.');
  }
  if (
    !Number.isFinite(input.defaultSellingPrice) ||
    input.defaultSellingPrice <= 0 ||
    input.defaultSellingPrice > MAX_SAFE_RWF_AMOUNT
  ) {
    errors.push('Default selling price must be greater than zero.');
  }
  return errors;
}

export function generateNextOrderId(sales: SaleTransaction[]): string {
  let maxNum = 1000;
  for (const s of sales) {
    const match = s.orderId.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `ORD-2026-${maxNum + 1}`;
}
