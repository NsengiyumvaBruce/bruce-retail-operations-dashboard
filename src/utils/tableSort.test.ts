import test from 'node:test';
import assert from 'node:assert/strict';
import { adjustStockReceived, sortItems, toggleSort } from './tableSort';

test('toggleSort flips direction on same key and resets on new key', () => {
  const initial = { key: 'date' as const, direction: 'desc' as const };
  assert.deepEqual(toggleSort(initial, 'date'), { key: 'date', direction: 'asc' });
  assert.deepEqual(toggleSort(initial, 'revenue', 'desc'), {
    key: 'revenue',
    direction: 'desc',
  });
  assert.deepEqual(toggleSort(initial, 'product'), {
    key: 'product',
    direction: 'asc',
  });
});

test('sortItems sorts strings, numbers, and preserves input array immutability', () => {
  const rows = [
    { name: 'Beta', amount: 300, date: '2026-11-02' },
    { name: 'Alpha', amount: 100, date: '2026-12-01' },
    { name: 'Gamma', amount: 200, date: '2026-10-15' },
  ];
  const getters = {
    name: (r: (typeof rows)[number]) => r.name,
    amount: (r: (typeof rows)[number]) => r.amount,
    date: (r: (typeof rows)[number]) => r.date,
  };

  const byAmountDesc = sortItems(rows, { key: 'amount', direction: 'desc' }, getters);
  assert.deepEqual(
    byAmountDesc.map((r) => r.amount),
    [300, 200, 100],
  );
  // Original untouched
  assert.deepEqual(
    rows.map((r) => r.amount),
    [300, 100, 200],
  );

  const byNameAsc = sortItems(rows, { key: 'name', direction: 'asc' }, getters);
  assert.deepEqual(
    byNameAsc.map((r) => r.name),
    ['Alpha', 'Beta', 'Gamma'],
  );

  const byDateAsc = sortItems(rows, { key: 'date', direction: 'asc' }, getters);
  assert.deepEqual(
    byDateAsc.map((r) => r.date),
    ['2026-10-15', '2026-11-02', '2026-12-01'],
  );
});

test('adjustStockReceived increments, decrements, and prevents negative received stock', () => {
  const inc = adjustStockReceived(10, 20, 12, 5);
  assert.deepEqual(inc, {
    nextStockReceived: 15,
    nextCurrentStock: 23,
    blockedNegative: false,
  });

  const dec = adjustStockReceived(10, 20, 12, -3);
  assert.deepEqual(dec, {
    nextStockReceived: 7,
    nextCurrentStock: 15,
    blockedNegative: false,
  });

  const blocked = adjustStockReceived(1, 20, 12, -5);
  assert.deepEqual(blocked, {
    nextStockReceived: 1,
    nextCurrentStock: 9,
    blockedNegative: true,
  });
});
