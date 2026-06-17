import { View, type ViewStyle, type StyleProp } from 'react-native';

import { useSettings } from '@/hooks/use-settings';

interface Props {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  intensity?: number;
  borderColor?: string;
  glow?: boolean;
  strong?: boolean;
}

const MAX_RADIUS = 13;

export function GlassCard({ children, style, radius = 13, borderColor, glow, strong }: Props) {
  const { colors } = useSettings();
  const r = Math.min(radius, MAX_RADIUS);
  return (
    <View
      style={[
        glow
          ? {
              shadowColor: colors.accent,
              shadowOpacity: 0.22,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 0 },
              elevation: 6,
            }
          : {
              shadowColor: '#000',
              shadowOpacity: colors.isDark ? 0.35 : 0.08,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 10 },
              elevation: 3,
            },
        style,
      ]}
    >
      <View
        style={{
          borderRadius: r,
          overflow: 'hidden',
          backgroundColor: strong ? colors.cardStrong : colors.card,
          borderWidth: 1,
          borderColor: borderColor ?? colors.border,
        }}
      >
        {children}
      </View>
    </View>
  );
}
