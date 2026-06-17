import { useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, LayoutAnimation, Platform, UIManager } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';

import { GlassCard } from '@/components/cancly/glass-card';
import { useSettings } from '@/hooks/use-settings';
import { FONT } from '@/lib/theme';
import { CATEGORIES, getCategory } from '@/lib/categories';

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  video: 'film',
  music: 'musical-notes',
  gaming: 'game-controller',
  work: 'briefcase',
  cloud: 'cloud',
  health: 'barbell',
  education: 'school',
  news: 'newspaper',
  other: 'apps',
};

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface Props {
  value: string;
  onChange: (id: string) => void;
}

export function CategoryDropdown({ value, onChange }: Props) {
  const { colors } = useSettings();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CATEGORIES;
    return CATEGORIES.filter((c) => t(`category.${c.id}`).toLowerCase().includes(q));
  }, [query, t]);

  function toggle() {
    LayoutAnimation.configureNext(LayoutAnimation.create(180, 'easeInEaseOut', 'opacity'));
    Haptics.selectionAsync();
    setOpen((o) => !o);
    if (open) setQuery('');
  }

  function pick(id: string) {
    LayoutAnimation.configureNext(LayoutAnimation.create(180, 'easeInEaseOut', 'opacity'));
    Haptics.selectionAsync();
    onChange(id);
    setOpen(false);
    setQuery('');
  }

  const current = getCategory(value);

  return (
    <View style={{ marginBottom: 18 }}>
      <GlassCard radius={16}>
        <Pressable
          onPress={toggle}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 16,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: current.color }} />
            <Text style={{ fontFamily: FONT.display600, fontSize: 15, color: colors.text }}>
              {t(`category.${value}`)}
            </Text>
          </View>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.dim} />
        </Pressable>

        {open && (
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border }}>
            {/* search */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 9,
                marginHorizontal: 12,
                marginTop: 12,
                marginBottom: 6,
                paddingHorizontal: 12,
                paddingVertical: 10,
                borderRadius: 11,
                backgroundColor: colors.cardStrong,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Ionicons name="search" size={16} color={colors.faint} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('form.categorySearch')}
                placeholderTextColor={colors.faint}
                autoCapitalize="none"
                autoCorrect={false}
                style={{ flex: 1, fontFamily: FONT.display600, fontSize: 14, color: colors.text, padding: 0 }}
              />
              {query.length > 0 && (
                <Pressable onPress={() => setQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={17} color={colors.faint} />
                </Pressable>
              )}
            </View>

            <View style={{ paddingBottom: 8 }}>
              {results.length === 0 ? (
                <Text style={{ fontFamily: FONT.text500, fontSize: 13, color: colors.dim, padding: 16 }}>
                  {t('form.categoryEmpty')}
                </Text>
              ) : (
                results.map((cat) => {
                  const active = value === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => pick(cat.id)}
                      style={({ pressed }) => ({
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        marginHorizontal: 8,
                        paddingHorizontal: 12,
                        paddingVertical: 11,
                        borderRadius: 11,
                        backgroundColor: active ? cat.color + '1F' : pressed ? colors.cardStrong : 'transparent',
                      })}
                    >
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 10,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: cat.color + (active ? '2E' : '1A'),
                        }}
                      >
                        <Ionicons name={CATEGORY_ICONS[cat.id] ?? 'apps'} size={18} color={cat.color} />
                      </View>
                      <Text
                        style={{
                          flex: 1,
                          fontFamily: active ? FONT.text700 : FONT.text600,
                          fontSize: 15,
                          color: active ? colors.text : colors.dim,
                        }}
                      >
                        {t(`category.${cat.id}`)}
                      </Text>
                      {active && <Ionicons name="checkmark" size={18} color={cat.color} />}
                    </Pressable>
                  );
                })
              )}
            </View>
          </View>
        )}
      </GlassCard>
    </View>
  );
}
