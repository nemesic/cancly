import React from 'react';
import { Linking } from 'react-native';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { NextChargeWidget } from './NextChargeWidget';
import { loadNextChargeProps } from './next-charge';

/** Headless handler for all Android widget lifecycle events. */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  if (props.widgetInfo.widgetName !== 'NextCharge') return;

  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      const data = await loadNextChargeProps();
      props.renderWidget(<NextChargeWidget {...data} />);
      break;
    }
    case 'WIDGET_CLICK':
      if (props.clickAction === 'OPEN_APP') Linking.openURL('cancly://').catch(() => {});
      break;
    default:
      break;
  }
}
