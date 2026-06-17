import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";

import type { Brand } from "@/lib/brands";
import { FONT } from "@/lib/theme";

interface Props {
  brand: Brand;
  size?: number;
}

function shade(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const target = amount >= 0 ? 255 : 0;
  const a = Math.abs(amount);
  const mix = (c: number) => Math.round(c + (target - c) * a);
  return `#${((1 << 24) + (mix(r) << 16) + (mix(g) << 8) + mix(b)).toString(16).slice(1)}`;
}

export function BrandLogo({ brand, size = 48 }: Props) {
  const radius = Math.min(size * 0.26, 13);
  const urls = brand.logoUrls ?? [];
  const firstUrl = urls[0];

  const [idx, setIdx] = useState(0);
  useEffect(() => setIdx(0), [firstUrl]);
  const url = idx < urls.length ? urls[idx] : undefined;

  if (url) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: "#fff",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          borderWidth: 1,
          borderColor: "rgba(0,0,0,0.06)",
          shadowColor: "#000",
          shadowOpacity: 0.18,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 3,
        }}
      >
        <Image
          source={{ uri: url }}
          resizeMode="contain"
          style={{ width: size * 0.66, height: size * 0.66 }}
          onError={() => setIdx((i) => i + 1)}
        />
      </View>
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        shadowColor: brand.bg,
        shadowOpacity: 0.45,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 4,
      }}
    >
      <LinearGradient
        colors={[shade(brand.bg, 0.3), brand.bg, shade(brand.bg, -0.14)]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.22)",
          overflow: "hidden",
        }}
      >
        <LinearGradient
          colors={["rgba(255,255,255,0.35)", "transparent"]}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: size * 0.5,
          }}
        />
        {brand.letter ? (
          <Text
            style={{
              fontFamily: FONT.display700,
              fontSize: size * 0.46,
              color: "#fff",
            }}
          >
            {brand.letter}
          </Text>
        ) : (
          <Ionicons name={brand.icon as any} size={size * 0.48} color="#fff" />
        )}
      </LinearGradient>
    </View>
  );
}
