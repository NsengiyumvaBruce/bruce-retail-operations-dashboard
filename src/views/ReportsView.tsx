import type {
  ActivityLogEntry,
  BusinessAlert,
  DateBounds,
  ExpenseRecord,
  FinancialSummary,
  InsightItem,
  NavView,
  SaleTransaction,
} from '../types';
import { ActivityLogView } from './ActivityLogView';
import { AlertsView } from './AlertsView';
import { FinancialsView } from './FinancialsView';
import { InsightsView } from './InsightsView';

export type ReportsTab = 'statement' | 'alerts' | 'insights' | 'activity';

const TAB_ORDER: ReportsTab[] = ['statement', 'alerts', 'insights', 'activity'];

interface ReportsViewProps {
  activeTab: ReportsTab;
  onTabChange: (tab: ReportsTab) => void;
  bounds: DateBounds;
  summary: FinancialSummary;
  filteredSales: SaleTransaction[];
  filteredExpenses: ExpenseRecord[];
  allSales: SaleTransaction[];
  allExpenses: ExpenseRecord[];
  insights: InsightItem[];
  alerts: BusinessAlert[];
  activityLog: ActivityLogEntry[];
  onNavigate: (view: NavView) => void;
  onPrintReport: () => void;
  onExportPdf: () => void;
  pdfExporting?: boolean;
}

export function ReportsView({
  activeTab,
  onTabChange,
  bounds,
  summary,
  filteredSales,
  filteredExpenses,
  allSales,
  allExpenses,
  insights,
  alerts,
  activityLog,
  onNavigate,
  onPrintReport,
  onExportPdf,
  pdfExporting = false,
}: ReportsViewProps) {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    const idx = TAB_ORDER.indexOf(activeTab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onTabChange(TAB_ORDER[(idx + 1) % TAB_ORDER.length]);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onTabChange(TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length]);
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Reports sections"
          onKeyDown={handleKeyDown}
          className="inline-flex max-w-full overflow-x-auto rounded-lg border border-slate-200 bg-white p-1 text-xs font-medium shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'statement'}
            onClick={() => onTabChange('statement')}
            className={`rounded-md px-3.5 py-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'statement'
                ? 'bg-[#0c192c] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Financial Statement
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'alerts'}
            onClick={() => onTabChange('alerts')}
            className={`rounded-md px-3.5 py-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'alerts'
                ? 'bg-[#0c192c] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Business Alerts ({alerts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'insights'}
            onClick={() => onTabChange('insights')}
            className={`rounded-md px-3.5 py-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'insights'
                ? 'bg-[#0c192c] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Insights &amp; Actions
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'activity'}
            onClick={() => onTabChange('activity')}
            className={`rounded-md px-3.5 py-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'activity'
                ? 'bg-[#0c192c] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Activity Log ({activityLog.length})
          </button>
        </div>
      </div>

      {activeTab === 'statement' ? (
        <FinancialsView
          bounds={bounds}
          summary={summary}
          filteredSales={filteredSales}
          filteredExpenses={filteredExpenses}
          allSales={allSales}
          allExpenses={allExpenses}
          onPrintReport={onPrintReport}
          onExportPdf={onExportPdf}
          pdfExporting={pdfExporting}
        />
      ) : activeTab === 'alerts' ? (
        <AlertsView alerts={alerts} onNavigate={onNavigate} />
      ) : activeTab === 'insights' ? (
        <InsightsView bounds={bounds} insights={insights} onNavigate={onNavigate} />
      ) : (
        <ActivityLogView entries={activityLog} />
      )}
    </div>
  );
}
