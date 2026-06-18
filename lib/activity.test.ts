import { buildActivity, hasRecentActivity, savedInWindow } from './activity';
import { toISODate } from './format';
import type { Cancellation, Subscription } from './types';

// Work in local midnights so they line up with parseISODate (which is local).
const NOW = new Date(2026, 5, 18).getTime();
const ago = (d: number) => toISODate(new Date(2026, 5, 18 - d));

function cancel(over: Partial<Cancellation> = {}): Cancellation {
  return { id: 'c1', name: 'Netflix', monthlySaved: 300, cancelledAt: ago(40), ...over };
}

describe('savedInWindow', () => {
  test('a cancellation older than the window counts one full month', () => {
    expect(savedInWindow([cancel({ cancelledAt: ago(40) })], 30, NOW)).toBeCloseTo(300, 5);
  });

  test('a cancellation inside the window is prorated by days elapsed', () => {
    // 15 days ago → half of a 30-day window → half the monthly saving.
    expect(savedInWindow([cancel({ cancelledAt: ago(15) })], 30, NOW)).toBeCloseTo(150, 5);
  });

  test('sums across cancellations', () => {
    const list = [cancel({ cancelledAt: ago(40), monthlySaved: 300 }), cancel({ id: 'c2', cancelledAt: ago(30), monthlySaved: 100 })];
    expect(savedInWindow(list, 30, NOW)).toBeCloseTo(400, 5);
  });

  test('empty and future-dated records contribute nothing', () => {
    expect(savedInWindow([], 30, NOW)).toBe(0);
    expect(savedInWindow([cancel({ cancelledAt: ago(-5) })], 30, NOW)).toBe(0);
  });
});

describe('buildActivity', () => {
  const subs: Subscription[] = [
    {
      id: 's1',
      name: 'Spotify',
      price: 120,
      cycle: 'monthly',
      nextPayment: ago(-2),
      category: 'music',
      addedAt: ago(50),
      priceHistory: [{ price: 100, changedAt: ago(20) }],
    },
  ];
  const cancellations = [cancel({ cancelledAt: ago(5) })];

  test('includes cancelled, added and price events, newest first', () => {
    const ev = buildActivity(subs, cancellations);
    expect(ev.map((e) => e.kind)).toEqual(['cancelled', 'price', 'added']);
  });

  test('price event resolves the new price from the current price', () => {
    const price = buildActivity(subs, cancellations).find((e) => e.kind === 'price');
    expect(price).toMatchObject({ from: 100, to: 120 });
  });
});

describe('hasRecentActivity', () => {
  test('true when a change is within the window, false otherwise', () => {
    const recent = [cancel({ cancelledAt: ago(5) })];
    const old = [cancel({ cancelledAt: ago(90) })];
    expect(hasRecentActivity([], recent, 30, NOW)).toBe(true);
    expect(hasRecentActivity([], old, 30, NOW)).toBe(false);
  });
});
