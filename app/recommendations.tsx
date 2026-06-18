import { useCallback, useMemo, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';

import { Screen } from '@/components/cancly/screen';
import { GlassCard } from '@/components/cancly/glass-card';
import { Spring } from '@/components/cancly/spring';
import { RecommendationCard } from '@/components/cancly/recommendation-card';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { getVerdict, type Lever } from '@/lib/advisor';
import { scheduleRecheck } from '@/lib/notifications';
import { splitShare, toMonthly } from '@/lib/format';
import { convert } from '@/lib/rates';
import { FONT, DANGER } from '@/lib/theme';

export default function RecommendationsScreen() {
  const { colors, currency: base } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();
  const router = useRouter();
  const { subscriptions } = useSubscriptions();

  // Bumped to force a recompute of all verdicts (manual refresh, pull-to-refresh,
  // and on focus so time-based staleness re-evaluates when returning here).
  const [nonce, setNonce] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const { cancel, review, potential } = useMemo(() => {
    const monthlyBase = (s: (typeof subscriptions)[number]) =>
      convert(toMonthly(splitShare(s.price, s.splitWith), s.cycle), s.currency ?? base, base);

    const all = subscriptions
      .map((sub) => ({ sub, verdict: getVerdict(sub, subscriptions, base), monthly: monthlyBase(sub) }))
      .filter((x) => x.verdict.call !== 'keep')
      .sort((a, b) => b.monthly - a.monthly);

    return {
      cancel: all.filter((x) => x.verdict.call === 'cancel'),
      review: all.filter((x) => x.verdict.call === 'review'),
      potential: all.reduce((sum, x) => sum + x.monthly, 0),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscriptions, base, nonce]);

  function onRefreshButton() {
    Haptics.selectionAsync();
    refresh();
  }

  function onPullRefresh() {
    setRefreshing(true);
    refresh();
    setRefreshing(false);
  }

  function onLever(subId: string, lever: Lever) {
    const target = subscriptions.find((s) => s.id === subId);
    if (!target) return;
    if (lever.kind === 'split' || lever.kind === 'logUsage') router.push(`/form?id=${subId}`);
    else if (lever.kind === 'recheck') {
      scheduleRecheck(target, lever.days);
      Alert.alert(t('advisor.recheckScheduled', { days: lever.days }));
    }
  }

  const isEmpty = cancel.length === 0 && review.length === 0;

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        {/* top bar */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 2, paddingBottom: 12 }}>
          <Spring onPress={() => router.back()}>
            <GlassCard radius={13}>
              <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="chevron-back" size={20} color={colors.text} />
              </View>
            </GlassCard>
          </Spring>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: FONT.display700, fontSize: 20, color: colors.text, letterSpacing: -0.4 }}>
              {t('advisor.list.title')}
            </Text>
            {potential > 0 && (
              <Text style={{ fontFamily: FONT.text500, fontSize: 12.5, color: colors.positive, marginTop: 1 }}>
                {t('advisor.list.subtitle', { amount: money(potential, 0) })}
              </Text>
            )}
          </View>
          <Spring onPress={onRefreshButton}>
            <GlassCard radius={13}>
              <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="refresh" size={19} color={colors.accent} />
              </View>
            </GlassCard>
          </Spring>
        </View>

        {isEmpty ? (
          <EmptyState />
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 18, paddingBottom: 40 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onPullRefresh} tintColor={colors.accent} />}
          >
            {cancel.length > 0 && (
              <>
                <SectionLabel color={DANGER} label={t('advisor.list.sectionCancel')} count={cancel.length} />
                <View style={{ gap: 12 }}>
                  {cancel.map(({ sub, verdict, monthly }) => (
                    <RecommendationCard
                      key={sub.id}
                      sub={sub}
                      verdict={verdict}
                      monthly={monthly}
                      savings={monthly}
                      onPress={() => router.push(`/subscription/${sub.id}`)}
                      onLever={(l) => onLever(sub.id, l)}
                    />
                  ))}
                </View>
              </>
            )}

            {review.length > 0 && (
              <>
                <SectionLabel color={colors.warn} label={t('advisor.list.sectionReview')} count={review.length} top={cancel.length > 0} />
                <View style={{ gap: 12 }}>
                  {review.map(({ sub, verdict, monthly }) => (
                    <RecommendationCard
                      key={sub.id}
                      sub={sub}
                      verdict={verdict}
                      monthly={monthly}
                      savings={0}
                      onPress={() => router.push(`/subscription/${sub.id}`)}
                      onLever={(l) => onLever(sub.id, l)}
                    />
                  ))}
                </View>
              </>
            )}

            <Text style={{ fontFamily: FONT.text500, fontSize: 11.5, color: colors.faint, textAlign: 'center', marginTop: 24 }}>
              {t('advisor.list.footer')}
            </Text>
          </ScrollView>
        )}
      </SafeAreaView>
    </Screen>
  );
}

function SectionLabel({ color, label, count, top }: { color: string; label: string; count: number; top?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: top ? 24 : 4, marginBottom: 12, marginLeft: 4 }}>
      <Text style={{ fontFamily: FONT.text700, fontSize: 12, letterSpacing: 0.8, color }}>{label}</Text>
      <View style={{ backgroundColor: color, borderRadius: 20, paddingVertical: 2, paddingHorizontal: 8 }}>
        <Text style={{ fontFamily: FONT.display700, fontSize: 11, color: '#1A1023' }}>{count}</Text>
      </View>
    </View>
  );
}

function EmptyState() {
  const { colors } = useSettings();
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 44, gap: 10 }}>
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 22,
          backgroundColor: colors.positive + '1F',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 6,
        }}
      >
        <Ionicons name="shield-checkmark" size={34} color={colors.positive} />
      </View>
      <Text style={{ fontFamily: FONT.display700, fontSize: 22, color: colors.text, letterSpacing: -0.4 }}>
        {t('advisor.list.emptyTitle')}
      </Text>
      <Text style={{ fontFamily: FONT.text500, fontSize: 14, color: colors.dim, textAlign: 'center', lineHeight: 21 }}>
        {t('advisor.list.emptyBody')}
      </Text>
      <Text style={{ fontFamily: FONT.text700, fontSize: 14, color: colors.text, marginTop: 2 }}>
        {t('advisor.list.emptyPraise')}
      </Text>
      <Text style={{ fontFamily: FONT.text500, fontSize: 12, color: colors.faint, textAlign: 'center', lineHeight: 17, marginTop: 8 }}>
        {t('advisor.list.emptyFootnote')}
      </Text>
    </View>
  );
}
