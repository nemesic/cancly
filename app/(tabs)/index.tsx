import { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Image, Pressable, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/cancly/screen';
import { GlassCard } from '@/components/cancly/glass-card';
import { AccentButton, GhostButton } from '@/components/cancly/accent-button';
import { BrandLogo } from '@/components/cancly/brand-logo';
import { QuickPickGrid } from '@/components/cancly/quick-pick-grid';
import { Spring } from '@/components/cancly/spring';
import { CountUp } from '@/components/cancly/count-up';
import { SubscriptionCard } from '@/components/cancly/subscription-card';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { FONT, TABULAR } from '@/lib/theme';
import { getBrand } from '@/lib/brands';
import { buildQuickPickInputs, resolveQuickPicks } from '@/lib/quick-picks';
import { daysUntil, dueLabel, formatDate, splitShare, toMonthly } from '@/lib/format';
import { convert } from '@/lib/rates';
import { getReviewNudge, getTopInsight, type Insight } from '@/lib/insights';
import { getVerdict } from '@/lib/advisor';
import { hasRecentActivity } from '@/lib/activity';
import type { Currency } from '@/lib/settings';

const ALL_CURRENCIES: Currency[] = ['₴', '$', '€'];
import type { Subscription } from '@/lib/types';

type SortMode = 'date' | 'price' | 'name';
const SORT_ORDER: SortMode[] = ['date', 'price', 'name'];
const SORT_KEY: Record<SortMode, string> = { date: 'home.sortDate', price: 'home.sortPrice', name: 'home.sortName' };

export default function HomeScreen() {
  const { colors, openSettings, currency, touristMode, setTouristMode } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { subscriptions, cancellations, monthlySpend, yearlySpend, monthlySaved, loading, cancelAndSave, remove, markUsedToday, toggleUnused } =
    useSubscriptions();

  const [sort, setSort] = useState<SortMode>('date');

  const nudge = useMemo(() => getReviewNudge(subscriptions), [subscriptions]);
  const showActivityDot = useMemo(() => hasRecentActivity(subscriptions, cancellations), [subscriptions, cancellations]);
  const adviceCount = useMemo(
    () => subscriptions.filter((s) => getVerdict(s, subscriptions, currency).call !== 'keep').length,
    [subscriptions, currency]
  );

  // Tourist mode: only the subscriptions flagged as needed abroad.
  const pool = useMemo(
    () => (touristMode ? subscriptions.filter((s) => s.travel) : subscriptions),
    [subscriptions, touristMode]
  );

  const byDate = useMemo(
    () => [...pool].sort((a, b) => daysUntil(a.nextPayment) - daysUntil(b.nextPayment)),
    [pool]
  );

  const sorted = useMemo(() => {
    if (sort === 'date') return byDate;
    const arr = [...pool];
    if (sort === 'price') {
      const m = (s: (typeof arr)[number]) =>
        convert(toMonthly(splitShare(s.price, s.splitWith), s.cycle), s.currency ?? currency, currency);
      arr.sort((a, b) => m(b) - m(a));
    } else {
      arr.sort((a, b) => a.name.localeCompare(b.name));
    }
    return arr;
  }, [pool, byDate, sort, currency]);

  const nextUp = byDate[0];
  const nextDays = nextUp ? Math.max(0, daysUntil(nextUp.nextPayment)) : null;
  const whole = Math.floor(monthlySpend);
  const cents = Math.round((monthlySpend - whole) * 100)
    .toString()
    .padStart(2, '0');
  const isEmpty = !loading && subscriptions.length === 0;

  const dueSoonList = useMemo(
    () =>
      byDate.filter((s) => {
        const d = daysUntil(s.nextPayment);
        return d >= 0 && d <= 7;
      }),
    [byDate]
  );

  const hour = new Date().getHours();
  const greetKey =
    hour < 6 ? 'greetingNight' : hour < 12 ? 'greetingMorning' : hour < 18 ? 'greetingDay' : 'greetingEvening';

  const insight = useMemo(() => getTopInsight(subscriptions, currency), [subscriptions, currency]);

  // Monthly total shown in the two other currencies at a glance (small).
  const altSpend = useMemo(
    () =>
      ALL_CURRENCIES.filter((c) => c !== currency).map(
        (c) => `${c}${Math.round(convert(monthlySpend, currency, c)).toLocaleString('en-US')}`
      ),
    [monthlySpend, currency]
  );

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View
          style={{
            paddingHorizontal: 22,
            paddingTop: 6,
            paddingBottom: 14,
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
          }}
        >
          <View>
            <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: colors.dim }}>
              {t(`home.${greetKey}`)}
            </Text>
            <Image
              source={
                colors.isDark
                  ? require('@/assets/images/cancly-wordmark-white.png')
                  : require('@/assets/images/cancly-wordmark-black.png')
              }
              style={{ height: 52, width: 176, resizeMode: 'contain', marginTop: 2, marginLeft: -4 }}
            />
          </View>

          {/* action icons clustered together: notifications/activity · settings */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Spring onPress={() => router.push('/activity')}>
              <GlassCard radius={15}>
                <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="notifications-outline" size={21} color={colors.text} />
                  {showActivityDot && (
                    <View
                      style={{
                        position: 'absolute',
                        top: 10,
                        right: 11,
                        width: 9,
                        height: 9,
                        borderRadius: 5,
                        backgroundColor: colors.accent,
                        borderWidth: 1.5,
                        borderColor: colors.bg[1],
                      }}
                    />
                  )}
                </View>
              </GlassCard>
            </Spring>
            <Spring onPress={openSettings}>
              <GlassCard radius={15}>
                <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="settings-outline" size={21} color={colors.text} />
                </View>
              </GlassCard>
            </Spring>
          </View>
        </View>

        {isEmpty ? (
          <EmptyState onAdd={() => router.push('/form')} />
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}>
            {touristMode && (
              <Spring haptic={false} onPress={() => setTouristMode(false)} style={{ marginHorizontal: 18, marginTop: 4, marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, padding: 13, borderRadius: 13, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent + '55' }}>
                  <Ionicons name="airplane" size={16} color={colors.accent} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: FONT.text700, fontSize: 13, color: colors.text }}>{t('home.touristBanner')}</Text>
                    <Text style={{ fontFamily: FONT.text500, fontSize: 11, color: colors.dim, marginTop: 1 }}>
                      {t('home.touristBannerSub', { count: sorted.length })}
                    </Text>
                  </View>
                  <Text style={{ fontFamily: FONT.text700, fontSize: 12, color: colors.accent }}>{t('home.touristOff')}</Text>
                </View>
              </Spring>
            )}

            {/* HERO */}
            <View style={{ marginHorizontal: 18 }}>
              <GlassCard radius={13}>
                <View style={{ padding: 24 }}>
                  <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: colors.dim }}>
                    {t('home.monthlySpend')}
                  </Text>

                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 4 }}>
                    <CountUp
                      value={whole}
                      prefixCurrency
                      style={[
                        { fontFamily: FONT.display700, fontSize: 64, color: colors.text, letterSpacing: 0.5, lineHeight: 76, includeFontPadding: false },
                        TABULAR,
                      ]}
                    />
                    <Text style={[{ fontFamily: FONT.display600, fontSize: 30, color: colors.dim, marginTop: 14, includeFontPadding: false }, TABULAR]}>
                      .{cents}
                    </Text>
                  </View>
                  <Text style={[{ fontFamily: FONT.text500, fontSize: 13, color: colors.faint, marginTop: 9 }, TABULAR]}>
                    {t('home.perYear', { amount: money(yearlySpend, 0) })}
                  </Text>
                  {monthlySpend > 0 && (
                    <Text style={[{ fontFamily: FONT.text500, fontSize: 12, color: colors.faint, marginTop: 3 }, TABULAR]}>
                      ≈ {altSpend.join('  ·  ')}
                    </Text>
                  )}

                  <View style={{ flexDirection: 'row', marginTop: 20, paddingTop: 18, borderTopWidth: 1, borderTopColor: colors.border }}>
                    <Stat
                      value={String(subscriptions.length)}
                      label={t('home.count', { count: subscriptions.length })}
                      color={colors.text}
                    />
                    <Stat
                      value={nextDays === null ? t('common.none') : t('home.daysShort', { count: nextDays })}
                      label={t('home.next')}
                      color={colors.warn}
                      divider
                    />
                    <Stat value={money(monthlySaved, 0)} label={t('home.saved')} color={colors.positive} divider />
                  </View>
                </View>
              </GlassCard>
            </View>

            {/* smart insight */}
            {!touristMode && insight && (
              <View style={{ marginHorizontal: 18, marginTop: 12 }}>
                <InsightCard insight={insight} />
              </View>
            )}

            {/* "still using this?" nudge — on-device smart-cancellation check */}
            {!touristMode && nudge && (
              <View style={{ marginHorizontal: 18, marginTop: 12 }}>
                <ReviewNudgeCard
                  sub={nudge}
                  onYes={() => markUsedToday(nudge.id)}
                  onNo={() => toggleUnused(nudge.id)}
                  onOpen={() => router.push({ pathname: '/subscription/[id]', params: { id: nudge.id } })}
                />
              </View>
            )}

            {/* next-7-days strip */}
            {dueSoonList.length > 0 && (
              <>
                <Text
                  style={{
                    fontFamily: FONT.text700,
                    fontSize: 12,
                    letterSpacing: 1.2,
                    color: colors.dim,
                    paddingHorizontal: 24,
                    paddingTop: 22,
                    paddingBottom: 12,
                  }}
                >
                  {t('home.dueSoon')}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: 18, gap: 9 }}
                >
                  {dueSoonList.map((s) => (
                    <Spring
                      key={s.id}
                      haptic={false}
                      onPress={() => router.push({ pathname: '/subscription/[id]', params: { id: s.id } })}
                    >
                      <GlassCard radius={13}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 13 }}>
                          <BrandLogo brand={getBrand(s.name, s.category)} size={32} />
                          <View>
                            <Text style={{ fontFamily: FONT.text700, fontSize: 13, color: colors.text }}>{s.name}</Text>
                            <Text style={{ fontFamily: FONT.text600, fontSize: 11, color: colors.warn, marginTop: 1 }}>
                              {dueLabel(s.nextPayment)}
                            </Text>
                          </View>
                          <Text style={[{ fontFamily: FONT.display700, fontSize: 13, color: colors.text, marginLeft: 6 }, TABULAR]}>
                            {money(s.price, 2, s.currency)}
                          </Text>
                        </View>
                      </GlassCard>
                    </Spring>
                  ))}
                </ScrollView>
              </>
            )}

            {/* advisor entry chip */}
            {adviceCount > 0 ? (
              <View style={{ paddingHorizontal: 24, paddingTop: 22 }}>
                <Spring onPress={() => router.push('/recommendations')}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 30, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent + '40' }}>
                    <Ionicons name="sparkles-outline" size={15} color={colors.accent} />
                    <Text style={{ fontFamily: FONT.text700, fontSize: 12.5, color: colors.accent }}>
                      {t('advisor.chip')} · {adviceCount}
                    </Text>
                  </View>
                </Spring>
              </View>
            ) : null}

            {/* list label */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 24,
                paddingTop: adviceCount > 0 ? 14 : 24,
                paddingBottom: 12,
              }}
            >
              <Text style={{ fontFamily: FONT.text700, fontSize: 12, letterSpacing: 1.2, color: colors.dim }}>
                {t('home.yourSubscriptions')}
              </Text>
              <Spring
                haptic
                onPress={() => setSort((s) => SORT_ORDER[(SORT_ORDER.indexOf(s) + 1) % SORT_ORDER.length])}
              >
                <Text style={{ fontFamily: FONT.text600, fontSize: 12, color: colors.accent }}>{t(SORT_KEY[sort])}</Text>
              </Spring>
            </View>

            <View style={{ paddingHorizontal: 18, gap: 11 }}>
              {sorted.map((sub) => (
                <SubscriptionCard
                  key={sub.id}
                  sub={sub}
                  onPress={() => router.push({ pathname: '/subscription/[id]', params: { id: sub.id } })}
                  onEdit={() => router.push(`/form?id=${sub.id}`)}
                  onCancel={() => cancelAndSave(sub.id)}
                  onDelete={() => remove(sub.id)}
                />
              ))}
              {touristMode && sorted.length === 0 && (
                <GlassCard radius={18}>
                  <View style={{ padding: 20, alignItems: 'center', gap: 8 }}>
                    <Ionicons name="airplane-outline" size={26} color={colors.faint} />
                    <Text style={{ fontFamily: FONT.text500, fontSize: 13, color: colors.dim, textAlign: 'center', lineHeight: 19 }}>
                      {t('home.touristEmpty')}
                    </Text>
                  </View>
                </GlassCard>
              )}
            </View>
          </ScrollView>
        )}

        {!isEmpty && (
          <Spring
            onPress={() => router.push('/form')}
            scaleTo={0.92}
            style={{
              position: 'absolute',
              right: 18,
              bottom: insets.bottom + 96,
              borderRadius: 26,
              backgroundColor: colors.accent,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.16)',
              shadowColor: '#000',
              shadowOpacity: 0.28,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 8 },
              elevation: 8,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingVertical: 13,
                paddingLeft: 13,
                paddingRight: 22,
              }}
            >
              {/* plus in a soft frosted disc */}
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: 'rgba(26,16,35,0.14)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="add" size={21} color="#1A1023" />
              </View>
              <Text style={{ fontFamily: FONT.display700, fontSize: 16, color: '#1A1023', letterSpacing: 0.2 }}>
                {t('home.add')}
              </Text>
            </View>
          </Spring>
        )}
      </SafeAreaView>
    </Screen>
  );
}

