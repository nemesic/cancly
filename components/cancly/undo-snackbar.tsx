import { View, Text, Pressable } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';

import { useSettings } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { FONT } from '@/lib/theme';

export function UndoSnackbar() {
  const { colors } = useSettings();
  const { pendingUndo, undo, dismissUndo } = useSubscriptions();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  if (!pendingUndo) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 164, alignItems: 'center' }}
    >
      <Animated.View
        entering={FadeInDown.duration(220)}
        exiting={FadeOut.duration(150)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          maxWidth: 420,
          backgroundColor: colors.isDark ? '#1b2024' : '#ffffff',
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 13,
          paddingVertical: 12,
          paddingLeft: 16,
          paddingRight: 10,
          shadowColor: '#000',
          shadowOpacity: colors.isDark ? 0.45 : 0.15,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
          elevation: 10,
        }}
      >
        <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: FONT.text600, fontSize: 13.5, color: colors.text }}>
          {t(`undo.${pendingUndo.key}`, { name: pendingUndo.name })}
        </Text>
        <Pressable
          hitSlop={8}
          onPress={() => {
            Haptics.selectionAsync();
            undo();
          }}
        >
          <Text style={{ fontFamily: FONT.text800, fontSize: 13, color: colors.accent, letterSpacing: 0.4 }}>
            {t('undo.action')}
          </Text>
        </Pressable>
        <Pressable hitSlop={8} onPress={dismissUndo}>
          <Ionicons name="close" size={16} color={colors.faint} />
        </Pressable>
      </Animated.View>
    </View>
  );
}
