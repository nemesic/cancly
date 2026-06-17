import { forwardRef } from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { BrandLogo } from './brand-logo';
import { useSettings } from '@/hooks/use-settings';
import { getBrand } from '@/lib/brands';
import { FONT, TABULAR } from '@/lib/theme';

export type WrappedData = {
  periodLabel: string;
  total: string;
  totalCaption: string;
  biggest?: { name: string; category: string; amount: string };
  saved: string;
  hasSaved: boolean;
  count: number;
  topCategory?: string;
};

/**
 * A bold, shareable "Wrapped" poster. On-brand: flat, accent-on-dark, big
 * tabular figures — no gradients (per design direction), but vibrant enough to
 * be screenshot-worthy. Rendered with collapsable={false} so it captures on
 * Android via react-native-view-shot.
 */
export const WrappedCard = forwardRef<View, { data: WrappedData; width: number }>(({ data, width }, ref) => {
  const { colors } = useSettings();
  const { t } = useTranslation();
  const onAccent = colors.onAccent;
  const muted = onAccent + 'B3';
  const hairline = onAccent + '24';

  return (
    <View
      ref={ref}
      collapsable={false}
      style={{ width, borderRadius: 26, backgroundColor: colors.accent, overflow: 'hidden' }}
    >
      {/* decorative concentric rings — flat, "future tech" texture */}
      <View
        pointerEvents="none"
        style={{ position: 'absolute', top: -90, right: -90, width: 230, height: 230, borderRadius: 115, borderWidth: 38, borderColor: hairline }}
      />
      <View
        pointerEvents="none"
        style={{ position: 'absolute', bottom: -70, left: -60, width: 170, height: 170, borderRadius: 85, borderWidth: 30, borderColor: hairline }}
      />

      <View style={{ padding: 26 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Ionicons name="sparkles" size={14} color={onAccent} />
          <Text style={{ fontFamily: FONT.text700, fontSize: 12, letterSpacing: 2, color: onAccent }}>
            {t('wrapped.eyebrow')}
          </Text>
        </View>
        <Text style={{ fontFamily: FONT.display700, fontSize: 24, color: onAccent, letterSpacing: -0.4, marginTop: 4 }}>
          {data.periodLabel}
        </Text>

        {/* hero total */}
        <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: muted, marginTop: 26 }}>
          {data.totalCaption}
        </Text>
        <Text style={[{ fontFamily: FONT.display700, fontSize: 56, color: onAccent, letterSpacing: 0.5, lineHeight: 64, includeFontPadding: false }, TABULAR]}>
          {data.total}
        </Text>

        <View style={{ height: 1, backgroundColor: hairline, marginVertical: 22 }} />

        {/* biggest */}
        {data.biggest ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 }}>
            <BrandLogo brand={getBrand(data.biggest.name, data.biggest.category)} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONT.text600, fontSize: 11.5, color: muted }}>{t('wrapped.biggest')}</Text>
              <Text style={{ fontFamily: FONT.text700, fontSize: 17, color: onAccent, marginTop: 1 }} numberOfLines={1}>
                {data.biggest.name}
              </Text>
            </View>
            <Text style={[{ fontFamily: FONT.display700, fontSize: 18, color: onAccent }, TABULAR]}>
              {data.biggest.amount}
            </Text>
          </View>
        ) : null}

        {/* saved highlight */}
        {data.hasSaved ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              backgroundColor: onAccent,
              borderRadius: 14,
              paddingVertical: 13,
              paddingHorizontal: 15,
              marginBottom: 16,
            }}
          >
            <Ionicons name="trending-down" size={18} color={colors.accent} />
            <Text style={{ flex: 1, fontFamily: FONT.text700, fontSize: 14, color: colors.accent }}>
              {t('wrapped.saved')}
            </Text>
            <Text style={[{ fontFamily: FONT.display700, fontSize: 18, color: colors.accent }, TABULAR]}>
              {data.saved}
            </Text>
          </View>
        ) : null}

        {/* footer stats */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: muted }}>
            {t('wrapped.countLine', { count: data.count })}
          </Text>
          {data.topCategory ? (
            <>
              <Text style={{ color: muted }}>·</Text>
              <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: muted }}>{data.topCategory}</Text>
            </>
          ) : null}
        </View>

        {/* brand footer */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 26 }}>
          <View style={{ width: 22, height: 22, borderRadius: 7, backgroundColor: onAccent, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: FONT.display700, fontSize: 13, color: colors.accent }}>C</Text>
          </View>
          <Text style={{ fontFamily: FONT.display700, fontSize: 14, color: onAccent, letterSpacing: 0.3 }}>Cancly</Text>
        </View>
      </View>
    </View>
  );
});

WrappedCard.displayName = 'WrappedCard';
