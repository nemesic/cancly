# Regional Prices (Curated Snapshot) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prefill a known service's price for the user's region and let them compare a few other regions, from a curated dated snapshot in the catalog (no backend, no new currency).

**Architecture:** Add a `regional` field + `PRICES_AS_OF` date to the brand catalog and two pure helpers (`getRegionalPrices`, `getBrandPriceForCurrency`). The add/edit form prefills from the helper for the current currency and shows a collapsible "prices in other regions" block.

**Tech Stack:** TypeScript, Expo SDK 54, react-i18next, jest-expo.

## Global Constraints

- **Honesty (non-negotiable):** Curated prices are a hand-verified **snapshot**, never live. Every surface shows the snapshot date + a "≈ / verify with provider" note. Only add a `regional` entry for a (service, currency) pair when the service **genuinely sells at that price in that currency** — never invent a local price, never convert one region's price and label it another's. A `regional` array may have fewer than three entries.
- **Regions = currencies:** `₴` = Ukraine, `$` = US, `€` = EU. No PLN, no Poland, no country setting. The user's region is their `currency` setting.
- **Don't touch `plans`:** keep `regional` separate so the advisor's `cheaperPlan` lever (scans `plans`) is unaffected.
- **Price stays editable:** prefill is a hint; the field is always user-editable; never overwrite a value the user has typed.
- **i18n:** all strings via react-i18next in both `en.json` and `uk.json`.
- **Expo SDK 54** (`expo ~54.0.34`).
- **Commit frequently**, conventional-commit messages ending with the repo's Co-Authored-By trailer.

---

## File Structure

- `lib/brands.ts` — **modify.** `RegionalPrice` type, `regional?` field on `CatalogBrand`, `PRICES_AS_OF`, curated data on a few brands, `getRegionalPrices`, `getBrandPriceForCurrency`.
- `lib/brands.test.ts` — **create.** Helper + data-integrity tests.
- `app/form.tsx` — **modify.** Region-aware prefill in `pickBrand`; collapsible comparison block under the price field.
- `lib/i18n/locales/en.json`, `uk.json` — **modify.** `form.regional.*` strings.

---

## Task 1: Catalog data + helpers

**Files:**
- Modify: `lib/brands.ts`
- Test: `lib/brands.test.ts` (new)

**Interfaces:**
- Consumes: existing `getCatalogBrand`, `getBrandPrice`, `CatalogBrand`, `Currency`, `Cycle`.
- Produces: exported `RegionalPrice = { price: number; cycle: Cycle; cur: Currency }`; `regional?: RegionalPrice[]` on `CatalogBrand`; `export const PRICES_AS_OF` (string `'YYYY-MM'`); `getRegionalPrices(name: string): RegionalPrice[]`; `getBrandPriceForCurrency(name: string, cur: Currency): { price: number; cur: Currency; cycle: Cycle } | undefined`.

- [ ] **Step 1: Write the failing tests (`lib/brands.test.ts`)**

```ts
import {
  BRAND_CATALOG,
  PRICES_AS_OF,
  getRegionalPrices,
  getBrandPriceForCurrency,
} from './brands';

test('PRICES_AS_OF is a YYYY-MM snapshot date', () => {
  expect(PRICES_AS_OF).toMatch(/^\d{4}-\d{2}$/);
});

test('data integrity: every regional array has unique currencies and positive prices', () => {
  for (const b of BRAND_CATALOG) {
    if (!b.regional) continue;
    const curs = b.regional.map((r) => r.cur);
    expect(new Set(curs).size).toBe(curs.length); // unique per region
    for (const r of b.regional) expect(r.price).toBeGreaterThan(0);
  }
});

test('getRegionalPrices returns curated data for Spotify, [] for unknown', () => {
  const spotify = getRegionalPrices('Spotify');
  expect(spotify.length).toBeGreaterThanOrEqual(2);
  expect(getRegionalPrices('Totally Unknown Service')).toEqual([]);
});

test('getBrandPriceForCurrency picks the entry matching the currency', () => {
  const usd = getBrandPriceForCurrency('Spotify', '$');
  expect(usd?.cur).toBe('$');
  const eur = getBrandPriceForCurrency('Spotify', '€');
  expect(eur?.cur).toBe('€');
  expect((usd?.price ?? 0)).toBeGreaterThan(0);
});

test('getBrandPriceForCurrency falls back to getBrandPrice when no regional entry', () => {
  // MEGOGO has a ₴ plan but no regional data.
  const hit = getBrandPriceForCurrency('MEGOGO', '$');
  expect(hit).toBeDefined();
  expect(hit?.cur).toBe('₴'); // fallback returns the best-known (its plan), not a fabricated $ price
});

test('getBrandPriceForCurrency returns undefined for an unknown service', () => {
  expect(getBrandPriceForCurrency('Totally Unknown Service', '$')).toBeUndefined();
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx jest lib/brands.test.ts`
Expected: FAIL — `PRICES_AS_OF` / `getRegionalPrices` / `getBrandPriceForCurrency` are not exported.