function InsightCard({ insight }: { insight: Insight }) {
  const { colors } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();
  const router = useRouter();
  const months = t('monthsFull', { returnObjects: true }) as string[];

  let msg = '';
  let onPress: (() => void) | undefined;
  const toDetail = (id: string) => () => router.push({ pathname: '/subscription/[id]', params: { id } });

  switch (insight.kind) {
    case 'trialEnds':
      msg = t('insight.trialEnds', { name: insight.sub.name, when: dueLabel(insight.sub.nextPayment) });
      onPress = toDetail(insight.sub.id);
      break;
    case 'priceUp':
      msg = t('insight.priceUp', {
        name: insight.sub.name,
        from: money(insight.from, 2, insight.sub.currency),
        to: money(insight.to, 2, insight.sub.currency),
      });
      onPress = toDetail(insight.sub.id);
      break;
    case 'fx':
      msg = t('insight.fx', {
        name: insight.sub.name,
        pct: Math.round(insight.pct * 100),
        currency: t(`currencyName.${insight.currency}`),
      });
      onPress = toDetail(insight.sub.id);
      break;
    case 'clusterAhead':
      msg = t('insight.clusterAhead', {
        count: insight.count,
        date: formatDate(insight.date),
        amount: money(insight.total, 0),
      });
      onPress = () => router.push({ pathname: '/calendar', params: { focus: insight.date, k: String(Date.now()) } });
      break;
    case 'shareable':
      msg = t('insight.shareable', { name: insight.sub.name });
      onPress = () => router.push(`/form?id=${insight.sub.id}`);
      break;
    case 'unused':
      msg = t('insight.unused', { name: insight.sub.name, amount: money(insight.monthly) });
      onPress = toDetail(insight.sub.id);
      break;
    case 'stale':
      msg = t('insight.stale', { name: insight.sub.name, count: insight.days });
      onPress = toDetail(insight.sub.id);
      break;
    case 'spikeAhead':
      msg = t('insight.spikeAhead', { month: months[insight.month], amount: money(insight.total, 0) });
      onPress = () => router.push('/calendar');
      break;
    case 'categoryHeavy':
      msg = t('insight.categoryHeavy', {
        count: insight.count,
        category: t(`category.${insight.categoryId}`),
        amount: money(insight.monthly, 0),
      });
      onPress = () => router.push('/stats');
      break;
  }

  return (
    <Spring haptic={false} onPress={onPress}>
      <GlassCard radius={13} borderColor={colors.accent + '2E'}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 11,
              backgroundColor: colors.accent + '1C',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="sparkles" size={16} color={colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: FONT.text700, fontSize: 10, letterSpacing: 1.2, color: colors.accent }}>
              {t('insight.label')}
            </Text>
            <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: colors.text, marginTop: 3, lineHeight: 19 }}>
              {msg}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={15} color={colors.faint} />
        </View>
      </GlassCard>
    </Spring>
  );
}

