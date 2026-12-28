import { useEffect } from 'react';
import { ArrowLeft, ArrowRight, Compass, X } from 'lucide-react';
import type { NavView } from '../types';

export interface TourStep {
  view: NavView;
  title: string;
  description: string;
  tip: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    view: 'overview',
    title: 'Overview',
    description:
      'Your executive snapshot showing live Revenue, Expenses, Net Profit, Profit Margin, Orders, and Inventory Status alongside trends, recent activity, and priority alerts.',
    tip: 'Click any KPI card to jump straight to its underlying records.',
  },
  {
    view: 'sales',
    title: 'Sales',
    description:
      'Add, edit, filter, sort, and export retail sales transactions in RWF. Completed sales automatically update revenue, gross profit, and inventory stock levels.',
    tip: 'Use the Search box and CSV export button for quick reporting.',
  },
  {
    view: 'inventory',
    title: 'Inventory',
    description:
      'Monitor live stock balances synchronized with completed sales. Products are flagged automatically as In Stock, Low Stock, or Out of Stock based on reorder thresholds.',
    tip: 'Use the − and + controls to log deliveries or stock adjustments.',
  },
  {
    view: 'orders',
    title: 'Orders',
    description:
      'Track fulfillment across Completed, Pending, and Cancelled orders. Changing a Pending order to Completed immediately recognizes revenue and deducts stock.',
    tip: 'Filter by Pending to review open orders awaiting confirmation.',
  },
  {
    view: 'expenses',
    title: 'Expenses',
    description:
      'Record operating costs by category and payment method. Every change updates Net Operating Profit, margins, and unusual-expense alerts automatically.',
    tip: 'Check the Business Alerts tab to catch unusually large expenses.',
  },
  {
    view: 'reports',
    title: 'Reports',
    description:
      'Access the Income Statement, monthly/quarterly/yearly period comparisons, Business Alerts, Insights & Actions, Activity Log, and direct PDF/CSV exports.',
    tip: 'Export a crisp A4 PDF report with charts directly from this section.',
  },
];

interface GuidedTourProps {
  open: boolean;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onClose: () => void;
}

export function GuidedTour({
  open,
  stepIndex,
  onStepChange,
  onClose,
}: GuidedTourProps) {
  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && !isLast) {
        onStepChange(stepIndex + 1);
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        onStepChange(stepIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, stepIndex, isFirst, isLast, onStepChange, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed right-4 bottom-4 left-4 z-40 sm:left-auto sm:w-[400px]"
      role="dialog"
      aria-modal="false"
      aria-label={`Guided tour step ${stepIndex + 1} of ${TOUR_STEPS.length}: ${step.title}`}
    >
      <div className="exec-surface overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <Compass className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Guided Tour</span>
            <span className="font-mono text-[11px] font-medium text-slate-500 tabular-nums">
              {stepIndex + 1} / {TOUR_STEPS.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guided tour"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 py-4">
          <h2 className="text-sm font-bold text-slate-900">{step.title}</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            {step.description}
          </p>
          <p className="mt-2.5 rounded-md bg-blue-50 px-3 py-2 text-[11px] font-medium text-blue-700">
            Tip: {step.tip}
          </p>

          <div className="mt-3 flex gap-1" aria-hidden="true">
            {TOUR_STEPS.map((item, idx) => (
              <span
                key={item.view}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  idx <= stepIndex ? 'bg-blue-600' : 'bg-slate-200'
                }`}
              />
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              Skip Tour
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
                disabled={isFirst}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isLast) onClose();
                  else onStepChange(stepIndex + 1);
                }}
                className="inline-flex items-center gap-1 rounded-md bg-[#0c192c] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                {isLast ? 'Finish' : 'Next'}
                {!isLast ? <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /> : null}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
