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

/** Grid of selectable service chips. Selection state is owned by the parent. */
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
              paddingVertical: 15,
              borderRadius: 13,
              alignItems: 'center',
              gap: 8,
              opacity: pressed ? 0.75 : 1,
              backgroundColor: sel ? colors.accent + '1C' : colors.cardStrong,
              borderWidth: 1,
              borderColor: sel ? colors.accent + '90' : colors.border,
            })}
          >
            <BrandLogo brand={getBrand(brand.name, brand.category)} size={42} />
            <Text
              numberOfLines={1}
              style={{ fontFamily: sel ? FONT.text700 : FONT.text600, fontSize: 11.5, color: sel ? colors.text : colors.dim, maxWidth: itemW - 14 }}
            >
              {brand.name}
            </Text>
            {sel && (
              <View
                style={{
                  position: 'absolute',
                  top: 7,
                  right: 7,
                  width: 18,
                  height: 18,
                  borderRadius: 9,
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