function ReviewNudgeCard({
  sub,
  onYes,
  onNo,
  onOpen,
}: {
  sub: Subscription;
  onYes: () => void;
  onNo: () => void;
  onOpen: () => void;
}) {
  const { colors } = useSettings();
  const { t } = useTranslation();
  return (
    <GlassCard radius={13} borderColor={colors.warn + '33'}>
      <View style={{ padding: 14 }}>
        <Spring haptic={false} onPress={onOpen}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <BrandLogo brand={getBrand(sub.name, sub.category)} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONT.text700, fontSize: 10, letterSpacing: 1.2, color: colors.warn }}>
                {t('nudge.label')}
              </Text>
              <Text style={{ fontFamily: FONT.text600, fontSize: 13.5, color: colors.text, marginTop: 3, lineHeight: 18 }}>
                {t('nudge.q', { name: sub.name })}
              </Text>
            </View>
          </View>
        </Spring>
        <View style={{ flexDirection: 'row', gap: 9, marginTop: 13 }}>
          <GhostButton icon="checkmark" label={t('nudge.yes')} onPress={onYes} paddingV={11} fontSize={13} radius={12} style={{ flex: 1 }} />
          <AccentButton
            color={colors.warn}
            textColor="#1a0d08"
            icon="flag"
            label={t('nudge.no')}
            onPress={onNo}
            paddingV={11}
            fontSize={13}
            radius={12}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </GlassCard>
  );
}

