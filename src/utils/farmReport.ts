import type { NCareStore } from '../types';
import { getTodayISO } from './storage';

function csvCell(val: string | number | undefined | null): string {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function computeFarmSummary(store: NCareStore, monthPrefixOverride?: string) {
  const today = getTodayISO();
  const monthPrefix = monthPrefixOverride || today.slice(0, 7);

  const totalBatches = store.batches.length;
  const totalAlive = store.batches.reduce((s, b) => s + b.aliveCount, 0);
  const totalDeaths = store.batches.reduce(
    (s, b) => s + Math.max(0, b.initialCount - b.aliveCount),
    0
  );

  const monthEggs = Object.entries(store.eggRecords)
    .filter(([date]) => date.startsWith(monthPrefix))
    .reduce((s, [, count]) => s + count, 0);

  const monthEntries = store.moneyEntries.filter((e) => e.date.startsWith(monthPrefix));
  const monthIncome = monthEntries
    .filter((e) => e.type === 'income')
    .reduce((s, e) => s + e.amount, 0);
  const monthExpense = monthEntries
    .filter((e) => e.type === 'expense')
    .reduce((s, e) => s + e.amount, 0);
  const monthProfit = monthIncome - monthExpense;
  const pendingUdhar = (store.udharRecords || []).reduce(
    (s, u) => s + Math.max(0, u.totalAmount - u.paidAmount),
    0
  );

  return {
    today,
    monthPrefix,
    totalBatches,
    totalAlive,
    totalDeaths,
    monthEggs,
    monthIncome,
    monthExpense,
    monthProfit,
    pendingUdhar,
  };
}

export function buildWhatsAppFarmReport(
  store: NCareStore,
  te: boolean,
  monthPrefixOverride?: string
): string {
  const s = computeFarmSummary(store, monthPrefixOverride);
  const farmer = store.farmerProfile?.name || (te ? 'రైతు' : 'Farmer');

  if (te) {
    return [
      `🐓 *KodiMitra ఫామ్ రిపోర్ట్*`,
      `📅 తేదీ: ${s.today} (${s.monthPrefix})`,
      `👤 రైతు: ${farmer}`,
      ``,
      `📊 *బ్యాచ్ & కోళ్ల వివరాలు:*`,
      `• మొత్తం బ్యాచ్‌లు: ${s.totalBatches}`,
      `• ప్రస్తుతం ఉన్న కోళ్లు: ${s.totalAlive}`,
      `• మొత్తం మరణాలు: ${s.totalDeaths}`,
      ``,
      `🥚 *ఈ నెల గుడ్లు:* ${s.monthEggs}`,
      ``,
      `💰 *ఈ నెల డబ్బు లెక్క:*`,
      `• ఆదాయం: ₹${s.monthIncome.toLocaleString('en-IN')}`,
      `• ఖర్చు: ₹${s.monthExpense.toLocaleString('en-IN')}`,
      `• ${s.monthProfit >= 0 ? 'లాభం' : 'నష్టం'}: ₹${Math.abs(s.monthProfit).toLocaleString('en-IN')}`,
      ...(s.pendingUdhar > 0
        ? [`• రావలసిన బాకీ: ₹${s.pendingUdhar.toLocaleString('en-IN')}`]
        : []),
      ...(store.feedStock
        ? [`• దాణా స్టాక్: ${store.feedStock.currentKg.toFixed(1)} kg (~${Math.floor(store.feedStock.currentKg / Math.max(0.5, store.feedStock.dailyUseKg))} రోజులు)`]
        : []),
      ``,
      `KodiMitra — కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు`,
    ].join('\n');
  }

  return [
    `🐓 *KodiMitra Monthly Report*`,
    `📅 Date: ${s.today} (${s.monthPrefix})`,
    `👤 Farmer: ${farmer}`,
    ``,
    `📊 *Flock Summary:*`,
    `• Total Batches: ${s.totalBatches}`,
    `• Alive Birds: ${s.totalAlive}`,
    `• Total Deaths: ${s.totalDeaths}`,
    ``,
    `🥚 *This Month Eggs:* ${s.monthEggs}`,
    ``,
    `💰 *This Month Finance:*`,
    `• Income: ₹${s.monthIncome.toLocaleString('en-IN')}`,
    `• Expense: ₹${s.monthExpense.toLocaleString('en-IN')}`,
    `• Net ${s.monthProfit >= 0 ? 'Profit' : 'Loss'}: ₹${Math.abs(s.monthProfit).toLocaleString('en-IN')}`,
    ...(s.pendingUdhar > 0
      ? [`• Pending Udhar Due: ₹${s.pendingUdhar.toLocaleString('en-IN')}`]
      : []),
    ...(store.feedStock
      ? [`• Feed Stock Left: ${store.feedStock.currentKg.toFixed(1)} kg (~${Math.floor(store.feedStock.currentKg / Math.max(0.5, store.feedStock.dailyUseKg))} days)`]
      : []),
    ``,
    `KodiMitra — Poultry, Goat & Sheep Farm Companion`,
  ].join('\n');
}

export function exportFarmExcelCsv(store: NCareStore) {
  const s = computeFarmSummary(store);
  const lines: string[] = [];

  lines.push(['KodiMitra - Poultry, Goat & Sheep Farm Companion Report', s.today].map(csvCell).join(','));
  lines.push('');

  // Section 1: Summary
  lines.push('SUMMARY');
  lines.push(['Metric', 'Value'].join(','));
  lines.push(['Farmer', store.farmerProfile?.name || 'Farmer'].map(csvCell).join(','));
  lines.push(['Total Batches', s.totalBatches].join(','));
  lines.push(['Alive Birds', s.totalAlive].join(','));
  lines.push(['Total Deaths', s.totalDeaths].join(','));
  lines.push(['This Month Eggs', s.monthEggs].join(','));
  lines.push(['This Month Income (INR)', s.monthIncome].join(','));
  lines.push(['This Month Expense (INR)', s.monthExpense].join(','));
  lines.push(['This Month Net Profit/Loss (INR)', s.monthProfit].join(','));
  lines.push('');

  // Section 2: Batches
  lines.push('BATCHES');
  lines.push(['Name', 'Breed', 'Start Date', 'Initial', 'Alive', 'Deaths', 'Vaccines Done'].join(','));
  store.batches.forEach((b) => {
    lines.push(
      [
        b.name,
        b.breed,
        b.startDate,
        b.initialCount,
        b.aliveCount,
        Math.max(0, b.initialCount - b.aliveCount),
        b.completedVaccines.length,
      ]
        .map(csvCell)
        .join(',')
    );
  });
  lines.push('');

  // Section 3: Money Entries
  lines.push('MONEY RECORDS');
  lines.push(['Date', 'Type', 'Category', 'Batch', 'Amount (INR)', 'Note'].join(','));
  [...store.moneyEntries]
    .sort((a, b) => b.date.localeCompare(a.date))
    .forEach((m) => {
      lines.push(
        [m.date, m.type, m.category, m.batchName || 'General', m.amount, m.note]
          .map(csvCell)
          .join(',')
      );
    });
  lines.push('');

  // Section 4: Daily Eggs
  lines.push('DAILY EGGS');
  lines.push(['Date', 'Egg Count'].join(','));
  Object.entries(store.eggRecords)
    .sort(([a], [b]) => b.localeCompare(a))
    .forEach(([date, count]) => {
      lines.push([date, count].map(csvCell).join(','));
    });

  if (store.udharRecords && store.udharRecords.length > 0) {
    lines.push('');
    lines.push('UDHAR / CREDIT DUE');
    lines.push(['Date', 'Due Date', 'Party Type', 'Name', 'Phone', 'Item', 'Total (INR)', 'Paid (INR)', 'Pending (INR)'].join(','));
    store.udharRecords.forEach((u) => {
      lines.push(
        [
          u.date,
          u.dueDate || '',
          u.partyType || 'customer',
          u.customerName,
          u.phone,
          u.itemNote,
          u.totalAmount,
          u.paidAmount,
          Math.max(0, u.totalAmount - u.paidAmount),
        ]
          .map(csvCell)
          .join(',')
      );
    });
  }

  // Add UTF-8 BOM so Excel renders Telugu text cleanly
  triggerDownload(
    `kodimitra-report-${s.today}.csv`,
    `\uFEFF${lines.join('\n')}`,
    'text/csv;charset=utf-8;'
  );
}

export function downloadFarmJsonBackup(store: NCareStore) {
  const today = getTodayISO();
  const payload = {
    app: 'KodiMitra - Poultry, Goat & Sheep Farm Companion',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: store,
  };
  triggerDownload(
    `kodimitra-backup-${today}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8;'
  );
}

export function parseFarmJsonBackup(rawText: string): NCareStore | null {
  try {
    const parsed = JSON.parse(rawText) as { data?: unknown } | Record<string, unknown>;
    const candidate = (
      parsed && typeof parsed === 'object' && 'data' in parsed && parsed.data
        ? parsed.data
        : parsed
    ) as Partial<NCareStore>;

    if (!candidate || typeof candidate !== 'object') return null;
    if (!Array.isArray(candidate.batches)) return null;
    if (!candidate.eggRecords || typeof candidate.eggRecords !== 'object') return null;
    if (!Array.isArray(candidate.moneyEntries)) return null;
    if (!candidate.settings || typeof candidate.settings !== 'object') return null;
    if (!candidate.dailyTasks || typeof candidate.dailyTasks !== 'object') return null;

    return {
      batches: candidate.batches,
      eggRecords: candidate.eggRecords,
      eggBreakdowns: candidate.eggBreakdowns || {},
      incubatorRecords: Array.isArray(candidate.incubatorRecords) ? candidate.incubatorRecords : [],
      eggBookings: Array.isArray(candidate.eggBookings) ? candidate.eggBookings : [],
      bookingWhatsAppNumber:
        typeof candidate.bookingWhatsAppNumber === 'string'
          ? candidate.bookingWhatsAppNumber
          : undefined,
      isPremium: Boolean(candidate.isPremium),
      shopOrders: Array.isArray(candidate.shopOrders) ? candidate.shopOrders : [],
      farmerProfile: candidate.farmerProfile,
      marketAds: Array.isArray(candidate.marketAds) ? candidate.marketAds : [],
      savedAdIds: Array.isArray(candidate.savedAdIds) ? candidate.savedAdIds : [],
      reportedAdIds: Array.isArray(candidate.reportedAdIds) ? candidate.reportedAdIds : [],
      udharRecords: Array.isArray(candidate.udharRecords) ? candidate.udharRecords : [],
      feedStock:
        candidate.feedStock && typeof candidate.feedStock === 'object'
          ? candidate.feedStock
          : undefined,
      equipmentItems: Array.isArray(candidate.equipmentItems) ? candidate.equipmentItems : [],
      biosecurityChecklist:
        candidate.biosecurityChecklist && typeof candidate.biosecurityChecklist === 'object'
          ? candidate.biosecurityChecklist
          : undefined,
      predatorLogs: Array.isArray(candidate.predatorLogs) ? candidate.predatorLogs : [],
      moneyEntries: candidate.moneyEntries,
      scanHistory: Array.isArray(candidate.scanHistory) ? candidate.scanHistory : [],
      dailyTasks: candidate.dailyTasks,
      settings: candidate.settings,
    };
  } catch {
    return null;
  }
}
