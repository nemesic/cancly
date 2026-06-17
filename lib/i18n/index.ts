// i18n.use()/i18n.changeLanguage() are the intended i18next singleton-instance
// API; the named-export lookalikes don't apply here.
/* eslint-disable import/no-named-as-default-member */
import 'intl-pluralrules';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import uk from './locales/uk.json';

export const SUPPORTED = ['en', 'uk'] as const;
export type Language = (typeof SUPPORTED)[number];
export const DEFAULT_LANGUAGE: Language = 'en';

export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  uk: 'Українська',
};

const STORAGE_KEY = 'cancly.language';

export function pickSupported(code: string | undefined | null): Language {
  return (SUPPORTED as readonly string[]).includes(code ?? '')
    ? (code as Language)
    : DEFAULT_LANGUAGE;
}

function deviceLanguage(): Language {
  return pickSupported(getLocales()[0]?.languageCode);
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    uk: { translation: uk },
  },
  lng: deviceLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  interpolation: { escapeValue: false },
  returnNull: false,
});

export async function loadStoredLanguage(): Promise<void> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    if (saved && (SUPPORTED as readonly string[]).includes(saved)) {
      if (i18n.language !== saved) await i18n.changeLanguage(saved);
    }
  } catch {
  }
}

export async function setLanguage(code: Language): Promise<void> {
  await i18n.changeLanguage(code);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, code);
  } catch {
  }
}

export default i18n;
