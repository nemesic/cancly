# Regional Prices (Curated Snapshot) — Design

**Date:** 2026-06-17
**Status:** Approved (pending final spec review)
**Target:** v1.1

## 1. Summary

When adding a subscription for a known global service, prefill the price for the
user's region and let them compare a few other regions. Prices come from a **curated,
dated snapshot** bundled in the catalog — not a live source. The feature exists in
the add/edit form; it does not add a backend, a new currency, or a country setting.

"Region" maps 1:1 to the app's existing currencies: **₴ = Ukraine, $ = US,
€ = EU**. The user's region is simply their current `currency` setting. There is no
PLN / Poland support — out of scope by decision.

## 2. Honesty principles (non-negotiable)

- **Curated, not live.** Regional prices are a hand-maintained snapshot. Every place
  they appear shows the snapshot date and a "≈ / verify with provider" note. We never
  present them as live or guaranteed.
- **Only what we curate.** Regional prices appear only for services we actually have
  data for. Every other service behaves exactly as today (existing single prefill).
- **No fabricated numbers.** No invented or interpolated prices, no converting one
  region's price into another and labelling it that region's price.
- **Always editable.** A prefilled price is a hint; the field stays fully editable, as
  it is today.

## 3. Data — `lib/brands.ts`

A new optional field on `CatalogBrand`, kept **separate from `plans`** so the advisor's
`cheaperPlan` lever (which scans `plans` for same-currency tiers) is unaffected:

```ts
export type RegionalPrice = { price: number; cycle: Cycle; cur: Currency }; // cur identifies the region
// on CatalogBrand:
regional?: RegionalPrice[];
```

A module-level snapshot date:

```ts
/** Month the regional price snapshot was last hand-verified. Shown to the user. */
export const PRICES_AS_OF = '2026-05';
```

Curate `regional` for ~15–20 global services that genuinely sell in all three regions
(e.g. Netflix, Spotify, YouTube Premium, Disney+, Apple Music, HBO Max/Max, Apple TV+,
Amazon Prime Video, Deezer). Each gets up to three entries (₴/$/€) at the standard
individual plan. Ukrainian-only services (MEGOGO, SWEET.TV, Kyivstar TV, …) get **no**
`regional` field — they exist in one region.

Each `RegionalPrice.cur` is unique within a brand's `regional` array (one price per
region). Region labels are derived from `cur` in the UI (see §6), not stored.

## 4. Helpers — `lib/brands.ts`

```ts
/** Curated regional snapshot for a service, or [] when we have none. */
export function getRegionalPrices(name: string): RegionalPrice[];

/**
 * Price hint for a specific region/currency. Prefers the regional snapshot entry
 * matching `cur`; falls back to the existing getBrandPrice() when there is no
 * regional data. Returns undefined when nothing is known.
 */
export function getBrandPriceForCurrency(
  name: string,
  cur: Currency
): { price: number; cur: Currency; cycle: Cycle } | undefined;
```

`getBrandPriceForCurrency` resolution order:
1. A `regional` entry whose `cur === cur` → use it.
2. Otherwise `getBrandPrice(name)` (existing behaviour: first `plans` entry, then
   legacy `BRAND_PRICES`).
3. Otherwise `undefined`.

`getBrandPrice` is unchanged and remains the path for non-curated brands.

## 5. Form prefill — `app/form.tsx`

Today, picking a brand calls `getBrandPrice(b.name)` and sets the price field
(`lib/brands.ts` / `app/form.tsx:79`). Change: when a brand is picked, call
`getBrandPriceForCurrency(b.name, cur)` where `cur` is the form's currently selected
currency (the form already has a `cur` state and a currency toggle at
`app/form.tsx:227`). Behaviour:

- If it returns a hint, set the price to `hint.price` (as today) **and** set the form
  currency to `hint.cur` so price and currency stay consistent.
- The price field remains fully editable; nothing is locked.
- If the user later flips the currency toggle and the brand has a `regional` entry for
  the new currency, re-prefill the price from that entry (only while the price field is
  still the prefilled hint — never overwrite a value the user has typed).

## 6. Region comparison block — `app/form.tsx`

Below the price field, when the picked brand has `getRegionalPrices(name).length > 0`,
show a compact, collapsible "Prices in other regions" block:

- One row per `RegionalPrice`, each with a region flag/label derived from `cur`
  (₴ → 🇺🇦 Україна, $ → 🇺🇸 США, € → 🇪🇺 ЄС), the formatted price, and cycle.
- A caption: **"≈ станом на {{month}} · перевір у провайдера"**, where `{{month}}` is
  `PRICES_AS_OF` formatted (e.g. "травень 2026").
- Tapping a row sets the form's price + currency to that entry (same guard as §5:
  fine to overwrite the prefilled hint; the user is explicitly choosing).
- The block is hidden entirely for brands with no regional data.

## 7. i18n

New keys under a `form.regional` (or similar) namespace in `en.json` + `uk.json`:
- block title ("Prices in other regions" / "Ціни в інших регіонах")
- the dated caption with `{{month}}` interpolation
- region labels for ₴/$/€ (UA / US / EU), or render flags inline and translate only
  the country word.

Month formatting reuses the existing localized month names (`i18n.t('monthsFull', …)`
already used by `formatMonthYear` in `lib/format.ts`).

## 8. Testing

Unit tests (pure, jest-expo) for the new `lib/brands.ts` helpers:
- `getRegionalPrices` returns the curated array for a curated service and `[]` for a
  non-curated one.
- `getBrandPriceForCurrency` returns the ₴ entry for a curated service when `cur='₴'`,
  the $ entry when `cur='$'`.
- `getBrandPriceForCurrency` falls back to `getBrandPrice` for a service that has
  `plans` but no `regional`.
- `getBrandPriceForCurrency` returns `undefined` for an unknown service.
- Data integrity: every brand's `regional` array (if present) has unique `cur` values.

Form prefill / comparison UI is verified manually (no RN form tests in the repo).

## 9. Out of scope (YAGNI)

- PLN or any new currency; any Poland-specific handling.
- A separate country/region setting (the `currency` setting is the region proxy).
- Regional comparison on the subscription detail screen (this lives in the form, where
  you choose the price); can be added later.
- Any backend, live pricing, or auto-refresh — that is v2 auto-import.

## 10. Files touched

- `lib/brands.ts` — `RegionalPrice` type, `regional?` field, `PRICES_AS_OF`,
  curated data, `getRegionalPrices`, `getBrandPriceForCurrency`.
- `lib/brands.test.ts` — new helper + data-integrity tests.
- `app/form.tsx` — region-aware prefill + comparison block.
- `lib/i18n/locales/en.json`, `uk.json` — `form.regional.*` strings.
