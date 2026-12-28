import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedDataState } from '../data/seedData';
import {
  calculateFinancialSummary,
  calculatePeriodKPIs,
  computeSaleMetrics,
  deriveInventory,
  formatRWF,
  generateBusinessInsights,
  generateMonthlySeries,
  generateNextOrderId,
  getDateBounds,
  validateExpenseInput,
  validateProductInput,
  validateSaleInput,
} from './calculations';
import { buildCSV } from './csv';

test('seed data satisfies minimum counts and internal consistency', () => {
  const seed = createSeedDataState();
  assert.ok(seed.products.length >= 10, 'Expected at least 10 inventory products');
  assert.ok(seed.sales.length >= 30, 'Expected at least 30 sales transactions');
  assert.ok(seed.expenses.length >= 15, 'Expected at least 15 expense records');

  const inventory = deriveInventory(seed.products, seed.sales);
  const negatives = inventory.filter((i) => i.isNegativeStock);
  assert.equal(
    negatives.length,
    0,
    `Seed data should have zero negative stock items, found: ${negatives
      .map((n) => `${n.name}:${n.currentStock}`)
      .join(', ')}`,
  );

  const outOfStock = inventory.filter((i) => i.stockStatus === 'OUT OF STOCK');
  const lowStock = inventory.filter((i) => i.stockStatus === 'LOW STOCK');
  const inStock = inventory.filter((i) => i.stockStatus === 'IN STOCK');

  assert.ok(outOfStock.length >= 1, 'Expected at least 1 OUT OF STOCK item in demo');
  assert.ok(lowStock.length >= 2, 'Expected at least 2 LOW STOCK items in demo');
  assert.ok(inStock.length >= 4, 'Expected at least 4 IN STOCK items in demo');
});

test('financial summary formulas match exact accounting definitions', () => {
  const seed = createSeedDataState();
  const summary = calculateFinancialSummary(seed.sales, seed.expenses);

  assert.equal(summary.grossProfit, summary.totalRevenue - summary.costOfGoodsSold);
  assert.equal(
    summary.netOperatingProfit,
    summary.grossProfit - summary.operatingExpenses,
  );
  assert.ok(summary.totalRevenue > 0);
  assert.ok(summary.grossProfit > 0);
  assert.ok(summary.netOperatingProfit > 0, 'Demo business should be profitable overall');
  assert.equal(
    Number(((summary.grossProfit / summary.totalRevenue) * 100).toFixed(4)),
    Number(summary.grossProfitMargin.toFixed(4)),
  );
  assert.equal(
    Number(((summary.netOperatingProfit / summary.totalRevenue) * 100).toFixed(4)),
    Number(summary.netProfitMargin.toFixed(4)),
  );
  assert.equal(
    Number((summary.totalRevenue / summary.totalOrders).toFixed(2)),
    Number(summary.averageOrderValue.toFixed(2)),
  );
  // Cancelled and pending sales must not affect completed order count
  assert.equal(
    summary.totalOrders + summary.pendingOrdersCount + summary.cancelledOrdersCount,
    summary.allOrdersCount,
  );
});

test('computeSaleMetrics calculates revenue and gross profit accurately', () => {
  const metrics = computeSaleMetrics(5, 32000, 19500);
  assert.equal(metrics.totalRevenue, 160000);
  assert.equal(metrics.totalProductCost, 97500);
  assert.equal(metrics.grossProfit, 62500);
  assert.equal(Number(metrics.grossMarginPct.toFixed(2)), 39.06);
});

