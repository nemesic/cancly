import { useEffect, useRef, useState } from 'react';
import { Text, type TextStyle, type StyleProp } from 'react-native';

import { useSettings } from '@/hooks/use-settings';

interface Props {
  value: number;
  decimals?: number;
  prefixCurrency?: boolean;
  suffix?: string;
  duration?: number;
  style?: StyleProp<TextStyle>;
}

export function CountUp({
  value,
  decimals = 0,
  prefixCurrency,
  suffix = '',
  duration = 950,
  style,
}: Props) {
  const { currency } = useSettings();
  const [display, setDisplay] = useState(0);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    const start = Date.now();
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      setDisplay(value * eased);
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [value, duration]);

  // Match the app-wide money() formatter (lib/format.ts uses 'en-US') so animated
  // figures (e.g. saved on Home vs Savings) render with identical separators.
  const num = decimals ? display.toFixed(decimals) : Math.round(display).toLocaleString('en-US');
  return (
    <Text style={style}>
      {prefixCurrency ? currency : ''}
      {num}
      {suffix}
    </Text>
  );
}
