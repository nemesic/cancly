import { useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import { shareAsync } from 'expo-sharing';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/cancly/screen';
import { GlassCard } from '@/components/cancly/glass-card';
import { AccentButton } from '@/components/cancly/accent-button';
import { Spring } from '@/components/cancly/spring';
import { WrappedCard, type WrappedData } from '@/components/cancly/wrapped-card';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { splitShare, toMonthly } from '@/lib/format';
import { convert } from '@/lib/rates';
import { FONT } from '@/lib/theme';

export default function WrappedScreen() {
  const { colors, currency: base } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { subscriptions, monthlySpend, monthlySaved } = useSubscriptions();

  const [period, setPeriod] = useState<'month' | 'year'>('month');
  const cardRef = useRef<View>(null);
  const cardWidth = Math.min(width - 40, 380);

  const data = useMemo<WrappedData>(() => {
    const mult = period === 'year' ? 12 : 1;
    const inBase = (s: (typeof subscriptions)[number]) =>
      convert(toMonthly(splitShare(s.price, s.splitWith), s.cycle), s.currency ?? base, base);

    const biggestSub = subscriptions.reduce<(typeof subscriptions)[number] | undefined>(
      (best, s) => (!best || inBase(s) > inBase(best) ? s : best),
      undefined
    );

    const totals = new Map<string, number>();
    for (const s of subscriptions) totals.set(s.category, (totals.get(s.category) ?? 0) + inBase(s));
    const topCat = [...totals.entries()].sort((a, b) => b[1] - a[1])[0];

    const now = new Date();
    const monthsFull = t('monthsFull', { returnObjects: true }) as string[];
    const periodLabel = period === 'year' ? `${now.getFullYear()}` : `${monthsFull[now.getMonth()]} ${now.getFullYear()}`;

    return {
      periodLabel,
      total: money(monthlySpend * mult, 0),
      totalCaption: t('wrapped.spentCaption'),
      biggest: biggestSub
        ? { name: biggestSub.name, category: biggestSub.category, amount: money(inBase(biggestSub) * mult, 0) }
        : undefined,
      saved: money(monthlySaved * mult, 0),
      hasSaved: monthlySaved > 0,
      count: subscriptions.length,
      topCategory: topCat ? (t(`category.${topCat[0]}`) as string) : undefined,
    };
  }, [period, subscriptions, monthlySpend, monthlySaved, base, money, t]);

  async function onShare() {
    try {
      const uri = await captureRef(cardRef, { format: 'png', quality: 1 });
      await shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
    } catch {
    }
  }

  const isEmpty = subscriptions.length === 0;

  return (
    <Screen glow={false}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12 }}>
          <Spring onPress={() => router.back()}>
            <GlassCard radius={13}>
              <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={20} color={colors.text} />
              </View>
            </GlassCard>
          </Spring>
          <Text style={{ fontFamily: FONT.display700, fontSize: 17, color: colors.text }}>{t('wrapped.title')}</Text>
          <View style={{ width: 40 }} />
        </View>

        {isEmpty ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, gap: 12 }}>
            <Ionicons name="sparkles-outline" size={34} color={colors.faint} />
            <Text style={{ fontFamily: FONT.text500, fontSize: 14, color: colors.dim, textAlign: 'center', lineHeight: 21 }}>
              {t('wrapped.emptyBody')}
            </Text>
          </View>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 20, paddingBottom: insets.bottom + 120 }}>
            {/* period toggle */}
            <GlassCard radius={16} intensity={18} style={{ alignSelf: 'stretch', marginBottom: 18 }}>
              <View style={{ flexDirection: 'row', padding: 5, gap: 6 }}>
                <Toggle label={t('common.month')} active={period === 'month'} onPress={() => setPeriod('month')} />
                <Toggle label={t('common.year')} active={period === 'year'} onPress={() => setPeriod('year')} />
              </View>
            </GlassCard>

            <WrappedCard ref={cardRef} data={data} width={cardWidth} />
          </ScrollView>
        )}

        {!isEmpty && (
          <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 14 }}>
            <AccentButton color={colors.accent} icon="share-social" label={t('wrapped.share')} onPress={onShare} paddingV={16} fontSize={16} />
          </View>
        )}
      </SafeAreaView>
    </Screen>
  );
}

function Toggle({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { colors } = useSettings();
  return (
    <Spring
      onPress={onPress}
      style={{ flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center', backgroundColor: active ? colors.accent : 'transparent' }}
    >
      <Text style={{ fontFamily: active ? FONT.text700 : FONT.text600, fontSize: 14, color: active ? colors.onAccent : colors.dim }}>
        {label}
      </Text>
    </Spring>
  );
}
