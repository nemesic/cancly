import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

const KEY = 'cancly.reviewAsked';

export async function maybeAskForReview(): Promise<void> {
  try {
    if (await AsyncStorage.getItem(KEY)) return;
    if (!(await StoreReview.isAvailableAsync())) return;
    await AsyncStorage.setItem(KEY, '1');
    setTimeout(() => {
      StoreReview.requestReview().catch(() => {});
    }, 6000);
  } catch {
  }
}
