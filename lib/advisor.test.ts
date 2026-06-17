import { getVerdict } from './advisor';
import type { Subscription } from './types';

const DAY = 86_400_000;
const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * DAY).toISOString().slice(0, 10);

function sub(over: Partial<Subscription> = {}): Subscription {
  return { id: '1', name: 'Acme', price: 100, cycle: 'monthly', nextPayment: iso(-20), category: 'video', ...over };
}

test('explicitly unused → cancel', () => {
  const v = getVerdict(sub({ unused: true }), [sub({ unused: true })], '₴');
  expect(v.call).toBe('cancel');
  expect(v.reasons.some((r) => r.key === 'advisor.reason.unused')).toBe(true);
  expect(v.confidence).toBe('high');
});

test('stale ~100 days → review', () => {
  const s = sub({ lastUsed: iso(100) });
  expect(getVerdict(s, [s], '₴').call).toBe('review');
});

test('recently used → keep, high confidence', () => {
  const s = sub({ lastUsed: iso(5) });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('keep');
  expect(v.confidence).toBe('high');
  expect(v.reasons.some((r) => r.tone === 'pro')).toBe(true);
});

test('mild stale + recent price hike → review', () => {
  const s = sub({ lastUsed: iso(40), price: 120, priceHistory: [{ price: 100, changedAt: iso(10) }] });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('review');
  expect(v.reasons.some((r) => r.key === 'advisor.reason.priceUp')).toBe(true);
});

test('trial ending forces review regardless of score', () => {
  const s = sub({ isTrial: true, nextPayment: iso(-3), lastUsed: iso(2) });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('review');
  expect(v.reasons[0].key).toBe('advisor.reason.trialEnding');
});

test('no usage data → keep + low confidence + noUsageData reason', () => {
  const a = sub({ id: 'a' });
  const b = sub({ id: 'b' });
  const v = getVerdict(a, [a, b], '₴');
  expect(v.call).toBe('keep');
  expect(v.confidence).toBe('low');
  expect(v.reasons.some((r) => r.key === 'advisor.reason.noUsageData')).toBe(true);
});

test('FX does not fire or flip the call without rate history', () => {
  const s = sub({ currency: '$', lastUsed: iso(5) });
  const v = getVerdict(s, [s], '₴');
  expect(v.reasons.some((r) => r.key === 'advisor.reason.fx')).toBe(false);
  expect(v.call).toBe('keep');
});
