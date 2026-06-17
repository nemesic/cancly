import { chargeDaysInMonth, daysUntil, splitShare, toMonthly } from './format';
import { convert, fxTrend } from './rates';
import type { Currency } from './settings';
import type { Subscription } from './types';

export type Insight =
  | { kind: 'trialEnds'; sub: Subscription; days: number }
  | { kind: 'priceUp'; sub: Subscription; from: number; to: number }
  | { kind: 'fx'; sub: Subscription; currency: Currency; pct: number; days: number }
  | { kind: 'unused'; sub: Subscription; monthly: number }
  | { kind: 'stale'; sub: Subscription; days: number }
  | { kind: 'spikeAhead'; month: number; total: number }
  | { kind: 'categoryHeavy'; categoryId: string; count: number; monthly: number };

const FX_THRESHOLD = 0.05;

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
