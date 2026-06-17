
export type ThemeMode = 'dark' | 'light' | 'auto';

export const FONT = {
  display500: 'SpaceGrotesk_500Medium',
  display600: 'SpaceGrotesk_600SemiBold',
  display700: 'SpaceGrotesk_700Bold',
  text400: 'PlusJakartaSans_400Regular',
  text500: 'PlusJakartaSans_500Medium',
  text600: 'PlusJakartaSans_600SemiBold',
  text700: 'PlusJakartaSans_700Bold',
  text800: 'PlusJakartaSans_800ExtraBold',
};

export const TABULAR = { fontVariant: ['tabular-nums' as const] };

export function shade(hex: string, amount: number): string {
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

export const ACCENT = '#A78BFA';
export const ACCENT_DEEP = '#6D28D9';
export const ON_ACCENT = '#1A1023';
export const POSITIVE = '#34D399';

export const ACCENTS = [ACCENT];

export const WARN = '#E0A86B';

// Reserved for the advisor's "cancel" verdict only — kept distinct from WARN.
export const DANGER = '#F2655C';

export const RADIUS = { sm: 12, md: 16, lg: 22, xl: 28, pill: 30 };

export interface Palette {
  text: string;
  dim: string;
  faint: string;
  glass: string;
  glassStrong: string;
  card: string;
  cardStrong: string;
  border: string;
  solid: string;
  bg: [string, string, string];
  blurTint: 'dark' | 'light';
  accent: string;
  accentDeep: string;
  onAccent: string;
  accentSoft: string;
  positive: string;
  warn: string;
  isDark: boolean;
}

export function makePalette(resolvedMode: 'dark' | 'light', accent: string): Palette {
  if (resolvedMode === 'light') {
    return {
      text: '#1A1023',
      dim: '#6b6470',
      faint: '#938c9c',
      glass: 'rgba(255,255,255,0.6)',
      glassStrong: 'rgba(255,255,255,0.82)',
      card: '#ffffff',
      cardStrong: '#f6f5f8',
      border: 'rgba(26,16,35,0.08)',
      solid: '#f3f2f5',
      bg: [shade(accent, 0.9), '#f3f2f5', '#ecebef'],
      blurTint: 'light',
      accent,
      accentDeep: ACCENT_DEEP,
      onAccent: ON_ACCENT,
      accentSoft: accent + '1A',
      positive: POSITIVE,
      warn: WARN,
      isDark: false,
    };
  }
  return {
    text: '#F5F5F4',
    dim: '#9B958A',
    faint: '#6F6A60',
    glass: 'rgba(255,255,255,0.05)',
    glassStrong: 'rgba(255,255,255,0.08)',
    card: '#1A1A18',
    cardStrong: '#222220',
    border: '#2A2A27',
    solid: '#111110',
    bg: ['#191917', '#111110', '#0D0D0C'],
    blurTint: 'dark',
    accent,
    accentDeep: ACCENT_DEEP,
    onAccent: ON_ACCENT,
    accentSoft: accent + '1A',
    positive: POSITIVE,
    warn: WARN,
    isDark: true,
  };
}
