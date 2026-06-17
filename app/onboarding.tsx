import { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/cancly/screen';
import { AccentButton } from '@/components/cancly/accent-button';
import { QuickPickGrid } from '@/components/cancly/quick-pick-grid';
import { useSettings } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { FONT } from '@/lib/theme';
import { buildQuickPickInputs, resolveQuickPicks } from '@/lib/quick-picks';
import { completeOnboarding } from '@/lib/onboarding';

const H_PAD = 22;

export default function OnboardingScreen() {
  const { colors, reminderDays } = useSettings();
  const { t } = useTranslation();
  const router = useRouter();
  const { add } = useSubscriptions();
  const { width } = useWindowDimensions();

  const [step, setStep] = useState<0 | 1>(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const items = useMemo(() => resolveQuickPicks(), []);

  function toggle(match: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(match)) next.delete(match);
      else next.add(match);
      return next;
    });
  }

  async function finish(withPicks: boolean) {
    if (withPicks) {
      for (const input of buildQuickPickInputs(picked, reminderDays)) add(input);
    }
    await completeOnboarding();
    router.replace('/');
  }

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }}>
        {step === 0 ? (
          <Animated.View entering={FadeIn.duration(300)} style={{ flex: 1, paddingHorizontal: 26, justifyContent: 'space-between' }}>
            <View />
            <View>
              <View
                style={{
                  width: 84,
                  height: 84,
                  borderRadius: 22,
                  backgroundColor: colors.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.2)',
                }}
              >
                <Ionicons name="cut" size={38} color="#1A1023" />
              </View>
              <Text style={{ fontFamily: FONT.display700, fontSize: 34, color: colors.text, letterSpacing: -1, marginTop: 26, lineHeight: 40 }}>
                {t('onboarding.welcomeTitle')}
              </Text>
              <Text style={{ fontFamily: FONT.text500, fontSize: 15, color: colors.dim, marginTop: 12, lineHeight: 23 }}>
                {t('onboarding.welcomeSub')}
              </Text>

              <View style={{ marginTop: 30, gap: 18 }}>
                <Feature icon="albums-outline" title={t('onboarding.f1Title')} sub={t('onboarding.f1Sub')} />
                <Feature icon="notifications-outline" title={t('onboarding.f2Title')} sub={t('onboarding.f2Sub')} />
                <Feature icon="trending-down-outline" title={t('onboarding.f3Title')} sub={t('onboarding.f3Sub')} />
              </View>
            </View>

            <View style={{ paddingBottom: 18 }}>
              <AccentButton color={colors.accent} label={t('onboarding.next')} icon="arrow-forward" onPress={() => setStep(1)} paddingV={17} fontSize={16} />
            </View>
          </Animated.View>
        ) : (
          <Animated.View entering={FadeInDown.duration(300)} style={{ flex: 1 }}>
            <View style={{ paddingHorizontal: H_PAD, paddingTop: 16, paddingBottom: 14 }}>
              <Text style={{ fontFamily: FONT.display700, fontSize: 26, color: colors.text, letterSpacing: -0.6 }}>
                {t('onboarding.pickTitle')}
              </Text>
              <Text style={{ fontFamily: FONT.text500, fontSize: 13.5, color: colors.dim, marginTop: 4 }}>
                {t('onboarding.pickSub')}
              </Text>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: 20 }}>
              <QuickPickGrid items={items} picked={picked} onToggle={toggle} width={width - H_PAD * 2} />
            </ScrollView>

            <View style={{ paddingHorizontal: H_PAD, paddingTop: 8, paddingBottom: 14, gap: 12 }}>
              <AccentButton
                color={colors.accent}
                icon="checkmark"
                label={picked.size > 0 ? t('onboarding.addN', { count: picked.size }) : t('onboarding.skip')}
                onPress={() => finish(picked.size > 0)}
                paddingV={16}
                fontSize={16}
              />
              {picked.size > 0 && (
                <Pressable onPress={() => finish(false)} hitSlop={8} style={{ alignItems: 'center' }}>
                  <Text style={{ fontFamily: FONT.text600, fontSize: 13, color: colors.faint }}>{t('onboarding.skip')}</Text>
                </Pressable>
              )}
            </View>
          </Animated.View>
        )}
      </SafeAreaView>
    </Screen>
  );
}

function Feature({ icon, title, sub }: { icon: keyof typeof Ionicons.glyphMap; title: string; sub: string }) {
  const { colors } = useSettings();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: 12,
          backgroundColor: colors.accent + '1C',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={20} color={colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: FONT.text700, fontSize: 14.5, color: colors.text }}>{title}</Text>
        <Text style={{ fontFamily: FONT.text500, fontSize: 12.5, color: colors.dim, marginTop: 1 }}>{sub}</Text>
      </View>
    </View>
  );
}
