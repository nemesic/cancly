import { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming, Easing } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/cancly/screen';
import { GlassCard } from '@/components/cancly/glass-card';
import { DonutChart } from '@/components/cancly/donut-chart';
import { BrandLogo } from '@/components/cancly/brand-logo';
import { Spring } from '@/components/cancly/spring';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { FONT, TABULAR } from '@/lib/theme';
import { CATEGORIES } from '@/lib/categories';
import { getBrand } from '@/lib/brands';
import { chargeDaysInMonth, splitShare, toMonthly } from '@/lib/format';
import { convert } from '@/lib/rates';

export default function StatsScreen() {
  const { colors, currency } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();
  const { subscriptions, monthlySpend } = useSubscriptions();
  const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState<'month' | 'year'>('month');
  const mult = period === 'year' ? 12 : 1;
  const monthNames = t('months', { returnObjects: true }) as string[];

  const breakdown = useMemo(() => {
    const totals = new Map<string, number>();
    for (const s of subscriptions) {
      const monthly = convert(toMonthly(splitShare(s.price, s.splitWith), s.cycle), s.currency ?? currency, currency);
      totals.set(s.category, (totals.get(s.category) ?? 0) + monthly);
    }
    return CATEGORIES.map((cat) => ({ cat, amount: totals.get(cat.id) ?? 0 }))
      .filter((x) => x.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .map((x) => ({
        ...x,
        percent: monthlySpend > 0 ? Math.round((x.amount / monthlySpend) * 100) : 0,
      }));
  }, [subscriptions, monthlySpend, currency]);

  const forecast = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const total = subscriptions.reduce(
        (sum, s) =>
          sum +
          convert(
            chargeDaysInMonth(s, d.getFullYear(), d.getMonth()).length * splitShare(s.price, s.splitWith),
            s.currency ?? currency,
            currency
          ),
        0
      );
      return { month: d.getMonth(), total };
    });
  }, [subscriptions, currency]);

  const top = useMemo(
    () =>
      [...subscriptions]
        .map((s) => ({ s, m: convert(toMonthly(splitShare(s.price, s.splitWith), s.cycle), s.currency ?? currency, currency) }))
        .sort((a, b) => b.m - a.m)
        .slice(0, 3),
    [subscriptions, currency]
  );

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={{ paddingHorizontal: 24, paddingTop: 6, paddingBottom: 12 }}>
          <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: colors.dim }}>{t('stats.eyebrow')}</Text>
          <Text style={{ fontFamily: FONT.display700, fontSize: 26, color: colors.text, letterSpacing: -0.6, marginTop: 2 }}>
            {t('stats.title')}
          </Text>
        </View>

        <View style={{ marginHorizontal: 22, marginBottom: 16 }}>
          <GlassCard radius={16} intensity={18}>
            <View style={{ flexDirection: 'row', padding: 5, gap: 6 }}>
              <Segment label={t('common.month')} active={period === 'month'} onPress={() => setPeriod('month')} />
              <Segment label={t('common.year')} active={period === 'year'} onPress={() => setPeriod('year')} />
            </View>
          </GlassCard>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 110 }}>
          <GlassCard radius={28} intensity={26}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 22, padding: 24 }}>
              <DonutChart
                data={breakdown.map((c) => ({ percent: c.percent, color: c.cat.color }))}
                centerTop={money(monthlySpend * mult, 0)}
                centerBottom={period === 'month' ? t('stats.perMonth') : t('stats.perYear')}
              />
              <View style={{ flex: 1, gap: 12 }}>
                {breakdown.length === 0 ? (
                  <Text style={{ fontFamily: FONT.text500, fontSize: 13, color: colors.dim, lineHeight: 19 }}>
                    {t('stats.breakdownEmpty')}
                  </Text>
                ) : (
                  breakdown.map(({ cat, percent }) => (
                    <View key={cat.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                      <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: cat.color }} />
                      <Text style={{ flex: 1, fontFamily: FONT.text600, fontSize: 13, color: colors.text }}>
                        {t(`category.${cat.id}`)}
                      </Text>
                      <Text style={[{ fontFamily: FONT.display600, fontSize: 13, color: colors.dim }, TABULAR]}>
                        {percent}%
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </View>
          </GlassCard>

          {subscriptions.length > 0 && (
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
              <StatCard label={t('stats.avgPerSub')} value={money(monthlySpend / subscriptions.length)} />
              <StatCard label={t('stats.yearForecast')} value={money(monthlySpend * 12, 0)} />
            </View>
          )}

          {/* 6-month forecast bar chart */}
          {subscriptions.length > 0 && (
            <>
              <Text
                style={{
                  fontFamily: FONT.text700,
                  fontSize: 12,
                  letterSpacing: 1,
                  color: colors.dim,
                  marginTop: 22,
                  marginBottom: 12,
                  marginLeft: 4,
                }}
              >
                {t('stats.forecast6')}
              </Text>
              <GlassCard radius={13}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', padding: 18, paddingTop: 20, gap: 8 }}>
                  {forecast.map((f, i) => (
                    <ForecastBar
                      key={f.month}
                      index={i}
                      ratio={Math.max(...forecast.map((x) => x.total)) > 0 ? f.total / Math.max(...forecast.map((x) => x.total)) : 0}
                      amount={`${currency}${f.total >= 1000 ? `${(f.total / 1000).toFixed(1).replace(/\.0$/, '')}k` : Math.round(f.total)}`}
                      label={monthNames[f.month]}
                      current={i === 0}
                    />
                  ))}
                </View>
              </GlassCard>
            </>
          )}

          {top.length > 0 && (
            <>
              <Text
                style={{
                  fontFamily: FONT.text700,
                  fontSize: 12,
                  letterSpacing: 1,
                  color: colors.dim,
                  marginTop: 22,
                  marginBottom: 12,
                  marginLeft: 4,
                }}
              >
                {t('stats.topSpend')}
              </Text>
              <GlassCard radius={13}>
                <View>
                  {top.map(({ s, m }, i) => (
                    <View
                      key={s.id}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        padding: 14,
                        borderTopWidth: i === 0 ? 0 : 1,
                        borderTopColor: colors.border,
                      }}
                    >
                      <Text style={[{ fontFamily: FONT.display700, fontSize: 13, color: colors.faint, width: 18 }, TABULAR]}>
                        {i + 1}
                      </Text>
                      <BrandLogo brand={getBrand(s.name, s.category)} size={36} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontFamily: FONT.text700, fontSize: 14, color: colors.text }}>{s.name}</Text>
                        <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.glass, marginTop: 7, overflow: 'hidden' }}>
                          <View
                            style={{
                              width: `${Math.max(8, Math.round((m / top[0].m) * 100))}%`,
                              height: '100%',
                              borderRadius: 2,
                              backgroundColor: colors.accent,
                            }}
                          />
                        </View>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[{ fontFamily: FONT.display700, fontSize: 15, color: colors.text }, TABULAR]}>
                          {money(m * mult)}
                        </Text>
                        <Text style={{ fontFamily: FONT.text500, fontSize: 10.5, color: colors.faint }}>
                          {period === 'month' ? t('cycleShort.monthly') : t('cycleShort.yearly')}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </GlassCard>
            </>
          )}

          {breakdown.length > 0 && (
            <>
              <Text
                style={{
                  fontFamily: FONT.text700,
                  fontSize: 12,
                  letterSpacing: 1,
                  color: colors.dim,
                  marginTop: 22,
                  marginBottom: 14,
                  marginLeft: 4,
                }}
              >
                {t('stats.byCategory')}
              </Text>

              <GlassCard radius={13}>
                <View style={{ padding: 16, gap: 15 }}>
                  {breakdown.map(({ cat, amount, percent }, i) => (
                    <View key={cat.id}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                        <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: colors.text }}>{t(`category.${cat.id}`)}</Text>
                        <Text style={[{ fontFamily: FONT.display700, fontSize: 13, color: colors.text }, TABULAR]}>
                          {money(amount * mult)}
                        </Text>
                      </View>
                      <View style={{ height: 8, borderRadius: 5, backgroundColor: colors.glass, overflow: 'hidden' }}>
                        <AnimatedBar percent={Math.min(100, percent)} color={cat.color} index={i} />
                      </View>
                    </View>
                  ))}
                </View>
              </GlassCard>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

