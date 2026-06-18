'use no memo';
import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

import type { NextChargeProps } from './next-charge';

const ACCENT = '#A78BFA';
const BG = '#161417';
const TEXT = '#F5F5F4';
const DIM = '#9B958A';

/**
 * Home-screen widget: the next upcoming subscription charge. Plain text (no
 * remote logos) so it renders reliably as Android RemoteViews. `'use no memo'`
 * is required because the project has the React Compiler enabled.
 */
export function NextChargeWidget({ header, empty, emptyText, name, amount, when }: NextChargeProps) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: BG,
        borderRadius: 22,
        paddingHorizontal: 18,
        paddingVertical: 16,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <TextWidget text={header} style={{ fontSize: 11, color: ACCENT }} />
      {empty ? (
        <TextWidget text={emptyText ?? ''} style={{ fontSize: 15, color: DIM }} />
      ) : (
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text={amount ?? ''} style={{ fontSize: 30, color: TEXT }} />
          <TextWidget text={name ?? ''} style={{ fontSize: 15, color: TEXT, marginTop: 2 }} />
          <TextWidget text={when ?? ''} style={{ fontSize: 12, color: ACCENT, marginTop: 6 }} />
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