- [ ] **Step 3: Add the `RegionalPrice` type and `regional` field**

In `lib/brands.ts`, add the type next to `CatalogPlan` and the field on `CatalogBrand`:

```ts
export type RegionalPrice = { price: number; cycle: Cycle; cur: Currency }; // cur identifies the region (₴=UA, $=US, €=EU)
```

In the `CatalogBrand` type, add after the `plans?` field:

```ts
  /** Curated, dated snapshot of the standard plan price per region (₴/$/€). Separate
   *  from `plans` so it never feeds the advisor's cheaper-plan lever. */
  regional?: RegionalPrice[];
```

- [ ] **Step 4: Add the snapshot date and curated data**

Add the constant near the top of the file (after the `BRAND_CATALOG` declaration is fine, or just below the imports):

```ts
/** Month the regional price snapshot was last hand-verified. Shown to the user. */
export const PRICES_AS_OF = '2026-05';
```

Add `regional` to a small **verified** seed set. Edit these existing catalog entries to add the field. **Before committing, confirm each number against the provider's current pricing page and remove any (service, currency) pair the provider does not genuinely localize.** Starter values (standard individual plan, monthly):

Netflix (line ~32) — bills Ukraine in USD, so **no ₴ entry**:

```ts
  { name: 'Netflix', match: 'netflix', domain: 'netflix.com', bg: '#E50914', letter: 'N', category: 'video', aliases: ['нетфлікс'], regional: [{ price: 15.49, cycle: 'monthly', cur: '$' }, { price: 13.49, cycle: 'monthly', cur: '€' }], cancelGuideId: 'netflix' },
```

YouTube Premium (line ~41) — localizes to ₴:

```ts
  { name: 'YouTube Premium', match: 'youtube', domain: 'youtube.com', bg: '#FF3B30', icon: 'logo-youtube', category: 'video', aliases: ['ютуб', 'юутб'], regional: [{ price: 99, cycle: 'monthly', cur: '₴' }, { price: 13.99, cycle: 'monthly', cur: '$' }, { price: 12.99, cycle: 'monthly', cur: '€' }], cancelGuideId: 'youtube' },
```

Spotify (line ~46) — localizes to ₴:

```ts
  { name: 'Spotify', match: 'spotify', domain: 'spotify.com', bg: '#1DB954', icon: 'musical-notes', category: 'music', aliases: ['спотіфай', 'спотифай'], regional: [{ price: 99, cycle: 'monthly', cur: '₴' }, { price: 11.99, cycle: 'monthly', cur: '$' }, { price: 10.99, cycle: 'monthly', cur: '€' }], cancelGuideId: 'spotify' },
```

(Keep the seed small and verified. Add more services later only with genuine localized prices.)

- [ ] **Step 5: Add the two helpers**

Add near `getBrandPrice` in `lib/brands.ts`:

