import * as Notifications from 'expo-notifications';
import { scheduleRecheck } from './notifications';
import type { Subscription } from './types';

jest.mock('expo-notifications', () => ({
  __esModule: true,
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  setNotificationChannelAsync: jest.fn(async () => {}),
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
