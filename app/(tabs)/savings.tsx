import { useEffect, useMemo } from 'react';
import { View, Text, ScrollView, Share, Pressable } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/cancly/screen';
import { GlassCard } from '@/components/cancly/glass-card';
import { BrandLogo } from '@/components/cancly/brand-logo';
import { AccentButton, GhostButton } from '@/components/cancly/accent-button';
import { CountUp } from '@/components/cancly/count-up';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { FONT, TABULAR } from '@/lib/theme';
import { getBrand } from '@/lib/brands';
import { daysUntil, dueLabel, formatDate, parseISODate, splitShare, toMonthly } from '@/lib/format';
import { convert } from '@/lib/rates';
import { earnedCount, getBadges, getLevel, type Badge, type LevelTier } from '@/lib/achievements';

const LEVEL_EMOJI: Record<LevelTier, string> = { none: '🌱', bronze: '🥉', silver: '🥈', gold: '🥇', legend: '👑' };
const LEVEL_ORDER: LevelTier[] = ['none', 'bronze', 'silver', 'gold', 'legend'];
const nextTierName = (tier: LevelTier): LevelTier => LEVEL_ORDER[Math.min(LEVEL_ORDER.length - 1, LEVEL_ORDER.indexOf(tier) + 1)];

export default function SavingsScreen() {
  const { colors, currency: base } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();
  const { subscriptions, monthlySaved, cancellations, cancelAndSave, markUsedToday } = useSubscriptions();
  const insets = useSafeAreaInsets();

  const review = useMemo(
    () =>
      subscriptions
        .filter((s) => s.unused || (s.isTrial && daysUntil(s.nextPayment) <= 7))
        .sort((a, b) => daysUntil(a.nextPayment) - daysUntil(b.nextPayment)),
    [subscriptions]
  );

  const potential = useMemo(
    () =>
      subscriptions
        .filter((s) => s.unused)
        .reduce((sum, s) => sum + convert(toMonthly(splitShare(s.price, s.splitWith), s.cycle), s.currency ?? base, base), 0),
    [subscriptions, base]
  );

  const shared = useMemo(() => {
    const list = subscriptions.filter((s) => s.splitWith && s.splitWith > 1);
    let yourShare = 0;
    let saved = 0;
    for (const s of list) {
      const full = convert(toMonthly(s.price, s.cycle), s.currency ?? base, base);
      const mine = full / (s.splitWith ?? 1);
      yourShare += mine;
      saved += full - mine;
    }
    return { count: list.length, yourShare, saved };
  }, [subscriptions, base]);

  const yearlySaved = monthlySaved * 12;
  const usdToBase = useMemo(() => (usd: number) => convert(usd, '$', base), [base]);
  const level = useMemo(() => getLevel(yearlySaved, usdToBase), [yearlySaved, usdToBase]);
  const badges = useMemo(
    () => getBadges(subscriptions, cancellations, yearlySaved, usdToBase),
    [subscriptions, cancellations, yearlySaved, usdToBase]
  );

  function onShare() {
    Share.share({
      message: t('savings.shareMsg', { year: money(yearlySaved, 0), count: cancellations.length }),
    }).catch(() => {});
  }

  const growth = useMemo(() => {
    const now = new Date();
    const monthNames = t('months', { returnObjects: true }) as string[];
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i) + 1, 0);
      const rate = cancellations
        .filter((c) => parseISODate(c.cancelledAt) <= d)
        .reduce((sum, c) => sum + c.monthlySaved, 0);
      return { label: monthNames[d.getMonth()], rate, current: i === 5 };
    });
  }, [cancellations, t]);
  const growthMax = Math.max(...growth.map((g) => g.rate), 1);

  const trials = useMemo(
    () => subscriptions.filter((s) => s.isTrial).sort((a, b) => daysUntil(a.nextPayment) - daysUntil(b.nextPayment)),
    [subscriptions]
  );

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={{ paddingHorizontal: 24, paddingTop: 6, paddingBottom: 14 }}>
          <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: colors.dim }}>{t('savings.eyebrow')}</Text>
          <Text style={{ fontFamily: FONT.display700, fontSize: 26, color: colors.text, letterSpacing: -0.6, marginTop: 2 }}>
            {t('savings.title')}
          </Text>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 110 }}>
          {/* saved hero */}
          <View
            style={{
              borderRadius: 13,
              backgroundColor: colors.positive,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.16)',
              padding: 24,
              shadowColor: '#000',
              shadowOpacity: 0.22,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 8 },
              elevation: 6,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <MaterialCommunityIcons name="piggy-bank" size={17} color="#1A1023" />
              <Text style={{ fontFamily: FONT.text700, fontSize: 13, color: '#1A1023' }}>
                {t('savings.savedLabel')}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 6 }}>
              <CountUp
                value={Math.round(monthlySaved)}
                prefixCurrency
                style={[{ fontFamily: FONT.display700, fontSize: 52, color: '#1A1023', letterSpacing: 0.5, lineHeight: 62, includeFontPadding: false }, TABULAR]}
              />
              <Text style={{ fontFamily: FONT.display700, fontSize: 24, color: '#1A1023', marginTop: 11, includeFontPadding: false }}>{t('savings.perMonthBig')}</Text>
            </View>
            <Text style={[{ fontFamily: FONT.text600, fontSize: 13, color: 'rgba(26,16,35,0.72)', marginTop: 10 }, TABULAR]}>
              {t('savings.savedSub', { amount: money(monthlySaved * 12, 0), count: cancellations.length })}
            </Text>
          </View>

          {yearlySaved > 0 && (
            <GlassCard radius={13} style={{ marginTop: 12 }}>
              <View style={{ padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 9,
                        backgroundColor: colors.accentSoft,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 15 }}>{LEVEL_EMOJI[level.tier]}</Text>
                    </View>
                    <Text style={{ fontFamily: FONT.text700, fontSize: 13, color: colors.text }}>
                      {t(`level.${level.tier}`)}
                    </Text>
                  </View>
                  <Pressable hitSlop={8} onPress={onShare}>
                    <Ionicons name="share-social-outline" size={19} color={colors.accent} />
                  </Pressable>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
                  <Text style={[{ fontFamily: FONT.display700, fontSize: 21, color: colors.text }, TABULAR]}>
                    {money(yearlySaved, 0)}
                  </Text>
                  {level.nextThreshold ? (
                    <Text style={[{ fontFamily: FONT.text500, fontSize: 12.5, color: colors.faint, marginBottom: 2 }, TABULAR]}>
                      / {money(level.nextThreshold, 0)} {t('stats.perYear')}
                    </Text>
                  ) : null}
                </View>

                <View style={{ height: 8, borderRadius: 5, backgroundColor: colors.glass, overflow: 'hidden', marginTop: 10 }}>
                  <View
                    style={{
                      width: `${Math.max(4, Math.round(level.ratio * 100))}%`,
                      height: '100%',
                      borderRadius: 5,
                      backgroundColor: colors.accent,
                    }}
                  />
                </View>
                <Text style={[{ fontFamily: FONT.text500, fontSize: 11.5, color: colors.dim, marginTop: 8 }, TABULAR]}>
                  {level.nextThreshold
                    ? t('level.next', {
                        tier: t(`level.${nextTierName(level.tier)}`),
                        amount: money(Math.max(0, level.nextThreshold - yearlySaved), 0),
                      })
                    : t('level.maxed')}
                </Text>
              </View>
            </GlassCard>
          )}

          {/* identity badges — what you've unlocked, what's left */}
          {subscriptions.length > 0 && (
            <>
              <Text style={{ fontFamily: FONT.text700, fontSize: 12, letterSpacing: 0.8, color: colors.dim, marginTop: 22, marginBottom: 12, marginLeft: 4 }}>
                {t('badge.section')} · {earnedCount(badges)}/{badges.length}
              </Text>
              <GlassCard radius={13}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: 12, gap: 10 }}>
                  {badges.map((b) => (
                    <BadgeChip key={b.id} badge={b} />
                  ))}
                </ScrollView>
              </GlassCard>
            </>
          )}

          {cancellations.length > 0 && (
            <>
              <Text style={{ fontFamily: FONT.text700, fontSize: 12, letterSpacing: 0.8, color: colors.dim, marginTop: 22, marginBottom: 12, marginLeft: 4 }}>
                {t('savings.growth')}
              </Text>
              <GlassCard radius={13}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', padding: 18, paddingTop: 20, gap: 8 }}>
                  {growth.map((g, i) => (
                    <GrowthBar
                      key={i}
                      index={i}
                      ratio={g.rate / growthMax}
                      amount={money(g.rate, 0)}
                      label={g.label}
                      current={g.current}
                    />
                  ))}
                </View>
              </GlassCard>
            </>
          )}

          {/* potential savings */}
          {potential > 0 && (
            <GlassCard radius={13} style={{ marginTop: 12 }} borderColor={colors.warn + '3D'}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15 }}>
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 11,
                    backgroundColor: colors.warn + '1F',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="flag" size={17} color={colors.warn} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: FONT.text700, fontSize: 14, color: colors.text }}>{t('savings.potential')}</Text>
                  <Text style={{ fontFamily: FONT.text500, fontSize: 11.5, color: colors.dim, marginTop: 1 }}>
                    {t('savings.potentialSub')}
                  </Text>
                </View>
                <Text style={[{ fontFamily: FONT.display700, fontSize: 16, color: colors.warn }, TABULAR]}>
                  {money(potential)}{t('savings.perMonthSmall')}
                </Text>
              </View>
            </GlassCard>
          )}

          {/* shared plans overview */}
          {shared.count > 0 && (
            <GlassCard radius={13} style={{ marginTop: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15 }}>
                <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="people" size={18} color={colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: FONT.text700, fontSize: 14, color: colors.text }}>{t('savings.sharedTitle')}</Text>
                  <Text style={{ fontFamily: FONT.text500, fontSize: 11.5, color: colors.dim, marginTop: 1 }}>
                    {t('savings.sharedSub', { count: shared.count, saved: money(shared.saved, 0) })}
                  </Text>
                </View>
                <Text style={[{ fontFamily: FONT.display700, fontSize: 16, color: colors.text }, TABULAR]}>
                  {money(shared.yourShare)}{t('savings.perMonthSmall')}
                </Text>
              </View>
            </GlassCard>
          )}

          {/* trial radar */}
          {trials.length > 0 && (
            <>
              <Text style={{ fontFamily: FONT.text700, fontSize: 12, letterSpacing: 0.8, color: colors.dim, marginTop: 22, marginBottom: 12, marginLeft: 4 }}>
                {t('savings.trials')}
              </Text>
              <GlassCard radius={13}>
                <View>
                  {trials.map((s, i) => {
                    const d = Math.max(0, daysUntil(s.nextPayment));
                    const urgent = d <= 3;
                    return (
                      <View
                        key={s.id}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 12,
                          padding: 13,
                          borderTopWidth: i === 0 ? 0 : 1,
                          borderTopColor: colors.border,
                        }}
                      >
                        <BrandLogo brand={getBrand(s.name, s.category)} size={36} />
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontFamily: FONT.text700, fontSize: 14, color: colors.text }}>{s.name}</Text>
                          <Text style={{ fontFamily: FONT.text500, fontSize: 11.5, color: colors.dim, marginTop: 1 }}>
                            {t('savings.trialEnds', { when: dueLabel(s.nextPayment) })}
                          </Text>
                        </View>
                        <View
                          style={{
                            paddingVertical: 5,
                            paddingHorizontal: 10,
                            borderRadius: 9,
                            backgroundColor: (urgent ? colors.warn : colors.accent) + '1F',
                            borderWidth: 1,
                            borderColor: (urgent ? colors.warn : colors.accent) + '45',
                          }}
                        >
                          <Text style={[{ fontFamily: FONT.text700, fontSize: 12, color: urgent ? colors.warn : colors.accent }, TABULAR]}>
                            {t('home.daysShort', { count: d })}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </GlassCard>
            </>
          )}

          {/* review label */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 22, marginBottom: 12, marginLeft: 4 }}>
            <Text style={{ fontFamily: FONT.text700, fontSize: 12, letterSpacing: 0.8, color: colors.warn }}>
              {t('savings.review')}
            </Text>
            {review.length > 0 && (
              <View style={{ backgroundColor: colors.warn, borderRadius: 20, paddingVertical: 2, paddingHorizontal: 8 }}>
                <Text style={{ fontFamily: FONT.display700, fontSize: 11, color: '#1A1023' }}>{review.length}</Text>
              </View>
            )}
          </View>

          {review.length === 0 ? (
            <GlassCard radius={22}>
              <View style={{ padding: 18 }}>
                <Text style={{ fontFamily: FONT.text500, fontSize: 13, color: colors.dim, lineHeight: 20 }}>
                  {t('savings.reviewEmpty')}
                </Text>
              </View>
            </GlassCard>
          ) : (
            <View style={{ gap: 12 }}>
              {review.map((s) => {
                const trialSoon = s.isTrial && daysUntil(s.nextPayment) <= 7;
                const warn = !!s.unused;
                const note = trialSoon
                  ? t('savings.trialEnds', { when: dueLabel(s.nextPayment) })
                  : t('savings.flaggedUnused');
                return (
                  <GlassCard key={s.id} radius={22} borderColor={warn ? colors.warn + '42' : undefined}>
                    <View style={{ padding: 16 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
                        <BrandLogo brand={getBrand(s.name, s.category)} />
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontFamily: FONT.text700, fontSize: 15, color: colors.text }}>{s.name}</Text>
                          <Text style={{ fontFamily: warn ? FONT.text700 : FONT.text600, fontSize: 11, color: warn ? colors.warn : colors.dim, marginTop: 4 }}>
                            {note}
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={[{ fontFamily: FONT.display700, fontSize: 16, color: colors.text }, TABULAR]}>
                            {money(toMonthly(splitShare(s.price, s.splitWith), s.cycle), 2, s.currency)}
                          </Text>
                          <Text style={{ fontFamily: FONT.text500, fontSize: 11, color: colors.faint }}>{t('savings.perMonthSmall')}</Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 9, marginTop: 14 }}>
                        <AccentButton
                          color={colors.warn}
                          textColor="#1a0d08"
                          label={t('savings.cancel')}
                          onPress={() => cancelAndSave(s.id)}
                          paddingV={12}
                          fontSize={14}
                          radius={14}
                          style={{ flex: 1 }}
                        />
                        <GhostButton
                          label={t('savings.keep')}
                          onPress={() => markUsedToday(s.id)}
                          paddingV={12}
                          fontSize={14}
                          radius={14}
                          style={{ flex: 1 }}
                        />
                      </View>
                    </View>
                  </GlassCard>
                );
              })}
            </View>
          )}

          {cancellations.length > 0 && (
            <>
              <Text
                style={{
                  fontFamily: FONT.text700,
                  fontSize: 12,
                  letterSpacing: 0.8,
                  color: colors.dim,
                  marginTop: 22,
                  marginBottom: 12,
                  marginLeft: 4,
                }}
              >
                {t('savings.history')}
              </Text>
              <GlassCard radius={13}>
                <View>
                  {cancellations.slice(0, 12).map((c, i) => (
                    <View
                      key={`${c.id}-${c.cancelledAt}`}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        padding: 14,
                        borderTopWidth: i === 0 ? 0 : 1,
                        borderTopColor: colors.border,
                      }}
                    >
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 10,
                          backgroundColor: colors.accent + '1A',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name="checkmark" size={16} color={colors.accent} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontFamily: FONT.text700, fontSize: 14, color: colors.text }}>{c.name}</Text>
                        <Text style={{ fontFamily: FONT.text500, fontSize: 11.5, color: colors.faint, marginTop: 1 }}>
                          {t('savings.cancelledOn', { date: formatDate(c.cancelledAt) })}
                        </Text>
                      </View>
                      <Text style={[{ fontFamily: FONT.display700, fontSize: 14, color: colors.positive }, TABULAR]}>
                        +{money(c.monthlySaved)}{t('savings.perMonthSmall')}
                      </Text>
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

function BadgeChip({ badge }: { badge: Badge }) {
  const { colors } = useSettings();
  const { t } = useTranslation();
  return (
    <View
      style={{
        width: 96,
        alignItems: 'center',
        gap: 7,
        paddingVertical: 14,
        paddingHorizontal: 8,
        borderRadius: 14,
        backgroundColor: badge.earned ? colors.accentSoft : colors.glass,
        borderWidth: 1,
        borderColor: badge.earned ? colors.accent + '45' : colors.border,
        opacity: badge.earned ? 1 : 0.5,
      }}
    >
      <Text style={{ fontSize: 26 }}>{badge.emoji}</Text>
      <Text numberOfLines={2} style={{ fontFamily: FONT.text700, fontSize: 11, color: colors.text, textAlign: 'center', lineHeight: 14 }}>
        {t(`badge.${badge.id}.name`)}
      </Text>
    </View>
  );
}

function GrowthBar({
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

  const barStyle = useAnimatedStyle(() => ({ height: 8 + h.value * 70 }));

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
