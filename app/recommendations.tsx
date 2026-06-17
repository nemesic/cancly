import { useMemo } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/cancly/screen';
import { GlassCard } from '@/components/cancly/glass-card';
import { Spring } from '@/components/cancly/spring';
import VerdictCard from '@/components/cancly/verdict-card';
import { useSettings } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { getVerdict, type Lever } from '@/lib/advisor';
import { scheduleRecheck } from '@/lib/notifications';
import { FONT } from '@/lib/theme';

const RANK = { cancel: 0, review: 1, keep: 2 } as const;

export default function RecommendationsScreen() {
  const { colors, currency: base } = useSettings();
  const { t } = useTranslation();
  const router = useRouter();
  const { subscriptions } = useSubscriptions();

  const items = useMemo(() => {
    return subscriptions
      .map((sub) => ({ sub, verdict: getVerdict(sub, subscriptions, base) }))
      .filter((x) => x.verdict.call !== 'keep')
      .sort((a, b) => RANK[a.verdict.call] - RANK[b.verdict.call]);
  }, [subscriptions, base]);

  function onLever(subId: string, lever: Lever) {
    const target = subscriptions.find((s) => s.id === subId);
    if (!target) return;
    if (lever.kind === 'split' || lever.kind === 'logUsage') router.push(`/form?id=${subId}`);
    else if (lever.kind === 'recheck') scheduleRecheck(target, lever.days);
  }

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10 }}>
          <Spring onPress={() => router.back()}>
            <GlassCard radius={13}>
              <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="chevron-back" size={20} color={colors.text} />
              </View>
            </GlassCard>
          </Spring>
          <Text style={{ fontFamily: FONT.display700, fontSize: 20, color: colors.text }}>{t('advisor.list.title')}</Text>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 18, paddingBottom: 40, gap: 14 }}>
          {items.length === 0 ? (
            <Text style={{ fontFamily: FONT.text500, fontSize: 14, color: colors.dim, textAlign: 'center', marginTop: 40 }}>
              {t('advisor.list.empty')}
            </Text>
          ) : (
            items.map(({ sub, verdict }) => (
              <View key={sub.id} style={{ gap: 8 }}>
                <Spring onPress={() => router.push(`/subscription/${sub.id}`)}>
                  <Text style={{ fontFamily: FONT.text700, fontSize: 14, color: colors.text, paddingHorizontal: 4 }}>{sub.name}</Text>
                </Spring>
                <VerdictCard verdict={verdict} sub={sub} onLever={(l) => onLever(sub.id, l)} />
              </View>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
