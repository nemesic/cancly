import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { BrandLogo } from './brand-logo';
import { useSettings } from '@/hooks/use-settings';
import { getBrand } from '@/lib/brands';
import type { QuickPickItem } from '@/lib/quick-picks';
import { FONT } from '@/lib/theme';

const GAP = 10;
const COLS = 3;

/** Grid of selectable service chips (logo + name). Selection owned by parent. */
export function QuickPickGrid({
  items,
  picked,
  onToggle,
  width,
}: {
  items: QuickPickItem[];
  picked: Set<string>;
  onToggle: (match: string) => void;
  /** Available content width (used to size the 3-column grid). */
  width: number;
}) {
  const { colors } = useSettings();
  const itemW = Math.floor((width - GAP * (COLS - 1)) / COLS) - 1;

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
      {items.map(({ brand }) => {
        const sel = picked.has(brand.match);
        return (
          <Pressable
            key={brand.match}
            onPress={() => {
              Haptics.selectionAsync();
              onToggle(brand.match);
            }}
            style={({ pressed }) => ({
              width: itemW,
              paddingTop: 13,
              paddingBottom: 12,
              paddingHorizontal: 8,
              borderRadius: 16,
              alignItems: 'center',
              gap: 9,
              transform: [{ scale: pressed ? 0.96 : 1 }],
              backgroundColor: sel ? colors.accent + '22' : colors.cardStrong,
              borderWidth: 1,
              borderColor: sel ? colors.accent : colors.border,
              shadowColor: sel ? colors.accent : '#000',
              shadowOpacity: sel ? 0.25 : colors.isDark ? 0.28 : 0.08,
              shadowRadius: sel ? 12 : 9,
              shadowOffset: { width: 0, height: sel ? 5 : 4 },
              elevation: sel ? 5 : 3,
            })}
          >
            <BrandLogo brand={getBrand(brand.name, brand.category)} size={46} />
            <Text
              numberOfLines={1}
              style={{ fontFamily: FONT.text700, fontSize: 12, color: sel ? colors.text : colors.dim, maxWidth: itemW - 16 }}
            >
              {brand.name}
            </Text>
            {sel && (
              <View
                style={{
                  position: 'absolute',
                  top: 8,
                  right: 8,
                  width: 19,
                  height: 19,
                  borderRadius: 10,
                  backgroundColor: colors.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="checkmark" size={12} color={colors.onAccent} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
