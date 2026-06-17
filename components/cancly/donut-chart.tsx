import { View, Text } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { useSettings } from '@/hooks/use-settings';
import { FONT, TABULAR } from '@/lib/theme';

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
}

export function DonutChart({ data, size = 140, thickness = 21, centerTop, centerBottom }: Props) {
  const { colors } = useSettings();
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  // Small visual gap between adjacent segments — only when there's more than one,
  // so a single category still reads as one clean, continuous ring.
  const multi = data.length > 1;
  const gap = multi ? (4 / 360) * c : 0;
  const rounded = multi;
  let offset = 0;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <G rotation={-90} originX={size / 2} originY={size / 2}>
          {/* always-present background track so the ring never looks like a flat fill */}
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.glassStrong}
            strokeWidth={thickness}
            fill="none"
          />
          {data.map((seg, i) => {
            const len = (seg.percent / 100) * c;
            const drawn = Math.max(0.001, len - gap);
            const dash = `${drawn} ${c - drawn}`;
            const el = (
              <Circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={seg.color}
                strokeWidth={thickness}
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                fill="none"
                strokeLinecap={rounded ? 'round' : 'butt'}
              />
            );
            offset += len;
            return el;
          })}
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
          <Text style={[{ fontFamily: FONT.display700, fontSize: 23, color: colors.text }, TABULAR]}>
            {centerTop}
          </Text>
        ) : null}
        {centerBottom ? (
          <Text style={{ fontFamily: FONT.text600, fontSize: 10, color: colors.faint }}>
            {centerBottom}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
