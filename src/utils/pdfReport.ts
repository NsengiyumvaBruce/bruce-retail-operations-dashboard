import Chart, { type ChartConfiguration, type ChartType } from 'chart.js/auto';
import { jsPDF } from 'jspdf';
import type {
  BusinessAlert,
  DateBounds,
  DerivedInventoryItem,
  ExpenseRecord,
  FinancialSummary,
  SaleTransaction,
} from '../types';
import {
  formatCompactRWF,
  formatMarginPercent,
  formatNumber,
  formatRWF,
  generateCategorySalesBreakdown,
  generateExpenseCategoryBreakdown,
  generateWeeklyOrMonthlySeries,
} from './calculations';

async function renderOffscreenChart<T extends ChartType>(
  config: ChartConfiguration<T>,
  width = 760,
  height = 320,
): Promise<string | null> {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // White background so PNG looks crisp in PDF regardless of active UI theme
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    const chart = new Chart(ctx, {
      ...(config as ChartConfiguration),
      options: {
        ...((config as ChartConfiguration).options ?? {}),
        responsive: false,
        animation: false,
      },
      plugins: [
        {
          id: 'pdfWhiteBg',
          beforeDraw(instance) {
            const c = instance.ctx;
            c.save();
            c.fillStyle = '#ffffff';
            c.fillRect(0, 0, instance.width, instance.height);
            c.restore();
          },
        },
      ],
    });

    chart.draw();
    const dataUrl = canvas.toDataURL('image/png', 1.0);
    chart.destroy();
    return dataUrl;
  } catch {
    return null;
  }
}

export interface PdfReportPayload {
  bounds: DateBounds;
  summary: FinancialSummary;
  filteredSales: SaleTransaction[];
  filteredExpenses: ExpenseRecord[];
  inventory: DerivedInventoryItem[];
  alerts: BusinessAlert[];
}

