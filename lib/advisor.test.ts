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

test('shareable + not split → split lever (÷2, real share)', () => {
  const s = sub({ name: 'Netflix', price: 200, lastUsed: iso(5) });
  const lever = getVerdict(s, [s], '₴').levers.find((l) => l.kind === 'split');
  expect(lever).toEqual({ kind: 'split', n: 2, share: 100, currency: undefined, icon: 'people-outline' });
});

test('already-split shareable → no split lever', () => {
  const s = sub({ name: 'Netflix', splitWith: 3, lastUsed: iso(5) });
  expect(getVerdict(s, [s], '₴').levers.some((l) => l.kind === 'split')).toBe(false);
});

test('cheaper catalog plan in same currency → cheaperPlan lever with real save', () => {
  // MEGOGO catalog plan is 199 ₴/mo; current sub is 300 ₴/mo.
  const s = sub({ name: 'MEGOGO', price: 300, currency: '₴', lastUsed: iso(5) });
  const lever = getVerdict(s, [s], '₴').levers.find((l) => l.kind === 'cheaperPlan');
  expect(lever).toMatchObject({ kind: 'cheaperPlan', price: 199, save: 101 });
});

test('no cheaper plan → no cheaperPlan lever', () => {
  const s = sub({ name: 'Acme Unknown', lastUsed: iso(5) });
  expect(getVerdict(s, [s], '₴').levers.some((l) => l.kind === 'cheaperPlan')).toBe(false);
});

test('monthly → annual lever; yearly → none', () => {
  const m = sub({ lastUsed: iso(5) });
  const y = sub({ cycle: 'yearly', lastUsed: iso(5) });
  expect(getVerdict(m, [m], '₴').levers.some((l) => l.kind === 'annual')).toBe(true);
  expect(getVerdict(y, [y], '₴').levers.some((l) => l.kind === 'annual')).toBe(false);
});

test('recheck lever only on review verdict', () => {
  const review = sub({ lastUsed: iso(100) });
  const keep = sub({ lastUsed: iso(5) });
  expect(getVerdict(review, [review], '₴').levers.some((l) => l.kind === 'recheck')).toBe(true);
  expect(getVerdict(keep, [keep], '₴').levers.some((l) => l.kind === 'recheck')).toBe(false);
});

test('logUsage lever only on low confidence', () => {
  const a = sub({ id: 'a' });
  const b = sub({ id: 'b' });
  expect(getVerdict(a, [a, b], '₴').levers.some((l) => l.kind === 'logUsage')).toBe(true);
  const used = sub({ lastUsed: iso(5) });
  expect(getVerdict(used, [used], '₴').levers.some((l) => l.kind === 'logUsage')).toBe(false);
});

test('suggestedAction: cancel verdict suggests cancel; review w/ recheck suggests recheck', () => {
  const cancel = sub({ unused: true });
  expect(getVerdict(cancel, [cancel], '₴').suggestedAction).toEqual({ kind: 'cancel' });
  const review = sub({ lastUsed: iso(100) });
  expect(getVerdict(review, [review], '₴').suggestedAction).toEqual({ kind: 'recheck', days: 30 });
});
