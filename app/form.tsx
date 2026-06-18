import { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TextInput, Alert, KeyboardAvoidingView, Platform, Pressable, Keyboard, InputAccessoryView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/cancly/screen';
import { GlassCard } from '@/components/cancly/glass-card';
import { BrandLogo } from '@/components/cancly/brand-logo';
import { CategoryDropdown } from '@/components/cancly/category-dropdown';
import { AccentButton, GhostButton } from '@/components/cancly/accent-button';
import { Spring } from '@/components/cancly/spring';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { FONT, TABULAR } from '@/lib/theme';
import { CATEGORIES } from '@/lib/categories';
import { getBrand, getBrandPriceForRegion, regionForCurrency, getRegionalPrices, searchBrands, PRICES_AS_OF, type CatalogBrand, type RegionalPrice, type Region } from '@/lib/brands';
import { cycleShort, cycleWord, formatDate, formatMonthYear, parseISODate, toISODate } from '@/lib/format';
import type { Currency } from '@/lib/settings';
import type { Cycle } from '@/lib/types';

const CURRENCIES: Currency[] = ['₴', '$', '€'];
const PRICE_ACCESSORY_ID = 'cancly.price.done';

export default function FormScreen() {
  const { colors, currency, reminderDays: defaultReminder } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();
  const insets = useSafeAreaInsets();

  const CYCLES: { value: Cycle; label: string }[] = [
    { value: 'weekly', label: t('cycleLong.weekly') },
    { value: 'monthly', label: t('cycleLong.monthly') },
    { value: 'yearly', label: t('cycleLong.yearly') },
  ];
  const REMINDERS = [
    { value: 0, label: t('reminder.sameDay') },
    { value: 1, label: t('reminder.d1') },
    { value: 3, label: t('reminder.d3') },
    { value: 7, label: t('reminder.d7') },
  ];
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { getById, add, update, remove, cancelAndSave, markUsedToday } = useSubscriptions();

  const existing = id ? getById(id) : undefined;
  const isEdit = !!existing;

  const [name, setName] = useState(existing?.name ?? '');
  const [price, setPrice] = useState(existing && existing.price > 0 ? String(existing.price) : '');
  const [cur, setCur] = useState<Currency>(existing?.currency ?? currency);
  const [splitWith, setSplitWith] = useState(existing?.splitWith ?? 1);
  const [names, setNames] = useState<string[]>(existing?.sharedWith ?? []);
  const setNameAt = (i: number, v: string) => setNames((prev) => { const next = [...prev]; next[i] = v; return next; });
  const [cycle, setCycle] = useState<Cycle>(existing?.cycle ?? 'monthly');
  const [category, setCategory] = useState(existing?.category ?? CATEGORIES[0].id);
  const [date, setDate] = useState<Date>(existing ? parseISODate(existing.nextPayment) : defaultNextDate());
  const [isTrial, setIsTrial] = useState(existing?.isTrial ?? false);
  const [unused, setUnused] = useState(existing?.unused ?? false);
  const [travel, setTravel] = useState(existing?.travel ?? false);
  const [reminderDays, setReminderDays] = useState(existing?.reminderDays ?? defaultReminder);
  const [showPicker, setShowPicker] = useState(false);
  const [showSuggest, setShowSuggest] = useState(false);
  const [showRegions, setShowRegions] = useState(false);

  const priceNum = parseFloat(price.replace(',', '.'));
  const previewPrice = Number.isFinite(priceNum) ? priceNum : 0;

  const suggestions = useMemo(() => searchBrands(name), [name]);
  const exactMatch = suggestions.length === 1 && suggestions[0].name.toLowerCase() === name.trim().toLowerCase();
  const showSuggestions = showSuggest && suggestions.length > 0 && !exactMatch;
  const regional = useMemo(() => getRegionalPrices(name), [name]);
  const pricesAsOf = useMemo(() => {
    const [py, pm] = PRICES_AS_OF.split('-').map(Number);
    return formatMonthYear(py, pm - 1);
  }, []);

  function pickBrand(b: CatalogBrand) {
    setName(b.name);
    setCategory(b.category);
    const hint = getBrandPriceForRegion(b.name, regionForCurrency(cur));
    if (hint && !price.trim()) {
      setPrice(String(hint.price));
      setCur(hint.cur);
      setCycle(hint.cycle);
    }
    setShowSuggest(false);
    Keyboard.dismiss();
  }

  function onSave() {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert(t('form.alertNameTitle'), t('form.alertNameMsg'));
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      Alert.alert(t('form.alertPriceTitle'), t('form.alertPriceMsg'));
      return;
    }
    const sharedNames =
      splitWith > 1 ? names.slice(0, splitWith - 1).map((s) => s.trim()).filter(Boolean) : [];
    const payload = {
      name: trimmed,
      price: priceNum,
      currency: cur,
      splitWith: splitWith > 1 ? splitWith : undefined,
      sharedWith: sharedNames.length ? sharedNames : undefined,
      cycle,
      category,
      nextPayment: toISODate(date),
      isTrial,
      unused,
      travel,
      reminderDays,
      lastUsed: existing?.lastUsed,
    };
    if (isEdit && id) update(id, payload);
    else add(payload);
    router.back();
  }

  function onDelete() {
    Alert.alert(t('form.deleteTitle'), t('form.deleteMsg', { name: existing?.name }), [
      { text: t('form.cancelBtn'), style: 'cancel' },
      { text: t('form.deleteBtn'), style: 'destructive', onPress: () => { if (id) remove(id); router.back(); } },
    ]);
  }

  function onCancelAndSave() {
    Alert.alert(
      t('form.cancelTitle'),
      t('form.cancelMsg', { name: existing?.name }),
      [
        { text: t('form.back'), style: 'cancel' },
        { text: t('form.cancelledBtn'), onPress: () => { if (id) cancelAndSave(id); router.back(); } },
      ]
    );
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
          <Text style={{ fontFamily: FONT.display700, fontSize: 17, color: colors.text }}>
            {isEdit ? t('form.edit') : t('form.new')}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28 }}>
            {/* live preview */}
            <GlassCard radius={13} borderColor={colors.accent + '33'}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 16 }}>
                <BrandLogo brand={getBrand(name || '?', category)} size={50} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: FONT.text700, fontSize: 16, color: colors.text }}>
                    {name.trim() || t('form.previewName')}
                  </Text>
                  <Text style={{ fontFamily: FONT.text500, fontSize: 12, color: colors.dim }}>
                    {money(previewPrice, 2, cur)} · {cycleWord(cycle)}
                  </Text>
                </View>
                <Text style={[{ fontFamily: FONT.display700, fontSize: 20, color: colors.accent }, TABULAR]}>
                  {money(previewPrice, 2, cur)}
                </Text>
              </View>
            </GlassCard>

            <View style={{ height: 22 }} />

            <Label>{t('form.name')}</Label>
            <View style={{ marginBottom: 18 }}>
              <GlassCard radius={16} intensity={16}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, padding: 16 }}>
                  <Ionicons name="search" size={17} color={colors.faint} />
                  <TextInput
                    value={name}
                    onChangeText={(v) => {
                      setName(v);
                      setShowSuggest(true);
                    }}
                    onFocus={() => setShowSuggest(true)}
                    placeholder={t('form.namePlaceholder')}
                    placeholderTextColor={colors.faint}
                    autoFocus={!isEdit}
                    style={{ flex: 1, fontFamily: FONT.display600, fontSize: 16, color: colors.text }}
                  />
                  {name.length > 0 && (
                    <Pressable onPress={() => { setName(''); setShowSuggest(true); }} hitSlop={8}>
                      <Ionicons name="close-circle" size={18} color={colors.faint} />
                    </Pressable>
                  )}
                </View>
              </GlassCard>

              {showSuggestions && (
                <View style={{ marginTop: 8, gap: 6 }}>
                  {suggestions.map((b) => (
                    <Spring key={b.name} onPress={() => pickBrand(b)} haptic={false}>
                      <GlassCard radius={12} strong>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 11 }}>
                          <BrandLogo brand={getBrand(b.name, b.category)} size={34} />
                          <Text style={{ flex: 1, fontFamily: FONT.text700, fontSize: 14, color: colors.text }}>{b.name}</Text>
                          <Text style={{ fontFamily: FONT.text600, fontSize: 11, color: colors.faint }}>{t(`category.${b.category}`)}</Text>
                          <Ionicons name="arrow-up" size={15} color={colors.faint} style={{ transform: [{ rotate: '45deg' }] }} />
                        </View>
                      </GlassCard>
                    </Spring>
                  ))}
                </View>
              )}
            </View>

            <Label>{t('form.price')}</Label>
            <Field>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync();
                    setCur((c) => CURRENCIES[(CURRENCIES.indexOf(c) + 1) % CURRENCIES.length]);
                  }}
                  hitSlop={6}
                  style={{
                    minWidth: 34,
                    alignItems: 'center',
                    paddingVertical: 4,
                    paddingHorizontal: 9,
                    borderRadius: 9,
                    backgroundColor: colors.accentSoft,
                    borderWidth: 1,
                    borderColor: colors.accent + '40',
                  }}
                >
                  <Text style={[{ fontFamily: FONT.display700, fontSize: 14, color: colors.accent }, TABULAR]}>{cur}</Text>
                </Pressable>
                <TextInput
                  value={price}
                  onChangeText={setPrice}
                  placeholder="0.00"
                  placeholderTextColor={colors.faint}
                  keyboardType="decimal-pad"
                  inputAccessoryViewID={Platform.OS === 'ios' ? PRICE_ACCESSORY_ID : undefined}
                  style={[{ flex: 1, fontFamily: FONT.display700, fontSize: 16, color: colors.text }, TABULAR]}
                />
              </View>
            </Field>

            {regional.length > 0 && (
              <View style={{ marginTop: 10 }}>
                <Spring onPress={() => setShowRegions((v) => !v)}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="earth-outline" size={15} color={colors.accent} />
                    <Text style={{ fontFamily: FONT.text600, fontSize: 12.5, color: colors.accent }}>
                      {t('form.regional.title')}
                    </Text>
                    <Ionicons name={showRegions ? 'chevron-up' : 'chevron-down'} size={14} color={colors.accent} />
                  </View>
                </Spring>

                {showRegions && (
                  <View style={{ marginTop: 10, gap: 8 }}>
                    {regional.map((r: RegionalPrice) => (
                      <Spring key={r.region} onPress={() => { setPrice(String(r.price)); setCur(r.cur); setCycle(r.cycle); }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.border }}>
                          <Text style={{ fontSize: 16 }}>{REGION_META[r.region].flag}</Text>
                          <Text style={{ flex: 1, fontFamily: FONT.text600, fontSize: 13, color: colors.text }}>
                            {t(REGION_META[r.region].key)}
                          </Text>
                          <Text style={[{ fontFamily: FONT.text700, fontSize: 13, color: colors.text }, TABULAR]}>
                            {money(r.price, 2, r.cur)} {cycleShort(r.cycle)}
                          </Text>
                        </View>
                      </Spring>
                    ))}
                    <Text style={{ fontFamily: FONT.text500, fontSize: 11, color: colors.faint, marginTop: 2 }}>
                      {t('form.regional.asOf', { month: pricesAsOf })}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {Platform.OS === 'ios' && (
              <InputAccessoryView nativeID={PRICE_ACCESSORY_ID}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'flex-end',
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    backgroundColor: colors.cardStrong,
                    borderTopWidth: 1,
                    borderTopColor: colors.border,
                  }}
                >
                  <Pressable onPress={() => Keyboard.dismiss()} hitSlop={8} style={{ paddingHorizontal: 12, paddingVertical: 6 }}>
                    <Text style={{ fontFamily: FONT.text700, fontSize: 16, color: colors.accent }}>{t('form.done')}</Text>
                  </Pressable>
                </View>
              </InputAccessoryView>
            )}

            <Label>{t('form.cycleField')}</Label>
            <Segmented options={CYCLES} value={cycle} onChange={setCycle} />

            <View style={{ height: 18 }} />
            <Label>{t('form.split')}</Label>
            <Field>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View>
                  <Text style={{ fontFamily: FONT.display600, fontSize: 15, color: colors.text }}>
                    {splitWith === 1 ? t('form.splitJustMe') : t('form.splitPeople', { count: splitWith })}
                  </Text>
                  {splitWith > 1 && previewPrice > 0 && (
                    <Text style={[{ fontFamily: FONT.text600, fontSize: 12, color: colors.accent, marginTop: 3 }, TABULAR]}>
                      {t('form.splitShare', { amount: money(previewPrice / splitWith, 2, cur) })}
                    </Text>
                  )}
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <StepBtn icon="remove" disabled={splitWith <= 1} onPress={() => setSplitWith((n) => Math.max(1, n - 1))} />
                  <StepBtn icon="add" disabled={splitWith >= 10} onPress={() => setSplitWith((n) => Math.min(10, n + 1))} />
                </View>
              </View>

              {splitWith > 1 && (
                <View style={{ marginTop: 14, gap: 9 }}>
                  {Array.from({ length: splitWith - 1 }, (_, i) => (
                    <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Ionicons name="person-outline" size={15} color={colors.faint} />
                      <TextInput
                        value={names[i] ?? ''}
                        onChangeText={(v) => setNameAt(i, v)}
                        placeholder={t('form.personName', { n: i + 1 })}
                        placeholderTextColor={colors.faint}
                        style={{ flex: 1, fontFamily: FONT.text500, fontSize: 14, color: colors.text, borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 5 }}
                      />
                    </View>
                  ))}
                </View>
              )}
            </Field>

            <View style={{ height: 18 }} />
            <Label>{t('form.category')}</Label>
            <CategoryDropdown value={category} onChange={setCategory} />

            <View style={{ height: 18 }} />
            <Label>{isTrial ? t('form.nextChargeTrial') : t('form.nextCharge')}</Label>
            <Spring onPress={() => { Keyboard.dismiss(); setShowPicker((s) => !s); }}>
              <Field>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                    <Ionicons name="calendar-outline" size={18} color={colors.accent} />
                    <Text style={[{ fontFamily: FONT.display700, fontSize: 14, color: colors.text }, TABULAR]}>
                      {formatDate(toISODate(date))} {date.getFullYear()}
                    </Text>
                  </View>
                  <Ionicons name={showPicker ? 'chevron-up' : 'chevron-down'} size={18} color={colors.dim} />
                </View>
              </Field>
            </Spring>

            {showPicker && (
              <DateTimePicker
                value={date}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                themeVariant={colors.isDark ? 'dark' : 'light'}
                onChange={(_, selected) => {
                  setShowPicker(Platform.OS === 'ios');
                  if (selected) setDate(selected);
                }}
              />
            )}

            <Label>{t('form.remindBefore')}</Label>
            <Segmented options={REMINDERS} value={reminderDays} onChange={setReminderDays} />

            <View style={{ height: 18 }} />

            <ToggleRow
              icon="trophy-outline"
              color="#C9A86A"
              title={t('form.trialTitle')}
              subtitle={t('form.trialSub')}
              value={isTrial}
              onChange={setIsTrial}
            />

            <View style={{ height: 12 }} />
            <ToggleRow
              icon="airplane-outline"
              color={colors.accent}
              title={t('form.travelTitle')}
              subtitle={t('form.travelSub')}
              value={travel}
              onChange={setTravel}
            />

            {isEdit && (
              <>
                <View style={{ height: 12 }} />
                <ToggleRow
                  icon="flag-outline"
                  color={colors.warn}
                  title={t('form.unusedTitle')}
                  subtitle={t('form.unusedSub')}
                  value={unused}
                  onChange={setUnused}
                />

                <View style={{ height: 22 }} />
                <ActionButton icon="checkmark-circle-outline" label={t('form.usedToday')} onPress={() => { if (id) markUsedToday(id); setUnused(false); }} />
                <View style={{ height: 10 }} />
                <ActionButton icon="cut-outline" label={t('form.cancelSave')} filled onPress={onCancelAndSave} />
                <View style={{ height: 10 }} />
                <ActionButton icon="trash-outline" label={t('form.deleteSub')} danger onPress={onDelete} />
              </>
            )}
          </ScrollView>

          <View
            style={{
              paddingHorizontal: 20,
              paddingTop: 10,
              paddingBottom: insets.bottom + 14,
              borderTopWidth: 1,
              borderTopColor: colors.border,
            }}
          >
            <AccentButton
              color={colors.accent}
              icon="checkmark"
              label={t('form.save')}
              onPress={onSave}
              paddingV={16}
              fontSize={16}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Screen>
  );
}

