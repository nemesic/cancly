import { View, Text, type ViewStyle, type StyleProp } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Spring } from './spring';
import { useSettings } from '@/hooks/use-settings';
import { FONT } from '@/lib/theme';

const MAX_RADIUS = 12;

interface AccentProps {
  color: string;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  textColor?: string;
  onPress?: () => void;
  paddingV?: number;
  fontSize?: number;
  radius?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function AccentButton({
  color,
  label,
  icon,
  textColor = '#1A1023',
  onPress,
  paddingV = 15,
  fontSize = 15,
  radius = 12,
  disabled,
  style,
}: AccentProps) {
  const r = Math.min(radius, MAX_RADIUS);
  return (
    <Spring
      onPress={disabled ? undefined : onPress}
      scaleTo={disabled ? 1 : 0.96}
      style={[
        {
          borderRadius: r,
          backgroundColor: color,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.16)',
          shadowColor: '#000',
          shadowOpacity: 0.22,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 5,
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingVertical: paddingV,
          paddingHorizontal: 18,
        }}
      >
        {icon && <Ionicons name={icon} size={fontSize + 4} color={textColor} />}
        <Text style={{ fontFamily: FONT.display700, fontSize, color: textColor, letterSpacing: 0.2 }}>{label}</Text>
      </View>
    </Spring>
  );
}

interface GhostProps {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  /** optional tint for text/icon (e.g. danger) — defaults to primary text */
  tint?: string;
  paddingV?: number;
  fontSize?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

// Secondary action — flat translucent surface with a hairline border. Always
export function GhostButton({
  label,
  icon,
  onPress,
  tint,
  paddingV = 15,
  fontSize = 15,
  radius = 12,
  style,
}: GhostProps) {
  const { colors } = useSettings();
  const fg = tint ?? colors.text;
  const r = Math.min(radius, MAX_RADIUS);
  return (
    <Spring
      onPress={onPress}
      scaleTo={0.96}
      style={[
        {
          borderRadius: r,
          backgroundColor: colors.cardStrong,
          borderWidth: 1,
          borderColor: tint ? tint + '40' : colors.border,
        },
        style,
      ]}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingVertical: paddingV,
          paddingHorizontal: 18,
        }}
      >
        {icon && <Ionicons name={icon} size={fontSize + 4} color={fg} />}
        <Text style={{ fontFamily: FONT.text700, fontSize, color: fg }}>{label}</Text>
      </View>
    </Spring>
  );
}
