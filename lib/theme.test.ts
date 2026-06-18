import { makePalette, ACCENT } from './theme';

// WCAG 2.x relative luminance + contrast ratio for opaque hex colours.
function lin(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}
function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`expected opaque hex, got ${hex}`);
  const n = parseInt(m[1], 16);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}
function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

for (const mode of ['dark', 'light'] as const) {
  const p = makePalette(mode, ACCENT);
  test(`${mode}: text/dim/faint clear WCAG floors against card`, () => {
    expect(contrast(p.text, p.card)).toBeGreaterThanOrEqual(7);
    expect(contrast(p.dim, p.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.faint, p.card)).toBeGreaterThanOrEqual(3.0);
  });
}
