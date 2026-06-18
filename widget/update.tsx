import React from 'react';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';

import i18n from '@/lib/i18n';
import type { Currency } from '@/lib/settings';
import type { Subscription } from '@/lib/types';
import { NextChargeWidget } from './NextChargeWidget';
import { computeNextChargeProps } from './next-charge';

/** Push the latest "next charge" to any placed widget. Android-only no-op elsewhere. */
export function updateNextChargeWidget(subs: Subscription[], base: Currency): void {
  if (Platform.OS !== 'android') return;
  try {
    const lang = i18n.language === 'en' ? 'en' : 'uk';
    const props = computeNextChargeProps(subs, lang, base);
    requestWidgetUpdate({
      widgetName: 'NextCharge',
      renderWidget: () => <NextChargeWidget {...props} />,
      widgetNotFound: () => {},
    }).catch(() => {});
  } catch {
    // native widget module unavailable (e.g. Expo Go) — ignore
  }
}
