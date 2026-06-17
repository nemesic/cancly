# Deeper Theme Contrast — Design

**Date:** 2026-06-17
**Status:** Approved (pending final spec review)
**Target:** v1.1

## 1. Summary

A restrained contrast pass on both themes in `makePalette` (`lib/theme.ts`): deeper
dark backgrounds, slightly lifted secondary text, and marginally stronger borders /
card separation — without breaking the flat-minimal "future tech" direction (no
gradients, no glass effects, accent untouched). A new unit test enforces WCAG contrast
floors so the change is objectively "more contrast" and guards against regressions.

## 2. Constraints

- **Restraint:** every change is one or two steps, never a jarring jump. The goal is
  "deeper", not "louder".
- **Flat-minimal preserved:** no new gradients/glass; `accent` (`#A78BFA`),
  `positive`, `warn`, `DANGER`, fonts, and radii are unchanged.
- **Only `makePalette`:** all colour edits live in that one function.

## 3. Palette deltas — `lib/theme.ts`

### Dark mode (`makePalette('dark', accent)`)

| Token | Current | New |
|---|---|---|
| `bg` | `['#191917', '#111110', '#0D0D0C']` | `['#141412', '#0C0C0B', '#070706']` |
| `solid` | `#111110` | `#0E0E0D` |
| `card` | `#1A1A18` | `#1C1C1A` |
| `cardStrong` | `#222220` | `#262624` |
| `border` | `#2A2A27` | `#34332F` |
| `dim` | `#9B958A` | `#ABA59A` |
| `faint` | `#6F6A60` | `#837E73` |
| `glass` | `rgba(255,255,255,0.05)` | `rgba(255,255,255,0.06)` |
| `glassStrong` | `rgba(255,255,255,0.08)` | `rgba(255,255,255,0.10)` |

`text` (`#F5F5F4`) unchanged — already bright; lifting further reads as harsh.

### Light mode (`makePalette('light', accent)`)

| Token | Current | New |
|---|---|---|
| `dim` | `#6b6470` | `#5A5560` |
| `faint` | `#938c9c` | `#837C8C` |
| `border` | `rgba(26,16,35,0.08)` | `rgba(26,16,35,0.12)` |
| `bg` | `[shade(accent, 0.9), '#f3f2f5', '#ecebef']` | `[shade(accent, 0.9), '#f1f0f3', '#e8e7ec']` |

`text` (`#1A1023`), `card` (`#ffffff`), `cardStrong` (`#f6f5f8`), `solid` (`#f3f2f5`)
unchanged.

All other tokens (the rgba `glass` values in light, `accentSoft`, `blurTint`, etc.)
are unchanged.

## 4. Contrast test — `lib/theme.test.ts` (new)

A small WCAG-2.x contrast check over the **resolved** palettes (so it tests the real
output of `makePalette`, not raw constants). Helper computes relative luminance and
the contrast ratio for two opaque hex colours.

Assertions, for both `makePalette('dark', ACCENT)` and `makePalette('light', ACCENT)`,
measuring text colours against the main content surface `card` (opaque in both themes):

- `contrast(text, card) >= 7` (WCAG AAA for body text)
- `contrast(dim, card) >= 4.5` (WCAG AA for secondary text)
- `contrast(faint, card) >= 3.0` (WCAG AA for large/auxiliary text)

These thresholds are chosen so the **new** palette passes comfortably; they would also
have passed before, so the test's job is to lock in a floor and catch any future
regression that drops a token below it. The test only handles opaque hex colours
(`text`/`dim`/`faint`/`card` are all opaque), so no alpha compositing is needed.

## 5. Testing & verification

- Automated: the contrast test above (`npx jest lib/theme.test.ts`).
- Manual: `npm run start`, toggle dark/light in settings, eyeball that backgrounds feel
  deeper, secondary text is easier to read, and cards/borders separate cleanly — and
  that nothing looks boxy or harsh. Colour is ultimately judged in the running app.

## 6. Out of scope (YAGNI)

- Accent, positive/warn/danger colours; fonts; radii.
- Any gradient or glass/blur changes; new theme tokens; a high-contrast accessibility
  mode (could be a later, separate feature).

## 7. Files touched

- `lib/theme.ts` — palette deltas inside `makePalette`.
- `lib/theme.test.ts` — new WCAG contrast floor test.
