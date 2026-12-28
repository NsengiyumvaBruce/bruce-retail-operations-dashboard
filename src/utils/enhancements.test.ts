import assert from 'node:assert/strict';
import test from 'node:test';
import { createSeedDataState } from '../data/seedData';
import {
  appendActivityLog,
  createActivityEntry,
  createSeedActivityLog,
  filterActivityLog,
} from './activityLog';
import { generateBusinessAlerts } from './alerts';
import {
  calculateFinancialSummary,
  deriveInventory,
  isValidCalendarDate,
  validateExpenseInput,
  validateProductInput,
  validateSaleInput,
} from './calculations';
import { buildPeriodComparison } from './comparisons';

test('generateBusinessAlerts detects inventory, pending orders, unusual expenses, and declining SKUs on seed data', () => {
  const seed = createSeedDataState();
  const inv = deriveInventory(seed.products, seed.sales);
  const alerts = generateBusinessAlerts(seed.sales, seed.expenses, inv);

  assert.ok(alerts.some((a) => a.category === 'inventory' && a.severity === 'critical'));
  assert.ok(alerts.some((a) => a.category === 'inventory' && a.severity === 'warning'));
  assert.ok(alerts.some((a) => a.category === 'order'));
  assert.ok(alerts.some((a) => a.category === 'expense'));
  assert.ok(alerts.some((a) => a.category === 'sales'));
  assert.equal(alerts[0].severity, 'critical');
});

test('generateBusinessAlerts handles empty datasets cleanly', () => {
  const alerts = generateBusinessAlerts([], [], []);
  assert.deepEqual(alerts, []);
});

test('buildPeriodComparison computes monthly deltas and reports insufficient quarterly/yearly data honestly', () => {
  const seed = createSeedDataState();

  const monthly = buildPeriodComparison(seed.sales, seed.expenses, 'monthly');
  assert.equal(monthly.hasSufficientData, true);
  assert.equal(monthly.rows.length, 3);
  assert.equal(monthly.rows[0].revenueChangePct, null);
  assert.notEqual(monthly.rows[1].revenueChangePct, null);

  const quarterly = buildPeriodComparison(seed.sales, seed.expenses, 'quarterly');
  assert.equal(quarterly.hasSufficientData, false);
  assert.equal(quarterly.rows.length, 1);
  assert.equal(quarterly.rows[0].label, 'Q4 2026');

  const yearly = buildPeriodComparison(seed.sales, seed.expenses, 'yearly');
  assert.equal(yearly.hasSufficientData, false);
  assert.equal(yearly.rows.length, 1);
  assert.equal(yearly.rows[0].label, '2026');

  const empty = buildPeriodComparison([], [], 'monthly');
  assert.equal(empty.hasSufficientData, false);
  assert.equal(empty.rows.length, 0);
});

test('buildPeriodComparison calculates multi-year deltas when multi-year records exist', () => {
  const yearly = buildPeriodComparison(
    [
      {
        id: 's1',
        orderId: 'O-1',
        date: '2025-05-10',
        productId: 'p1',
        productName: 'Item A',
        category: 'Electronics',
        quantity: 2,
        unitSellingPrice: 10000,
        unitCost: 5000,
        status: 'Completed',
      },
      {
        id: 's2',
        orderId: 'O-2',
        date: '2026-05-10',
        productId: 'p1',
        productName: 'Item A',
        category: 'Electronics',
        quantity: 3,
        unitSellingPrice: 10000,
        unitCost: 5000,
        status: 'Completed',
      },
    ],
    [],
    'yearly',
  );
  assert.equal(yearly.hasSufficientData, true);
  assert.equal(yearly.rows[1].revenueChangePct, 50);
});

test('activityLog separates demo_seed from visitor_action and caps length', () => {
  const seed = createSeedActivityLog();
  assert.ok(seed.every((e) => e.origin === 'demo_seed'));

  const visitor = createActivityEntry({
    action: 'added',
    entity: 'sale',
    summary: 'Added test order ORD-9999',
    reference: 'ORD-9999',
  });
  assert.equal(visitor.origin, 'visitor_action');

  const combined = appendActivityLog(seed, visitor, 3);
  assert.equal(combined.length, 3);
  assert.equal(combined[0].reference, 'ORD-9999');

  const visitorOnly = filterActivityLog(combined, { origin: 'visitor_action' });
  assert.equal(visitorOnly.length, 1);

  const searchHits = filterActivityLog(combined, { query: 'ORD-9999' });
  assert.equal(searchHits.length, 1);
});

test('data integrity validators reject invalid dates, NaN, Infinity, and negative stock', () => {
  assert.equal(isValidCalendarDate('2026-12-26'), true);
  assert.equal(isValidCalendarDate('2026-02-30'), false);
  assert.equal(isValidCalendarDate('2026-13-01'), false);

  assert.ok(
    validateSaleInput({
      date: '2026-02-30',
      orderId: 'ORD-1',
      productId: 'prod-1',
      quantity: 2.5,
      unitSellingPrice: Number.POSITIVE_INFINITY,
      unitCost: -100,
    }).length >= 4,
  );

  assert.ok(
    validateExpenseInput({
      date: '2026-11-31',
      description: '  ',
      amount: Number.NaN,
    }).length === 3,
  );

  assert.ok(
    validateProductInput({
      name: '',
      sku: 'SKU-1',
      openingStock: -1,
      stockReceived: 1.5,
      reorderLevel: -2,
      unitCost: 0,
      defaultSellingPrice: -50,
    }).length >= 5,
  );
});

test('calculateFinancialSummary handles empty and non-finite records without NaN', () => {
  const empty = calculateFinancialSummary([], []);
  assert.equal(empty.totalRevenue, 0);
  assert.equal(empty.grossProfitMargin, 0);
  assert.equal(empty.netProfitMargin, 0);
  assert.equal(empty.averageOrderValue, 0);

  const sanitized = calculateFinancialSummary(
    [
      {
        id: 'bad',
        orderId: 'O-BAD',
        date: '2026-12-01',
        productId: 'p1',
        productName: 'Bad',
        category: 'Electronics',
        quantity: Number.NaN,
        unitSellingPrice: 5000,
        unitCost: 1000,
        status: 'Completed',
      },
    ],
    [
      {
        id: 'e-bad',
        date: '2026-12-01',
        category: 'Other expenses',
        description: 'Corrupt',
        amount: Number.POSITIVE_INFINITY,
        paymentMethod: 'Cash',
      },
    ],
  );
  assert.equal(Number.isFinite(sanitized.totalRevenue), true);
  assert.equal(Number.isFinite(sanitized.operatingExpenses), true);
  assert.equal(sanitized.netOperatingProfit, 0);
});
