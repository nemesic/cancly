# Regional Prices — Explicit `region` Field Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Decouple region from currency in the regional-price snapshot so prices that bill Ukraine in USD (e.g. Spotify UA $4.99) display correctly alongside the US/EU prices.

**Architecture:** Add a `Region` type and a `region` field to `RegionalPrice` (independent of `cur`); replace the currency-keyed lookup with `getBrandPriceForRegion` + a `regionForCurrency` mapping; re-key the form's `REGION_META` and prefill by region.

**Tech Stack:** TypeScript, Expo SDK 54, react-i18next, jest-expo.

## Global Constraints

- **Honesty:** prices shown in the currency they're actually billed in (UA Spotify → `$4.99`, never a fabricated ₴). Curated dated snapshot; "≈ verify" caption stays. EU is a representative figure.
- **Regions:** exactly `'UA' | 'US' | 'EU'`; currencies stay `₴/$/€`. No country setting, no backend.
- **Region inference for prefill:** `₴→UA, $→US, €→EU`; `$` defaults to US (ambiguous, affects prefill only).
- **Uniqueness:** each brand's `regional` array has a unique `region` (no longer unique `cur`).
- Expo SDK 54; commit with the repo's Co-Authored-By trailer.

---

## File Structure

- `lib/brands.ts` — **modify.** `Region` type; `region` on `RegionalPrice`; updated data; `regionForCurrency`; `getBrandPriceForRegion` (replaces `getBrandPriceForCurrency`).
- `lib/brands.test.ts` — **modify (rewrite tests).** Region-model tests.
- `app/form.tsx` — **modify.** `REGION_META` keyed by `Region`; prefill via `regionForCurrency` + `getBrandPriceForRegion`; comparison rows read `r.region`.

---

## Task 1: Region model, data, and helpers

**Files:**
- Modify: `lib/brands.ts`
- Test: `lib/brands.test.ts`

**Interfaces:**
- Consumes: existing `getCatalogBrand`, `getBrandPrice`, `Currency`, `Cycle`.
- Produces: `export type Region = 'UA' | 'US' | 'EU'`; `RegionalPrice = { region: Region; price: number; cycle: Cycle; cur: Currency }`; `regionForCurrency(cur: Currency): Region`; `getBrandPriceForRegion(name: string, region: Region): { price: number; cur: Currency; cycle: Cycle } | undefined`. (`getBrandPriceForCurrency` is removed.)

- [ ] **Step 1: Replace `lib/brands.test.ts` with region-model tests**

```ts
import {
  BRAND_CATALOG,
  PRICES_AS_OF,
  getRegionalPrices,
  getBrandPriceForRegion,
  regionForCurrency,
} from './brands';

test('PRICES_AS_OF is a YYYY-MM snapshot date', () => {
  expect(PRICES_AS_OF).toMatch(/^\d{4}-\d{2}$/);
});

test('data integrity: every regional array has unique regions and positive prices', () => {
  for (const b of BRAND_CATALOG) {
    if (!b.regional) continue;
    const regions = b.regional.map((r) => r.region);
    expect(new Set(regions).size).toBe(regions.length); // unique per region
    for (const r of b.regional) expect(r.price).toBeGreaterThan(0);
  }
});

test('regionForCurrency maps currency to region', () => {
  expect(regionForCurrency('₴')).toBe('UA');
  expect(regionForCurrency('$')).toBe('US');
  expect(regionForCurrency('€')).toBe('EU');
});

test('getBrandPriceForRegion shows UA Spotify billed in USD ($4.99)', () => {
  expect(getBrandPriceForRegion('Spotify', 'UA')).toEqual({ price: 4.99, cur: '$', cycle: 'monthly' });
  expect(getBrandPriceForRegion('Spotify', 'US')).toEqual({ price: 12.99, cur: '$', cycle: 'monthly' });
});

test('getBrandPriceForRegion falls back to getBrandPrice when no entry for that region', () => {
  // MEGOGO has a ₴ plan but no regional data.
  const hit = getBrandPriceForRegion('MEGOGO', 'US');
  expect(hit).toEqual({ price: 199, cur: '₴', cycle: 'monthly' });
});

test('getBrandPriceForRegion returns undefined for an unknown service', () => {
  expect(getBrandPriceForRegion('Totally Unknown Service', 'US')).toBeUndefined();
});

test('getRegionalPrices returns the curated rows for Spotify', () => {
  expect(getRegionalPrices('Spotify').length).toBe(3);
  expect(getRegionalPrices('Totally Unknown Service')).toEqual([]);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx jest lib/brands.test.ts`
Expected: FAIL — `regionForCurrency` / `getBrandPriceForRegion` are not exported and `region` is missing.

- [ ] **Step 3: Add the `Region` type and `region` field**

In `lib/brands.ts`, change the `RegionalPrice` type and add `Region` above it:

```ts
export type Region = 'UA' | 'US' | 'EU';
export type RegionalPrice = { region: Region; price: number; cycle: Cycle; cur: Currency }; // region ≠ cur (e.g. UA Spotify billed in $)
```

- [ ] **Step 4: Update the curated data with `region` (and add UA Spotify $4.99)**

Edit the three catalog entries' `regional` arrays:

Netflix:

```ts
regional: [{ region: 'US', price: 19.99, cycle: 'monthly', cur: '$' }, { region: 'EU', price: 13.99, cycle: 'monthly', cur: '€' }],
```

Spotify (now includes the UA price, billed in USD):

```ts
regional: [{ region: 'US', price: 12.99, cycle: 'monthly', cur: '$' }, { region: 'UA', price: 4.99, cycle: 'monthly', cur: '$' }, { region: 'EU', price: 11.99, cycle: 'monthly', cur: '€' }],
```

