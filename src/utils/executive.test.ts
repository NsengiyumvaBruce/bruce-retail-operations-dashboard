import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_EXPENSES, SEED_PRODUCTS, SEED_SALES } from '../data/seedData';
import { deriveInventory } from './calculations';
import {
  buildRecentActivity,
  computeProductCatalogMetrics,
  paginateItems,
} from './executive';

test('paginateItems clamps pages and computes accurate index ranges', () => {
  const sample = [1, 2, 3, 4, 5, 6, 7];
  const p1 = paginateItems(sample, 1, 3);
  assert.deepEqual(p1.items, [1, 2, 3]);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.startIndex, 1);
  assert.equal(p1.endIndex, 3);

  const clampedHigh = paginateItems(sample, 99, 3);
  assert.equal(clampedHigh.page, 3);
  assert.deepEqual(clampedHigh.items, [7]);
  assert.equal(clampedHigh.startIndex, 7);
  assert.equal(clampedHigh.endIndex, 7);

  const empty = paginateItems([], 1, 10);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.startIndex, 0);
  assert.equal(empty.endIndex, 0);
});

test('buildRecentActivity merges sales and expenses in descending date order', () => {
  const feed = buildRecentActivity(SEED_SALES, SEED_EXPENSES, 8);
  assert.equal(feed.length, 8);
  for (let i = 1; i < feed.length; i += 1) {
    assert.ok(feed[i - 1].date >= feed[i].date, 'Activity items should be sorted newest first');
  }
  assert.ok(feed.every((item) => item.amount >= 0));
});

test('computeProductCatalogMetrics calculates margins and completed revenue accurately', () => {
  const inventory = deriveInventory(SEED_PRODUCTS, SEED_SALES);
  const catalog = computeProductCatalogMetrics(inventory, SEED_SALES);
  assert.equal(catalog.length, SEED_PRODUCTS.length);

  const totalCatalogRevenue = catalog.reduce((sum, p) => sum + p.revenueGenerated, 0);
  const completedSalesRevenue = SEED_SALES.filter((s) => s.status === 'Completed').reduce(
    (sum, s) => sum + s.quantity * s.unitSellingPrice,
    0,
  );
  assert.equal(totalCatalogRevenue, completedSalesRevenue);

  for (const row of catalog) {
    assert.equal(row.unitMarginRWF, row.defaultSellingPrice - row.unitCost);
    assert.ok(Number.isFinite(row.unitMarginPct));
  }
});