test('inventory automatically updates on completed sales and flags negative stock', () => {
  const product = [
    {
      id: 'p1',
      sku: 'TEST-1',
      name: 'Test Item',
      category: 'Electronics' as const,
      openingStock: 10,
      stockReceived: 5,
      reorderLevel: 5,
      unitCost: 1000,
      defaultSellingPrice: 2000,
    },
  ];

  // 10 + 5 - 10 = 5 -> LOW STOCK (<= reorderLevel)
  const lowInv = deriveInventory(product, [
    {
      id: 's1',
      orderId: 'ORD-1',
      date: '2026-12-01',
      productId: 'p1',
      productName: 'Test Item',
      category: 'Electronics',
      quantity: 10,
      unitSellingPrice: 2000,
      unitCost: 1000,
      status: 'Completed',
    },
    {
      id: 's2',
      orderId: 'ORD-2',
      date: '2026-12-02',
      productId: 'p1',
      productName: 'Test Item',
      category: 'Electronics',
      quantity: 8,
      unitSellingPrice: 2000,
      unitCost: 1000,
      status: 'Pending', // must NOT reduce stock
    },
  ]);
  assert.equal(lowInv[0].unitsSold, 10);
  assert.equal(lowInv[0].currentStock, 5);
  assert.equal(lowInv[0].stockStatus, 'LOW STOCK');
  assert.equal(lowInv[0].isNegativeStock, false);

  // Overselling flags negative stock clearly
  const negInv = deriveInventory(product, [
    {
      id: 's3',
      orderId: 'ORD-3',
      date: '2026-12-03',
      productId: 'p1',
      productName: 'Test Item',
      category: 'Electronics',
      quantity: 18,
      unitSellingPrice: 2000,
      unitCost: 1000,
      status: 'Completed',
    },
  ]);
  assert.equal(negInv[0].currentStock, -3);
  assert.equal(negInv[0].stockStatus, 'OUT OF STOCK');
  assert.equal(negInv[0].isNegativeStock, true);
  assert.equal(negInv[0].inventoryValue, 0);
});

test('period KPIs calculate month-over-month deltas accurately', () => {
  const seed = createSeedDataState();
  const inventory = deriveInventory(seed.products, seed.sales);
  const bounds = getDateBounds('month', '2026-12-26');
  assert.equal(bounds.start, '2026-12-01');
  assert.equal(bounds.end, '2026-12-31');
  assert.equal(bounds.prevStart, '2026-11-01');
  assert.equal(bounds.prevEnd, '2026-11-30');

  const kpis = calculatePeriodKPIs(seed.sales, seed.expenses, inventory, bounds);
  assert.ok(kpis.previousSummary !== null);
  assert.ok(kpis.revenue.percentChange !== null);
  assert.ok(kpis.expenses.percentChange !== null);
  assert.ok(kpis.restockCount > 0);
});

test('monthly series and insights reconcile with seed data', () => {
  const seed = createSeedDataState();
  const inventory = deriveInventory(seed.products, seed.sales);
  const series = generateMonthlySeries(seed.sales, seed.expenses);
  assert.equal(series.length, 3); // Oct, Nov, Dec 2026

  const sumRev = series.reduce((s, p) => s + p.revenue, 0);
  const fullSummary = calculateFinancialSummary(seed.sales, seed.expenses);
  assert.equal(sumRev, fullSummary.totalRevenue);

  const insights = generateBusinessInsights(
    seed.sales,
    seed.expenses,
    inventory,
    seed.sales,
    seed.expenses,
  );
  const categories = new Set(insights.map((i) => i.category));
  assert.ok(categories.has('Top Products'));
  assert.ok(categories.has('Top Categories'));
  assert.ok(categories.has('Declining Sales'));
  assert.ok(categories.has('Expense Trends'));
  assert.ok(categories.has('Inventory Alert'));
  assert.ok(categories.has('Profitability'));
});

test('validation, formatting, order ID generation, and CSV escaping work properly', () => {
  assert.equal(formatRWF(1250000), 'RWF 1,250,000');
  assert.equal(formatRWF(-45000), '-RWF 45,000');

  const saleErrors = validateSaleInput({
    date: '',
    orderId: ' ',
    productId: '',
    quantity: 0,
    unitSellingPrice: -10,
    unitCost: -1,
  });
  assert.equal(saleErrors.length, 6);

  const expErrors = validateExpenseInput({
    date: '2026-12-10',
    description: '',
    amount: 0,
  });
  assert.equal(expErrors.length, 2);

  const prodErrors = validateProductInput({
    name: '',
    sku: '',
    openingStock: -1,
    stockReceived: 1.5,
    reorderLevel: -2,
    unitCost: 0,
    defaultSellingPrice: 0,
  });
  assert.equal(prodErrors.length, 7);

  const nextId = generateNextOrderId(createSeedDataState().sales);
  assert.equal(nextId, 'ORD-2026-1037');

  const csv = buildCSV(
    ['Product', 'Notes'],
    [['Coffee, 500g', 'Includes "premium" roast']],
  );
  assert.equal(
    csv,
    'Product,Notes\r\n"Coffee, 500g","Includes ""premium"" roast"',
  );
});
