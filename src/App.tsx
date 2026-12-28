import { useEffect, useMemo, useState } from 'react';
import { Bell, Compass, FileDown, Menu, Moon, Sun } from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DateRangeFilter } from './components/DateRangeFilter';
import { Footer } from './components/Footer';
import { GuidedTour, TOUR_STEPS } from './components/GuidedTour';
import { Sidebar } from './components/Sidebar';
import type { GuideProgress } from './components/VisitorGuide';
import { useTheme } from './hooks/useTheme';
import type {
  AppDataState,
  DateRangePreset,
  DerivedInventoryItem,
  ExpenseRecord,
  InventoryProduct,
  NavView,
  OrderStatus,
  SaleTransaction,
} from './types';
import { appendActivityLog, createActivityEntry } from './utils/activityLog';
import { generateBusinessAlerts } from './utils/alerts';
import {
  calculatePeriodKPIs,
  deriveInventory,
  filterByDateRange,
  generateBusinessInsights,
  getDateBounds,
  getReferenceDate,
} from './utils/calculations';
import { exportExecutivePdfReport } from './utils/pdfReport';
import {
  loadAppData,
  loadTourSeen,
  resetToDemoData,
  saveAppData,
  saveTourSeen,
} from './utils/storage';
import { adjustStockReceived } from './utils/tableSort';
import { ExpensesView } from './views/ExpensesView';
import { InventoryView } from './views/InventoryView';
import { OrdersView } from './views/OrdersView';
import { OverviewView } from './views/OverviewView';
import { PrintReport } from './views/PrintReport';
import { ProductsView } from './views/ProductsView';
import { ReportsView, type ReportsTab } from './views/ReportsView';
import { SalesView } from './views/SalesView';
import { SettingsView } from './views/SettingsView';

