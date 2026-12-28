import { useEffect, useState } from 'react';
import {
  Compass,
  ExternalLink,
  FileDown,
  Linkedin,
  Mail,
  Moon,
  Printer,
  RotateCcw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  DEVELOPER_EMAIL,
  DEVELOPER_LINKEDIN,
  DEVELOPER_MAILTO,
} from '../components/Footer';
import type { ThemeMode } from '../utils/storage';

interface SettingsViewProps {
  salesCount: number;
  expensesCount: number;
  productsCount: number;
  activityCount: number;
  theme: ThemeMode;
  pdfExporting?: boolean;
  focusContactTrigger?: number;
  onToggleTheme: () => void;
  onStartTour: () => void;
  onResetDemoData: () => void;
  onPrintReport: () => void;
  onExportPdf: () => void;
}

const TECHNOLOGIES = [
  'React 19',
  'TypeScript',
  'Vite 8',
  'Tailwind CSS v4',
  'Chart.js',
  'jsPDF',
  'Lucide React',
  'Browser localStorage',
];

const FORMULAS = [
  { name: 'Total Revenue', formula: 'Quantity × Unit Selling Price (Completed orders only)' },
  { name: 'Gross Profit', formula: 'Total Revenue − Cost of Goods Sold (COGS)' },
  { name: 'Net Operating Profit', formula: 'Gross Profit − Total Operating Expenses' },
  { name: 'Gross Profit Margin (%)', formula: '(Gross Profit ÷ Total Revenue) × 100' },
  { name: 'Net Profit Margin (%)', formula: '(Net Operating Profit ÷ Total Revenue) × 100' },
  { name: 'Current Stock', formula: 'Opening Stock + Stock Received − Units Sold (Completed)' },
  { name: 'Average Order Value', formula: 'Total Revenue ÷ Total Completed Orders' },
];

export function SettingsView({
  salesCount,
  expensesCount,
  productsCount,
  activityCount,
  theme,
  pdfExporting = false,
  focusContactTrigger = 0,
  onToggleTheme,
  onStartTour,
  onResetDemoData,
  onPrintReport,
  onExportPdf,
}: SettingsViewProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (focusContactTrigger > 0) {
      const el = document.getElementById('contact-developer');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [focusContactTrigger]);

  return (
    <div className="space-y-6">
      {/* Preferences, Exports & Demo Controls */}
      <section className="exec-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Preferences, Reports &amp; Demo Controls
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600">
              Changes you make are stored locally in your browser so you can explore freely across refreshes. Data is not synchronized across devices or users.
            </p>
            <p className="mt-2 font-mono text-xs text-slate-500 tabular-nums">
              Active dataset: {salesCount} sales · {expensesCount} expenses · {productsCount} products · {activityCount} log entries
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-pressed={theme === 'dark'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            </button>
            <button
              type="button"
              onClick={onStartTour}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              Start Guided Tour
            </button>
            <button
              type="button"
              onClick={onExportPdf}
              disabled={pdfExporting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0c192c] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              {pdfExporting ? 'Generating PDF…' : 'Export PDF Report'}
            </button>
            <button
              type="button"
              onClick={onPrintReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print Report
            </button>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Demonstration Data
            </button>
          </div>
        </div>
      </section>

      {/* Business Inquiries & Contact the Developer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12" id="contact-developer">
        <section className="exec-surface flex flex-col justify-between p-6 lg:col-span-7">
          <div>
            <p className="text-xs font-medium text-blue-700">Business &amp; Project Inquiries</p>
            <h2 className="mt-1 text-lg font-bold text-slate-900">
              Interested in This Dashboard?
            </h2>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-600">
              Impressed by this business operations dashboard? If you are interested in acquiring, licensing, adapting or discussing a similar solution for your business, feel free to contact its developer.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={DEVELOPER_MAILTO}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0c192c] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              Contact via Email
            </a>
            <a
              href={DEVELOPER_LINKEDIN}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Linkedin className="h-4 w-4 text-blue-700" aria-hidden="true" />
              Connect on LinkedIn
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            </a>
          </div>
        </section>

        <section className="exec-surface p-6 lg:col-span-5">
          <h3 className="text-sm font-semibold text-slate-900">Contact the Developer</h3>
          <dl className="mt-4 divide-y divide-slate-100 text-xs">
            <div className="py-2.5 first:pt-0">
              <dt className="text-slate-500">Creator</dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                Nsengiyumva Bruce
              </dd>
            </div>
            <div className="py-2.5">
              <dt className="text-slate-500">Email</dt>
              <dd className="mt-0.5">
                <a
                  href={DEVELOPER_MAILTO}
                  className="font-medium text-blue-700 hover:underline underline-offset-2"
                >
                  {DEVELOPER_EMAIL}
                </a>
              </dd>
            </div>
            <div className="py-2.5 last:pb-0">
              <dt className="text-slate-500">LinkedIn</dt>
              <dd className="mt-0.5">
                <a
                  href={DEVELOPER_LINKEDIN}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 break-all font-medium text-blue-700 hover:underline underline-offset-2"
                >
                  <span>linkedin.com/in/nsengiyumva-bruce-abab3a386</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Ownership, Copyright, Technologies & Fictional Business Disclaimer */}
      <section className="exec-surface p-6" id="about-project">
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700"
            aria-hidden="true"
          >
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                About This Project &amp; Ownership
              </h2>
              <p className="mt-2 text-xs font-medium text-slate-800">
                © 2026 Nsengiyumva Bruce. All rights reserved.
              </p>
              <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-600">
                BRUCE RETAIL LTD Business Operations Dashboard is an independently developed demonstration project created for portfolio, educational and business reference purposes.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 border-t border-slate-100 pt-4 md:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold text-slate-900">Project Purpose</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Demonstrates practical business intelligence, financial statement analysis, automated operational alerting, inventory control, period-over-period comparisons, and executive reporting in a single responsive web application.
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-900">Technologies Used</h3>
                <p className="mt-1.5 font-mono text-xs leading-relaxed text-slate-600">
                  {TECHNOLOGIES.join(' · ')}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-900">
                  Important Business Disclaimer
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  BRUCE RETAIL LTD is a fictional reference business used solely to demonstrate how a retail company&apos;s operations can be managed through a digital dashboard. It does not represent a registered company, actual commercial transactions, real customers, or verified financial records. All sample figures are illustrative.
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-900">
                  Intellectual Property Protection
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Nsengiyumva Bruce is the creator and owner of the original dashboard design, code, and project materials, subject to applicable third-party open-source licences for external libraries, frameworks, and icons. Commercial redistribution or resale of this original project requires prior written permission from the developer.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Calculation Definitions */}
      <section className="exec-surface p-6">
        <h3 className="text-sm font-semibold text-slate-900">
          Financial &amp; Inventory Calculation Definitions
        </h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-semibold">Indicator</th>
                <th className="py-2 font-semibold">Formula</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {FORMULAS.map((row) => (
                <tr key={row.name}>
                  <td className="py-2.5 pr-4 font-medium whitespace-nowrap text-slate-900">
                    {row.name}
                  </td>
                  <td className="py-2.5 font-mono text-slate-600">{row.formula}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={confirmOpen}
        title="Reset Demonstration Data"
        message="This will clear all custom edits stored in this browser and restore the original sample dataset for BRUCE RETAIL LTD (36 sales, 18 expenses, 12 products)."
        confirmLabel="Reset Data"
        tone="warning"
        onConfirm={() => {
          onResetDemoData();
          setConfirmOpen(false);
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
