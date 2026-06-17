import { useEffect } from 'react';
import { View, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  useAnimatedReaction,
  withSpring,
  withSequence,
  interpolateColor,
  type SharedValue,
} from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';

import { useSettings } from '@/hooks/use-settings';
import { FONT } from '@/lib/theme';

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  index: 'home',
  calendar: 'calendar',
  stats: 'stats-chart',
  savings: 'cut',
};
const ICONS_OUTLINE: Record<string, keyof typeof Ionicons.glyphMap> = {
  index: 'home-outline',
  calendar: 'calendar-outline',
  stats: 'stats-chart-outline',
  savings: 'cut-outline',
};
const TAB_KEYS: Record<string, string> = {
  index: 'tabs.home',
  calendar: 'tabs.calendar',
  stats: 'tabs.stats',
  savings: 'tabs.savings',
};

const BAR_H = 68;
const PAD = 7;
const SPRING = { damping: 15, stiffness: 150, mass: 0.9 };
const PRESS_SPRING = { damping: 18, stiffness: 320, mass: 0.6 };

const BAR_RADIUS = 22;
const PILL_RADIUS = 13;

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const { colors } = useSettings();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const barWidth = Math.min(width - 28, 420);
  const count = state.routes.length;
  const cellW = (barWidth - PAD * 2) / count;
  const pillW = cellW - 6;
  const pillH = BAR_H - PAD * 2;

  const tx = useSharedValue(state.index * cellW + 3);
  const vel = useSharedValue(0);
  const barPress = useSharedValue(0);

  useEffect(() => {
    tx.value = withSpring(state.index * cellW + 3, SPRING);
  }, [state.index, cellW, tx]);

  useAnimatedReaction(
    () => tx.value,
    (cur, prev) => {
      if (prev !== null) vel.value = cur - prev;
    }
  );

  const pillStyle = useAnimatedStyle(() => {
    const s = Math.min(Math.abs(vel.value) * 0.016, 0.26);
    return {
      transform: [
        { translateX: tx.value + PAD },
        { scaleX: 1 + s },
        { scaleY: 1 - s * 0.55 },
      ],
    };
  });

  const wrapStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - barPress.value * 0.03 }] }));

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: insets.bottom + BAR_H + 40 }}
    >
      {
}
      <LinearGradient
        pointerEvents="none"
        colors={['transparent', colors.bg[2], colors.bg[2]]}
        locations={[0, 0.6, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 12, alignItems: 'center' }}
      >
      <Animated.View
        style={[
          {
            width: barWidth,
            height: BAR_H,
            borderRadius: BAR_RADIUS,
            overflow: 'hidden',
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: PAD,
            shadowColor: '#000',
            shadowOpacity: colors.isDark ? 0.4 : 0.12,
            shadowRadius: 20,
            shadowOffset: { width: 0, height: 12 },
            elevation: 12,
          },
          wrapStyle,
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              left: 0,
              top: PAD,
              width: pillW,
              height: pillH,
              borderRadius: PILL_RADIUS,
              backgroundColor: colors.accent + (colors.isDark ? '24' : '20'),
              borderWidth: 1,
              borderColor: colors.accent + '55',
            },
            pillStyle,
          ]}
        />

        {state.routes.map((route, i) => {
          const focused = state.index === i;
          return (
            <TabItem
              key={route.key}
              routeName={route.name}
              label={TAB_KEYS[route.name] ? t(TAB_KEYS[route.name]) : route.name}
              focused={focused}
              accent={colors.accent}
              dim={colors.dim}
              barPress={barPress}
              onPress={() => {
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  navigation.navigate(route.name);
                }
              }}
            />
          );
        })}
      </Animated.View>
      </View>
    </View>
  );
}

function TabItem({
  routeName,
  label,
  focused,
  accent,
  dim,
  barPress,
  onPress,
}: {
  routeName: string;
  label: string;
  focused: boolean;
  accent: string;
  dim: string;
  barPress: SharedValue<number>;
  onPress: () => void;
}) {
  // active: springy pop when this tab becomes selected.
  const active = useSharedValue(focused ? 1 : 0);
  const pressed = useSharedValue(0);

  useEffect(() => {
    if (focused) {
      active.value = withSequence(withSpring(1.22, { damping: 9, stiffness: 220 }), withSpring(1, SPRING));
    } else {
      active.value = withSpring(0, SPRING);
    }
  }, [focused, active]);

  const iconStyle = useAnimatedStyle(() => {
    const grow = 0.92 + active.value * 0.18;
    const squish = 1 - pressed.value * 0.2;
    return {
      transform: [{ scale: grow * squish }, { translateY: active.value * -1 }],
    };
  });

  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(Math.min(active.value, 1), [0, 1], [dim, accent]),
    opacity: (0.65 + Math.min(active.value, 1) * 0.35) * (1 - pressed.value * 0.25),
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      onPressIn={() => {
        pressed.value = withSpring(1, PRESS_SPRING);
        barPress.value = withSpring(1, PRESS_SPRING);
      }}
      onPressOut={() => {
        pressed.value = withSpring(0, PRESS_SPRING);
        barPress.value = withSpring(0, PRESS_SPRING);
      }}
      style={{ flex: 1, height: BAR_H, alignItems: 'center', justifyContent: 'center', gap: 4 }}
    >
      <Animated.View style={iconStyle}>
        {routeName === 'savings' ? (
          <MaterialCommunityIcons
            name={focused ? 'piggy-bank' : 'piggy-bank-outline'}
            size={24}
            color={focused ? accent : dim}
          />
        ) : (
          <Ionicons
            name={(focused ? ICONS[routeName] : ICONS_OUTLINE[routeName]) ?? 'ellipse-outline'}
            size={23}
            color={focused ? accent : dim}
          />
        )}
      </Animated.View>
      <Animated.Text numberOfLines={1} style={[{ fontFamily: FONT.text700, fontSize: 10.5, maxWidth: '96%' }, labelStyle]}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}