const VIEW_META: Record<NavView, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview',
    subtitle: 'Key performance indicators, sales trends, and operational priorities at a glance.',
  },
  sales: {
    title: 'Sales',
    subtitle: 'Track revenue, gross profit, and retail transactions in Rwandan Francs (RWF).',
  },
  products: {
    title: 'Products',
    subtitle: 'Manage product catalog pricing, unit margins, and SKU sales performance.',
  },
  inventory: {
    title: 'Inventory',
    subtitle: 'Live stock balances automatically synchronized with completed orders.',
  },
  orders: {
    title: 'Orders',
    subtitle: 'Monitor fulfillment statuses and process incoming or pending retail orders.',
  },
  expenses: {
    title: 'Expenses',
    subtitle: 'Record and analyze operating costs by category and payment method.',
  },
  reports: {
    title: 'Reports',
    subtitle: 'Income statement, period comparisons, alerts, activity log, and PDF/CSV exports.',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Theme, guided tour, demo reset, project ownership, and developer contact.',
  },
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const { theme, toggleTheme, isDark } = useTheme();
  const [data, setData] = useState<AppDataState>(() => loadAppData());
  const [activeView, setActiveView] = useState<NavView>('overview');
  const [reportsTab, setReportsTab] = useState<ReportsTab>('statement');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [datePreset, setDatePreset] = useState<DateRangePreset>('all');
  const [customStart, setCustomStart] = useState('2026-10-01');
  const [customEnd, setCustomEnd] = useState('2026-12-31');
  const [notice, setNotice] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [pdfExporting, setPdfExporting] = useState(false);
  const [focusContactTrigger, setFocusContactTrigger] = useState(0);
  const [tourPromptOpen, setTourPromptOpen] = useState(() => !loadTourSeen());
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [quickAddTriggers, setQuickAddTriggers] = useState({
    sale: 0,
    expense: 0,
    product: 0,
  });
  const [guideProgress, setGuideProgress] = useState<GuideProgress>({
    addedSale: false,
    addedExpense: false,
    addedProduct: false,
    updatedOrder: false,
    deletedRecord: false,
    resetDemo: false,
  });

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const showNotice = (msg: string) => setNotice(msg);

  const inventory = useMemo(
    () => deriveInventory(data.products, data.sales),
    [data.products, data.sales],
  );

  const referenceDate = useMemo(
    () => getReferenceDate(data.sales, data.expenses),
    [data.sales, data.expenses],
  );

  const bounds = useMemo(
    () => getDateBounds(datePreset, referenceDate, customStart, customEnd),
    [datePreset, referenceDate, customStart, customEnd],
  );

  const filteredSales = useMemo(
    () => filterByDateRange(data.sales, bounds.start, bounds.end),
    [data.sales, bounds.start, bounds.end],
  );

  const filteredExpenses = useMemo(
    () => filterByDateRange(data.expenses, bounds.start, bounds.end),
    [data.expenses, bounds.start, bounds.end],
  );

  const kpis = useMemo(
    () => calculatePeriodKPIs(data.sales, data.expenses, inventory, bounds),
    [data.sales, data.expenses, inventory, bounds],
  );

  const insights = useMemo(
    () =>
      generateBusinessInsights(
        data.sales,
        data.expenses,
        inventory,
        filteredSales,
        filteredExpenses,
      ),
    [data.sales, data.expenses, inventory, filteredSales, filteredExpenses],
  );

  const alerts = useMemo(
    () => generateBusinessAlerts(data.sales, data.expenses, inventory),
    [data.sales, data.expenses, inventory],
  );

  const navigateTo = (view: NavView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Guided Tour controls
  const startTour = () => {
    setTourPromptOpen(false);
    saveTourSeen(true);
    setTourStep(0);
    setTourOpen(true);
    setActiveView(TOUR_STEPS[0].view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTourStepChange = (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, nextIndex));
    setTourStep(clamped);
    setActiveView(TOUR_STEPS[clamped].view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseTour = () => {
    setTourOpen(false);
    setTourPromptOpen(false);
    saveTourSeen(true);
  };

  // Sales & Orders CRUD (with activity logging)
  const handleAddSale = (payload: Omit<SaleTransaction, 'id'>) => {
    const newSale: SaleTransaction = { id: makeId('sale'), ...payload };
    const logEntry = createActivityEntry({
      action: 'added',
      entity: 'sale',
      reference: newSale.orderId,
      summary: `Added ${newSale.status.toLowerCase()} sale ${newSale.orderId}: ${newSale.productName} × ${newSale.quantity}.`,
    });
    setData((prev) => ({
      ...prev,
      sales: [...prev.sales, newSale],
      activityLog: appendActivityLog(prev.activityLog, logEntry),
      lastUpdated: new Date().toISOString(),
    }));
    setGuideProgress((prev) => ({ ...prev, addedSale: true }));
    showNotice(`Recorded order ${newSale.orderId}.`);
  };

  const handleUpdateSale = (updated: SaleTransaction) => {
    const logEntry = createActivityEntry({
      action: 'edited',
      entity: 'sale',
      reference: updated.orderId,
      summary: `Edited order ${updated.orderId} (${updated.productName} × ${updated.quantity}, ${updated.status}).`,
    });
    setData((prev) => ({
      ...prev,
      sales: prev.sales.map((s) => (s.id === updated.id ? updated : s)),
      activityLog: appendActivityLog(prev.activityLog, logEntry),
      lastUpdated: new Date().toISOString(),
    }));
    setGuideProgress((prev) => ({ ...prev, updatedOrder: true }));
    showNotice(`Updated order ${updated.orderId}.`);
  };

  const handleQuickStatusChange = (sale: SaleTransaction, status: OrderStatus) => {
    if (sale.status === status) return;
    const logEntry = createActivityEntry({
      action: 'status_changed',
      entity: 'order',
      reference: sale.orderId,
      summary: `Changed order ${sale.orderId} status from ${sale.status} to ${status}.`,
    });
    setData((prev) => ({
      ...prev,
      sales: prev.sales.map((s) => (s.id === sale.id ? { ...s, status } : s)),
      activityLog: appendActivityLog(prev.activityLog, logEntry),
      lastUpdated: new Date().toISOString(),
    }));
    setGuideProgress((prev) => ({ ...prev, updatedOrder: true }));

    const matchedProduct = inventory.find((p) => p.id === sale.productId);
    if (status === 'Completed' && matchedProduct) {
      const extraUnits = sale.status === 'Completed' ? 0 : sale.quantity;
      const projected = matchedProduct.currentStock - extraUnits;
      if (projected < 0) {
        showNotice(
          `Order ${sale.orderId} set to Completed. Warning: ${matchedProduct.name} stock is now ${projected}.`,
        );
        return;
      }
    }
    showNotice(`Order ${sale.orderId} marked ${status}.`);
  };

  const handleDeleteSale = (id: string) => {
    setData((prev) => {
      const target = prev.sales.find((s) => s.id === id);
      const logEntry = createActivityEntry({
        action: 'deleted',
        entity: 'order',
        reference: target?.orderId ?? id,
        summary: target
          ? `Deleted order ${target.orderId} (${target.productName} × ${target.quantity}).`
          : `Deleted order ${id}.`,
      });
      return {
        ...prev,
        sales: prev.sales.filter((s) => s.id !== id),
        activityLog: appendActivityLog(prev.activityLog, logEntry),
        lastUpdated: new Date().toISOString(),
      };
    });
    setGuideProgress((prev) => ({ ...prev, deletedRecord: true }));
    showNotice('Order deleted and inventory recalculated.');
  };

  // Expense CRUD (with activity logging)
  const handleAddExpense = (payload: Omit<ExpenseRecord, 'id'>) => {
    const newExp: ExpenseRecord = { id: makeId('exp'), ...payload };
    const logEntry = createActivityEntry({
      action: 'added',
      entity: 'expense',
      reference: newExp.category,
      summary: `Added ${newExp.category} expense: "${newExp.description}" (RWF ${Math.round(newExp.amount).toLocaleString('en-US')}).`,
    });
    setData((prev) => ({
      ...prev,
      expenses: [...prev.expenses, newExp],
      activityLog: appendActivityLog(prev.activityLog, logEntry),
      lastUpdated: new Date().toISOString(),
    }));
    setGuideProgress((prev) => ({ ...prev, addedExpense: true }));
    showNotice('Expense recorded successfully.');
  };

  const handleUpdateExpense = (updated: ExpenseRecord) => {
    const logEntry = createActivityEntry({
      action: 'edited',
      entity: 'expense',
      reference: updated.category,
      summary: `Edited ${updated.category} expense: "${updated.description}" (RWF ${Math.round(updated.amount).toLocaleString('en-US')}).`,
    });
    setData((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) => (e.id === updated.id ? updated : e)),
      activityLog: appendActivityLog(prev.activityLog, logEntry),
      lastUpdated: new Date().toISOString(),
    }));
    showNotice('Expense updated.');
  };

  const handleDeleteExpense = (id: string) => {
    setData((prev) => {
      const target = prev.expenses.find((e) => e.id === id);
      const logEntry = createActivityEntry({
        action: 'deleted',
        entity: 'expense',
        reference: target?.category ?? id,
        summary: target
          ? `Deleted ${target.category} expense: "${target.description}".`
          : `Deleted expense ${id}.`,
      });
      return {
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
        activityLog: appendActivityLog(prev.activityLog, logEntry),
        lastUpdated: new Date().toISOString(),
      };
    });
    setGuideProgress((prev) => ({ ...prev, deletedRecord: true }));
    showNotice('Expense deleted.');
  };

  // Product & Inventory CRUD (with activity logging)
  const handleAddProduct = (payload: Omit<InventoryProduct, 'id'>) => {
    const newProd: InventoryProduct = { id: makeId('prod'), ...payload };
    const logEntry = createActivityEntry({
      action: 'added',
      entity: 'product',
      reference: newProd.sku,
      summary: `Added product ${newProd.name} (${newProd.sku}) with opening stock ${newProd.openingStock}.`,
    });
    setData((prev) => ({
      ...prev,
      products: [...prev.products, newProd],
      activityLog: appendActivityLog(prev.activityLog, logEntry),
      lastUpdated: new Date().toISOString(),
    }));
    setGuideProgress((prev) => ({ ...prev, addedProduct: true }));
    showNotice(`Added ${newProd.name} to catalog and inventory.`);
  };

  const handleUpdateProduct = (updated: InventoryProduct) => {
    const logEntry = createActivityEntry({
      action: 'edited',
      entity: 'product',
      reference: updated.sku,
      summary: `Updated product ${updated.name} (${updated.sku}).`,
    });
    setData((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === updated.id ? updated : p)),
      sales: prev.sales.map((s) =>
        s.productId === updated.id
          ? { ...s, productName: updated.name, category: updated.category }
          : s,
      ),
      activityLog: appendActivityLog(prev.activityLog, logEntry),
      lastUpdated: new Date().toISOString(),
    }));
    showNotice(`Updated ${updated.name}.`);
  };

  const handleAdjustStock = (item: DerivedInventoryItem, delta: number) => {
    const { nextStockReceived, nextCurrentStock } = adjustStockReceived(
      item.stockReceived,
      item.openingStock,
      item.unitsSold,
      delta,
    );
    if (nextStockReceived === item.stockReceived) return;
    const change = nextStockReceived - item.stockReceived;
    const logEntry = createActivityEntry({
      action: 'stock_adjusted',
      entity: 'inventory',
      reference: item.sku,
      summary: `Adjusted stock for ${item.name} (${change >= 0 ? '+' : ''}${change} units → ${nextCurrentStock} on hand).`,
    });
    setData((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === item.id ? { ...p, stockReceived: nextStockReceived } : p,
      ),
      activityLog: appendActivityLog(prev.activityLog, logEntry),
      lastUpdated: new Date().toISOString(),
    }));
    showNotice(`${item.name} stock updated to ${nextCurrentStock} units.`);
  };

  const handleDeleteProduct = (id: string) => {
    setData((prev) => {
      const target = prev.products.find((p) => p.id === id);
      const logEntry = createActivityEntry({
        action: 'deleted',
        entity: 'product',
        reference: target?.sku ?? id,
        summary: target
          ? `Removed product ${target.name} (${target.sku}) from catalog and inventory.`
          : `Removed product ${id}.`,
      });
      return {
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
        activityLog: appendActivityLog(prev.activityLog, logEntry),
        lastUpdated: new Date().toISOString(),
      };
    });
    setGuideProgress((prev) => ({ ...prev, deletedRecord: true }));
    showNotice('Product removed from catalog and inventory.');
  };

  const handleOpenQuickAdd = (kind: 'sale' | 'expense' | 'product') => {
    const targetView: NavView =
      kind === 'sale' ? 'sales' : kind === 'expense' ? 'expenses' : 'products';
    setActiveView(targetView);
    setQuickAddTriggers((prev) => ({ ...prev, [kind]: prev[kind] + 1 }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenReportsTab = (tab: ReportsTab) => {
    setReportsTab(tab);
    navigateTo('reports');
  };

  const handleOpenAbout = () => {
    setActiveView('settings');
    window.setTimeout(() => {
      document.getElementById('about-project')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleOpenContact = () => {
    setActiveView('settings');
    setFocusContactTrigger((n) => n + 1);
  };

  const handleResetDemoData = () => {
    const fresh = resetToDemoData();
    setData(fresh);
    setDatePreset('all');
    setResetConfirmOpen(false);
    setGuideProgress((prev) => ({ ...prev, resetDemo: true }));
    showNotice('Demonstration data restored to original sample dataset.');
  };

  const handlePrintReport = () => {
    window.print();
  };

  const handleExportPdf = async () => {
    if (pdfExporting) return;
    setPdfExporting(true);
    try {
      const filename = await exportExecutivePdfReport({
        bounds,
        summary: kpis.currentSummary,
        filteredSales,
        filteredExpenses,
        inventory,
        alerts,
      });
      showNotice(`Downloaded PDF report: ${filename}`);
    } catch {
      showNotice('Could not generate PDF report in this browser. Try Print Report instead.');
    } finally {
      setPdfExporting(false);
    }
  };

  const showDateFilter =
    activeView !== 'products' && activeView !== 'inventory' && activeView !== 'settings';

  const criticalAlertsCount = alerts.filter((a) => a.severity === 'critical').length;

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-900 lg:flex">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Sidebar
        activeView={activeView}
        tourTargetView={tourOpen ? TOUR_STEPS[tourStep]?.view ?? null : null}
        restockAlertCount={kpis.restockCount}
        pendingOrdersCount={kpis.currentSummary.pendingOrdersCount}
        mobileOpen={mobileMenuOpen}
        onSelectView={navigateTo}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onRequestResetDemo={() => setResetConfirmOpen(true)}
      />

      <div className="no-print flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  {VIEW_META[activeView].title}
                </h1>
                <p className="hidden truncate text-xs text-slate-500 sm:block">
                  {VIEW_META[activeView].subtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenReportsTab('alerts')}
                aria-label={`View ${alerts.length} business alerts`}
                title={`${alerts.length} business alerts`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Bell
                  className={`h-3.5 w-3.5 ${criticalAlertsCount > 0 ? 'text-red-700' : 'text-slate-600'}`}
                  aria-hidden="true"
                />
                <span className="font-mono tabular-nums">{alerts.length}</span>
              </button>

              <button
                type="button"
                onClick={startTour}
                aria-label="Start interactive guided tour"
                title="Guided Tour"
                className="hidden h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:inline-flex whitespace-nowrap shrink-0"
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tour</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-pressed={isDark}
                title={isDark ? 'Light mode' : 'Dark mode'}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50"
              >
                {isDark ? (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={handleExportPdf}
                disabled={pdfExporting}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {pdfExporting ? 'Exporting…' : 'Export PDF'}
                </span>
                <span className="sm:hidden">PDF</span>
              </button>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 outline-none sm:px-6 sm:py-6"
        >
          {notice ? (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-green-800"
            >
              {notice}
            </div>
          ) : null}

          {tourPromptOpen && !tourOpen ? (
            <div
              role="region"
              aria-label="Welcome tour invitation"
              className="exec-surface mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="flex items-center gap-2.5 text-xs text-slate-700">
                <Compass className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
                <span>
                  New here? Take a quick 6-step interactive tour of{' '}
                  <strong className="font-semibold text-slate-900">BRUCE RETAIL LTD</strong>.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCloseTour}
                  className="rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={startTour}
                  className="rounded-md bg-[#0c192c] px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  Start Tour
                </button>
              </div>
            </div>
          ) : null}

          {showDateFilter ? (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <DateRangeFilter
                preset={datePreset}
                customStart={customStart}
                customEnd={customEnd}
                onPresetChange={setDatePreset}
                onCustomStartChange={setCustomStart}
                onCustomEndChange={setCustomEnd}
              />
              <p className="text-xs text-slate-500">
                Showing: <span className="font-medium text-slate-800">{bounds.label}</span>
                {kpis.previousSummary ? ` (${bounds.comparisonLabel})` : ''}
              </p>
            </div>
          ) : null}

          <div key={activeView} className="view-enter">
            {activeView === 'overview' ? (
              <OverviewView
                bounds={bounds}
                kpis={kpis}
                filteredSales={filteredSales}
                filteredExpenses={filteredExpenses}
                inventory={inventory}
                insights={insights}
                alerts={alerts}
                guideProgress={guideProgress}
                onNavigate={navigateTo}
                onOpenReportsTab={handleOpenReportsTab}
                onOpenQuickAdd={handleOpenQuickAdd}
                onRequestResetDemo={() => setResetConfirmOpen(true)}
              />
            ) : null}

            {activeView === 'sales' ? (
              <SalesView
                sales={filteredSales}
                allSales={data.sales}
                inventory={inventory}
                autoOpenAddTrigger={quickAddTriggers.sale}
                onAddSale={handleAddSale}
                onUpdateSale={handleUpdateSale}
                onQuickStatusChange={handleQuickStatusChange}
                onDeleteSale={handleDeleteSale}
              />
            ) : null}

            {activeView === 'products' ? (
              <ProductsView
                inventory={inventory}
                allSales={data.sales}
                autoOpenAddTrigger={quickAddTriggers.product}
                onAddProduct={handleAddProduct}
                onUpdateProduct={handleUpdateProduct}
                onDeleteProduct={handleDeleteProduct}
              />
            ) : null}

            {activeView === 'inventory' ? (
              <InventoryView
                inventory={inventory}
                allSales={data.sales}
                onAddProduct={handleAddProduct}
                onUpdateProduct={handleUpdateProduct}
                onAdjustStock={handleAdjustStock}
                onDeleteProduct={handleDeleteProduct}
              />
            ) : null}

            {activeView === 'orders' ? (
              <OrdersView
                sales={filteredSales}
                allSales={data.sales}
                inventory={inventory}
                onAddSale={handleAddSale}
                onQuickStatusChange={handleQuickStatusChange}
                onDeleteSale={handleDeleteSale}
              />
            ) : null}

            {activeView === 'expenses' ? (
              <ExpensesView
                expenses={filteredExpenses}
                autoOpenAddTrigger={quickAddTriggers.expense}
                onAddExpense={handleAddExpense}
                onUpdateExpense={handleUpdateExpense}
                onDeleteExpense={handleDeleteExpense}
              />
            ) : null}

            {activeView === 'reports' ? (
              <ReportsView
                activeTab={reportsTab}
                onTabChange={setReportsTab}
                bounds={bounds}
                summary={kpis.currentSummary}
                filteredSales={filteredSales}
                filteredExpenses={filteredExpenses}
                allSales={data.sales}
                allExpenses={data.expenses}
                insights={insights}
                alerts={alerts}
                activityLog={data.activityLog}
                onNavigate={navigateTo}
                onPrintReport={handlePrintReport}
                onExportPdf={handleExportPdf}
                pdfExporting={pdfExporting}
              />
            ) : null}

            {activeView === 'settings' ? (
              <SettingsView
                salesCount={data.sales.length}
                expensesCount={data.expenses.length}
                productsCount={data.products.length}
                activityCount={data.activityLog.length}
                theme={theme}
                pdfExporting={pdfExporting}
                focusContactTrigger={focusContactTrigger}
                onToggleTheme={toggleTheme}
                onStartTour={startTour}
                onResetDemoData={handleResetDemoData}
                onPrintReport={handlePrintReport}
                onExportPdf={handleExportPdf}
              />
            ) : null}
          </div>
        </main>

        <Footer onOpenAbout={handleOpenAbout} onOpenContact={handleOpenContact} />
      </div>

      <GuidedTour
        open={tourOpen}
        stepIndex={tourStep}
        onStepChange={handleTourStepChange}
        onClose={handleCloseTour}
      />

      <PrintReport
        bounds={bounds}
        summary={kpis.currentSummary}
        filteredExpenses={filteredExpenses}
        inventory={inventory}
        insights={insights}
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset Demonstration Data"
        message="This will erase any changes saved in this browser and restore the original sample dataset for BRUCE RETAIL LTD (36 sales, 18 expenses, 12 products)."
        confirmLabel="Reset Demo Data"
        cancelLabel="Keep Changes"
        tone="warning"
        onConfirm={handleResetDemoData}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </div>
  );
}
