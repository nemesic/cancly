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
