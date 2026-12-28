import { createSeedDataState } from '../data/seedData';
import type { AppDataState } from '../types';
import { createActivityEntry, createSeedActivityLog } from './activityLog';

export const STORAGE_KEY = 'bruce_retail_ltd_dashboard_v1';
export const THEME_STORAGE_KEY = 'bruce_retail_theme_v1';
export const TOUR_SEEN_STORAGE_KEY = 'bruce_retail_tour_seen_v1';

export type ThemeMode = 'light' | 'dark';

export function loadAppData(): AppDataState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedDataState();
      saveAppData(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    if (
      Array.isArray(parsed.products) &&
      Array.isArray(parsed.sales) &&
      Array.isArray(parsed.expenses)
    ) {
      return {
        products: parsed.products,
        sales: parsed.sales,
        expenses: parsed.expenses,
        activityLog: Array.isArray(parsed.activityLog)
          ? parsed.activityLog
          : createSeedActivityLog(),
        lastUpdated:
          typeof parsed.lastUpdated === 'string'
            ? parsed.lastUpdated
            : new Date().toISOString(),
      };
    }
  } catch {
    // Fall back to fresh seed data if storage is unavailable or corrupted
  }
  return createSeedDataState();
}

export function saveAppData(state: AppDataState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function resetToDemoData(): AppDataState {
  const seed = createSeedDataState();
  const resetEntry = createActivityEntry({
    action: 'reset',
    entity: 'system',
    summary:
      'Demonstration data reset to original sample dataset (36 sales, 18 expenses, 12 products).',
    origin: 'visitor_action',
    reference: 'DEMO-RESET',
  });
  const next: AppDataState = {
    ...seed,
    activityLog: [resetEntry, ...seed.activityLog],
    lastUpdated: new Date().toISOString(),
  };
  saveAppData(next);
  return next;
}

export function loadThemeMode(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export function saveThemeMode(mode: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export function loadTourSeen(): boolean {
  try {
    return window.localStorage.getItem(TOUR_SEEN_STORAGE_KEY) === 'true';
  } catch {
    return true;
  }
}

export function saveTourSeen(seen: boolean): void {
  try {
    window.localStorage.setItem(TOUR_SEEN_STORAGE_KEY, seen ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}
