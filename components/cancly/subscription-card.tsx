import { useRef } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';

import { GlassCard } from './glass-card';
import { BrandLogo } from './brand-logo';
import { Spring } from './spring';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { FONT, TABULAR } from '@/lib/theme';
import { getCategory } from '@/lib/categories';
import { getBrand } from '@/lib/brands';
import { cycleShort, daysUntil, dueLabel, splitShare } from '@/lib/format';
import { convert } from '@/lib/rates';
import type { Subscription } from '@/lib/types';

interface Props {
  sub: Subscription;
  onPress?: () => void;
  onEdit?: () => void;
  onCancel?: () => void;
  onDelete?: () => void;
}

export function SubscriptionCard({ sub, onPress, onEdit, onCancel, onDelete }: Props) {
  const { colors, currency: base } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();
  const cat = getCategory(sub.category);
  const share = splitShare(sub.price, sub.splitWith);
  const foreign = !!sub.currency && sub.currency !== base;
  const brand = getBrand(sub.name, sub.category);
  const days = daysUntil(sub.nextPayment);
  const dueSoon = days >= 0 && days <= 3;

  const split = sub.splitWith && sub.splitWith > 1 ? sub.splitWith : 0;

  const lastChange = sub.priceHistory?.[sub.priceHistory.length - 1];
  const priceUp =
    !!lastChange &&
    sub.price > lastChange.price &&
    (Date.now() - new Date(lastChange.changedAt).getTime()) / 86_400_000 <= 60;

  const swipeRef = useRef<SwipeableMethods>(null);
  const openRef = useRef(false);
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePress = () => {
    if (openRef.current) {
      swipeRef.current?.close();
      return;
    }
    Haptics.selectionAsync();
    onPress?.();
  };

  const tap = Gesture.Tap()
    .runOnJS(true)
    .onBegin(() => { scale.value = withSpring(0.955, { mass: 0.4 }); })
    .onFinalize(() => { scale.value = withSpring(1, { mass: 0.4 }); })
    .onEnd(handlePress);

  const content = (
      <GlassCard radius={22} borderColor={dueSoon ? colors.warn + '42' : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14 }}>
          <BrandLogo brand={brand} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: FONT.text700, fontSize: 16, color: colors.text }}>{sub.name}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: cat.color }} />
                <Text style={{ fontFamily: FONT.text600, fontSize: 11, color: colors.dim }}>
                  {t(`category.${sub.category}`)}
                </Text>
              </View>
              {split ? (
                <View
                  style={{
                    backgroundColor: colors.glassStrong,
                    borderColor: colors.border,
                    borderWidth: 1,
                    borderRadius: 20,
                    paddingVertical: 3,
                    paddingHorizontal: 8,
                  }}
                >
                  <Text style={{ fontFamily: FONT.text700, fontSize: 10.5, color: colors.dim }}>÷{split}</Text>
                </View>
              ) : null}
              {sub.isTrial ? (
                <View
                  style={{
                    backgroundColor: colors.accentSoft,
                    borderColor: colors.accent + '40',
                    borderWidth: 1,
                    borderRadius: 20,
                    paddingVertical: 3,
                    paddingHorizontal: 9,
                  }}
                >
                  <Text style={{ fontFamily: FONT.text700, fontSize: 10.5, color: colors.accent }}>{t('badge.trial')}</Text>
                </View>
              ) : null}
              {dueSoon ? (
                <View
                  style={{
                    backgroundColor: colors.warn + '24',
                    borderColor: colors.warn + '40',
                    borderWidth: 1,
                    borderRadius: 20,
                    paddingVertical: 3,
                    paddingHorizontal: 9,
                  }}
                >
                  <Text style={{ fontFamily: FONT.text700, fontSize: 10.5, color: colors.warn }}>
                    {dueLabel(sub.nextPayment)}
                  </Text>
                </View>
              ) : (
                <Text style={{ fontFamily: FONT.text500, fontSize: 11, color: colors.faint }}>
                  {dueLabel(sub.nextPayment)}
                </Text>
              )}
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              {priceUp && <Ionicons name="arrow-up" size={12} color={colors.warn} />}
              <Text style={[{ fontFamily: FONT.display700, fontSize: 17, color: colors.text }, TABULAR]}>
                {money(share, 2, sub.currency)}
              </Text>
            </View>
            <Text style={{ fontFamily: FONT.text500, fontSize: 11, color: colors.faint }}>
              {cycleShort(sub.cycle)}
            </Text>
            {foreign && (
              <Text style={[{ fontFamily: FONT.text600, fontSize: 10.5, color: colors.faint, marginTop: 2 }, TABULAR]}>
                ≈ {money(convert(share, sub.currency!, base))}
              </Text>
            )}
          </View>
        </View>
      </GlassCard>
  );

  // No swipe actions → a simple springy press is enough.
  if (!onEdit && !onCancel && !onDelete) {
    return <Spring onPress={handlePress} haptic={false}>{content}</Spring>;
  }

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      friction={2}
      rightThreshold={36}
      overshootRight={false}
      onSwipeableOpen={() => { openRef.current = true; }}
      onSwipeableClose={() => { openRef.current = false; }}
      renderRightActions={(_progress, _drag, methods) => (
        <View style={{ flexDirection: 'row', gap: 8, paddingLeft: 10 }}>
          {onEdit && (
            <SwipeAction
              icon="pencil"
              bg={colors.cardStrong}
              fg={colors.text}
              border={colors.border}
              onPress={() => {
                methods.close();
                onEdit();
              }}
            />
          )}
          {onCancel && (
            <SwipeAction
              icon="cut"
              bg={colors.warn}
              fg="#1a0d08"
              onPress={() => {
                methods.close();
                onCancel();
              }}
            />
          )}
          {onDelete && (
            <SwipeAction
              icon="trash"
              bg="#E5484D"
              fg="#ffffff"
              onPress={() => {
                methods.close();
                onDelete();
              }}
            />
          )}
        </View>
      )}
    >
      <GestureDetector gesture={tap}>
        <Animated.View style={pressStyle}>{content}</Animated.View>
      </GestureDetector>
    </ReanimatedSwipeable>
  );
}

function SwipeAction({
  icon,
  bg,
  fg,
  border,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  fg: string;
  border?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => ({
        width: 56,
        borderRadius: 12,
        backgroundColor: bg,
        borderWidth: border ? 1 : 0,
        borderColor: border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name={icon} size={19} color={fg} />
    </Pressable>
  );
}
