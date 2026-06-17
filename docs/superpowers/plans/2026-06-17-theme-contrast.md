# Deeper Theme Contrast Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A restrained contrast pass on both themes (deeper dark backgrounds, lifted secondary text, slightly stronger borders) guarded by a WCAG contrast-floor test.

**Architecture:** Edit colour tokens inside `makePalette` in `lib/theme.ts`; add `lib/theme.test.ts` that resolves both palettes and asserts text/dim/faint meet WCAG floors against `card`.

**Tech Stack:** TypeScript, jest-expo.

## Global Constraints

- **Restraint:** one or two steps per value, never jarring. Goal is "deeper", not "louder".
- **Flat-minimal preserved:** no new gradients/glass; `accent` (`#A78BFA`), `positive`, `warn`, `DANGER`, fonts, radii unchanged.
- **Only `makePalette`** holds the colour edits.
- **Contrast floors (verbatim from spec):** against `card`, in both themes — `contrast(text, card) ≥ 7`, `contrast(dim, card) ≥ 4.5`, `contrast(faint, card) ≥ 3.0`.
- Expo SDK 54; commit with the repo's Co-Authored-By trailer.

---

## File Structure

- `lib/theme.ts` — **modify.** Colour-token deltas inside `makePalette` (dark + light blocks).
- `lib/theme.test.ts` — **create.** WCAG contrast-floor test over the resolved palettes.

---

## Task 1: Contrast-floor test + restrained palette deltas

**Files:**
- Create: `lib/theme.test.ts`
- Modify: `lib/theme.ts`

**Interfaces:**
- Consumes: `makePalette(resolvedMode, accent)` and `ACCENT` from `lib/theme`.
- Produces: a regression-guard test; updated palette values.

**Note on test design:** colour values are aesthetic, so this is a **floor-guard**
(characterization) test, not red→green. It is written to pass on the *current*
palette (Step 1–2, establishing the baseline holds) and must still pass after the
deltas (Step 5). Its job is to lock in AA/AAA contrast and catch any future
regression — not to fail first.

- [ ] **Step 1: Write the contrast-floor test (`lib/theme.test.ts`)**

```ts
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
```

- [ ] **Step 2: Run the test on the current palette to confirm the baseline holds**

Run: `npx jest lib/theme.test.ts`
Expected: PASS (2 tests). This proves the helper + thresholds are sane before any change. (`card` is opaque in both themes — `#1A1A18` dark, `#ffffff` light — so no alpha compositing is needed.)

- [ ] **Step 3: Apply the dark-mode deltas in `lib/theme.ts`**

Each edit targets a unique line in the dark branch of `makePalette` (the block that returns `isDark: true`). Apply all of them:

```
dim:    '#9B958A'  →  '#ABA59A'
faint:  '#6F6A60'  →  '#837E73'
glass:  'rgba(255,255,255,0.05)'  →  'rgba(255,255,255,0.06)'
glassStrong: 'rgba(255,255,255,0.08)'  →  'rgba(255,255,255,0.10)'
card:   '#1A1A18'  →  '#1C1C1A'
cardStrong: '#222220'  →  '#262624'
border: '#2A2A27'  →  '#34332F'
solid:  '#111110'  →  '#0E0E0D'
bg:     ['#191917', '#111110', '#0D0D0C']  →  ['#141412', '#0C0C0B', '#070706']
```

Leave the dark `text: '#F5F5F4'` unchanged.

- [ ] **Step 4: Apply the light-mode deltas in `lib/theme.ts`**

Each edit targets a unique line in the light branch (the block returning `isDark: false`). Apply all of them:

```
dim:    '#6b6470'  →  '#5A5560'
faint:  '#938c9c'  →  '#837C8C'
border: 'rgba(26,16,35,0.08)'  →  'rgba(26,16,35,0.12)'
bg:     [shade(accent, 0.9), '#f3f2f5', '#ecebef']  →  [shade(accent, 0.9), '#f1f0f3', '#e8e7ec']
```

Leave light `text`, `card`, `cardStrong`, `solid` unchanged.

- [ ] **Step 5: Run the test + typecheck to confirm the floors still hold**

Run: `npx jest lib/theme.test.ts && npx tsc --noEmit`
Expected: PASS (2 tests), no type errors. (Hand-verified margins: dark `dim`→card ≈ 7.0, `faint`→card ≈ 4.2; light `dim`→card ≈ 7.2, `faint`→card ≈ 4.0 — all clear their floors.)

- [ ] **Step 6: Manual verification**

Run: `npm run start`. Toggle dark/light in settings and confirm: dark backgrounds feel deeper, secondary text (dim/faint) is easier to read, cards/borders separate cleanly, and nothing looks boxy or harsh.

- [ ] **Step 7: Commit**

```bash
git add lib/theme.ts lib/theme.test.ts
git commit -m "feat: deeper, restrained theme contrast + WCAG floor test

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Notes for the implementer

- The deltas are intentionally small. If something reads as harsh on device (e.g. the
  dark `border` looks boxy), prefer dialing a value back toward its original over
  abandoning the pass — keep the flat-minimal feel.
- Don't touch `accent`, `positive`, `warn`, `DANGER`, fonts, or radii — out of scope.
- Every changed hex is unique within `lib/theme.ts`, so single-line replacements are
  unambiguous; just confirm you're editing the intended (dark vs light) branch.
