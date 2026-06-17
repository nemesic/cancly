import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { useSettings } from '@/hooks/use-settings';

export function Screen({ children, glow = false }: { children: React.ReactNode; glow?: boolean }) {
  const { colors } = useSettings();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg[2] }}>
      <LinearGradient
        colors={colors.bg}
        locations={[0, 0.46, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      />
      {glow && (
        <View
          style={{
            position: 'absolute',
            top: -120,
            alignSelf: 'center',
            width: 360,
            height: 300,
            borderRadius: 180,
            backgroundColor: colors.accent,
            opacity: colors.isDark ? 0.07 : 0.05,
          }}
        />
      )}
      {children}
    </View>
  );
}
