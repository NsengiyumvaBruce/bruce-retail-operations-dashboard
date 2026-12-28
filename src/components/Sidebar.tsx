import { useEffect } from 'react';
import {
  Boxes,
  ClipboardList,
  FileBarChart2,
  LayoutDashboard,
  Package,
  Receipt,
  RotateCcw,
  Settings,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { NavView } from '../types';

interface SidebarProps {
  activeView: NavView;
  tourTargetView?: NavView | null;
  restockAlertCount: number;
  pendingOrdersCount: number;
  mobileOpen: boolean;
  onSelectView: (view: NavView) => void;
  onCloseMobile: () => void;
  onRequestResetDemo: () => void;
}

const NAV_ITEMS: {
  id: NavView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'sales', label: 'Sales', icon: ShoppingBag },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'orders', label: 'Orders', icon: ClipboardList },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeView,
  tourTargetView = null,
  restockAlertCount,
  pendingOrdersCount,
  mobileOpen,
  onSelectView,
  onCloseMobile,
  onRequestResetDemo,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen, onCloseMobile]);

  const navContent = (
    <div className="flex h-full flex-col bg-[#0c192c] text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-5">
        <button
          type="button"
          onClick={() => {
            onSelectView('overview');
            onCloseMobile();
          }}
          className="flex min-w-0 items-center gap-3 text-left"
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold tracking-wider text-white"
            aria-hidden="true"
          >
            BR
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-bold tracking-wide text-white whitespace-nowrap">
              BRUCE RETAIL LTD
            </span>
            <span className="block text-[11px] text-slate-400 whitespace-nowrap">
              Executive Operations
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          const tourHighlighted = tourTargetView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-tour-nav={item.id}
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              aria-current={active ? 'page' : undefined}
              className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3.5 py-2.5 text-left text-[13px] font-medium transition-colors whitespace-nowrap ${
                tourHighlighted
                  ? 'bg-blue-600/30 text-white ring-2 ring-blue-400'
                  : active
                    ? 'bg-slate-800/90 text-white'
                    : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 truncate">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active || tourHighlighted ? 'text-blue-400' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'inventory' && restockAlertCount > 0 ? (
                <span
                  className="font-mono text-xs font-semibold text-orange-400 tabular-nums"
                  title={`${restockAlertCount} products need restocking`}
                >
                  {restockAlertCount}
                </span>
              ) : null}
              {item.id === 'orders' && pendingOrdersCount > 0 ? (
                <span
                  className="font-mono text-xs font-semibold text-blue-300 tabular-nums"
                  title={`${pendingOrdersCount} pending orders`}
                >
                  {pendingOrdersCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800/80 px-5 py-4 text-xs leading-relaxed text-slate-400">
        <p className="font-semibold text-slate-200">Demo Mode · Fictional Data</p>
        <p className="mt-0.5 text-[11px]">
          Saved locally in this browser only. Not synced across devices.
        </p>
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onRequestResetDemo();
          }}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 hover:text-white whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Demo Data
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {navContent}
      </aside>

      {mobileOpen ? (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] shadow-xl">
            {navContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}
