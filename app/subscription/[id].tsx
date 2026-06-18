import { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, Alert, Linking, findNodeHandle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/cancly/screen';
import { GlassCard } from '@/components/cancly/glass-card';
import { BrandLogo } from '@/components/cancly/brand-logo';
import { AccentButton, GhostButton } from '@/components/cancly/accent-button';
import { Spring } from '@/components/cancly/spring';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { FONT, TABULAR } from '@/lib/theme';
import { getCategory } from '@/lib/categories';
import { getBrand, getCatalogBrand } from '@/lib/brands';
import { getCancelGuide } from '@/lib/cancel-guides';
import { type Language } from '@/lib/i18n';
import { cycleShort, cycleWord, daysUntil, dueLabel, formatDate, splitShare, toMonthly } from '@/lib/format';
import { convert } from '@/lib/rates';
import { getVerdict, type Lever } from '@/lib/advisor';
import VerdictCard from '@/components/cancly/verdict-card';
import { scheduleRecheck } from '@/lib/notifications';

export default function DetailScreen() {
  const { colors, currency: base } = useSettings();
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const router = useRouter();
  const { id, focus } = useLocalSearchParams<{ id: string; focus?: string }>();
  const { getById, cancelAndSave, subscriptions } = useSubscriptions();

  const sub = id ? getById(id) : undefined;

  if (!sub) {
    return (
      <Screen>
        <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: FONT.text600, fontSize: 15, color: colors.dim }}>{t('detail.notFound')}</Text>
          <Spring onPress={() => router.back()} style={{ marginTop: 14 }}>
            <Text style={{ fontFamily: FONT.text700, fontSize: 15, color: colors.accent }}>{t('common.back')}</Text>
          </Spring>
        </SafeAreaView>
      </Screen>
    );
  }

  const [showVerdict, setShowVerdict] = useState(false);
  const verdict = getVerdict(sub, subscriptions, base);

  // Deep-link from the "Cancel" notification action → scroll to + briefly
  // highlight the how-to-cancel section so the user lands right on the steps.
  const scrollRef = useRef<ScrollView>(null);
  const cancelRef = useRef<View>(null);
  const [highlightCancel, setHighlightCancel] = useState(false);

  useEffect(() => {
    if (focus !== 'cancel') return;
    const timer = setTimeout(() => {
      const node = scrollRef.current;
      const target = cancelRef.current;
      const handle = node ? findNodeHandle(node) : null;
      if (node && target && handle != null) {
        target.measureLayout(
          handle,
          (_x, y) => node.scrollTo({ y: Math.max(0, y - 16), animated: true }),
          () => {}
        );
      }
      setHighlightCancel(true);
    }, 350);
    return () => clearTimeout(timer);
  }, [focus]);

  useEffect(() => {
    if (!highlightCancel) return;
    const t = setTimeout(() => setHighlightCancel(false), 2400);
    return () => clearTimeout(t);
  }, [highlightCancel]);

  function onLever(lever: Lever) {
    switch (lever.kind) {
      case 'split':
      case 'logUsage':
        router.push(`/form?id=${sub!.id}`);
        break;
      case 'recheck':
        scheduleRecheck(sub!, lever.days);
        Alert.alert(t('advisor.recheckScheduled', { days: lever.days }));
        break;
      case 'cheaperPlan':
      case 'annual':
        // informational only — no destructive action
        break;
    }
  }

  const cat = getCategory(sub.category);
  const days = daysUntil(sub.nextPayment);
  const dueSoon = days >= 0 && days <= 3;

  const guide = getCancelGuide(getCatalogBrand(sub.name)?.cancelGuideId, i18n.language as Language);
  const steps =
    guide?.steps ??
    (t('detail.steps', {
      returnObjects: true,
      name: sub.name,
      date: formatDate(sub.nextPayment),
    }) as string[]);

  function onCancel() {
    Alert.alert(
      t('form.cancelTitle'),
      t('form.cancelMsg', { name: sub!.name }),
      [
        { text: t('form.back'), style: 'cancel' },
        {
          text: t('form.cancelledBtn'),
          onPress: () => {
            cancelAndSave(sub!.id);
            router.back();
          },
        },
      ]
    );
  }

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
          <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: colors.dim }}>{t('detail.title')}</Text>
          <Spring onPress={() => router.push(`/form?id=${sub.id}`)}>
            <GlassCard radius={13}>
              <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="pencil" size={17} color={colors.text} />
              </View>
            </GlassCard>
          </Spring>
        </View>

        <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={{ alignItems: 'center', paddingTop: 8, paddingHorizontal: 22 }}>
            <BrandLogo brand={getBrand(sub.name, sub.category)} size={78} />
            <Text style={{ fontFamily: FONT.display700, fontSize: 24, color: colors.text, marginTop: 14, letterSpacing: -0.4 }}>
              {sub.name}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 13, borderRadius: 30, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.border }}>
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: cat.color }} />
                <Text style={{ fontFamily: FONT.text600, fontSize: 12, color: colors.text }}>{t(`category.${sub.category}`)}</Text>
              </View>
              <View style={{ paddingVertical: 6, paddingHorizontal: 13, borderRadius: 30, backgroundColor: (dueSoon ? colors.warn : colors.accent) + '22', borderWidth: 1, borderColor: (dueSoon ? colors.warn : colors.accent) + '48' }}>
                <Text style={{ fontFamily: FONT.text700, fontSize: 12, color: dueSoon ? colors.warn : colors.accent }}>
                  {sub.isTrial ? `${t('badge.trial')} · ` : ''}{dueLabel(sub.nextPayment)}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 18 }}>
              <Text style={[{ fontFamily: FONT.display700, fontSize: 38, color: colors.text, letterSpacing: -1.5 }, TABULAR]}>
                {money(sub.price, 2, sub.currency)}
              </Text>
              <Text style={{ fontFamily: FONT.text600, fontSize: 18, color: colors.dim, marginBottom: 5 }}>
                {' '}/ {cycleWord(sub.cycle)}
              </Text>
            </View>
            <Text style={[{ fontFamily: FONT.text500, fontSize: 13, color: colors.faint, marginTop: 6 }, TABULAR]}>
              {t('home.perYear', { amount: money(toMonthly(sub.price, sub.cycle) * 12, 0, sub.currency) })}
            </Text>
          </View>

          <View style={{ paddingHorizontal: 18, marginTop: 22, gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <FactCard label={t('detail.nextCharge')} value={formatDate(sub.nextPayment)} hint={dueLabel(sub.nextPayment)} hintColor={dueSoon ? colors.warn : undefined} />
              {sub.splitWith && sub.splitWith > 1 ? (
                <FactCard
                  label={t('detail.yourShare')}
                  value={money(toMonthly(splitShare(sub.price, sub.splitWith), sub.cycle), 2, sub.currency)}
                  hint={`÷${sub.splitWith} · ${money(toMonthly(sub.price, sub.cycle), 2, sub.currency)}`}
                />
              ) : sub.currency && sub.currency !== base ? (
                <FactCard
                  label={t('detail.perMonth')}
                  value={money(convert(toMonthly(sub.price, sub.cycle), sub.currency, base))}
                  hint={`${money(sub.price, 2, sub.currency)} ${cycleShort(sub.cycle)}`}
                />
              ) : sub.cycle !== 'monthly' ? (
                <FactCard
                  label={t('detail.perMonth')}
                  value={money(toMonthly(sub.price, sub.cycle), 2, sub.currency)}
                  hint={`${money(sub.price, 2, sub.currency)} ${cycleShort(sub.cycle)}`}
                />
              ) : (
                <FactCard
                  label={t('detail.perYearLabel')}
                  value={money(sub.price * 12, 0, sub.currency)}
                  hint={t('detail.perDay', { amount: money((sub.price * 12) / 365, 2, sub.currency) })}
                />
              )}
            </View>
            {sub.lastUsed ? (
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <FactCard label={t('detail.lastUsed')} value={formatDate(sub.lastUsed)} />
                <FactCard label={t('detail.remind')} value={t('detail.remindValue', { count: sub.reminderDays ?? 3 })} />
              </View>
            ) : null}

            {sub.sharedWith && sub.sharedWith.length > 0 ? (
              <GlassCard radius={20}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, padding: 16 }}>
                  <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="people" size={18} color={colors.accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: FONT.text700, fontSize: 13, color: colors.text }}>{t('detail.sharedWith')}</Text>
                    <Text style={{ fontFamily: FONT.text500, fontSize: 12.5, color: colors.dim, marginTop: 2 }}>
                      {t('detail.sharedYouAnd', { names: sub.sharedWith.join(', ') })}
                    </Text>
                  </View>
                </View>
              </GlassCard>
            ) : null}

            {/* Cancly recommendation */}
            <Spring onPress={() => setShowVerdict((v) => !v)}>
              <GlassCard radius={20}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, padding: 16 }}>
                  <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="sparkles-outline" size={18} color={colors.accent} />
                  </View>
                  <Text style={{ flex: 1, fontFamily: FONT.text700, fontSize: 13.5, color: colors.text }}>
                    {t('advisor.button')}
                  </Text>
                  <Ionicons name={showVerdict ? 'chevron-up' : 'chevron-down'} size={18} color={colors.faint} />
                </View>
              </GlassCard>
            </Spring>

            {showVerdict ? <VerdictCard verdict={verdict} sub={sub} onLever={onLever} /> : null}

            {/* how to cancel */}
            <View
              ref={cancelRef}
              collapsable={false}
              style={highlightCancel ? { borderRadius: 24, borderWidth: 1.5, borderColor: colors.accent } : undefined}
            >
            <GlassCard radius={24} intensity={24}>
              <View style={{ padding: 20 }}>
                <Text style={{ fontFamily: FONT.text700, fontSize: 13, color: colors.text, marginBottom: 16 }}>{t('detail.howTo')}</Text>
                <View style={{ gap: 14 }}>
                  {steps.map((step, i) => (
                    <View key={i} style={{ flexDirection: 'row', gap: 13 }}>
                      <View style={{ width: 26, height: 26, borderRadius: 9, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent + '4d', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ fontFamily: FONT.display700, fontSize: 13, color: colors.accent }}>{i + 1}</Text>
                      </View>
                      <Text style={{ flex: 1, fontFamily: FONT.text500, fontSize: 13, color: colors.dim, lineHeight: 20, marginTop: 3 }}>
                        {step}
                      </Text>
                    </View>
                  ))}
                </View>

                {guide?.note ? (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
                    <Ionicons name="information-circle-outline" size={15} color={colors.faint} style={{ marginTop: 1 }} />
                    <Text style={{ flex: 1, fontFamily: FONT.text500, fontSize: 12, color: colors.faint, lineHeight: 17 }}>
                      {guide.note}
                    </Text>
                  </View>
                ) : null}

                {guide?.cancelUrl ? (
                  <GhostButton
                    icon="open-outline"
                    label={t('detail.openCancelPage')}
                    onPress={() => Linking.openURL(guide.cancelUrl!).catch(() => {})}
                    tint={colors.accent}
                    radius={14}
                    style={{ marginTop: 16 }}
                  />
                ) : null}
              </View>
            </GlassCard>
            </View>

            {/* price history */}
            {sub.priceHistory && sub.priceHistory.length > 0 && (
              <GlassCard radius={13}>
                <View style={{ padding: 20 }}>
                  <Text style={{ fontFamily: FONT.text700, fontSize: 13, color: colors.text, marginBottom: 14 }}>
                    {t('detail.priceHistory')}
                  </Text>
                  <View style={{ gap: 12 }}>
                    {sub.priceHistory
                      .map((h, i, arr) => ({ from: h.price, to: arr[i + 1]?.price ?? sub.price, date: h.changedAt }))
                      .reverse()
                      .map((row, i) => {
                        const up = row.to > row.from;
                        return (
                          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <Ionicons name={up ? 'arrow-up' : 'arrow-down'} size={14} color={up ? colors.warn : colors.accent} />
                            <Text style={[{ flex: 1, fontFamily: FONT.text600, fontSize: 13.5, color: colors.text }, TABULAR]}>
                              {money(row.from, 2, sub.currency)} → {money(row.to, 2, sub.currency)}
                            </Text>
                            <Text style={{ fontFamily: FONT.text500, fontSize: 12, color: colors.faint }}>
                              {formatDate(row.date)}
                            </Text>
                          </View>
                        );
                      })}
                  </View>
                </View>
              </GlassCard>
            )}

            <View style={{ flexDirection: 'row', gap: 11, marginTop: 6 }}>
              <AccentButton
                color={colors.warn}
                textColor="#1a0d08"
                label={t('detail.cancelSub')}
                onPress={onCancel}
                paddingV={16}
                radius={18}
                style={{ flex: 1.4 }}
              />
              <GhostButton
                label={t('detail.edit')}
                onPress={() => router.push(`/form?id=${sub.id}`)}
                paddingV={16}
                radius={18}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

function FactCard({ label, value, hint, hintColor }: { label: string; value: string; hint?: string; hintColor?: string }) {
  const { colors } = useSettings();
  return (
    <GlassCard radius={13} style={{ flex: 1 }}>
      <View style={{ padding: 16 }}>
        <Text style={{ fontFamily: FONT.text600, fontSize: 11, color: colors.faint }}>{label}</Text>
        <Text style={{ fontFamily: FONT.display700, fontSize: 18, color: colors.text, marginTop: 5 }}>{value}</Text>
        {hint ? (
          <Text numberOfLines={1} style={{ fontFamily: FONT.text600, fontSize: 11, color: hintColor ?? colors.faint, marginTop: 3 }}>
            {hint}
          </Text>
        ) : null}
      </View>
    </GlassCard>
  );
}
