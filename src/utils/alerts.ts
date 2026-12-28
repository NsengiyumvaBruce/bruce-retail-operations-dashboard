import type {
  BusinessAlert,
  DerivedInventoryItem,
  ExpenseRecord,
  SaleTransaction,
} from '../types';
import {
  formatDateShort,
  formatNumber,
  formatRWF,
  getUniqueMonths,
} from './calculations';

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return monthKey;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Automatically detects actionable operational alerts from current dashboard records:
 * low/out-of-stock inventory, unusual expenses, declining sales, and pending orders.
 */
export function generateBusinessAlerts(
  allSales: SaleTransaction[],
  allExpenses: ExpenseRecord[],
  inventory: DerivedInventoryItem[],
): BusinessAlert[] {
  const alerts: BusinessAlert[] = [];

  // 1. Low / Out-of-stock / Negative Inventory Alerts
  const negativeItems = inventory.filter((i) => i.isNegativeStock);
  if (negativeItems.length > 0) {
    alerts.push({
      id: 'alert-inv-negative',
      category: 'inventory',
      severity: 'critical',
      title: `${negativeItems.length} ${negativeItems.length === 1 ? 'product has' : 'products have'} negative stock`,
      detail: `Recorded sales exceed available stock for: ${negativeItems
        .map((i) => `${i.name} (${i.currentStock})`)
        .join(', ')}.`,
      metricLabel: 'Negative SKUs',
      metricValue: formatNumber(negativeItems.length),
      recommendation:
        'Reconcile physical stock counts and log any unrecorded deliveries in Inventory immediately.',
      targetView: 'inventory',
      actionLabel: 'Fix in Inventory',
    });
  }

  const outItems = inventory.filter(
    (i) => i.stockStatus === 'OUT OF STOCK' && !i.isNegativeStock,
  );
  if (outItems.length > 0) {
    alerts.push({
      id: 'alert-inv-out',
      category: 'inventory',
      severity: 'critical',
      title: `${outItems.length} ${outItems.length === 1 ? 'product is' : 'products are'} out of stock`,
      detail: `Zero sellable units remaining for: ${outItems.map((i) => i.name).join(', ')}.`,
      metricLabel: 'Depleted SKUs',
      metricValue: formatNumber(outItems.length),
      recommendation:
        'Place a priority replenishment order right away to avoid missed revenue on active items.',
      targetView: 'inventory',
      actionLabel: 'Restock Now',
    });
  }

  const lowItems = inventory
    .filter((i) => i.stockStatus === 'LOW STOCK')
    .sort((a, b) => a.currentStock - b.currentStock);
  if (lowItems.length > 0) {
    alerts.push({
      id: 'alert-inv-low',
      category: 'inventory',
      severity: 'warning',
      title: `${lowItems.length} ${lowItems.length === 1 ? 'product is' : 'products are'} running low`,
      detail: `At or below reorder threshold: ${lowItems
        .slice(0, 4)
        .map((i) => `${i.name} (${i.currentStock}/${i.reorderLevel})`)
        .join(', ')}${lowItems.length > 4 ? ` +${lowItems.length - 4} more` : ''}.`,
      metricLabel: 'Low stock SKUs',
      metricValue: formatNumber(lowItems.length),
      recommendation:
        'Batch supplier purchase orders across these items to cut delivery costs and avoid stockouts.',
      targetView: 'inventory',
      actionLabel: 'Review Stock',
    });
  }

  // 2. Pending Orders Alert
  const pendingOrders = allSales
    .filter((s) => s.status === 'Pending')
    .sort((a, b) => a.date.localeCompare(b.date));
  if (pendingOrders.length > 0) {
    const pendingValue = pendingOrders.reduce(
      (sum, s) => sum + s.quantity * s.unitSellingPrice,
      0,
    );
    const oldest = pendingOrders[0];
    alerts.push({
      id: 'alert-orders-pending',
      category: 'order',
      severity: pendingOrders.length >= 3 ? 'warning' : 'info',
      title: `${pendingOrders.length} pending ${pendingOrders.length === 1 ? 'order awaits' : 'orders await'} fulfillment`,
      detail: `Oldest pending order: ${oldest.orderId} (${formatDateShort(oldest.date)}). Potential revenue not yet counted in totals.`,
      metricLabel: 'Pending value',
      metricValue: formatRWF(pendingValue),
      recommendation:
        'Confirm payment and delivery status, then mark orders Completed to recognize revenue and deduct stock.',
      targetView: 'orders',
      actionLabel: 'Manage Orders',
    });
  }

  // 3. Unusual Expenses Detection
  if (allExpenses.length >= 2) {
    const byCategory = new Map<string, ExpenseRecord[]>();
    for (const exp of allExpenses) {
      const list = byCategory.get(exp.category) ?? [];
      list.push(exp);
      byCategory.set(exp.category, list);
    }

    const totalExp = allExpenses.reduce((sum, e) => sum + e.amount, 0);
    const unusual: { exp: ExpenseRecord; reason: string; ratio: number }[] = [];

    for (const exp of allExpenses) {
      const peers = (byCategory.get(exp.category) ?? []).filter((p) => p.id !== exp.id);
      if (peers.length >= 1) {
        const peerAvg = peers.reduce((sum, p) => sum + p.amount, 0) / peers.length;
        if (peerAvg > 0 && exp.amount >= peerAvg * 1.8) {
          unusual.push({
            exp,
            ratio: exp.amount / peerAvg,
            reason: `${(exp.amount / peerAvg).toFixed(1)}× typical ${exp.category.toLowerCase()} entry (avg ${formatRWF(peerAvg)})`,
          });
          continue;
        }
      }
      if (allExpenses.length >= 6 && totalExp > 0 && exp.amount / totalExp >= 0.25) {
        const share = (exp.amount / totalExp) * 100;
        unusual.push({
          exp,
          ratio: exp.amount / totalExp,
          reason: `${share.toFixed(1)}% of all recorded operating expenses`,
        });
      }
    }

    unusual.sort((a, b) => b.exp.amount - a.exp.amount);
    if (unusual.length > 0) {
      const top = unusual[0];
      alerts.push({
        id: 'alert-exp-unusual',
        category: 'expense',
        severity: 'warning',
        title: `Unusual expense detected in ${top.exp.category}`,
        detail: `"${top.exp.description}" on ${formatDateShort(top.exp.date)} is ${top.reason}.${
          unusual.length > 1 ? ` (${unusual.length - 1} other notable ${unusual.length === 2 ? 'item' : 'items'} flagged.)` : ''
        }`,
        metricLabel: 'Amount',
        metricValue: formatRWF(top.exp.amount),
        recommendation:
          'Verify the invoice and confirm whether this was a one-time seasonal spend or a recurring cost shift.',
        targetView: 'expenses',
        actionLabel: 'Inspect Expenses',
      });
    }
  }

  // Month-over-month expense spike & declining sales detection
  const months = getUniqueMonths(allSales, allExpenses);
  if (months.length >= 2) {
    const latestMonth = months[months.length - 1];
    const prevMonth = months[months.length - 2];
    const latestLabel = formatMonthLabel(latestMonth);
    const prevLabel = formatMonthLabel(prevMonth);

    // Total monthly revenue comparison
    const prevRev = allSales
      .filter((s) => s.status === 'Completed' && s.date.startsWith(prevMonth))
      .reduce((sum, s) => sum + s.quantity * s.unitSellingPrice, 0);
    const curRev = allSales
      .filter((s) => s.status === 'Completed' && s.date.startsWith(latestMonth))
      .reduce((sum, s) => sum + s.quantity * s.unitSellingPrice, 0);

    if (prevRev > 0 && curRev < prevRev) {
      const dropPct = ((curRev - prevRev) / prevRev) * 100;
      alerts.push({
        id: 'alert-sales-rev-drop',
        category: 'sales',
        severity: dropPct <= -15 ? 'critical' : 'warning',
        title: `Monthly revenue declined in ${latestLabel}`,
        detail: `Revenue moved from ${formatRWF(prevRev)} in ${prevLabel} to ${formatRWF(curRev)} in ${latestLabel}.`,
        metricLabel: 'Revenue change',
        metricValue: `${dropPct.toFixed(1)}%`,
        recommendation:
          'Review product-level declines, stock availability, and recent marketing spend to identify the root cause.',
        targetView: 'sales',
        actionLabel: 'Review Sales',
      });
    }

    // Product-level unit volume drops (>= 20% decline)
    const prevUnits = new Map<string, number>();
    const curUnits = new Map<string, number>();
    const names = new Map<string, string>();
    for (const s of allSales) {
      if (s.status !== 'Completed') continue;
      if (s.date.startsWith(prevMonth)) {
        prevUnits.set(s.productId, (prevUnits.get(s.productId) ?? 0) + s.quantity);
        names.set(s.productId, s.productName);
      } else if (s.date.startsWith(latestMonth)) {
        curUnits.set(s.productId, (curUnits.get(s.productId) ?? 0) + s.quantity);
        names.set(s.productId, s.productName);
      }
    }

    const declines: { name: string; prev: number; cur: number; pct: number }[] = [];
    for (const [pid, pQty] of prevUnits.entries()) {
      const cQty = curUnits.get(pid) ?? 0;
      if (pQty > 0 && cQty < pQty) {
        const pct = ((cQty - pQty) / pQty) * 100;
        if (pct <= -20) {
          declines.push({ name: names.get(pid) ?? pid, prev: pQty, cur: cQty, pct });
        }
      }
    }
    declines.sort((a, b) => a.pct - b.pct);

    if (declines.length > 0) {
      const top = declines.slice(0, 3);
      alerts.push({
        id: 'alert-sales-declining-skus',
        category: 'sales',
        severity: 'warning',
        title: `${declines.length} ${declines.length === 1 ? 'product shows' : 'products show'} declining sales`,
        detail: `${latestLabel} vs ${prevLabel}: ${top
          .map((d) => `${d.name} (${d.prev}→${d.cur} units, ${d.pct.toFixed(0)}%)`)
          .join('; ')}.`,
        metricLabel: 'Steepest drop',
        metricValue: `${declines[0].pct.toFixed(1)}%`,
        recommendation:
          'Check if these items hit low stock, face price competition, or require targeted promotions.',
        targetView: 'products',
        actionLabel: 'Check Products',
      });
    }
  }

  // Sort critical first, then warning, then info
  const order = { critical: 0, warning: 1, info: 2 };
  alerts.sort((a, b) => order[a.severity] - order[b.severity]);
  return alerts;
}