```ts
/** Curated regional snapshot for a service, or [] when we have none. */
export function getRegionalPrices(name: string): RegionalPrice[] {
  return getCatalogBrand(name)?.regional ?? [];
}

/**
 * Price hint for a specific region/currency. Prefers the regional snapshot entry
 * matching `cur`; otherwise falls back to getBrandPrice() (plans, then legacy).
 */
export function getBrandPriceForCurrency(
  name: string,
  cur: Currency
): { price: number; cur: Currency; cycle: Cycle } | undefined {
  const hit = getRegionalPrices(name).find((r) => r.cur === cur);
  if (hit) return { price: hit.price, cur: hit.cur, cycle: hit.cycle };
  return getBrandPrice(name);
}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npx jest lib/brands.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 7: Commit**

```bash
git add lib/brands.ts lib/brands.test.ts
git commit -m "feat: curated regional price snapshot + helpers

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: Form prefill + regional comparison block

**Files:**
- Modify: `app/form.tsx`
- Modify: `lib/i18n/locales/en.json`, `lib/i18n/locales/uk.json`

**Interfaces:**
- Consumes: `getBrandPriceForCurrency`, `getRegionalPrices`, `PRICES_AS_OF`, `RegionalPrice` from `lib/brands`; `formatMonthYear`, `cycleShort` from `lib/format`.
- Produces: region-aware prefill; a collapsible comparison block under the price field.

- [ ] **Step 1: Update imports in `app/form.tsx`**

Change the brands import to add the new helpers and type, and ensure `formatMonthYear` is imported from format:

```tsx
import { getBrand, getBrandPriceForCurrency, getRegionalPrices, searchBrands, PRICES_AS_OF, type CatalogBrand, type RegionalPrice } from '@/lib/brands';
```

In the `@/lib/format` import, add `formatMonthYear` (and `cycleShort` if not already imported).

- [ ] **Step 2: Region-aware prefill in `pickBrand`**

Replace the `getBrandPrice` call in `pickBrand` (currently `app/form.tsx:79`) so the hint follows the form's current currency:

```tsx
  function pickBrand(b: CatalogBrand) {
    setName(b.name);
    setCategory(b.category);
    const hint = getBrandPriceForCurrency(b.name, cur);
    if (hint && !price.trim()) {
      setPrice(String(hint.price));
      setCur(hint.cur);
      setCycle(hint.cycle);
    }
    setShowSuggest(false);
    Keyboard.dismiss();
  }
```

- [ ] **Step 3: Add comparison-block state and a derived list**

Near the other `useState` calls in the component, add:

```tsx
  const [showRegions, setShowRegions] = useState(false);
```

After `const exactMatch = …` (or anywhere after `name` is defined), derive the regional list and the snapshot label:

```tsx
  const regional = useMemo(() => getRegionalPrices(name), [name]);
  const pricesAsOf = useMemo(() => {
    const [py, pm] = PRICES_AS_OF.split('-').map(Number);
    return formatMonthYear(py, pm - 1);
  }, []);
```

- [ ] **Step 4: Add a region label/flag helper inside the component file**

Add this module-level helper at the bottom of `app/form.tsx` (outside the component):

```tsx
const REGION_META: Record<Currency, { flag: string; key: string }> = {
  '₴': { flag: '🇺🇦', key: 'form.regional.ua' },
  '$': { flag: '🇺🇸', key: 'form.regional.us' },
  '€': { flag: '🇪🇺', key: 'form.regional.eu' },
};
```

- [ ] **Step 5: Render the comparison block under the price field**

Find the price input row (around `app/form.tsx:245`, the `onChangeText={setPrice}` field) and insert, immediately after that input row's closing element:

