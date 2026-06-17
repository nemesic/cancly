import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { cycleShort, money, parseISODate } from './format';
import i18n from './i18n';
import { getDefaultReminderDays } from './settings';
import type { Subscription } from './types';

const CHANNEL_ID = 'cancly-reminders';
const REMINDER_HOUR = 10;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let permissionGranted = false;

export async function ensurePermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    let status = current.status;
    if (status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      status = req.status;
    }
    permissionGranted = status === 'granted';

    if (permissionGranted && Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: i18n.t('notif.channelName'),
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#A78BFA',
      });
    }
    return permissionGranted;
  } catch (e) {
    console.warn('[cancly] notification permission failed', e);
    return false;
  }
}

function reminderDate(sub: Subscription): Date | null {
  const days = sub.reminderDays ?? getDefaultReminderDays();
  const fire = parseISODate(sub.nextPayment);
  fire.setDate(fire.getDate() - days);
  fire.setHours(REMINDER_HOUR, 0, 0, 0);
  return fire.getTime() > Date.now() ? fire : null;
}

function reminderBody(sub: Subscription): { title: string; body: string } {
  const price = money(sub.price, undefined, sub.currency);
  const cycle = cycleShort(sub.cycle);
  if (sub.isTrial) {
    return {
      title: i18n.t('notif.trialTitle', { name: sub.name }),
      body: i18n.t('notif.trialBody', { price, cycle }),
    };
  }
  return {
    title: i18n.t('notif.chargeTitle', { name: sub.name }),
    body: i18n.t('notif.chargeBody', { price, cycle }),
  };
}

export async function syncReminders(subs: Subscription[]): Promise<void> {
  if (Platform.OS === 'web') return;
  const granted = permissionGranted || (await ensurePermissions());
  if (!granted) return;

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const sub of subs) {
      const date = reminderDate(sub);
      if (!date) continue;
      const { title, body } = reminderBody(sub);
      await Notifications.scheduleNotificationAsync({
        content: { title, body, ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null) },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
        },
      });
    }
  } catch (e) {
    console.warn('[cancly] failed to sync reminders', e);
  }
}

/** Schedule a one-off "re-check this subscription" reminder N days from now. */
export async function scheduleRecheck(sub: Subscription, days: number): Promise<void> {
  if (Platform.OS === 'web') return;
  const granted = permissionGranted || (await ensurePermissions());
  if (!granted) return;

  const fire = new Date();
  fire.setDate(fire.getDate() + days);
  fire.setHours(REMINDER_HOUR, 0, 0, 0);

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: i18n.t('advisor.recheckTitle', { name: sub.name }),
        body: i18n.t('advisor.recheckBody', { name: sub.name }),
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null),
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fire },
    });
  } catch (e) {
    console.warn('[cancly] failed to schedule recheck', e);
  }
}
