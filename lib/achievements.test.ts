import { earnedCount, getBadges, getLevel } from './achievements';
import type { Cancellation, Subscription } from './types';

function sub(over: Partial<Subscription> = {}): Subscription {
  return { id: Math.random().toString(36).slice(2), name: 'X', price: 100, cycle: 'monthly', nextPayment: '2026-07-01', category: 'other', ...over };
}
function cancel(id: string): Cancellation {
  return { id, name: 'X', monthlySaved: 50, cancelledAt: '2026-06-01' };
}

describe('getLevel (identity usd→base)', () => {
  test('tiers step at 25 / 100 / 300 / 1000', () => {
    expect(getLevel(0).tier).toBe('none');
    expect(getLevel(25).tier).toBe('bronze');
    expect(getLevel(99).tier).toBe('bronze');
    expect(getLevel(100).tier).toBe('silver');
    expect(getLevel(300).tier).toBe('gold');
    expect(getLevel(5000).tier).toBe('legend');
  });

  test('ratio is 0..1 and full at legend', () => {
    const mid = getLevel(50); // between bronze(25) and silver(100): (50-25)/(100-25)=1/3
    expect(mid.ratio).toBeCloseTo(1 / 3, 5);
    expect(mid.nextThreshold).toBe(100);
    const legend = getLevel(2000);
    expect(legend.ratio).toBe(1);
    expect(legend.nextThreshold).toBeUndefined();
  });

  test('honours a usd→base converter', () => {
    const x = (usd: number) => usd * 40; // e.g. UAH
    expect(getLevel(40 * 24, x).tier).toBe('none');
    expect(getLevel(40 * 25, x).tier).toBe('bronze');
  });
});

describe('getBadges', () => {
  test('minimalist for 1..3 active subs, not for more', () => {
    expect(getBadges([sub(), sub()], [], 0).find((b) => b.id === 'minimalist')!.earned).toBe(true);
    expect(getBadges([sub(), sub(), sub(), sub()], [], 0).find((b) => b.id === 'minimalist')!.earned).toBe(false);
  });

  test('cinephile when video is top category with ≥2', () => {
    const subs = [sub({ category: 'video' }), sub({ category: 'video' }), sub({ category: 'music' })];
    expect(getBadges(subs, [], 0).find((b) => b.id === 'cinephile')!.earned).toBe(true);
  });

  test('saver / cleaner / splitter / trialHunter', () => {
    const subs = [sub({ splitWith: 2 }), sub({ isTrial: true })];
    const cancels = [cancel('a'), cancel('b'), cancel('c')];
    const badges = getBadges(subs, cancels, 150);
    const earned = new Set(badges.filter((b) => b.earned).map((b) => b.id));
    expect(earned.has('saver')).toBe(true); // 150 >= 100
    expect(earned.has('cleaner')).toBe(true); // 3 cancellations
    expect(earned.has('splitter')).toBe(true);
    expect(earned.has('trialHunter')).toBe(true);
  });

  test('earnedCount counts only earned', () => {
    const badges = getBadges([sub()], [], 0);
    expect(earnedCount(badges)).toBe(badges.filter((b) => b.earned).length);
  });
});
