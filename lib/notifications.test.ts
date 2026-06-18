import * as Notifications from 'expo-notifications';
import { annualCost, reminderContent, scheduleRecheck } from './notifications';
import { getVerdict } from './advisor';
import type { Subscription } from './types';

jest.mock('expo-notifications', () => ({
  __esModule: true,
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  setNotificationChannelAsync: jest.fn(async () => {}),
  setNotificationCategoryAsync: jest.fn(async () => {}),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const sub: Subscription = { id: '1', name: 'Netflix', price: 100, cycle: 'monthly', nextPayment: '2026-07-01', category: 'video' };

test('scheduleRecheck schedules a notification ~30 days out', async () => {
  await scheduleRecheck(sub, 30);
  const call = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0];
  const fireMs = call.trigger.date.getTime();
  const expected = Date.now() + 30 * 86_400_000;
  expect(Math.abs(fireMs - expected)).toBeLessThan(2 * 86_400_000);
});

const DAY2 = 86_400_000;
const ago = (d: number) => new Date(Date.now() - d * DAY2).toISOString().slice(0, 10);
function rsub(over: Partial<Subscription> = {}): Subscription {
  return { id: '1', name: 'Netflix', price: 100, cycle: 'monthly', nextPayment: ago(-2), category: 'video', ...over };
}

test('trial → trial keys regardless of verdict', () => {
  const s = rsub({ isTrial: true, nextPayment: ago(-3) });
  expect(reminderContent(s, getVerdict(s, [s], '₴'))).toEqual({
    titleKey: 'notif.trialTitle',
    bodyKey: 'notif.trialBody',
    params: {},
  });
});

test('keep → plain charge keys', () => {
  const s = rsub({ lastUsed: ago(5) });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('keep');
  expect(reminderContent(s, v)).toEqual({ titleKey: 'notif.chargeTitle', bodyKey: 'notif.chargeBody', params: {} });
});

test('cancel + unused flag → unused body, no days', () => {
  const s = rsub({ unused: true });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('cancel');
  expect(reminderContent(s, v)).toEqual({ titleKey: 'notif.nudge.title', bodyKey: 'notif.nudge.unused', params: {} });
});

test('cancel + stale → staleCancel body with days', () => {
  // staleLong(+2) + priceUp(+1) + bigShare(+1) = 4 → cancel, with a staleness reason.
  const s = rsub({ lastUsed: ago(120), price: 120, priceHistory: [{ price: 100, changedAt: ago(10) }] });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('cancel');
  const c = reminderContent(s, v);
  expect(c.titleKey).toBe('notif.nudge.title');
  expect(c.bodyKey).toBe('notif.nudge.staleCancel');
  expect(Number(c.params.days)).toBeGreaterThanOrEqual(110);
});

test('review + stale → staleReview body with days', () => {
  const s = rsub({ lastUsed: ago(100) });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('review');
  const c = reminderContent(s, v);
  expect(c.bodyKey).toBe('notif.nudge.staleReview');
  expect(Number(c.params.days)).toBeGreaterThanOrEqual(90);
});

test('annualCost annualizes the recurring price (the honest punch number)', () => {
  // $10/mo → $120/yr; $90/yr stays; weekly annualizes via toMonthly*12.
  expect(annualCost(rsub({ price: 10, cycle: 'monthly', currency: '$' as any }))).toBe('$120');
  expect(annualCost(rsub({ price: 90, cycle: 'yearly', currency: '$' as any }))).toBe('$90');
});

test('review with no usage signal (price-only) → neutral body, no days', () => {
  // No lastUsed, not unused: priceUp(+1) + bigShare(+1) = 2 → review, confidence low.
  const s = rsub({ price: 120, priceHistory: [{ price: 100, changedAt: ago(10) }] });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('review');
  expect(reminderContent(s, v)).toEqual({ titleKey: 'notif.nudge.title', bodyKey: 'notif.nudge.neutral', params: {} });
});
