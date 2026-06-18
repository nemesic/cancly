import { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, Animated, Pressable, StyleSheet, Share, Modal, TextInput, Alert, KeyboardAvoidingView, Platform, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as Print from 'expo-print';
import { shareAsync } from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import { Spring } from './spring';
import { AccentButton, GhostButton } from './accent-button';
import { useSettings } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { money, splitShare, toMonthly } from '@/lib/format';
import { convert, getRatesMeta, refreshRates } from '@/lib/rates';
import { parseCsvRow } from '@/lib/csv';
import { sanitizeCancellations, sanitizeSubscriptions } from '@/lib/validate';
import { ACCENT, ACCENT_DEEP, FONT, type ThemeMode } from '@/lib/theme';
import type { Currency } from '@/lib/settings';
import type { Cancellation, Subscription } from '@/lib/types';
import { LANGUAGE_NAMES, SUPPORTED, setLanguage, type Language } from '@/lib/i18n';

const PANEL_W = 330;

export function SettingsPanel() {
  const s = useSettings();
  const { colors, settingsOpen, closeSettings } = s;
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { subscriptions, cancellations, monthlySpend, yearlySpend, monthlySaved, replaceAll, clearHistory } =
    useSubscriptions();

  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [ratesMeta, setRatesMeta] = useState(getRatesMeta());
  const [refreshingRates, setRefreshingRates] = useState(false);

  async function onRefreshRates() {
    setRefreshingRates(true);
    await refreshRates();
    setRatesMeta(getRatesMeta());
    setRefreshingRates(false);
  }

  const tx = useRef(new Animated.Value(PANEL_W + 40)).current;
  const backdrop = useRef(new Animated.Value(0)).current;

  async function onExport() {
    const payload = {
      app: 'cancly',
      version: 1,
      exportedAt: new Date().toISOString(),
      subscriptions,
      cancellations,
    };
    try {
      await Share.share({ message: JSON.stringify(payload, null, 2) });
    } catch {
    }
  }

  async function onExportCsv() {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const header = 'name,price,currency,cycle,nextPayment,category,splitWith';
    const rows = subscriptions.map((s) =>
      [esc(s.name), s.price, s.currency ?? '', s.cycle, s.nextPayment, s.category, s.splitWith ?? 1].join(',')
    );
    try {
      await Share.share({ message: [header, ...rows].join('\n') });
    } catch {
    }
  }

  async function onExportPdf() {
    const html = buildReportHtml({
      subscriptions,
      base: s.currency,
      monthlySpend,
      yearlySpend,
      monthlySaved,
      t,
    });
    try {
      const { uri } = await Print.printToFileAsync({ html });
      await shareAsync(uri, { UTI: 'com.adobe.pdf', mimeType: 'application/pdf' });
    } catch {
    }
  }

  function onClearHistory() {
    if (cancellations.length === 0) {
      Alert.alert(t('settings.clearHistoryTitle'), t('settings.clearHistoryEmpty'));
      return;
    }
    Alert.alert(
      t('settings.clearHistoryTitle'),
      t('settings.clearHistoryMsg', { count: cancellations.length }),
      [
        { text: t('form.cancelBtn'), style: 'cancel' },
        {
          text: t('settings.clearHistoryBtn'),
          style: 'destructive',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            clearHistory();
          },
        },
      ]
    );
  }

  // Apple/Google can't expose a user's third-party subscriptions to us, so we
  // open the OS subscriptions screen where the user can see and re-enter them.
  function onOpenStoreSubs() {
    const url =
      Platform.OS === 'ios'
        ? 'https://apps.apple.com/account/subscriptions'
        : 'https://play.google.com/store/account/subscriptions';
    Linking.openURL(url).catch(() => {});
  }

  function onImport() {
    const data = parseBackup(importText);
    if (!data) {
      Alert.alert(t('settings.importErrTitle'), t('settings.importErrMsg'));
      return;
    }
    replaceAll(data.subs, data.cancels);
    setImportOpen(false);
    setImportText('');
    Alert.alert(t('settings.importOkTitle'), t('settings.importOkMsg'));
  }

  // Write a JSON backup to a real file and hand it to the OS share sheet, which
  // includes "Save to Files" (→ iCloud Drive on iOS) and "Save to Drive" on
  // Android. No custom backend — the cloud provider is the user's own.
  async function onBackupFile() {
    const payload = { app: 'cancly', version: 1, exportedAt: new Date().toISOString(), subscriptions, cancellations };
    try {
      const file = new File(Paths.cache, `cancly-backup-${new Date().toISOString().slice(0, 10)}.json`);
      file.create({ overwrite: true });
      file.write(JSON.stringify(payload, null, 2));
      await shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
    } catch {
    }
  }

  async function onRestoreFile() {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/csv', 'text/comma-separated-values', 'public.json', 'public.text'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const text = await new File(res.assets[0].uri).text();
      const data = parseBackup(text);
      if (!data) {
        Alert.alert(t('settings.importErrTitle'), t('settings.importErrMsg'));
        return;
      }
      replaceAll(data.subs, data.cancels);
      Alert.alert(t('settings.importOkTitle'), t('settings.importOkMsg'));
    } catch {
    }
  }

  useEffect(() => {
    if (settingsOpen) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Animated.parallel([
      Animated.spring(tx, { toValue: settingsOpen ? 0 : PANEL_W + 40, useNativeDriver: true, speed: 14, bounciness: 6 }),
      Animated.timing(backdrop, { toValue: settingsOpen ? 1 : 0, duration: 320, useNativeDriver: true }),
    ]).start();
  }, [settingsOpen, backdrop, tx]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={settingsOpen ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: backdrop }]}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(2,4,4,0.55)' }} onPress={closeSettings} />
      </Animated.View>

      <Animated.View
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          right: 0,
          width: PANEL_W,
          transform: [{ translateX: tx }],
          shadowColor: '#000',
          shadowOpacity: 0.6,
          shadowRadius: 40,
          shadowOffset: { width: -20, height: 0 },
        }}
      >
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: colors.isDark ? '#0e1113' : '#f4f6f5',
              borderLeftWidth: 1,
              borderLeftColor: colors.border,
            },
          ]}
        />

        <View
          style={{
            paddingTop: insets.top + 12,
            paddingHorizontal: 22,
            paddingBottom: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={{ fontFamily: FONT.display700, fontSize: 22, color: colors.text, letterSpacing: -0.4 }}>
            {t('settings.title')}
          </Text>
          <Spring
            onPress={closeSettings}
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              backgroundColor: colors.glassStrong,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="close" size={16} color={colors.text} />
          </Spring>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 30 }}
        >
          <Section icon="contrast" title={t('settings.theme')}>
            <Segmented<ThemeMode>
              value={s.themeMode}
              onChange={s.setThemeMode}
              options={[
                { key: 'dark', label: t('settings.dark'), icon: 'moon' },
                { key: 'light', label: t('settings.light'), icon: 'sunny' },
                { key: 'auto', label: t('settings.auto') },
              ]}
            />
          </Section>

          <Divider />

          <Section icon="cash-outline" title={t('settings.currency')}>
            <Segmented<Currency>
              value={s.currency}
              onChange={s.setCurrency}
              options={[
                { key: '₴', label: '₴ UAH' },
                { key: '$', label: '$ USD' },
                { key: '€', label: '€ EUR' },
              ]}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, paddingHorizontal: 4 }}>
              <Text style={{ flex: 1, fontFamily: FONT.text500, fontSize: 11.5, color: colors.faint }}>
                {ratesMeta.isFallback
                  ? t('settings.rateApprox')
                  : t('settings.rateUpdated', { date: new Date(ratesMeta.updatedAt).toLocaleDateString() })}
              </Text>
              <Pressable onPress={onRefreshRates} disabled={refreshingRates} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, opacity: refreshingRates ? 0.5 : 1 }}>
                <Ionicons name="refresh" size={13} color={colors.accent} />
                <Text style={{ fontFamily: FONT.text600, fontSize: 12, color: colors.accent }}>
                  {refreshingRates ? t('settings.rateUpdating') : t('settings.rateRefresh')}
                </Text>
              </Pressable>
            </View>
          </Section>

          <Section icon="notifications-outline" title={t('settings.defaultReminder')}>
            <Segmented<number>
              value={s.reminderDays}
              onChange={s.setReminderDays}
              options={[
                { key: 1, label: t('reminder.d1') },
                { key: 3, label: t('reminder.d3') },
                { key: 7, label: t('reminder.d7') },
              ]}
            />
            <View style={{ height: 12 }} />
            <Spring
              onPress={() => s.setNotifications(!s.notifications)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 15,
                borderRadius: 12,
                backgroundColor: colors.cardStrong,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: FONT.text700, fontSize: 14, color: colors.text }}>{t('settings.notif')}</Text>
                <Text style={{ fontFamily: FONT.text500, fontSize: 11, color: colors.dim }}>{t('settings.notifSub')}</Text>
              </View>
              <View
                style={{
                  width: 46,
                  height: 27,
                  borderRadius: 16,
                  padding: 3,
                  backgroundColor: s.notifications ? colors.accent : colors.glassStrong,
                  borderWidth: s.notifications ? 0 : 1,
                  borderColor: colors.border,
                  alignItems: s.notifications ? 'flex-end' : 'flex-start',
                  justifyContent: 'center',
                }}
              >
                <View style={{ width: 21, height: 21, borderRadius: 11, backgroundColor: s.notifications ? '#1A1023' : colors.dim }} />
              </View>
            </Spring>
          </Section>

          <Divider />

          <Section icon="globe-outline" title={t('settings.language')}>
            <Segmented<Language>
              value={i18n.language as Language}
              onChange={(code) => setLanguage(code)}
              options={SUPPORTED.map((code) => ({ key: code, label: LANGUAGE_NAMES[code] }))}
            />
          </Section>

          <Divider />

          <Section icon="airplane-outline" title={t('settings.travel')}>
            <Spring
              onPress={() => s.setTouristMode(!s.touristMode)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 15,
                borderRadius: 12,
                backgroundColor: colors.cardStrong,
                borderWidth: 1,
                borderColor: s.touristMode ? colors.accent + '55' : colors.border,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: FONT.text700, fontSize: 14, color: colors.text }}>{t('settings.touristTitle')}</Text>
                <Text style={{ fontFamily: FONT.text500, fontSize: 11, color: colors.dim }}>{t('settings.touristSub')}</Text>
              </View>
              <View
                style={{
                  width: 46,
                  height: 27,
                  borderRadius: 16,
                  padding: 3,
                  backgroundColor: s.touristMode ? colors.accent : colors.glassStrong,
                  borderWidth: s.touristMode ? 0 : 1,
                  borderColor: colors.border,
                  alignItems: s.touristMode ? 'flex-end' : 'flex-start',
                  justifyContent: 'center',
                }}
              >
                <View style={{ width: 21, height: 21, borderRadius: 11, backgroundColor: s.touristMode ? colors.onAccent : colors.dim }} />
              </View>
            </Spring>
          </Section>

          <Divider />

          <Section icon="sparkles-outline" title={t('settings.discover')}>
            <View style={{ gap: 10 }}>
              <DataRow
                icon="receipt-outline"
                label={t('settings.scanStatement')}
                onPress={() => {
                  closeSettings();
                  router.push('/import-statement');
                }}
              />
              <DataRow
                icon="gift-outline"
                label={t('settings.wrapped')}
                onPress={() => {
                  closeSettings();
                  router.push('/wrapped');
                }}
              />
              <DataRow icon="card-outline" label={t('settings.storeSubs')} onPress={onOpenStoreSubs} />
              <Text style={{ fontFamily: FONT.text500, fontSize: 11, color: colors.faint, lineHeight: 15, marginLeft: 2 }}>
                {t('settings.storeSubsHint')}
              </Text>
            </View>
          </Section>

          <Divider />

          <Section icon="server-outline" title={t('settings.data')}>
            <View style={{ gap: 10 }}>
              <DataRow icon="cloud-upload-outline" label={t('settings.backupFile')} onPress={onBackupFile} />
              <DataRow icon="cloud-download-outline" label={t('settings.restoreFile')} onPress={onRestoreFile} />
              <DataRow icon="share-outline" label={t('settings.export')} onPress={onExport} />
              <DataRow icon="grid-outline" label={t('settings.exportCsv')} onPress={onExportCsv} />
              <DataRow icon="document-text-outline" label={t('settings.exportPdf')} onPress={onExportPdf} />
              <DataRow icon="download-outline" label={t('settings.import')} onPress={() => setImportOpen(true)} />
              <DataRow
                icon="trash-outline"
                label={t('settings.clearHistory')}
                onPress={onClearHistory}
                danger
                muted={cancellations.length === 0}
              />
            </View>

            {/* explicit, honest offline reassurance */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, paddingHorizontal: 4 }}>
              <Ionicons name="cloud-offline-outline" size={14} color={colors.positive} />
              <Text style={{ flex: 1, fontFamily: FONT.text500, fontSize: 11.5, color: colors.dim, lineHeight: 16 }}>
                {t('settings.offlineNote')}
              </Text>
            </View>
          </Section>

          <Text
            style={{ textAlign: 'center', fontFamily: FONT.text500, fontSize: 12, color: colors.faint, marginTop: 18 }}
          >
            {t('settings.version', { version: '1.0.0' })}
          </Text>
        </ScrollView>
      </Animated.View>

      {/* import sheet */}
      <Modal visible={importOpen} transparent animationType="slide" onRequestClose={() => setImportOpen(false)} statusBarTranslucent>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(2,4,4,0.6)' }} onPress={() => setImportOpen(false)} />
        <View
          style={{
            backgroundColor: colors.isDark ? '#0e1113' : '#f4f6f5',
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            borderTopWidth: 1,
            borderColor: colors.border,
            paddingHorizontal: 18,
            paddingTop: 12,
            paddingBottom: insets.bottom + 18,
          }}
        >
          <View style={{ alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 16 }} />
          <Text style={{ fontFamily: FONT.display700, fontSize: 18, color: colors.text }}>{t('settings.importTitle')}</Text>
          <Text style={{ fontFamily: FONT.text500, fontSize: 12.5, color: colors.dim, marginTop: 4, marginBottom: 14 }}>
            {t('settings.importHint')}
          </Text>
          <View
            style={{
              borderRadius: 12,
              backgroundColor: colors.cardStrong,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 12,
              marginBottom: 14,
            }}
          >
            <TextInput
              value={importText}
              onChangeText={setImportText}
              multiline
              placeholder="{ ... }"
              placeholderTextColor={colors.faint}
              style={{ height: 130, textAlignVertical: 'top', fontFamily: FONT.text500, fontSize: 12.5, color: colors.text }}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <GhostButton label={t('form.cancelBtn')} onPress={() => setImportOpen(false)} style={{ flex: 1 }} />
            <AccentButton color={colors.accent} label={t('settings.importBtn')} onPress={onImport} style={{ flex: 1.4 }} />
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function DataRow({
  icon,
  label,
  onPress,
  danger,
  muted,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  danger?: boolean;
  muted?: boolean;
}) {
  const { colors } = useSettings();
  const tint = danger ? '#FB6B7B' : colors.accent;
  return (
    <Spring
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: 12,
        backgroundColor: colors.cardStrong,
        borderWidth: 1,
        borderColor: danger && !muted ? tint + '40' : colors.border,
        opacity: muted ? 0.5 : 1,
      }}
    >
      <Ionicons name={icon} size={17} color={tint} />
      <Text style={{ flex: 1, fontFamily: FONT.text600, fontSize: 14, color: danger ? tint : colors.text }}>{label}</Text>
      <Ionicons name="chevron-forward" size={15} color={colors.faint} />
    </Spring>
  );
}

