import { useEffect, useState } from 'react';
import { Stack, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import 'react-native-reanimated';

import { SettingsProvider, useSettings } from '@/hooks/use-settings';
import { SubscriptionProvider, useSubscriptions } from '@/hooks/use-subscriptions';
import { ACTION_CANCEL, ACTION_USED } from '@/lib/notifications';
import { ErrorBoundary } from '@/components/cancly/error-boundary';
import { SettingsPanel } from '@/components/cancly/settings-panel';
import { UndoSnackbar } from '@/components/cancly/undo-snackbar';
import { loadStoredLanguage } from '@/lib/i18n';
import { initRates } from '@/lib/rates';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  const [ratesReady, setRatesReady] = useState(false);

  useEffect(() => {
    loadStoredLanguage();
    Promise.race([initRates(), new Promise((r) => setTimeout(r, 2500))]).finally(() => setRatesReady(true));
  }, []);

  useEffect(() => {
    if (loaded && ratesReady) SplashScreen.hideAsync();
  }, [loaded, ratesReady]);

  if (!loaded || !ratesReady) return null;

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <SettingsProvider>
            <SubscriptionProvider>
              <Root />
            </SubscriptionProvider>
          </SettingsProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}

function Root() {
  const { colors } = useSettings();
  const router = useRouter();
  const { markUsedToday } = useSubscriptions();

  useEffect(() => {
    function handle(response: Notifications.NotificationResponse | null) {
      const id = response?.notification.request.content.data?.id;
      if (typeof id !== 'string' || id.length === 0) return;
      // "Still using" button: mark used in the background, no navigation.
      if (response?.actionIdentifier === ACTION_USED) {
        markUsedToday(id);
        return;
      }
      // "Cancel" button → land on the cancel guide; plain tap → the detail screen.
      const focus = response?.actionIdentifier === ACTION_CANCEL ? '?focus=cancel' : '';
      router.push(`/subscription/${id}${focus}`);
    }
    Notifications.getLastNotificationResponseAsync().then(handle);
    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    return () => subscription.remove();
  }, [router, markUsedToday]);

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg[2] },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="import-statement" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="wrapped" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="subscription/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="activity" options={{ animation: 'slide_from_left' }} />
      </Stack>
      <SettingsPanel />
      <UndoSnackbar />
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />
    </>
  );
}
