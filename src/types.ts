export const PRODUCT_CATEGORIES = [
  'Electronics',
  'Home Appliances',
  'Groceries & Staples',
  'Office & Stationery',
  'Personal Care',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const ORDER_STATUSES = ['Completed', 'Pending', 'Cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const EXPENSE_CATEGORIES = [
  'Rent',
  'Salaries',
  'Transportation',
  'Marketing',
  'Utilities',
  'Internet',
  'Maintenance',
  'Other expenses',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const PAYMENT_METHODS = [
  'Bank Transfer',
  'Mobile Money (MTN MoMo)',
  'Airtel Money',
  'Cash',
  'Corporate Card',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type StockStatus = 'IN STOCK' | 'LOW STOCK' | 'OUT OF STOCK';

export type DateRangePreset = 'all' | '90d' | '30d' | 'month' | 'custom';

export type NavView =
  | 'overview'
  | 'sales'
  | 'products'
  | 'inventory'
  | 'orders'
  | 'expenses'
  | 'reports'
  | 'settings';

export interface InventoryProduct {
  id: string;
  name: string;
  sku: string;
  category: ProductCategory;
  openingStock: number;
  stockReceived: number;
  reorderLevel: number;
  unitCost: number;
  defaultSellingPrice: number;
}

export interface DerivedInventoryItem extends InventoryProduct {
  unitsSold: number;
  currentStock: number;
  stockStatus: StockStatus;
  isNegativeStock: boolean;
  inventoryValue: number;
  reorderDeficit: number;
}

export interface SaleTransaction {
  id: string;
  orderId: string;
  date: string; // YYYY-MM-DD
  productId: string;
  productName: string;
  category: ProductCategory;
  quantity: number;
  unitSellingPrice: number;
  unitCost: number;
  status: OrderStatus;
  notes?: string;
}

export interface ComputedSaleTransaction extends SaleTransaction {
  totalRevenue: number;
  totalProductCost: number;
  grossProfit: number;
  grossMarginPct: number;
}

export interface ExpenseRecord {
  id: string;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  description: string;
  amount: number;
  paymentMethod: PaymentMethod;
}

export interface FinancialSummary {
  totalRevenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  operatingExpenses: number;
  netOperatingProfit: number;
  grossProfitMargin: number; // percentage 0..100
  netProfitMargin: number; // percentage
  totalOrders: number; // completed orders
  allOrdersCount: number;
  pendingOrdersCount: number;
  cancelledOrdersCount: number;
  unitsSold: number;
  averageOrderValue: number;
}

export interface DateBounds {
  preset: DateRangePreset;
  start: string | null; // YYYY-MM-DD inclusive
  end: string | null; // YYYY-MM-DD inclusive
  prevStart: string | null;
  prevEnd: string | null;
  label: string;
  comparisonLabel: string;
}

export interface MetricDelta {
  value: number;
  previous: number | null;
  percentChange: number | null;
}

export interface PeriodKPIs {
  revenue: MetricDelta;
  expenses: MetricDelta;
  grossProfit: MetricDelta;
  netProfit: MetricDelta;
  totalOrders: MetricDelta;
  unitsSold: MetricDelta;
  averageOrderValue: MetricDelta;
  restockCount: number;
  outOfStockCount: number;
  lowStockCount: number;
  currentSummary: FinancialSummary;
  previousSummary: FinancialSummary | null;
}

export interface TimeSeriesPoint {
  key: string;
  label: string;
  revenue: number;
  cogs: number;
  grossProfit: number;
  expenses: number;
  netProfit: number;
  orders: number;
}

export interface BreakdownItem {
  label: string;
  value: number;
  secondaryValue?: number;
  count?: number;
}

export type InsightSeverity = 'positive' | 'warning' | 'critical' | 'neutral';

export interface InsightItem {
  id: string;
  category:
    | 'Top Products'
    | 'Top Categories'
    | 'Declining Sales'
    | 'Expense Trends'
    | 'Inventory Alert'
    | 'Profitability'
    | 'Operational Focus';
  severity: InsightSeverity;
  headline: string;
  detail: string;
  metricLabel: string;
  metricValue: string;
  recommendation: string;
}

export type ActivityAction =
  | 'added'
  | 'edited'
  | 'deleted'
  | 'status_changed'
  | 'stock_adjusted'
  | 'reset';

export type ActivityEntity =
  | 'sale'
  | 'order'
  | 'product'
  | 'inventory'
  | 'expense'
  | 'system';

export type ActivityOrigin = 'demo_seed' | 'visitor_action';

export interface ActivityLogEntry {
  id: string;
  timestamp: string; // ISO 8601
  action: ActivityAction;
  entity: ActivityEntity;
  summary: string;
  origin: ActivityOrigin;
  reference?: string;
}

export type BusinessAlertCategory = 'inventory' | 'expense' | 'sales' | 'order';
export type BusinessAlertSeverity = 'critical' | 'warning' | 'info';

export interface BusinessAlert {
  id: string;
  category: BusinessAlertCategory;
  severity: BusinessAlertSeverity;
  title: string;
  detail: string;
  metricLabel: string;
  metricValue: string;
  recommendation: string;
  targetView: NavView;
  actionLabel: string;
}

export type ComparisonGranularity = 'monthly' | 'quarterly' | 'yearly';

export interface PeriodComparisonRow {
  key: string;
  label: string;
  orders: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  expenses: number;
  netProfit: number;
  netMarginPct: number;
  revenueChangePct: number | null;
  expensesChangePct: number | null;
  netProfitChangePct: number | null;
}

export interface PeriodComparisonResult {
  granularity: ComparisonGranularity;
  rows: PeriodComparisonRow[];
  hasSufficientData: boolean;
  note: string;
}

export interface AppDataState {
  products: InventoryProduct[];
  sales: SaleTransaction[];
  expenses: ExpenseRecord[];
  activityLog: ActivityLogEntry[];
  lastUpdated: string;
}