/** Parse a Cancly export — accepts both the JSON backup and the CSV export. */
function parseBackup(raw: string): { subs: Subscription[]; cancels: Cancellation[] } | null {
  return parseBackupJson(raw) ?? parseBackupCsv(raw);
}

/** Parse a Cancly backup JSON through the shared sanitiser; null when not JSON. */
function parseBackupJson(raw: string): { subs: Subscription[]; cancels: Cancellation[] } | null {
  let json: any;
  try {
    json = JSON.parse(raw.trim());
  } catch {
    return null;
  }
  if (!json || !Array.isArray(json.subscriptions)) return null;
  return {
    subs: sanitizeSubscriptions(json.subscriptions),
    cancels: sanitizeCancellations(json.cancellations),
  };
}

/** Parse the CSV produced by "Export CSV" (cancellations aren't part of CSV). */
function parseBackupCsv(raw: string): { subs: Subscription[]; cancels: Cancellation[] } | null {
  const lines = raw.trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return null;
  const cols = parseCsvRow(lines[0]).map((c) => c.trim().toLowerCase());
  if (cols[0] !== 'name' || !cols.includes('price')) return null;

  const at = (f: string[], col: string) => {
    const i = cols.indexOf(col);
    return i >= 0 ? (f[i] ?? '').trim() : '';
  };

  // Build loose row objects and run them through the shared sanitiser so CSV and
  // JSON imports apply identical validation rules.
  const rows = lines.slice(1).map((line) => {
    const f = parseCsvRow(line);
    return {
      name: at(f, 'name'),
      price: at(f, 'price').replace(',', '.'),
      cycle: at(f, 'cycle'),
      currency: at(f, 'currency'),
      nextPayment: at(f, 'nextpayment') || new Date().toISOString().slice(0, 10),
      category: at(f, 'category'),
      splitWith: parseInt(at(f, 'splitwith'), 10),
    };
  });

  const subs = sanitizeSubscriptions(rows);
  if (subs.length === 0) return null;
  return { subs, cancels: [] };
}

