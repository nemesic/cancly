import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'cancly.onboarded';

let cache: boolean | null = null;

export function peekOnboarded(): boolean | null {
  return cache;
}

export async function checkOnboarded(): Promise<boolean> {
  if (cache !== null) return cache;
  try {
    cache = (await AsyncStorage.getItem(KEY)) === '1';
  } catch {
    cache = true;
  }
  return cache;
}

export async function completeOnboarding(): Promise<void> {
  cache = true;
  try {
    await AsyncStorage.setItem(KEY, '1');
  } catch {
  }
}
