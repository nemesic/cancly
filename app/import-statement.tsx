import { useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/cancly/screen';
import { GlassCard } from '@/components/cancly/glass-card';
import { BrandLogo } from '@/components/cancly/brand-logo';
import { AccentButton, GhostButton } from '@/components/cancly/accent-button';
import { Spring } from '@/components/cancly/spring';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { getBrand } from '@/lib/brands';
import { cycleShort, formatDate } from '@/lib/format';
import { findRecurring, parseStatement, type RecurringCandidate } from '@/lib/statement';
import { FONT, TABULAR } from '@/lib/theme';

type Status = 'idle' | 'parsing' | 'results' | 'empty';

export default function ImportStatementScreen() {
  const { colors, reminderDays } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { add } = useSubscriptions();

  const [status, setStatus] = useState<Status>('idle');
  const [candidates, setCandidates] = useState<RecurringCandidate[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  async function pickFile() {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;

      setStatus('parsing');
      const text = await new File(res.assets[0].uri).text();
      const found = findRecurring(parseStatement(text));
      setCandidates(found);
      setSelected(new Set(found.map((_, i) => i)));
      setStatus(found.length ? 'results' : 'empty');
    } catch {
      setStatus('idle');
      Alert.alert(t('importStatement.errTitle'), t('importStatement.errMsg'));
    }
  }

  function toggle(i: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  }

  function addSelected() {
    candidates.forEach((c, i) => {
      if (!selected.has(i)) return;
      add({
        name: c.name,
        price: c.amount,
        cycle: c.cycle,
        currency: '₴',
        category: c.category,
        nextPayment: c.nextPayment,
        reminderDays,
      });
    });
    router.back();
  }

  return (
    <Screen glow={false}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 16 }}>
          <Spring onPress={() => router.back()}>
            <GlassCard radius={13}>
              <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={20} color={colors.text} />
              </View>
            </GlassCard>
          </Spring>
          <Text style={{ fontFamily: FONT.display700, fontSize: 17, color: colors.text }}>{t('importStatement.title')}</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 110 }}>
          {/* privacy / explainer */}
          <GlassCard radius={16} borderColor={colors.accent + '33'}>
            <View style={{ flexDirection: 'row', gap: 13, padding: 16 }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="shield-checkmark" size={19} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: FONT.text700, fontSize: 14, color: colors.text }}>{t('importStatement.privacyTitle')}</Text>
                <Text style={{ fontFamily: FONT.text500, fontSize: 12.5, color: colors.dim, marginTop: 3, lineHeight: 18 }}>
                  {t('importStatement.privacyBody')}
                </Text>
              </View>
            </View>
          </GlassCard>

          {status === 'idle' && (
            <>
              <Text style={{ fontFamily: FONT.text500, fontSize: 13, color: colors.dim, lineHeight: 20, marginTop: 18, marginHorizontal: 2 }}>
                {t('importStatement.howBody')}
              </Text>
              <AccentButton
                color={colors.accent}
                icon="document-attach-outline"
                label={t('importStatement.pick')}
                onPress={pickFile}
                paddingV={16}
                fontSize={16}
                style={{ marginTop: 22 }}
              />
            </>
          )}

          {status === 'parsing' && (
            <View style={{ alignItems: 'center', paddingVertical: 60, gap: 14 }}>
              <ActivityIndicator color={colors.accent} />
              <Text style={{ fontFamily: FONT.text500, fontSize: 13, color: colors.dim }}>{t('importStatement.scanning')}</Text>
            </View>
          )}

          {status === 'empty' && (
            <View style={{ alignItems: 'center', paddingVertical: 48, gap: 14 }}>
              <Ionicons name="search-outline" size={34} color={colors.faint} />
              <Text style={{ fontFamily: FONT.text500, fontSize: 13.5, color: colors.dim, textAlign: 'center', lineHeight: 20, paddingHorizontal: 20 }}>
                {t('importStatement.emptyBody')}
              </Text>
              <GhostButton label={t('importStatement.pickAnother')} onPress={pickFile} tint={colors.accent} radius={14} style={{ marginTop: 6 }} />
            </View>
          )}

          {status === 'results' && (
            <>
              <Text style={{ fontFamily: FONT.text700, fontSize: 12, letterSpacing: 0.8, color: colors.dim, marginTop: 22, marginBottom: 12, marginLeft: 4 }}>
                {t('importStatement.found', { count: candidates.length })}
              </Text>
              <View style={{ gap: 11 }}>
                {candidates.map((c, i) => {
                  const on = selected.has(i);
                  return (
                    <Spring key={i} haptic onPress={() => toggle(i)}>
                      <GlassCard radius={16} borderColor={on ? colors.accent + '55' : undefined}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14 }}>
                          <BrandLogo brand={getBrand(c.name, c.category)} size={42} />
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontFamily: FONT.text700, fontSize: 15, color: colors.text }} numberOfLines={1}>
                              {c.name}
                            </Text>
                            <Text style={{ fontFamily: FONT.text500, fontSize: 11.5, color: colors.dim, marginTop: 2 }}>
                              {t('importStatement.seenTimes', { count: c.count })} · {t('importStatement.lastSeen', { date: formatDate(c.lastDate) })}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end', marginRight: 4 }}>
                            <Text style={[{ fontFamily: FONT.display700, fontSize: 15, color: colors.text }, TABULAR]}>
                              {money(c.amount, 2, '₴')}
                            </Text>
                            <Text style={{ fontFamily: FONT.text500, fontSize: 10.5, color: colors.faint }}>{cycleShort(c.cycle)}</Text>
                          </View>
                          <View
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 8,
                              backgroundColor: on ? colors.accent : 'transparent',
                              borderWidth: on ? 0 : 1.5,
                              borderColor: colors.border,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {on && <Ionicons name="checkmark" size={16} color="#1A1023" />}
                          </View>
                        </View>
                      </GlassCard>
                    </Spring>
                  );
                })}
              </View>
            </>
          )}
        </ScrollView>

        {status === 'results' && (
          <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 14, borderTopWidth: 1, borderTopColor: colors.border }}>
            <AccentButton
              color={colors.accent}
              icon="add"
              label={t('importStatement.addSelected', { count: selected.size })}
              onPress={addSelected}
              paddingV={16}
              fontSize={16}
              disabled={selected.size === 0}
            />
          </View>
        )}
      </SafeAreaView>
    </Screen>
  );
}