/** Build a printable HTML annual report from the current subscriptions. */
function buildReportHtml({
  subscriptions,
  base,
  monthlySpend,
  yearlySpend,
  monthlySaved,
  t,
}: {
  subscriptions: Subscription[];
  base: Currency;
  monthlySpend: number;
  yearlySpend: number;
  monthlySaved: number;
  t: TFunction;
}): string {
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const year = new Date().getFullYear();
  const generated = new Date().toLocaleDateString();
  const inBase = (s: Subscription) =>
    convert(toMonthly(splitShare(s.price, s.splitWith), s.cycle), s.currency ?? base, base);

  const sorted = [...subscriptions].sort((a, b) => inBase(b) - inBase(a));

  const rows = sorted
    .map(
      (s) => `<tr>
        <td class="name">${esc(s.name)}</td>
        <td>${esc(t(`category.${s.category}`))}</td>
        <td class="num">${esc(money(s.price, 2, s.currency))} / ${esc(t(`cycleShort.${s.cycle}`))}</td>
        <td class="num">${esc(money(inBase(s)))}</td>
        <td class="num">${esc(s.nextPayment)}</td>
      </tr>`
    )
    .join('');

  const byCat = new Map<string, number>();
  for (const s of subscriptions) byCat.set(s.category, (byCat.get(s.category) ?? 0) + inBase(s));
  const catRows = [...byCat.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(
      ([cat, total]) => `<tr><td>${esc(t(`category.${cat}`))}</td><td class="num">${esc(money(total))}</td></tr>`
    )
    .join('');

  const card = (label: string, value: string, deep?: boolean) => `
    <div class="card${deep ? ' deep' : ''}">
      <div class="card-label">${esc(label)}</div>
      <div class="card-value">${esc(value)}</div>
    </div>`;

  const body = subscriptions.length
    ? `
      <div class="cards">
        ${card(t('report.monthly'), money(monthlySpend))}
        ${card(t('report.yearly'), money(yearlySpend))}
        ${card(t('report.saved'), money(monthlySaved * 12), true)}
      </div>

      <h2>${esc(t('report.active', { count: subscriptions.length }))}</h2>
      <table>
        <thead><tr>
          <th>${esc(t('report.colName'))}</th>
          <th>${esc(t('report.colCategory'))}</th>
          <th class="num">${esc(t('report.colPrice'))}</th>
          <th class="num">${esc(t('report.colMonthly'))}</th>
          <th class="num">${esc(t('report.colNext'))}</th>
        </tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr>
          <td colspan="3">${esc(t('report.total'))}</td>
          <td class="num">${esc(money(monthlySpend))}</td><td></td>
        </tr></tfoot>
      </table>

      <h2>${esc(t('report.byCategory'))}</h2>
      <table class="cat">
        <tbody>${catRows}</tbody>
      </table>`
    : `<p class="empty">${esc(t('report.empty'))}</p>`;

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Roboto, Helvetica, sans-serif; color: #1a1023; margin: 40px; }
  header { border-bottom: 3px solid ${ACCENT}; padding-bottom: 16px; margin-bottom: 24px; }
  h1 { margin: 0; font-size: 26px; color: ${ACCENT_DEEP}; }
  .sub { color: #6b7280; font-size: 13px; margin-top: 4px; }
  .cards { display: flex; gap: 12px; margin-bottom: 28px; }
  .card { flex: 1; border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; }
  .card.deep { background: ${ACCENT}1a; border-color: ${ACCENT}; }
  .card-label { font-size: 11px; letter-spacing: 0.6px; text-transform: uppercase; color: #6b7280; }
  .card-value { font-size: 22px; font-weight: 700; margin-top: 6px; }
  h2 { font-size: 15px; margin: 28px 0 10px; color: ${ACCENT_DEEP}; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { text-align: left; color: #6b7280; font-weight: 600; font-size: 11px; text-transform: uppercase; padding: 8px 10px; border-bottom: 2px solid #e5e7eb; }
  td { padding: 9px 10px; border-bottom: 1px solid #f0f0f3; }
  td.name { font-weight: 600; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  tfoot td { font-weight: 700; border-top: 2px solid #e5e7eb; border-bottom: none; }
  table.cat td { border-bottom: 1px solid #f0f0f3; }
  .empty { color: #6b7280; }
</style></head>
<body>
  <header>
    <h1>${esc(t('report.title', { year }))}</h1>
    <div class="sub">Cancly · ${esc(t('report.generated', { date: generated }))}</div>
  </header>
  ${body}
</body></html>`;
}

function Section({ icon, title, children }: { icon?: keyof typeof Ionicons.glyphMap; title: string; children: React.ReactNode }) {
  const { colors } = useSettings();
  return (
    <View style={{ marginBottom: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 11, marginLeft: 2 }}>
        {icon && <Ionicons name={icon} size={12} color={colors.faint} />}
        <Text style={{ fontFamily: FONT.text700, fontSize: 11, letterSpacing: 1, color: colors.faint }}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function Divider() {
  const { colors } = useSettings();
  return <View style={{ height: 1, backgroundColor: colors.border, marginBottom: 22 }} />;
}

interface Opt<T> {
  key: T;
  label: string;
  icon?: string;
}
function Segmented<T extends string | number>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Opt<T>[];
}) {
  const { colors } = useSettings();
  const [w, setW] = useState(0);
  const n = options.length;
  const idx = Math.max(0, options.findIndex((o) => o.key === value));
  const cellW = w > 0 ? (w - 10) / n : 0;
  const tx = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(tx, { toValue: idx * cellW, useNativeDriver: true, speed: 16, bounciness: 4 }).start();
  }, [idx, cellW, tx]);

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{
        flexDirection: 'row',
        padding: 5,
        borderRadius: 14,
        backgroundColor: colors.cardStrong,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      {w > 0 && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 5,
            bottom: 5,
            left: 5,
            width: cellW,
            borderRadius: 10,
            backgroundColor: colors.accent,
            transform: [{ translateX: tx }],
          }}
        />
      )}
      {options.map((o) => {
        const active = value === o.key;
        return (
          <Pressable
            key={String(o.key)}
            onPress={() => {
              Haptics.selectionAsync();
              onChange(o.key);
            }}
            style={{ flex: 1, paddingVertical: 11, alignItems: 'center', justifyContent: 'center' }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {o.icon ? <Ionicons name={o.icon as any} size={13} color={active ? '#1A1023' : colors.dim} /> : null}
              <Text style={{ fontFamily: active ? FONT.text700 : FONT.text600, fontSize: 13, color: active ? '#1A1023' : colors.dim }}>
                {o.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
