import { useMemo } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/cancly/screen';
import { GlassCard } from '@/components/cancly/glass-card';
import { Spring } from '@/components/cancly/spring';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { FONT, TABULAR } from '@/lib/theme';
import { formatDate } from '@/lib/format';
import { buildActivity, savedInWindow, type ActivityEvent } from '@/lib/activity';

const WINDOW_DAYS = 30;

export default function ActivityScreen() {
  const { colors } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();
  const router = useRouter();
  const { subscriptions, cancellations } = useSubscriptions();

  const events = useMemo(() => buildActivity(subscriptions, cancellations), [subscriptions, cancellations]);
  const saved = useMemo(() => savedInWindow(cancellations, WINDOW_DAYS), [cancellations]);
  const cancelledInWindow = useMemo(() => {
    const cutoff = Date.now() - WINDOW_DAYS * 86_400_000;
    return cancellations.filter((c) => new Date(c.cancelledAt).getTime() >= cutoff).length;
  }, [cancellations]);

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        {/* top bar */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 2, paddingBottom: 10 }}>
          <Spring onPress={() => router.back()}>
            <GlassCard radius={13}>
              <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="chevron-back" size={20} color={colors.text} />
              </View>
            </GlassCard>
          </Spring>
          <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: colors.dim }}>{t('activity.title')}</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40 }}>
          {/* 30-day recap */}
          <GlassCard radius={20} borderColor={colors.positive + '40'}>
            <View style={{ padding: 20 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <MaterialCommunityIcons name="piggy-bank-outline" size={16} color={colors.positive} />
                <Text style={{ fontFamily: FONT.text700, fontSize: 10.5, letterSpacing: 1.2, color: colors.positive }}>
                  {t('activity.eyebrow')}
                </Text>
              </View>
              <Text style={[{ fontFamily: FONT.display700, fontSize: 34, color: colors.text, letterSpacing: -0.5, marginTop: 10 }, TABULAR]}>
                {money(saved, 0)}
              </Text>
              <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: colors.dim, marginTop: 6, lineHeight: 19 }}>
                {cancelledInWindow > 0
                  ? t('activity.recapSub', { count: cancelledInWindow })
                  : t('activity.recapSubNone')}
              </Text>
            </View>
          </GlassCard>

          {/* timeline */}
          {events.length === 0 ? (
            <GlassCard radius={20} style={{ marginTop: 14 }}>
              <View style={{ padding: 20 }}>
                <Text style={{ fontFamily: FONT.text500, fontSize: 13, color: colors.dim, lineHeight: 20 }}>
                  {t('activity.empty')}
                </Text>
              </View>
            </GlassCard>
          ) : (
            <>
              <Text style={{ fontFamily: FONT.text700, fontSize: 12, letterSpacing: 0.8, color: colors.dim, marginTop: 22, marginBottom: 12, marginLeft: 4 }}>
                {t('activity.timeline')}
              </Text>
              <GlassCard radius={13}>
                <View>
                  {events.map((e, i) => (
                    <Row
                      key={`${e.kind}-${e.id}-${e.date}-${i}`}
                      event={e}
                      first={i === 0}
                      onPress={e.kind === 'cancelled' ? undefined : () => router.push({ pathname: '/subscription/[id]', params: { id: e.id } })}
                    />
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

function Row({ event, first, onPress }: { event: ActivityEvent; first: boolean; onPress?: () => void }) {
  const { colors } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();

  let icon: keyof typeof Ionicons.glyphMap = 'ellipse';
  let tint = colors.accent;
  let label = event.name;
  let right: React.ReactNode = null;

  switch (event.kind) {
    case 'cancelled':
      icon = 'checkmark';
      tint = colors.positive;
      label = t('activity.cancelled', { name: event.name });
      right = (
        <Text style={[{ fontFamily: FONT.display700, fontSize: 14, color: colors.positive }, TABULAR]}>
          +{money(event.monthlySaved)}{t('savings.perMonthSmall')}
        </Text>
      );
      break;
    case 'price': {
      const up = event.to > event.from;
      icon = up ? 'trending-up' : 'trending-down';
      tint = up ? colors.warn : colors.positive;
      label = t(up ? 'activity.priceUp' : 'activity.priceDown', { name: event.name });
      right = (
        <Text style={[{ fontFamily: FONT.text700, fontSize: 12.5, color: tint }, TABULAR]}>
          {money(event.from, 2, event.currency)} → {money(event.to, 2, event.currency)}
        </Text>
      );
      break;
    }
    case 'added':
      icon = 'add';
      tint = colors.accent;
      label = t('activity.added', { name: event.name });
      break;
  }

  const body = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.border,
      }}
    >
      <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: tint + '1A', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={16} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: FONT.text700, fontSize: 13.5, color: colors.text }} numberOfLines={1}>
          {label}
        </Text>
        <Text style={{ fontFamily: FONT.text500, fontSize: 11.5, color: colors.faint, marginTop: 2 }}>
          {formatDate(event.date)}
        </Text>
      </View>
      {right}
    </View>
  );

  return onPress ? (
    <Spring haptic={false} onPress={onPress}>
      {body}
    </Spring>
  ) : (
    body
  );
}
