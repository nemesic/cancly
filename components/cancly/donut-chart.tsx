import { useEffect } from 'react';
import { View, Text } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { useSettings } from '@/hooks/use-settings';
import { FONT, TABULAR } from '@/lib/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface Segment {
  percent: number;
  color: string;
}

interface Props {
  data: Segment[];
  size?: number;
  thickness?: number;
  centerTop?: string;
  centerBottom?: string;
  /** Sweep the ring in from empty. Defaults to true. */
  animate?: boolean;
}

export function DonutChart({ data, size = 140, thickness = 21, centerTop, centerBottom, animate = true }: Props) {
  const { colors } = useSettings();
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  // Small visual gap between adjacent segments — only when there's more than one,
  // so a single category still reads as one clean, continuous ring.
  const multi = data.length > 1;
  const gap = multi ? (4 / 360) * c : 0;
  const rounded = multi;

  // 0 → 1 sweep. Restarts whenever the segment makeup changes so a fresh
  // breakdown re-fills smoothly rather than snapping.
  const progress = useSharedValue(animate ? 0 : 1);
  const signature = data.map((s) => `${s.percent}:${s.color}`).join('|');
  useEffect(() => {
    if (!animate) {
      progress.value = 1;
      return;
    }
    progress.value = 0;
    progress.value = withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) });
  }, [signature, animate]);

  // Precompute each segment's final geometry; the worklet scales it by progress
  // so the whole ring sweeps clockwise from 0 to its final fill.
  let offset = 0;
  const segments = data.map((seg) => {
    const len = (seg.percent / 100) * c;
    const start = offset;
    offset += len;
    return { len, start, color: seg.color };
  });

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <G rotation={-90} originX={size / 2} originY={size / 2}>
          {/* always-present background track so the ring never looks like a flat fill */}
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.glassStrong} strokeWidth={thickness} fill="none" />
          {segments.map((seg, i) => (
            <Segment
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              thickness={thickness}
              color={seg.color}
              len={seg.len}
              start={seg.start}
              gap={gap}
              c={c}
              rounded={rounded}
              progress={progress}
            />
          ))}
        </G>
      </Svg>
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {centerTop ? (
          <Text style={[{ fontFamily: FONT.display700, fontSize: 23, color: colors.text }, TABULAR]}>{centerTop}</Text>
        ) : null}
        {centerBottom ? (
          <Text style={{ fontFamily: FONT.text600, fontSize: 10, color: colors.faint }}>{centerBottom}</Text>
        ) : null}
      </View>
    </View>
  );
}

function Segment({
  cx,
  cy,
  r,
  thickness,
  color,
  len,
  start,
  gap,
  c,
  rounded,
  progress,
}: {
  cx: number;
  cy: number;
  r: number;
  thickness: number;
  color: string;
  len: number;
  start: number;
  gap: number;
  c: number;
  rounded: boolean;
  progress: SharedValue<number>;
}) {
  const animatedProps = useAnimatedProps(() => {
    const p = progress.value;
    const drawn = Math.max(0.001, len * p - gap);
    return {
      strokeDasharray: [drawn, c - drawn],
      strokeDashoffset: -(start * p),
    };
  });

  return (
    <AnimatedCircle
      cx={cx}
      cy={cy}
      r={r}
      stroke={color}
      strokeWidth={thickness}
      fill="none"
      strokeLinecap={rounded ? 'round' : 'butt'}
      animatedProps={animatedProps}
    />
  );
}