export async function exportExecutivePdfReport(
  payload: PdfReportPayload,
): Promise<string> {
  const { bounds, summary, filteredSales, filteredExpenses, inventory, alerts } = payload;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = margin + 4;
    }
  };

  // Top navy executive banner
  doc.setFillColor(12, 25, 44);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('BRUCE RETAIL LTD', margin, 11.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text('Business Operations & Financial Management Report', margin, 17.5);
  doc.setFontSize(7.5);
  doc.text('DEMONSTRATION DATA (Fictional Reference Business)', margin, 23);

  doc.setTextColor(241, 245, 249);
  doc.setFontSize(8.5);
  doc.text(`Period: ${bounds.label}`, pageWidth - margin, 11.5, { align: 'right' });
  doc.text(`Currency: Rwandan Francs (RWF)`, pageWidth - margin, 17, { align: 'right' });
  doc.text(
    `Generated: ${new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })}`,
    pageWidth - margin,
    22.5,
    { align: 'right' },
  );

  y = 35;

  // Section 1: KPI Summary Grid
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Executive Summary', margin, y);
  y += 3.5;

  const restockCount = inventory.filter((i) => i.stockStatus !== 'IN STOCK').length;
  const kpis = [
    { label: 'Total Revenue', value: formatRWF(summary.totalRevenue), accent: [15, 23, 42] as const },
    { label: 'Gross Profit', value: formatRWF(summary.grossProfit), accent: [21, 128, 61] as const },
    { label: 'Operating Expenses', value: formatRWF(summary.operatingExpenses), accent: [234, 88, 12] as const },
    { label: 'Net Operating Profit', value: formatRWF(summary.netOperatingProfit), accent: summary.netOperatingProfit >= 0 ? ([21, 128, 61] as const) : ([185, 28, 28] as const) },
    { label: 'Gross Margin', value: formatMarginPercent(summary.grossProfitMargin), accent: [15, 23, 42] as const },
    { label: 'Net Margin', value: formatMarginPercent(summary.netProfitMargin), accent: [15, 23, 42] as const },
    { label: 'Completed Orders', value: `${formatNumber(summary.totalOrders)} (${formatNumber(summary.unitsSold)} units)`, accent: [15, 23, 42] as const },
    { label: 'Restock Alerts', value: `${formatNumber(restockCount)} SKU${restockCount === 1 ? '' : 's'}`, accent: restockCount > 0 ? ([185, 28, 28] as const) : ([21, 128, 61] as const) },
  ];

  const colW = (contentWidth - 6) / 4;
  const boxH = 14.5;
  kpis.forEach((kpi, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const bx = margin + col * (colW + 2);
    const by = y + row * (boxH + 2.5);
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(bx, by, colW, boxH, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, bx + 2.8, by + 5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(kpi.accent[0], kpi.accent[1], kpi.accent[2]);
    doc.text(kpi.value, bx + 2.8, by + 11);
  });

  y += boxH * 2 + 10;

  // Section 2: Embedded Charts
  const series = generateWeeklyOrMonthlySeries(filteredSales, filteredExpenses);
  const categoryBreakdown = generateCategorySalesBreakdown(filteredSales);

  if (series.length > 0 || categoryBreakdown.length > 0) {
    ensureSpace(64);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Performance Charts', margin, y);
    y += 3;

    const halfW = (contentWidth - 4) / 2;
    const chartH = 50;

    if (series.length > 0) {
      const barImg = await renderOffscreenChart(
        {
          type: 'bar',
          data: {
            labels: series.map((s) => s.label),
            datasets: [
              { label: 'Revenue', data: series.map((s) => s.revenue), backgroundColor: '#0c192c', borderRadius: 3 },
              { label: 'Expenses', data: series.map((s) => s.expenses), backgroundColor: '#ea580c', borderRadius: 3 },
              { label: 'Net Profit', data: series.map((s) => s.netProfit), backgroundColor: '#15803d', borderRadius: 3 },
            ],
          },
          options: {
            plugins: {
              title: { display: true, text: 'Revenue, Expenses & Net Profit', color: '#0f172a', font: { size: 15, weight: 'bold' } },
              legend: { position: 'bottom', labels: { color: '#334155', font: { size: 11 } } },
            },
            scales: {
              x: { ticks: { color: '#475569', font: { size: 11 } }, grid: { display: false } },
              y: {
                beginAtZero: true,
                ticks: { color: '#475569', font: { size: 11 }, callback: (v) => formatCompactRWF(Number(v)) },
                grid: { color: '#e2e8f0' },
              },
            },
          },
        },
        620,
        360,
      );
      if (barImg) {
        doc.setDrawColor(226, 232, 240);
        doc.rect(margin, y, halfW, chartH, 'S');
        doc.addImage(barImg, 'PNG', margin + 1, y + 1, halfW - 2, chartH - 2);
      }
    }

    if (categoryBreakdown.length > 0) {
      const donutImg = await renderOffscreenChart(
        {
          type: 'doughnut',
          data: {
            labels: categoryBreakdown.map((c) => c.label),
            datasets: [
              {
                data: categoryBreakdown.map((c) => c.value),
                backgroundColor: ['#0c192c', '#1d4ed8', '#15803d', '#ea580c', '#64748b'],
                borderColor: '#ffffff',
                borderWidth: 2,
              },
            ],
          },
          options: {
            cutout: '58%',
            plugins: {
              title: { display: true, text: 'Sales by Category (RWF)', color: '#0f172a', font: { size: 15, weight: 'bold' } },
              legend: { position: 'bottom', labels: { color: '#334155', font: { size: 11 } } },
            },
          },
        },
        620,
        360,
      );
      if (donutImg) {
        doc.setDrawColor(226, 232, 240);
        doc.rect(margin + halfW + 4, y, halfW, chartH, 'S');
        doc.addImage(donutImg, 'PNG', margin + halfW + 5, y + 1, halfW - 2, chartH - 2);
      }
    }

    y += chartH + 8;
  }

  // Section 3: Income Statement Table
  const expCategories = generateExpenseCategoryBreakdown(filteredExpenses);
  ensureSpace(40);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`Income Statement (${bounds.label})`, margin, y);
  y += 3;

  const pct = (val: number) =>
    summary.totalRevenue > 0 ? `${((val / summary.totalRevenue) * 100).toFixed(1)}%` : '0.0%';

  const drawRow = (
    label: string,
    amount: string,
    share: string,
    opts?: { header?: boolean; bold?: boolean; indent?: boolean; fill?: [number, number, number] },
  ) => {
    ensureSpace(6.8);
    if (opts?.fill) {
      doc.setFillColor(opts.fill[0], opts.fill[1], opts.fill[2]);
      doc.rect(margin, y, contentWidth, 6.2, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 6.2, margin + contentWidth, y + 6.2);
    doc.setFont('helvetica', opts?.header || opts?.bold ? 'bold' : 'normal');
    doc.setFontSize(8);
    doc.setTextColor(opts?.header ? 51 : 15, opts?.header ? 65 : 23, opts?.header ? 85 : 42);
    doc.text(label, margin + (opts?.indent ? 6 : 2.5), y + 4.3);
    doc.text(amount, margin + contentWidth - 28, y + 4.3, { align: 'right' });
    doc.text(share, margin + contentWidth - 2.5, y + 4.3, { align: 'right' });
    y += 6.2;
  };

  drawRow('Line Item', 'Amount (RWF)', '% of Rev', { header: true, fill: [241, 245, 249] });
  drawRow('Total Completed Revenue', formatRWF(summary.totalRevenue), summary.totalRevenue > 0 ? '100.0%' : '0.0%');
  drawRow('Less: Cost of Goods Sold (COGS)', `(${formatRWF(summary.costOfGoodsSold)})`, pct(summary.costOfGoodsSold), { indent: true });
  drawRow('Gross Profit', formatRWF(summary.grossProfit), formatMarginPercent(summary.grossProfitMargin), { bold: true, fill: [248, 250, 252] });
  expCategories.forEach((c) => {
    drawRow(c.label, `(${formatRWF(c.value)})`, pct(c.value), { indent: true });
  });
  drawRow('Total Operating Expenses', `(${formatRWF(summary.operatingExpenses)})`, pct(summary.operatingExpenses), { bold: true });
  drawRow('Net Operating Profit', formatRWF(summary.netOperatingProfit), formatMarginPercent(summary.netProfitMargin), { bold: true, fill: [226, 232, 240] });

  y += 7;

  // Section 4: Business Alerts & Recommendations
  if (alerts.length > 0) {
    ensureSpace(16);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Automated Business Alerts & Recommendations', margin, y);
    y += 4;

    for (const alert of alerts.slice(0, 6)) {
      const wrappedRec = doc.splitTextToSize(`Recommendation: ${alert.recommendation}`, contentWidth - 8);
      const blockH = 7 + wrappedRec.length * 3.6 + 2;
      ensureSpace(blockH);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      if (alert.severity === 'critical') doc.setTextColor(185, 28, 28);
      else if (alert.severity === 'warning') doc.setTextColor(194, 65, 12);
      else doc.setTextColor(29, 78, 216);
      doc.text(`[${alert.severity.toUpperCase()}] ${alert.title}`, margin + 2, y + 3.5);
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.text(alert.metricValue, margin + contentWidth - 2, y + 3.5, { align: 'right' });
      doc.text(wrappedRec, margin + 4, y + 7.5);
      y += blockH;
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, y - 1, margin + contentWidth, y - 1);
    }
    y += 4;
  }

  // Section 5: Restocking Priority List
  const restockItems = inventory
    .filter((i) => i.stockStatus !== 'IN STOCK')
    .sort((a, b) => a.currentStock - b.currentStock);

  if (restockItems.length > 0) {
    ensureSpace(18);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Restocking Priority List', margin, y);
    y += 3;

    drawRow('Product / SKU', 'Stock / Reorder', 'Status', { header: true, fill: [241, 245, 249] });
    for (const item of restockItems) {
      drawRow(
        `${item.name} (${item.sku})`,
        `${item.currentStock} / ${item.reorderLevel}`,
        item.stockStatus,
      );
    }
  }

  // Page footers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(
      '© 2026 Nsengiyumva Bruce. All rights reserved. Fictional demonstration data.',
      margin,
      pageHeight - 6.8,
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 6.8, {
      align: 'right',
    });
  }

  const filename = `bruce-retail-report-${bounds.preset}.pdf`;
  doc.save(filename);
  return filename;
}
