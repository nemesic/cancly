import { parseISODate } from './format';
import type { Currency } from './settings';
import type { Cancellation, Subscription } from './types';

const DAY = 86_400_000;

export type ActivityEvent =
  | { kind: 'cancelled'; id: string; name: string; date: string; monthlySaved: number }
  | { kind: 'price'; id: string; name: string; date: string; from: number; to: number; currency?: Currency }
  | { kind: 'added'; id: string; name: string; date: string };

/**
 * Honest avoided spend over the last `days`. Each cancellation contributes its
 * stored monthly saving, prorated for how long it has actually been cancelled
 * inside the window (capped at one month). Same "you'd have kept paying"
 * assumption the rest of the savings feature already uses — no invented numbers.
 * `monthlySaved` is stored in the base currency at cancel time, so no FX here.
 */
export function savedInWindow(cancellations: Cancellation[], days = 30, now: number = Date.now()): number {
  return cancellations.reduce((sum, c) => {
    const since = (now - parseISODate(c.cancelledAt).getTime()) / DAY;
    if (since < 0) return sum; // guard against future-dated records
    return sum + c.monthlySaved * Math.min(1, since / days);
  }, 0);
}

/**
 * A newest-first timeline of real, stored changes: cancellations, price changes
 * (from `priceHistory`), and additions (`addedAt`). Pure — no i18n, no native.
 */
export function buildActivity(subs: Subscription[], cancellations: Cancellation[], limit = 60): ActivityEvent[] {
  const events: ActivityEvent[] = [];

  for (const c of cancellations) {
    events.push({ kind: 'cancelled', id: c.id, name: c.name, date: c.cancelledAt, monthlySaved: c.monthlySaved });
  }

  for (const s of subs) {
    if (s.addedAt) events.push({ kind: 'added', id: s.id, name: s.name, date: s.addedAt });
    const ph = s.priceHistory ?? [];
    // Each entry stores the OLD price at changedAt; the "new" price is the next
    // entry's old price, or the current price for the latest change.
    ph.forEach((h, i) => {
      events.push({
        kind: 'price',
        id: s.id,
        name: s.name,
        date: h.changedAt,
        from: h.price,
        to: ph[i + 1]?.price ?? s.price,
        currency: s.currency,
      });
    });
  }

  return events
    .sort((a, b) => parseISODate(b.date).getTime() - parseISODate(a.date).getTime())
    .slice(0, limit);
}

/** Whether any tracked change happened within the last `days` (for the header dot). */
export function hasRecentActivity(
  subs: Subscription[],
  cancellations: Cancellation[],
  days = 30,
  now: number = Date.now()
): boolean {
  return buildActivity(subs, cancellations).some((e) => {
    const since = (now - parseISODate(e.date).getTime()) / DAY;
    return since >= -1 && since <= days;
  });
}
