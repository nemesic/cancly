import { isShareable } from './brands';
import { chargeDaysInMonth, daysUntil, splitShare, startOfDay, toISODate, toMonthly } from './format';
import { convert, fxTrend } from './rates';
import type { Currency } from './settings';
import type { Subscription } from './types';

export type Insight =
  | { kind: 'trialEnds'; sub: Subscription; days: number }
  | { kind: 'priceUp'; sub: Subscription; from: number; to: number }
  | { kind: 'fx'; sub: Subscription; currency: Currency; pct: number; days: number }
  | { kind: 'clusterAhead'; date: string; count: number; total: number }
  | { kind: 'shareable'; sub: Subscription }
  | { kind: 'unused'; sub: Subscription; monthly: number }
  | { kind: 'stale'; sub: Subscription; days: number }
  | { kind: 'spikeAhead'; month: number; total: number }
  | { kind: 'categoryHeavy'; categoryId: string; count: number; monthly: number };

const CLUSTER_MIN = 3;
const CLUSTER_HORIZON = 62;

/** A near-future day where several charges land together — a budgeting "surprise". */
function findClusterAhead(subs: Subscription[], base: Currency): Insight | null {
  const today = startOfDay(new Date());
  const todayMs = today.getTime();
  const byDate = new Map<string, { count: number; total: number }>();

  for (let mo = 0; mo <= 2; mo++) {
    const d = new Date(today.getFullYear(), today.getMonth() + mo, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    for (const s of subs) {
      for (const day of chargeDaysInMonth(s, y, m)) {
        const diff = (new Date(y, m, day).getTime() - todayMs) / DAY;
        if (diff <= 0 || diff > CLUSTER_HORIZON) continue;
        const key = toISODate(new Date(y, m, day));
        const entry = byDate.get(key) ?? { count: 0, total: 0 };
        entry.count += 1;
        entry.total += convert(splitShare(s.price, s.splitWith), s.currency ?? base, base);
        byDate.set(key, entry);
      }
    }
  }

  let best: Extract<Insight, { kind: 'clusterAhead' }> | null = null;
  for (const [date, v] of byDate) {
    if (v.count < CLUSTER_MIN) continue;
    if (!best || v.total > best.total || (v.total === best.total && date < best.date)) {
      best = { kind: 'clusterAhead', date, count: v.count, total: v.total };
    }
  }
  return best;
}

const FX_THRESHOLD = 0.05;
const NUDGE_DAYS = 30;

/**
 * The single subscription most worth a "still using this?" check: not already
 * flagged unused, not a trial, with no recent use, and old enough that we aren't
 * nagging about a fresh add. Returns the stalest candidate, or null. On-device,
 * no permissions — a lightweight stand-in for OS usage tracking.
 */
export function getReviewNudge(subs: Subscription[]): Subscription | null {
  const now = Date.now();
  const daysSince = (iso?: string) => (iso ? (now - new Date(iso).getTime()) / DAY : Infinity);

  const candidates = subs.filter(
    (s) => !s.unused && !s.isTrial && daysSince(s.lastUsed) >= NUDGE_DAYS && daysSince(s.addedAt) >= NUDGE_DAYS
  );
  if (candidates.length === 0) return null;

  // stalest first: oldest lastUsed, falling back to oldest addedAt
  return candidates.sort((a, b) =>
    (a.lastUsed ?? a.addedAt ?? '').localeCompare(b.lastUsed ?? b.addedAt ?? '')
  )[0];
}

const DAY = 86_400_000;

export function getTopInsight(subs: Subscription[], base: Currency): Insight | null {
  if (subs.length === 0) return null;

  const inBase = (s: Subscription, amount: number) =>
    convert(splitShare(amount, s.splitWith), s.currency ?? base, base);

  const trial = subs
    .filter((s) => s.isTrial && daysUntil(s.nextPayment) >= 0 && daysUntil(s.nextPayment) <= 7)
    .sort((a, b) => daysUntil(a.nextPayment) - daysUntil(b.nextPayment))[0];
  if (trial) return { kind: 'trialEnds', sub: trial, days: daysUntil(trial.nextPayment) };

  for (const s of subs) {
    const last = s.priceHistory?.[s.priceHistory.length - 1];
    if (!last) continue;
    const ageDays = (Date.now() - new Date(last.changedAt).getTime()) / DAY;
    if (ageDays <= 60 && s.price > last.price) {
      return { kind: 'priceUp', sub: s, from: last.price, to: s.price };
    }
  }

  // FX insight: a foreign-currency sub costs more in the base currency because
  // the exchange rate moved — not because the service raised its price. Only
  // fires when the native price was stable across the rate-change window.
  for (const s of subs) {
    if (!s.currency || s.currency === base) continue;
    const trend = fxTrend(s.currency, base);
    if (!trend || trend.pct < FX_THRESHOLD) continue;
    const last = s.priceHistory?.[s.priceHistory.length - 1];
    const repriced = last && (Date.now() - new Date(last.changedAt).getTime()) / DAY <= trend.days;
    if (repriced) continue;
    return { kind: 'fx', sub: s, currency: s.currency, pct: trend.pct, days: trend.days };
  }

  // Surprise forecast: a near-future day where several charges land together.
  const cluster = findClusterAhead(subs, base);
  if (cluster) return cluster;

  const unused = subs
    .filter((s) => s.unused)
    .sort((a, b) => inBase(b, toMonthly(b.price, b.cycle)) - inBase(a, toMonthly(a.price, a.cycle)))[0];
  if (unused) return { kind: 'unused', sub: unused, monthly: inBase(unused, toMonthly(unused.price, unused.cycle)) };

  const stale = subs
    .filter((s) => !s.unused && s.lastUsed && (Date.now() - new Date(s.lastUsed).getTime()) / DAY >= 30)
    .sort((a, b) => new Date(a.lastUsed!).getTime() - new Date(b.lastUsed!).getTime())[0];
  if (stale) {
    return { kind: 'stale', sub: stale, days: Math.floor((Date.now() - new Date(stale.lastUsed!).getTime()) / DAY) };
  }

  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const nextTotal = subs.reduce(
    (sum, s) => sum + inBase(s, chargeDaysInMonth(s, next.getFullYear(), next.getMonth()).length * s.price),
    0
  );
  const usual = subs.reduce((sum, s) => sum + inBase(s, toMonthly(s.price, s.cycle)), 0);
  if (usual > 0 && nextTotal > usual * 1.3) {
    return { kind: 'spikeAhead', month: next.getMonth(), total: nextTotal };
  }

  // Solo subscription of a service that usually has a family/shared plan.
  const splittable = subs.find((s) => (!s.splitWith || s.splitWith <= 1) && isShareable(s.name));
  if (splittable) return { kind: 'shareable', sub: splittable };

  const byCat = new Map<string, { count: number; monthly: number }>();
  for (const s of subs) {
    const entry = byCat.get(s.category) ?? { count: 0, monthly: 0 };
    entry.count += 1;
    entry.monthly += inBase(s, toMonthly(s.price, s.cycle));
    byCat.set(s.category, entry);
  }
  const heavy = [...byCat.entries()]
    .filter(([, v]) => v.count >= 3)
    .sort((a, b) => b[1].monthly - a[1].monthly)[0];
  if (heavy) return { kind: 'categoryHeavy', categoryId: heavy[0], count: heavy[1].count, monthly: heavy[1].monthly };

  return null;
}
