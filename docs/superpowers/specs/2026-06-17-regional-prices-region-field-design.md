# Regional Prices — Explicit `region` Field — Design

**Date:** 2026-06-17
**Status:** Approved (pending final spec review)
**Target:** v1.1 (fixes the regional-prices feature)

## 1. Summary

Decouple "region" from "currency" in the regional-price snapshot. Verification
revealed that some services bill Ukraine in a foreign currency (Spotify UA = **$4.99
USD**, not ₴), which the previous `region = currency` model could not represent — two
USD prices (US $12.99 + UA $4.99) collided on the unique-`cur` key, so the genuinely
useful UA price was dropped. Adding an explicit `region` field fixes this: a price
carries both the region it belongs to and the currency it is billed in, independently.

This builds on the existing regional-prices feature (`lib/brands.ts`, `app/form.tsx`)
on the same branch.

## 2. Honesty principles (unchanged)

- Curated, dated snapshot; "≈ as of {{month}} · verify with provider" caption stays.
- Only genuine prices; a price is shown in the currency it is **actually billed in**
  (so UA Spotify shows `$4.99`, not a fabricated ₴ amount).
- EU is a representative figure (varies by country); the caption discloses this.

## 3. Model — `lib/brands.ts`

```ts
export type Region = 'UA' | 'US' | 'EU';
export type RegionalPrice = { region: Region; price: number; cycle: Cycle; cur: Currency };
```

- `region` — what we label the row (flag + name).
- `cur` — the currency the price is billed in, now **independent** of `region`.
- **Uniqueness:** each brand's `regional` array has a unique `region` (was unique
  `cur`). Two entries may share a `cur` (US $12.99 and UA $4.99).

## 4. Region inference for prefill

The app has no country setting, so the user's region is derived from their `currency`
setting:

```ts
export function regionForCurrency(cur: Currency): Region; // ₴→'UA', $→'US', €→'EU'
```

`$` is ambiguous (US vs a UA user paying in USD); it defaults to **US**. This only
affects which row is *prefilled* — the comparison block still lists every region — so
the compromise is acceptable and avoids adding a new setting.

## 5. Helpers — `lib/brands.ts`

Replace `getBrandPriceForCurrency` with a region-based lookup:

```ts
/** Curated price for a specific region, or undefined. */
export function getBrandPriceForRegion(
  name: string,
  region: Region
): { price: number; cur: Currency; cycle: Cycle } | undefined;
```

Resolution:
1. The `regional` entry whose `region === region` → return `{ price, cur, cycle }`
   (note `cur` may differ from the region's "usual" currency — e.g. UA Spotify → `$`).
2. Otherwise `getBrandPrice(name)` (existing plans/legacy fallback).
3. Otherwise `undefined`.

`getRegionalPrices(name)` is unchanged. `getBrandPrice` is unchanged.

## 6. Data — verified June 2026 (`lib/brands.ts`)

| Service | Entries (`region`, `cur`, price) |
|---|---|
| Netflix | US $19.99 · EU €13.99 |
| Spotify | US $12.99 · **UA $4.99** · EU €11.99 |
| YouTube Premium | UA ₴99 · US $15.99 · EU €12.99 |

(Netflix has no UA entry — Netflix bills Ukraine in USD at the same store price, with no
distinct cheaper UA tier worth listing.)

## 7. Form — `app/form.tsx`

- `REGION_META` is re-keyed from `Currency` to `Region`:
  `UA → { flag: '🇺🇦', key: 'form.regional.ua' }`, `US → 🇺🇸 form.regional.us`,
  `EU → 🇪🇺 form.regional.eu`. (The i18n keys `form.regional.ua/us/eu` already exist.)
- Prefill in `pickBrand`: `const hint = getBrandPriceForRegion(b.name, regionForCurrency(cur));`
  then the existing `setPrice/setCur/setCycle` logic (unchanged guard: only when the
  price field is empty).
- Comparison block: each row reads `REGION_META[r.region]` for the flag/label and shows
  the price in `r.cur` via `money(r.price, 2, r.cur)`. The dated caption is unchanged.
  Optional ordering: sort rows UA → US → EU for a stable, locally-relevant order.

## 8. Testing — `lib/brands.test.ts`

Update the existing tests to the region model:
- Data integrity: every `regional` array has **unique `region`** values, positive prices.
- `regionForCurrency`: `'₴'→'UA'`, `'$'→'US'`, `'€'→'EU'`.
- `getBrandPriceForRegion('Spotify', 'UA')` → `{ price: 4.99, cur: '$', ... }` (the key
  fix: a UA price billed in USD).
- `getBrandPriceForRegion('Spotify', 'US')` → `{ price: 12.99, cur: '$' }`.
- `getBrandPriceForRegion` falls back to `getBrandPrice` for a brand with `plans` but no
  regional entry for that region (e.g. MEGOGO).
- `getBrandPriceForRegion` returns `undefined` for an unknown service.
- `getRegionalPrices('Spotify')` has length 3.

## 9. Out of scope (YAGNI)

- A country/region setting (currency stays the region proxy).
- New regions or currencies beyond UA/US/EU and ₴/$/€.
- Backend / live pricing.

## 10. Files touched

- `lib/brands.ts` — `Region` type, `region` on `RegionalPrice`, data, `regionForCurrency`,
  `getBrandPriceForRegion` (replacing `getBrandPriceForCurrency`).
- `lib/brands.test.ts` — region-model tests.
- `app/form.tsx` — `REGION_META` keyed by `Region`, region-based prefill, comparison rows.
