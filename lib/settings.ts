import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ThemeMode } from './theme';

export type Currency = '₴' | '$' | '€';

export type Settings = {
  themeMode: ThemeMode;
  accent: string;
  currency: Currency;
  reminderDays: number;
  notifications: boolean;
  /** Tourist mode: show only subscriptions flagged as needed abroad. */
  touristMode: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  themeMode: 'dark',
  accent: '#A78BFA',
  currency: '$',
  reminderDays: 3,
  notifications: true,
  touristMode: false,
};

const KEY = 'cancly.settings.v1';

let cache: Settings = { ...DEFAULT_SETTINGS };

export function getCurrencySymbol(): Currency {
  return cache.currency;
}

export function getDefaultReminderDays(): number {
  return cache.reminderDays;
}

export function primeCache(s: Settings): void {
  cache = s;
}

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const merged = raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) } : DEFAULT_SETTINGS;
    cache = merged;
    return merged;
  } catch (e) {
    console.warn('[cancly] failed to read settings', e);
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(s: Settings): Promise<void> {
  cache = s;
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(s));
  } catch (e) {
    console.warn('[cancly] failed to write settings', e);
  }
}
