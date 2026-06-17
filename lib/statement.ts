import { getCatalogBrand, type CatalogBrand } from './brands';
import { parseCsv } from './csv';
import { advancePayment } from './format';
import type { Cycle } from './types';

export type Txn = { date: string; merchant: string; amount: number };

export type RecurringCandidate = {
  /** Raw merchant label from the statement (best example seen). */
  merchant: string;
  /** Matched catalog brand, if the merchant maps to a known service. */
  brand?: CatalogBrand;
  /** Display name — brand name when matched, else the merchant label. */
  name: string;
  /** Typical (median) charge, positive, in statement currency (assumed UAH). */
  amount: number;
  cycle: Cycle;
  count: number;
  lastDate: string;
  nextPayment: string;
  category: string;
};

const DATE_COLS = ['дата', 'date'];
const DESC_COLS = ['деталі', 'опис', 'призначення', 'контрагент', 'продавець', 'merchant', 'description'];
// Card-currency amount first (monobank), then any "amount" column.
const AMOUNT_COLS = ['сума в валюті картки', 'сума у валюті картки', 'сума', 'amount', 'сумма'];

function findCol(header: string[], keywords: string[]): number {
  const low = header.map((h) => h.trim().toLowerCase());
  for (const kw of keywords) {
    const i = low.findIndex((h) => h.includes(kw));
    if (i >= 0) return i;
  }
  return -1;
}

/** Parse a bank date cell (dd.mm.yyyy[ hh:mm] or yyyy-mm-dd) to ISO yyyy-mm-dd. */
export function toISO(raw: string): string | null {
  const s = raw.trim();
  let m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/(\d{2})[.\/](\d{2})[.\/](\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return null;
}

/** Parse a money cell: handles spaces/NBSP, comma decimals, unicode minus. */
export function parseAmount(raw: string): number {
  const cleaned = raw
    .replace(/ /g, '')
    .replace(/\s/g, '')
    .replace(/−/g, '-')
    .replace(/,/g, '.')
    .replace(/[^0-9.\-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

function normMerchant(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').replace(/[«»"'.,]/g, '').trim();
}

/** Convert raw CSV text into normalized transactions (best-effort column mapping). */
export function parseStatement(text: string): Txn[] {
  const rows = parseCsv(text);
  if (rows.length < 2) return [];
  const header = rows[0];
  const dateCol = findCol(header, DATE_COLS);
  const descCol = findCol(header, DESC_COLS);
  const amountCol = findCol(header, AMOUNT_COLS);
  if (dateCol < 0 || descCol < 0 || amountCol < 0) return [];

  const txns: Txn[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const date = toISO(r[dateCol] ?? '');
    const merchant = (r[descCol] ?? '').trim();
    const amount = parseAmount(r[amountCol] ?? '');
    if (date && merchant && Number.isFinite(amount)) txns.push({ date, merchant, amount });
  }
  return txns;
}

function median(nums: number[]): number {
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function classifyCycle(days: number): Cycle | null {
  if (days >= 5 && days <= 9) return 'weekly';
  if (days >= 26 && days <= 35) return 'monthly';
  if (days >= 350 && days <= 380) return 'yearly';
  return null;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

/**
 * Find recurring-payment candidates: same merchant, 2+ outflows of a similar
 * amount, spaced at a roughly weekly/monthly/yearly interval. Conservative —
 * surfaces candidates for the user to confirm, never auto-adds.
 */
export function findRecurring(txns: Txn[]): RecurringCandidate[] {
  const outflows = txns.filter((t) => t.amount < 0).map((t) => ({ ...t, amount: Math.abs(t.amount) }));

  const groups = new Map<string, typeof outflows>();
  for (const t of outflows) {
    const brand = getCatalogBrand(t.merchant);
    const key = brand ? `brand:${brand.name}` : normMerchant(t.merchant);
    const arr = groups.get(key) ?? [];
    arr.push(t);
    groups.set(key, arr);
  }

  const candidates: RecurringCandidate[] = [];
  for (const arr of groups.values()) {
    if (arr.length < 2) continue;
    const sorted = [...arr].sort((a, b) => a.date.localeCompare(b.date));

    const amounts = sorted.map((t) => t.amount);
    const med = median(amounts);
    if (med <= 0) continue;
    // amounts should be roughly stable (>=2 charges within 20% of median)
    const stable = amounts.filter((a) => Math.abs(a - med) / med <= 0.2).length;
    if (stable < 2) continue;

    const intervals: number[] = [];
    for (let i = 1; i < sorted.length; i++) intervals.push(daysBetween(sorted[i - 1].date, sorted[i].date));
    const cycle = classifyCycle(median(intervals));
    if (!cycle) continue;

    const last = sorted[sorted.length - 1];
    const brand = getCatalogBrand(last.merchant);
    candidates.push({
      merchant: last.merchant,
      brand,
      name: brand?.name ?? last.merchant,
      amount: Math.round(med * 100) / 100,
      cycle,
      count: sorted.length,
      lastDate: last.date,
      nextPayment: advancePayment(last.date, cycle),
      category: brand?.category ?? 'other',
    });
  }

  return candidates.sort((a, b) => b.amount - a.amount);
}
