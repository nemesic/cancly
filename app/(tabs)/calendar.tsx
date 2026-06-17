import { useMemo, useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/cancly/screen';
import { GlassCard } from '@/components/cancly/glass-card';
import { BrandLogo } from '@/components/cancly/brand-logo';
import { Spring } from '@/components/cancly/spring';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { FONT, TABULAR } from '@/lib/theme';
import { getBrand } from '@/lib/brands';
import { convert } from '@/lib/rates';
import {
  chargeDaysInMonth,
  daysUntil,
  dueLabel,
  formatDate,
  formatMonthYear,
  splitShare,
  toISODate,
  toMonthly,
} from '@/lib/format';
import type { Currency } from '@/lib/settings';
import type { Subscription } from '@/lib/types';

function compact(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(n));
}

export default function CalendarScreen() {
  const { colors, currency: base } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();
  const router = useRouter();
  const { subscriptions } = useSubscriptions();
  const insets = useSafeAreaInsets();
  const week = t('weekdays', { returnObjects: true }) as string[];

  const [offset, setOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const today = new Date();
  const viewed = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const year = viewed.getFullYear();
  const month = viewed.getMonth();
  const isCurrentMonth = offset === 0;
  const todayDate = today.getDate();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leading = (new Date(year, month, 1).getDay() + 6) % 7;

  const byDay = useMemo(() => {
    const map: Record<number, Subscription[]> = {};
    for (const s of subscriptions) {
      for (const day of chargeDaysInMonth(s, year, month)) {
        (map[day] ??= []).push(s);
      }
    }
    return map;
  }, [subscriptions, year, month]);

  const monthStats = useMemo(() => {
    let count = 0;
    let total = 0;
    for (const day of Object.keys(byDay)) {
      for (const s of byDay[Number(day)]) {
        count += 1;
        total += convert(splitShare(s.price, s.splitWith), s.currency ?? base, base);
      }
    }
    return { count, total };
  }, [byDay, base]);

  const upcoming = useMemo(
    () =>
      [...subscriptions]
        .filter((s) => daysUntil(s.nextPayment) >= 0)
        .sort((a, b) => daysUntil(a.nextPayment) - daysUntil(b.nextPayment))
        .slice(0, 5),
    [subscriptions]
  );

  const monthList = useMemo(() => {
    const rows: { day: number; sub: Subscription }[] = [];
    for (const [dayStr, subs] of Object.entries(byDay)) {
      for (const s of subs) rows.push({ day: Number(dayStr), sub: s });
    }
    return rows.sort((a, b) => a.day - b.day);
  }, [byDay]);

  const cells: (number | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const goMonth = (dir: -1 | 1) => {
    setSelectedDay(null);
    setOffset((o) => o + dir);
  };
  const goToday = () => {
    setSelectedDay(null);
    setOffset(0);
  };

  const selectedSubs = selectedDay != null ? byDay[selectedDay] ?? [] : null;

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View
          style={{
            paddingHorizontal: 22,
            paddingTop: 6,
            paddingBottom: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: colors.dim }}>{t('calendar.subtitle')}</Text>
            <Text style={{ fontFamily: FONT.display700, fontSize: 26, color: colors.text, letterSpacing: -0.6, marginTop: 2 }}>
              {formatMonthYear(year, month)}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ChevronButton dir="back" onPress={() => goMonth(-1)} />
            <ChevronButton dir="forward" onPress={() => goMonth(1)} />
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 110 }}>
          <Animated.View key={`${year}-${month}`} entering={FadeIn.duration(220)}>
            <GlassCard radius={28} intensity={26}>
              <View style={{ padding: 18 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <Text style={[{ fontFamily: FONT.text600, fontSize: 12.5, color: colors.dim }, TABULAR]}>
                    {monthStats.count > 0
                      ? `${t('calendar.chargesCount', { count: monthStats.count })} · ${money(monthStats.total, 0)}`
                      : t('calendar.thisMonth')}
                  </Text>
                  {!isCurrentMonth && (
                    <Spring
                      onPress={goToday}
                      style={{
                        paddingVertical: 6,
                        paddingHorizontal: 12,
                        borderRadius: 20,
                        backgroundColor: colors.accentSoft,
                        borderWidth: 1,
                        borderColor: colors.accent + '40',
                      }}
                    >
                      <Text style={{ fontFamily: FONT.text700, fontSize: 12, color: colors.accent }}>{t('calendar.today')}</Text>
                    </Spring>
                  )}
                </View>

                <View style={{ flexDirection: 'row', marginBottom: 10 }}>
                  {week.map((d) => (
                    <Text
                      key={d}
                      allowFontScaling={false}
                      style={{ flex: 1, textAlign: 'center', fontFamily: FONT.text700, fontSize: 11, color: colors.faint }}
                    >
                      {d}
                    </Text>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {cells.map((n, idx) => {
                    if (n === null) return <View key={`b${idx}`} style={{ width: `${100 / 7}%`, height: 50, padding: 2 }} />;
                    const subs = byDay[n];
                    const dayTotal = subs
                      ? subs.reduce((sum, s) => sum + convert(splitShare(s.price, s.splitWith), s.currency ?? base, base), 0)
                      : 0;
                    const hl = isCurrentMonth && n === todayDate;
                    const selected = selectedDay === n;
                    const isPast = (offset < 0) || (isCurrentMonth && n < todayDate);

                    return (
                      <View key={n} style={{ width: `${100 / 7}%`, height: 50, padding: 2 }}>
                        <Spring
                          haptic={!!subs}
                          scaleTo={subs ? 0.9 : 1}
                          onPress={() => setSelectedDay(selected ? null : subs ? n : null)}
                          style={{
                            flex: 1,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: 11,
                            backgroundColor: hl ? colors.accent : selected ? colors.accentSoft : subs ? colors.glass : 'transparent',
                            borderWidth: 1,
                            borderColor:
                              selected && !hl ? colors.accent + '70' : subs && !hl ? colors.border : 'transparent',
                            opacity: isPast && !hl && !selected ? 0.45 : 1,
                          }}
                        >
                          <Text
                            allowFontScaling={false}
                            style={[
                              {
                                fontFamily: hl ? FONT.display700 : FONT.text600,
                                fontSize: 13,
                                color: hl ? '#1A1023' : colors.text,
                              },
                              TABULAR,
                            ]}
                          >
                            {n}
                          </Text>
                          {/* the day's total — instantly readable, no decoding dots */}
                          {subs ? (
                            <Text
                              numberOfLines={1}
                              allowFontScaling={false}
                              style={[
                                {
                                  fontFamily: FONT.text700,
                                  fontSize: 8.5,
                                  marginTop: 1,
                                  color: hl ? '#1A1023' : colors.accent,
                                },
                                TABULAR,
                              ]}
                            >
                              {base}{compact(dayTotal)}
                            </Text>
                          ) : (
                            <View style={{ height: 11, marginTop: 1 }} />
                          )}
                        </Spring>
                      </View>
                    );
                  })}
                </View>
              </View>
            </GlassCard>
          </Animated.View>

          {/* selected day → that day's charges; otherwise upcoming list */}
          {selectedSubs ? (
            <Animated.View entering={FadeIn.duration(180)}>
              <Text style={sectionLabel(colors.accent)}>
                {t('calendar.onDay', { date: formatDate(toISODate(new Date(year, month, selectedDay!))) })}
                {selectedSubs.length > 0
                  ? ` · ${money(selectedSubs.reduce((sum, s) => sum + convert(splitShare(s.price, s.splitWith), s.currency ?? base, base), 0))}`
                  : ''}
              </Text>
              {selectedSubs.length === 0 ? (
                <GlassCard radius={20}>
                  <View style={{ padding: 18 }}>
                    <Text style={{ fontFamily: FONT.text500, fontSize: 13, color: colors.dim }}>{t('calendar.noChargesDay')}</Text>
                  </View>
                </GlassCard>
              ) : (
                <View style={{ gap: 10 }}>
                  {selectedSubs.map((s) => (
                    <ChargeRow
                      key={s.id}
                      sub={s}
                      label={`${money(toMonthly(s.price, s.cycle))} ${t('savings.perMonthSmall')}`}
                      money={money}
                      onPress={() => router.push({ pathname: '/subscription/[id]', params: { id: s.id } })}
                    />
                  ))}
                </View>
              )}
            </Animated.View>
          ) : isCurrentMonth ? (
            <>
              <Text style={sectionLabel(colors.dim)}>{t('calendar.upcoming')}</Text>
              {upcoming.length === 0 ? (
                <GlassCard radius={20}>
                  <View style={{ padding: 18 }}>
                    <Text style={{ fontFamily: FONT.text500, fontSize: 13, color: colors.dim }}>{t('calendar.empty')}</Text>
                  </View>
                </GlassCard>
              ) : (
                <View style={{ gap: 10 }}>
                  {upcoming.map((s) => (
                    <ChargeRow
                      key={s.id}
                      sub={s}
                      label={`${formatDate(s.nextPayment)} · ${dueLabel(s.nextPayment)}`}
                      highlight={daysUntil(s.nextPayment) <= 3}
                      money={money}
                      onPress={() => router.push({ pathname: '/subscription/[id]', params: { id: s.id } })}
                    />
                  ))}
                </View>
              )}
            </>
          ) : (
            <>
              <Text style={sectionLabel(colors.dim)}>{t('calendar.monthCharges')}</Text>
              {monthList.length === 0 ? (
                <GlassCard radius={20}>
                  <View style={{ padding: 18 }}>
                    <Text style={{ fontFamily: FONT.text500, fontSize: 13, color: colors.dim }}>{t('calendar.emptyMonth')}</Text>
                  </View>
                </GlassCard>
              ) : (
                <View style={{ gap: 10 }}>
                  {monthList.map(({ day, sub }) => (
                    <ChargeRow
                      key={`${sub.id}-${day}`}
                      sub={sub}
                      label={formatDate(toISODate(new Date(year, month, day)))}
                      money={money}
                      onPress={() => router.push({ pathname: '/subscription/[id]', params: { id: sub.id } })}
                    />
                  ))}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

function sectionLabel(color: string) {
  return {
    fontFamily: FONT.text700,
    fontSize: 12,
    letterSpacing: 1,
    color,
    marginTop: 22,
    marginBottom: 12,
    marginLeft: 4,
  } as const;
}

function ChevronButton({ dir, onPress }: { dir: 'back' | 'forward'; onPress: () => void }) {
  const { colors } = useSettings();
  return (
    <Spring onPress={onPress} scaleTo={0.88}>
      <GlassCard radius={14} intensity={20}>
        <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={dir === 'back' ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.text} />
        </View>
      </GlassCard>
    </Spring>
  );
}

function ChargeRow({
  sub,
  label,
  highlight,
  money,
  onPress,
}: {
  sub: Subscription;
  label: string;
  highlight?: boolean;
  money: (n: number, d?: number, c?: Currency) => string;
  onPress: () => void;
}) {
  const { colors } = useSettings();
  return (
    <Spring onPress={onPress}>
      <GlassCard radius={20} glow={highlight} borderColor={highlight ? colors.accent + '48' : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 13 }}>
          <BrandLogo brand={getBrand(sub.name, sub.category)} size={42} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: FONT.text700, fontSize: 15, color: colors.text }}>{sub.name}</Text>
            <Text style={{ fontFamily: FONT.text600, fontSize: 12, color: highlight ? colors.accent : colors.faint, marginTop: 2 }}>
              {label}
            </Text>
          </View>
          <Text style={[{ fontFamily: FONT.display700, fontSize: 16, color: colors.text }, TABULAR]}>
            {money(splitShare(sub.price, sub.splitWith), 2, sub.currency)}
          </Text>
        </View>
      </GlassCard>
    </Spring>
  );
}