function ForecastBar({
  ratio,
  amount,
  label,
  index,
  current,
}: {
  ratio: number;
  amount: string;
  label: string;
  index: number;
  current: boolean;
}) {
  const { colors } = useSettings();
  const h = useSharedValue(0);

  useEffect(() => {
    h.value = withDelay(index * 70, withTiming(ratio, { duration: 650, easing: Easing.out(Easing.cubic) }));
  }, [ratio, index]);

  const barStyle = useAnimatedStyle(() => ({ height: 10 + h.value * 76 }));

  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 7 }}>
      <Text numberOfLines={1} style={[{ fontFamily: FONT.text700, fontSize: 9.5, color: colors.dim }, TABULAR]}>
        {amount}
      </Text>
      <Animated.View
        style={[
          {
            width: '100%',
            maxWidth: 30,
            borderRadius: 7,
            backgroundColor: current ? colors.accent : colors.accent + '5C',
          },
          barStyle,
        ]}
      />
      <Text style={{ fontFamily: current ? FONT.text700 : FONT.text600, fontSize: 10.5, color: current ? colors.text : colors.faint }}>
        {label}
      </Text>
    </View>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  const { colors } = useSettings();
  return (
    <GlassCard radius={13} style={{ flex: 1 }}>
      <View style={{ padding: 16 }}>
        <Text style={{ fontFamily: FONT.text600, fontSize: 11, color: colors.faint }}>{label}</Text>
        <Text style={[{ fontFamily: FONT.display700, fontSize: 18, color: colors.text, marginTop: 5 }, TABULAR]}>{value}</Text>
      </View>
    </GlassCard>
  );
}

function AnimatedBar({ percent, color, index }: { percent: number; color: string; index: number }) {
  const w = useSharedValue(0);

  useEffect(() => {
    w.value = withDelay(index * 70, withTiming(percent, { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [percent, index]);

  const style = useAnimatedStyle(() => ({ width: `${w.value}%` }));

  return <Animated.View style={[{ height: '100%', borderRadius: 6, backgroundColor: color }, style]} />;
}

function Segment({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { colors } = useSettings();
  return (
    <Spring
      onPress={onPress}
      style={{
        flex: 1,
        paddingVertical: 10,
        borderRadius: 11,
        alignItems: 'center',
        backgroundColor: active ? colors.accent : 'transparent',
      }}
    >
      <Text style={{ fontFamily: active ? FONT.text700 : FONT.text600, fontSize: 14, color: active ? '#1A1023' : colors.dim }}>
        {label}
      </Text>
    </Spring>
  );
}