YouTube Premium:

```ts
regional: [{ region: 'UA', price: 99, cycle: 'monthly', cur: '₴' }, { region: 'US', price: 15.99, cycle: 'monthly', cur: '$' }, { region: 'EU', price: 12.99, cycle: 'monthly', cur: '€' }],
```

- [ ] **Step 5: Replace `getBrandPriceForCurrency` with `regionForCurrency` + `getBrandPriceForRegion`**

In `lib/brands.ts`, replace the existing `getBrandPriceForCurrency` function with:

```ts
const REGION_BY_CURRENCY: Record<Currency, Region> = { '₴': 'UA', '$': 'US', '€': 'EU' };

/** The user's region, derived from their currency setting. `$` defaults to US. */
export function regionForCurrency(cur: Currency): Region {
  return REGION_BY_CURRENCY[cur];
}

/**
 * Curated price for a specific region. The returned `cur` may differ from the
 * region's usual currency (e.g. UA Spotify is billed in $). Falls back to
 * getBrandPrice() when there is no regional entry for that region.
 */
export function getBrandPriceForRegion(
  name: string,
  region: Region
): { price: number; cur: Currency; cycle: Cycle } | undefined {
  const hit = getRegionalPrices(name).find((r) => r.region === region);
  if (hit) return { price: hit.price, cur: hit.cur, cycle: hit.cycle };
  return getBrandPrice(name);
}
```

`getRegionalPrices` and `getBrandPrice` are unchanged.

- [ ] **Step 6: Run tests to verify they pass**

Run: `npx jest lib/brands.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 7: Commit**

```bash
git add lib/brands.ts lib/brands.test.ts
git commit -m "feat: region field on RegionalPrice (decouple region from currency)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: Form — region-keyed prefill + comparison

**Files:**
- Modify: `app/form.tsx`

**Interfaces:**
- Consumes: `getBrandPriceForRegion`, `regionForCurrency`, `getRegionalPrices`, `PRICES_AS_OF`, `RegionalPrice`, `Region` from `lib/brands`.

- [ ] **Step 1: Update the brands import in `app/form.tsx`**

Replace the current brands import line:

```tsx
import { getBrand, getBrandPriceForCurrency, getRegionalPrices, searchBrands, PRICES_AS_OF, type CatalogBrand, type RegionalPrice } from '@/lib/brands';
```

with:

```tsx
import { getBrand, getBrandPriceForRegion, regionForCurrency, getRegionalPrices, searchBrands, PRICES_AS_OF, type CatalogBrand, type RegionalPrice, type Region } from '@/lib/brands';
```

- [ ] **Step 2: Region-based prefill in `pickBrand`**

Replace the hint line in `pickBrand`:

```tsx
    const hint = getBrandPriceForRegion(b.name, regionForCurrency(cur));
```

(The surrounding `if (hint && !price.trim()) { setPrice(...); setCur(hint.cur); setCycle(hint.cycle); }` is unchanged.)

- [ ] **Step 3: Re-key `REGION_META` from `Currency` to `Region`**

Replace the module-level `REGION_META` constant at the bottom of `app/form.tsx`:

```tsx
const REGION_META: Record<Region, { flag: string; key: string }> = {
  UA: { flag: '🇺🇦', key: 'form.regional.ua' },
  US: { flag: '🇺🇸', key: 'form.regional.us' },
  EU: { flag: '🇪🇺', key: 'form.regional.eu' },
};
```

- [ ] **Step 4: Read region (not currency) in the comparison rows**

In the comparison block, change the two `REGION_META` lookups from `r.cur` to `r.region`:

```tsx
                          <Text style={{ fontSize: 16 }}>{REGION_META[r.region].flag}</Text>
                          <Text style={{ flex: 1, fontFamily: FONT.text600, fontSize: 13, color: colors.text }}>
                            {t(REGION_META[r.region].key)}
                          </Text>
```

The price line stays `{money(r.price, 2, r.cur)} {cycleShort(r.cycle)}` (price shown in the entry's own currency). The `key={r.cur}` on the row's `Spring` must change to `key={r.region}` (regions are now the unique key):

```tsx
                      <Spring key={r.region} onPress={() => { setPrice(String(r.price)); setCur(r.cur); setCycle(r.cycle); }}>
```

- [ ] **Step 5: Typecheck and full test run**

Run: `npx tsc --noEmit && npx jest`
Expected: no type errors; all tests pass.

- [ ] **Step 6: Manual verification (no RN form tests in the repo)**

Run: `npm run start`. In the add form:
- With app currency `₴`, type "Spotify", pick it → expand "Prices in other regions" → the 🇺🇦 row shows `$4.99` (billed in USD), 🇺🇸 `$12.99`, 🇪🇺 `€11.99`.
- Tap the 🇺🇦 row → price 4.99, currency `$`.
- "YouTube" → 🇺🇦 `₴99`, 🇺🇸 `$15.99`, 🇪🇺 `€12.99`.
- "Netflix" → 🇺🇸 `$19.99`, 🇪🇺 `€13.99` (no UA row).

- [ ] **Step 7: Commit**

```bash
git add "app/form.tsx"
git commit -m "feat: region-keyed price prefill + comparison rows

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Notes for the implementer

- `getBrandPriceForCurrency` is fully removed — confirm no other file imports it
  (`app/form.tsx` is the only caller). A leftover import will fail the build.
- A region's price can be billed in any currency; never assume `cur` from `region`.
  The displayed currency is always the entry's own `cur`.
- EU figures are representative; the existing "≈ verify with provider" caption covers
  the approximation. Don't add per-EU-country rows — out of scope.
