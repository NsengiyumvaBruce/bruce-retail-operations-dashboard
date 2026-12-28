export type SortDirection = 'asc' | 'desc';

export interface SortState<K extends string> {
  key: K;
  direction: SortDirection;
}

export function toggleSort<K extends string>(
  current: SortState<K>,
  key: K,
  defaultDirection: SortDirection = 'asc',
): SortState<K> {
  if (current.key === key) {
    return {
      key,
      direction: current.direction === 'asc' ? 'desc' : 'asc',
    };
  }
  return { key, direction: defaultDirection };
}

export function sortItems<T, K extends string>(
  items: T[],
  sort: SortState<K>,
  getters: Record<K, (item: T) => string | number>,
): T[] {
  const getter = getters[sort.key];
  if (!getter) return items;
  const factor = sort.direction === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const va = getter(a);
    const vb = getter(b);
    if (typeof va === 'number' && typeof vb === 'number') {
      return (va - vb) * factor;
    }
    return String(va).localeCompare(String(vb), undefined, {
      numeric: true,
      sensitivity: 'base',
    }) * factor;
  });
}

export function adjustStockReceived(
  currentStockReceived: number,
  openingStock: number,
  unitsSold: number,
  delta: number,
): { nextStockReceived: number; nextCurrentStock: number; blockedNegative: boolean } {
  const nextStockReceived = currentStockReceived + delta;
  if (nextStockReceived < 0) {
    return {
      nextStockReceived: currentStockReceived,
      nextCurrentStock: openingStock + currentStockReceived - unitsSold,
      blockedNegative: true,
    };
  }
  const nextCurrentStock = openingStock + nextStockReceived - unitsSold;
  return {
    nextStockReceived,
    nextCurrentStock,
    blockedNegative: false,
  };
}
