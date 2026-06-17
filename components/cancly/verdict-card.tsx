import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { GlassCard } from '@/components/cancly/glass-card';
import { Spring } from '@/components/cancly/spring';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { FONT, DANGER } from '@/lib/theme';
import type { Subscription } from '@/lib/types';
import type { Lever, Reason, Verdict, VerdictCall } from '@/lib/advisor';

export default function VerdictCard({
  verdict,
  sub,
  onLever,
}: {
  verdict: Verdict;
  sub: Subscription;
  onLever: (lever: Lever) => void;
}) {
  const { colors } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();

  const callColor: Record<VerdictCall, string> = {
    keep: colors.positive,
    review: colors.warn,
    cancel: DANGER,
  };
  const callIcon: Record<VerdictCall, keyof typeof Ionicons.glyphMap> = {
    keep: 'checkmark-circle',
    review: 'alert-circle',
    cancel: 'close-circle',
  };
  const accent = callColor[verdict.call];

  const toneColor = (tone: Reason['tone']) =>
    tone === 'pro' ? colors.positive : tone === 'con' ? accent : colors.faint;

  // Money-valued params are formatted here, never inside translation strings.
  function reasonText(r: Reason): string {
    const p = { ...r.params };
    if (r.key === 'advisor.reason.priceUp') {
      p.from = money(Number(r.params?.from), 2, sub.currency);
      p.to = money(Number(r.params?.to), 2, sub.currency);
    }
    return t(r.key, p);
  }

  function leverText(l: Lever): string {
    switch (l.kind) {
      case 'split':
        return t('advisor.lever.split', { n: l.n, share: money(l.share, 2, l.currency) });
      case 'cheaperPlan':
        return l.planName
          ? t('advisor.lever.cheaperPlan', { planName: l.planName, price: money(l.price, 2, l.currency), save: money(l.save, 2, l.currency) })
          : t('advisor.lever.cheaperPlanNoName', { price: money(l.price, 2, l.currency), save: money(l.save, 2, l.currency) });
      case 'annual':
        return t('advisor.lever.annual');
      case 'recheck':
        return t('advisor.lever.recheck', { days: l.days });
      case 'logUsage':
        return t('advisor.lever.logUsage');
    }
  }

  return (
    <GlassCard radius={24}>
      <View style={{ padding: 20 }}>
        {/* headline */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Ionicons name={callIcon[verdict.call]} size={22} color={accent} />
          <Text style={{ fontFamily: FONT.display700, fontSize: 18, color: accent, letterSpacing: -0.3 }}>
            {t(`advisor.call.${verdict.call}`)}
          </Text>
          <View style={{ flex: 1 }} />
          <Text style={{ fontFamily: FONT.text600, fontSize: 11, color: colors.faint }}>
            {t(`advisor.confidence.${verdict.confidence}`)}
          </Text>
        </View>

        <Text style={{ fontFamily: FONT.text500, fontSize: 13, color: colors.dim, marginTop: 8, lineHeight: 19 }}>
          {t(`advisor.summary.${verdict.call}`)}
        </Text>

        {/* reasons */}
        {verdict.reasons.length > 0 && (
          <View style={{ gap: 10, marginTop: 16 }}>
            {verdict.reasons.map((r, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Ionicons name={r.icon as keyof typeof Ionicons.glyphMap} size={15} color={toneColor(r.tone)} />
                <Text style={{ flex: 1, fontFamily: FONT.text500, fontSize: 12.5, color: colors.dim }}>{reasonText(r)}</Text>
              </View>
            ))}
          </View>
        )}

        {/* levers */}
        {verdict.levers.length > 0 && (
          <View style={{ gap: 8, marginTop: 18 }}>
            {verdict.levers.map((l, i) => (
              <Spring key={i} onPress={() => onLever(l)}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.border }}>
                  <Ionicons name={(l.icon ?? 'ellipse-outline') as keyof typeof Ionicons.glyphMap} size={16} color={colors.accent} />
                  <Text style={{ flex: 1, fontFamily: FONT.text600, fontSize: 12.5, color: colors.text }}>{leverText(l)}</Text>
                  <Ionicons name="chevron-forward" size={14} color={colors.faint} />
                </View>
              </Spring>
            ))}
          </View>
        )}
      </View>
    </GlassCard>
  );
}
