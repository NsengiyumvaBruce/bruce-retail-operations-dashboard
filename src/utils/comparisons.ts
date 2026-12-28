import type {
  ComparisonGranularity,
  ExpenseRecord,
  PeriodComparisonResult,
  PeriodComparisonRow,
  SaleTransaction,
} from '../types';
import { calculateFinancialSummary } from './calculations';

function getBucketKey(dateStr: string, granularity: ComparisonGranularity): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const year = dateStr.slice(0, 4);
  if (granularity === 'yearly') return year;
  const month = Number(dateStr.slice(5, 7));
  if (!Number.isFinite(month) || month < 1 || month > 12) return null;
  if (granularity === 'quarterly') {
    const quarter = Math.floor((month - 1) / 3) + 1;
    return `${year}-Q${quarter}`;
  }
  return dateStr.slice(0, 7);
}

function getBucketLabel(key: string, granularity: ComparisonGranularity): string {
  if (granularity === 'yearly') return key;
  if (granularity === 'quarterly') {
    const [year, q] = key.split('-');
    return `${q} ${year}`;
  }
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function pctChange(current: number, previous: number): number | null {
  if (!Number.isFinite(previous) || previous === 0) return null;
  const result = ((current - previous) / Math.abs(previous)) * 100;
  return Number.isFinite(result) ? result : null;
}

/**
 * Builds monthly, quarterly, or yearly financial comparisons strictly from recorded data.
 * Never fabricates prior periods when the dataset only spans a single bucket.
 */
export function buildPeriodComparison(
  sales: SaleTransaction[],
  expenses: ExpenseRecord[],
  granularity: ComparisonGranularity,
): PeriodComparisonResult {
  const buckets = new Map<
    string,
    { sales: SaleTransaction[]; expenses: ExpenseRecord[] }
  >();

  for (const sale of sales) {
    const key = getBucketKey(sale.date, granularity);
    if (!key) continue;
    const entry = buckets.get(key) ?? { sales: [], expenses: [] };
    entry.sales.push(sale);
    buckets.set(key, entry);
  }

  for (const exp of expenses) {
    const key = getBucketKey(exp.date, granularity);
    if (!key) continue;
    const entry = buckets.get(key) ?? { sales: [], expenses: [] };
    entry.expenses.push(exp);
    buckets.set(key, entry);
  }

  const keys = Array.from(buckets.keys()).sort();
  if (keys.length === 0) {
    return {
      granularity,
      rows: [],
      hasSufficientData: false,
      note: 'No recorded transactions available yet to compare periods.',
    };
  }

  const rows: PeriodComparisonRow[] = [];
  let prev: PeriodComparisonRow | null = null;

  for (const key of keys) {
    const bucket = buckets.get(key)!;
    const summary = calculateFinancialSummary(bucket.sales, bucket.expenses);
    const row: PeriodComparisonRow = {
      key,
      label: getBucketLabel(key, granularity),
      orders: summary.totalOrders,
      revenue: summary.totalRevenue,
      cogs: summary.costOfGoodsSold,
      grossProfit: summary.grossProfit,
      expenses: summary.operatingExpenses,
      netProfit: summary.netOperatingProfit,
      netMarginPct: summary.netProfitMargin,
      revenueChangePct: prev ? pctChange(summary.totalRevenue, prev.revenue) : null,
      expensesChangePct: prev ? pctChange(summary.operatingExpenses, prev.expenses) : null,
      netProfitChangePct: prev ? pctChange(summary.netOperatingProfit, prev.netProfit) : null,
    };
    rows.push(row);
    prev = row;
  }

  const hasSufficientData = rows.length >= 2;
  const unitLabel =
    granularity === 'monthly'
      ? 'month'
      : granularity === 'quarterly'
        ? 'quarter'
        : 'year';

  const note = hasSufficientData
    ? `Showing ${rows.length} ${unitLabel}s with period-over-period percentage changes.`
    : `Only 1 ${unitLabel} recorded (${rows[0].label}). Add records from another ${unitLabel} to enable ${granularity} comparison.`;

  return {
    granularity,
    rows,
    hasSufficientData,
    note,
  };
}