function Stat({ value, label, color, divider }: { value: string; label: string; color: string; divider?: boolean }) {
  const { colors } = useSettings();
  return (
    <View style={{ flex: 1, borderLeftWidth: divider ? 1 : 0, borderLeftColor: colors.border, paddingLeft: divider ? 16 : 0 }}>
      <Text style={[{ fontFamily: FONT.display700, fontSize: 19, color }, TABULAR]}>{value}</Text>
      <Text style={{ fontFamily: FONT.text500, fontSize: 11, color: colors.faint, marginTop: 3 }}>{label}</Text>
    </View>
  );
}

// Empty state = one-tap quick start. A grid of popular service chips; tap a few
// → "Add" drops them all in at once. Removes the cold-start friction of filling
// a single form, and instantly populates the app for demos.
function EmptyState({ onAdd }: { onAdd: () => void }) {
  const { colors, reminderDays } = useSettings();
  const { t } = useTranslation();
  const { add } = useSubscriptions();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const items = useMemo(() => resolveQuickPicks(), []);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const PAD = 22;

  function toggle(match: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      next.has(match) ? next.delete(match) : next.add(match);
      return next;
    });
  }

  function addPicked() {
    for (const input of buildQuickPickInputs(picked, reminderDays)) add(input);
    // list becomes non-empty → HomeScreen re-renders into the list view.
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: PAD, paddingTop: 2, paddingBottom: 16 }}>
        <Kicker label={t('home.emptyKicker')} />
        <Text style={{ fontFamily: FONT.display700, fontSize: 28, color: colors.text, letterSpacing: -0.8, marginTop: 10, lineHeight: 33 }}>
          {t('home.quickTitle')}
        </Text>
        <Text style={{ fontFamily: FONT.text500, fontSize: 14, color: colors.dim, marginTop: 7, lineHeight: 20 }}>
          {t('home.quickSub')}
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: insets.bottom + (picked.size > 0 ? 170 : 120) }}>
        <QuickPickGrid items={items} picked={picked} onToggle={toggle} width={width - PAD * 2} />
        {picked.size === 0 && (
          <Pressable onPress={onAdd} hitSlop={8} style={{ alignItems: 'center', marginTop: 22 }}>
            <Text style={{ fontFamily: FONT.text600, fontSize: 13.5, color: colors.accent }}>{t('home.addManually')}</Text>
          </Pressable>
        )}
      </ScrollView>

      {picked.size > 0 && (
        <View style={{ position: 'absolute', left: PAD, right: PAD, bottom: insets.bottom + 108 }}>
          <AccentButton
            color={colors.accent}
            icon="checkmark"
            label={t('onboarding.addN', { count: picked.size })}
            onPress={addPicked}
            paddingV={16}
            fontSize={16}
          />
        </View>
      )}
    </View>
  );
}

// Small accent kicker badge under the logo fan — fades + rises in last.
function Kicker({ label }: { label: string }) {
  const { colors } = useSettings();
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(520, withSpring(1, { damping: 14, stiffness: 150 }));
  }, []);
  const style = useAnimatedStyle(() => ({
    opacity: v.value,
    transform: [{ translateY: (1 - v.value) * 10 }],
  }));
  return (
    <Animated.View
      style={[
        { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 18 },
        style,
      ]}
    >
      <Ionicons name="sparkles" size={13} color={colors.accent} />
      <Text style={{ fontFamily: FONT.text700, fontSize: 11, letterSpacing: 1.6, color: colors.accent }}>
        {label.toUpperCase()}
      </Text>
    </Animated.View>
  );
}