function defaultNextDate(): Date {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d;
}

const REGION_META: Record<Region, { flag: string; key: string }> = {
  UA: { flag: '🇺🇦', key: 'form.regional.ua' },
  US: { flag: '🇺🇸', key: 'form.regional.us' },
  EU: { flag: '🇪🇺', key: 'form.regional.eu' },
};

function StepBtn({ icon, disabled, onPress }: { icon: keyof typeof Ionicons.glyphMap; disabled?: boolean; onPress: () => void }) {
  const { colors } = useSettings();
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => ({
        width: 34,
        height: 34,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.cardStrong,
        borderWidth: 1,
        borderColor: colors.border,
        opacity: disabled ? 0.35 : pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name={icon} size={17} color={colors.text} />
    </Pressable>
  );
}

function Label({ children }: { children: string }) {
  const { colors } = useSettings();
  return (
    <Text style={{ fontFamily: FONT.text700, fontSize: 11, letterSpacing: 0.8, color: colors.dim, marginBottom: 9 }}>
      {children}
    </Text>
  );
}

function Field({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 18 }}>
      <GlassCard radius={16} intensity={16}>
        <View style={{ padding: 16 }}>{children}</View>
      </GlassCard>
    </View>
  );
}

function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors } = useSettings();
  const [w, setW] = useState(0);
  const n = options.length;
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const cellW = w / n;
  const tx = useSharedValue(0);

  useEffect(() => {
    tx.value = withSpring(idx * cellW, { damping: 18, stiffness: 200 });
  }, [idx, cellW, tx]);

  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }] }));

  return (
    <GlassCard radius={16} intensity={16}>
      <View style={{ padding: 5 }}>
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row' }}>
          {w > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: 0,
                  width: cellW,
                  borderRadius: 12,
                  backgroundColor: colors.accent,
                  shadowColor: colors.accent,
                  shadowOpacity: 0.3,
                  shadowRadius: 10,
                  shadowOffset: { width: 0, height: 4 },
                  elevation: 4,
                },
                indicator,
              ]}
            />
          )}
          {options.map((o) => {
            const active = value === o.value;
            return (
              <Pressable
                key={String(o.value)}
                onPress={() => {
                  Haptics.selectionAsync();
                  onChange(o.value);
                }}
                style={{ flex: 1, paddingVertical: 11, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ fontFamily: active ? FONT.text700 : FONT.text600, fontSize: 14, color: active ? '#1A1023' : colors.dim }}>
                  {o.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </GlassCard>
  );
}

function ToggleRow({
  icon,
  color,
  title,
  subtitle,
  value,
  onChange,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  title: string;
  subtitle: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const { colors } = useSettings();
  return (
    <Spring onPress={() => onChange(!value)}>
      <GlassCard radius={18}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 16 }}>
          <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: color + '28', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={icon} size={20} color={color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: FONT.text700, fontSize: 15, color: colors.text }}>{title}</Text>
            <Text style={{ fontFamily: FONT.text500, fontSize: 12, color: colors.dim }}>{subtitle}</Text>
          </View>
          <View
            style={{
              width: 48,
              height: 28,
              borderRadius: 16,
              padding: 3,
              backgroundColor: value ? colors.accent : colors.cardStrong,
              borderWidth: value ? 0 : 1,
              borderColor: colors.border,
              alignItems: value ? 'flex-end' : 'flex-start',
              justifyContent: 'center',
            }}
          >
            <View style={{ width: 21, height: 21, borderRadius: 11, backgroundColor: value ? '#1A1023' : colors.faint }} />
          </View>
        </View>
      </GlassCard>
    </Spring>
  );
}

function ActionButton({
  icon,
  label,
  filled,
  danger,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  filled?: boolean;
  danger?: boolean;
  onPress: () => void;
}) {
  const { colors } = useSettings();
  if (filled) {
    return <AccentButton color={colors.accent} icon={icon} label={label} onPress={onPress} radius={16} />;
  }
  return (
    <GhostButton
      icon={icon}
      label={label}
      onPress={onPress}
      tint={danger ? '#FB6B7B' : colors.accent}
      radius={16}
    />
  );
}
