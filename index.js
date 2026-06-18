// Custom entry: keep Expo Router's registration, then register the Android
// widget task handler so the home-screen widget can render headlessly.
import 'expo-router/entry';
import { Platform } from 'react-native';

// Guarded so the app still boots where the native widget module is absent
// (Expo Go, iOS). The widget itself only works in an Android dev/production build.
if (Platform.OS === 'android') {
  try {
    const { registerWidgetTaskHandler } = require('react-native-android-widget');
    const { widgetTaskHandler } = require('./widget/widget-task-handler');
    registerWidgetTaskHandler(widgetTaskHandler);
  } catch {
    // native widget module unavailable — app runs without the widget
  }
}