```tsx
{regional.length > 0 && (
  <View style={{ marginTop: 10 }}>
    <Spring onPress={() => setShowRegions((v) => !v)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name="earth-outline" size={15} color={colors.accent} />
        <Text style={{ fontFamily: FONT.text600, fontSize: 12.5, color: colors.accent }}>
          {t('form.regional.title')}
        </Text>
        <Ionicons name={showRegions ? 'chevron-up' : 'chevron-down'} size={14} color={colors.accent} />
      </View>
    </Spring>

    {showRegions && (
      <View style={{ marginTop: 10, gap: 8 }}>
        {regional.map((r: RegionalPrice) => (
          <Spring key={r.cur} onPress={() => { setPrice(String(r.price)); setCur(r.cur); setCycle(r.cycle); }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.border }}>
              <Text style={{ fontSize: 16 }}>{REGION_META[r.cur].flag}</Text>
              <Text style={{ flex: 1, fontFamily: FONT.text600, fontSize: 13, color: colors.text }}>
                {t(REGION_META[r.cur].key)}
              </Text>
              <Text style={{ fontFamily: FONT.text700, fontSize: 13, color: colors.text }}>
                {r.cur}{r.price} {cycleShort(r.cycle)}
              </Text>
            </View>
          </Spring>
        ))}
        <Text style={{ fontFamily: FONT.text500, fontSize: 11, color: colors.faint, marginTop: 2 }}>
          {t('form.regional.asOf', { month: pricesAsOf })}
        </Text>
      </View>
    )}
  </View>
)}
```

(`Spring`, `Ionicons`, `FONT`, `colors`, and `t` are already imported/available in `app/form.tsx`. If `cycleShort` is not yet imported, add it to the `@/lib/format` import per Step 1.)

- [ ] **Step 6: Add i18n strings**

In `lib/i18n/locales/en.json`, inside the `"form"` object, add:

```json
"regional": {
  "title": "Prices in other regions",
  "asOf": "≈ as of {{month}} · verify with the provider",
  "ua": "Ukraine",
  "us": "United States",
  "eu": "EU / Eurozone"
}
```

In `lib/i18n/locales/uk.json`, inside the `"form"` object, add:

```json
"regional": {
  "title": "Ціни в інших регіонах",
  "asOf": "≈ станом на {{month}} · перевір у провайдера",
  "ua": "Україна",
  "us": "США",
  "eu": "ЄС / Єврозона"
}
```

- [ ] **Step 7: Typecheck, JSON validity, and full test run**

Run: `node -e "JSON.parse(require('fs').readFileSync('lib/i18n/locales/en.json','utf8'));JSON.parse(require('fs').readFileSync('lib/i18n/locales/uk.json','utf8'));console.log('JSON OK')" && npx tsc --noEmit && npx jest`
Expected: `JSON OK`, no type errors, all tests pass.

- [ ] **Step 8: Manual verification (no RN form tests in the repo)**

Run: `npm run start`. In the add form:
- Type "Spotify", pick it. With the app currency set to ₴, the price prefills the ₴ snapshot value; the "Prices in other regions" block appears.
- Expand it → see 🇺🇦/🇺🇸/🇪🇺 rows with the dated "≈ as of … · verify" caption.
- Tap the 🇺🇸 row → price + currency switch to the $ entry.
- Type "MEGOGO" → no comparison block (no regional data), price prefills as before.

- [ ] **Step 9: Commit**

```bash
git add "app/form.tsx" lib/i18n/locales/en.json lib/i18n/locales/uk.json
git commit -m "feat: region-aware price prefill + regional comparison block

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Notes for the implementer

- **The curated numbers are the honesty-critical part.** Verify each against the
  provider's current page before committing. If you cannot confirm a genuine local
  price for a (service, currency) pair, omit that entry — a shorter `regional` array is
  correct, a guessed price is not. Bump `PRICES_AS_OF` to the month you verified.
- **Deliberate simplification vs the spec:** the spec mentioned re-prefilling the price
  when the user flips the currency toggle. That is dropped — the comparison block's
  row-tap already lets the user switch a region's price+currency, and wiring region
  logic into the generic currency toggle would couple unrelated code. The toggle stays
  generic; the block is the way to pick another region.
- **`r.cur` is a currency symbol** (`₴`/`$`/`€`), so `{r.cur}{r.price}` renders e.g.
  "$11.99". If `app/form.tsx` already uses a `money()` helper for the price preview,
  prefer it for consistency: `money(r.price, 2, r.cur)`.
