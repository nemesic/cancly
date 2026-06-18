import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { GlassCard } from '@/components/cancly/glass-card';
import { BrandLogo } from '@/components/cancly/brand-logo';
import { Spring } from '@/components/cancly/spring';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { getBrand } from '@/lib/brands';
import { cycleShort } from '@/lib/format';
import { FONT, TABULAR, DANGER } from '@/lib/theme';
import type { Lever, Reason, Verdict } from '@/lib/advisor';
import type { Subscription } from '@/lib/types';

/**
 * Compact recommendation row for the Recommendations list — slimmer than the
 * full VerdictCard on the detail screen. Shows the call, the single strongest
 * reason, the monthly cost + (for cancel) the green saving, and up to two lever
 * chips. Tapping the body opens the detail screen; tapping a chip fires onLever.
 */
export function RecommendationCard({
  sub,
  verdict,
  monthly,
  savings,
  onPress,
  onLever,
}: {
  sub: Subscription;
  verdict: Verdict;
  monthly: number;
  savings: number;
  onPress: () => void;
  onLever: (lever: Lever) => void;
}) {
  const { colors } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();

  const accent = verdict.call === 'cancel' ? DANGER : colors.warn;
  const strongest = verdict.reasons.find((r) => r.tone === 'con') ?? verdict.reasons[0];
  const chips = verdict.levers.slice(0, 2);

  return (
    <Spring onPress={onPress}>
      <GlassCard radius={20} borderColor={accent + '33'}>
        <View style={{ padding: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
            <BrandLogo brand={getBrand(sub.name, sub.category)} size={46} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONT.text600, fontSize: 11.5, color: colors.dim }} numberOfLines={1}>
                {sub.name} · {cycleShort(sub.cycle)}
              </Text>
              <Text style={{ fontFamily: FONT.display700, fontSize: 16, color: accent, letterSpacing: -0.2, marginTop: 1 }}>
                {t(`advisor.headline.${verdict.call}`)}
              </Text>
              {strongest && (
                <Text style={{ fontFamily: FONT.text500, fontSize: 12, color: colors.dim, marginTop: 2 }} numberOfLines={1}>
                  {reasonText(t, money, sub, strongest)}
                </Text>
              )}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[{ fontFamily: FONT.display700, fontSize: 16, color: colors.text }, TABULAR]}>
                {money(monthly)}
              </Text>
              {verdict.call === 'cancel' && savings > 0 ? (
                <Text style={[{ fontFamily: FONT.text700, fontSize: 12, color: colors.positive, marginTop: 2 }, TABULAR]}>
                  +{money(savings)}
                </Text>
              ) : (
                <Text style={{ fontFamily: FONT.text500, fontSize: 10.5, color: colors.faint, marginTop: 3 }}>
                  {t('savings.perMonthSmall')}
                </Text>
              )}
            </View>
          </View>

          {chips.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {chips.map((l, i) => (
                <Spring key={i} onPress={() => onLever(l)} haptic={false}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingVertical: 8,
                      paddingHorizontal: 12,
                      borderRadius: 11,
                      backgroundColor: colors.glass,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Ionicons name={(l.icon ?? 'ellipse-outline') as keyof typeof Ionicons.glyphMap} size={14} color={colors.accent} />
                    <Text style={{ fontFamily: FONT.text600, fontSize: 12, color: colors.text }}>{chipText(t, l)}</Text>
                  </View>
                </Spring>
              ))}
            </View>
          )}
        </View>
      </GlassCard>
    </Spring>
  );
}

function reasonText(
  t: (k: string, o?: Record<string, unknown>) => string,
  money: (n: number, d?: number, c?: Subscription['currency']) => string,
  sub: Subscription,
  r: Reason
): string {
  const p: Record<string, unknown> = { ...r.params };
  if (r.key === 'advisor.reason.priceUp') {
    p.from = money(Number(r.params?.from), 2, sub.currency);
    p.to = money(Number(r.params?.to), 2, sub.currency);
  }
  return t(r.key, p);
}

function chipText(t: (k: string, o?: Record<string, unknown>) => string, l: Lever): string {
  switch (l.kind) {
    case 'split':
      return t('advisor.chipShort.split', { n: l.n });
    case 'cheaperPlan':
      return t('advisor.chipShort.cheaperPlan');
    case 'annual':
      return t('advisor.chipShort.annual');
    case 'recheck':
      return t('advisor.chipShort.recheck', { days: l.days });
    case 'logUsage':
      return t('advisor.chipShort.logUsage');
  }
}
