import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  RotateCcw,
} from 'lucide-react';
import type { NavView } from '../types';

export interface GuideProgress {
  addedSale: boolean;
  addedExpense: boolean;
  addedProduct: boolean;
  updatedOrder: boolean;
  deletedRecord: boolean;
  resetDemo: boolean;
}

interface VisitorGuideProps {
  progress: GuideProgress;
  onNavigate: (view: NavView) => void;
  onOpenQuickAdd: (kind: 'sale' | 'expense' | 'product') => void;
  onRequestResetDemo: () => void;
}

export function VisitorGuide({
  progress,
  onNavigate,
  onOpenQuickAdd,
  onRequestResetDemo,
}: VisitorGuideProps) {
  const [expanded, setExpanded] = useState(false);

  const steps: {
    id: keyof GuideProgress;
    label: string;
    detail: string;
    actionLabel: string;
    onAction: () => void;
  }[] = [
    {
      id: 'addedSale',
      label: 'Add a sale',
      detail: 'Observe revenue, profit, and stock update live.',
      actionLabel: 'Open form',
      onAction: () => onOpenQuickAdd('sale'),
    },
    {
      id: 'addedExpense',
      label: 'Add an expense',
      detail: 'Observe operating spend and net profit change.',
      actionLabel: 'Open form',
      onAction: () => onOpenQuickAdd('expense'),
    },
    {
      id: 'addedProduct',
      label: 'Add a product',
      detail: 'Observe inventory levels and SKU value update.',
      actionLabel: 'Open form',
      onAction: () => onOpenQuickAdd('product'),
    },
    {
      id: 'updatedOrder',
      label: 'Update an order',
      detail: 'Change order status inline and watch totals adjust.',
      actionLabel: 'Go to Orders',
      onAction: () => onNavigate('orders'),
    },
    {
      id: 'deletedRecord',
      label: 'Delete a record',
      detail: 'Remove a test entry and confirm dashboard sync.',
      actionLabel: 'Go to Sales',
      onAction: () => onNavigate('sales'),
    },
    {
      id: 'resetDemo',
      label: 'Reset the demo',
      detail: 'Restore the original sample dataset safely.',
      actionLabel: 'Reset Demo',
      onAction: onRequestResetDemo,
    },
  ];

  const completedCount = Object.values(progress).filter(Boolean).length;

  return (
    <section
      aria-label="Visitor guide"
      className="no-print exec-surface"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-slate-50/70"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <h2 className="text-sm font-semibold text-slate-900">
              How to explore this demo
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              · {completedCount}/{steps.length} tried
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Experiment safely — all changes save locally in your browser and can be reset anytime.
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-blue-700 whitespace-nowrap">
          {expanded ? 'Hide guide' : 'Show guide'}
          {expanded ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {expanded ? (
        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((step) => {
            const done = progress[step.id];
            return (
              <div
                key={step.id}
                className="flex flex-col justify-between gap-3 rounded-md border border-slate-200 bg-slate-50/50 p-3.5"
              >
                <div className="flex items-start gap-2.5">
                  {done ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-green-700"
                      aria-label="Completed"
                    />
                  ) : (
                    <Circle
                      className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                      aria-label="Not tried yet"
                    />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-semibold ${
                        done ? 'text-green-800' : 'text-slate-900'
                      }`}
                    >
                      {step.label}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      {step.detail}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={step.onAction}
                  className={`inline-flex items-center gap-1 self-start text-xs font-medium whitespace-nowrap transition-colors ${
                    step.id === 'resetDemo'
                      ? 'text-orange-700 hover:text-orange-900'
                      : 'text-blue-700 hover:text-blue-900'
                  }`}
                >
                  {step.id === 'resetDemo' ? (
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {step.actionLabel}
                </button>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
