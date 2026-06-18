import {
  BRAND_CATALOG,
  PRICES_AS_OF,
  getBrandPriceForRegion,
  getRegionalPrices,
  regionForCurrency,
} from "./brands";

test("PRICES_AS_OF is a YYYY-MM snapshot date", () => {
  expect(PRICES_AS_OF).toMatch(/^\d{4}-\d{2}$/);
});

test("data integrity: every regional array has unique regions and positive prices", () => {
  for (const b of BRAND_CATALOG) {
    if (!b.regional) continue;
    const regions = b.regional.map((r) => r.region);
    expect(new Set(regions).size).toBe(regions.length); // unique per region
    for (const r of b.regional) expect(r.price).toBeGreaterThan(0);
  }
});

test("regionForCurrency maps currency to region", () => {
  expect(regionForCurrency("₴")).toBe("UA");
  expect(regionForCurrency("$")).toBe("US");
  expect(regionForCurrency("€")).toBe("EU");
});

test("getBrandPriceForRegion shows UA Spotify billed in USD ($4.99)", () => {
  expect(getBrandPriceForRegion("Spotify", "UA")).toEqual({
    price: 4.99,
    cur: "$",
    cycle: "monthly",
  });
  expect(getBrandPriceForRegion("Spotify", "US")).toEqual({
    price: 12.99,
    cur: "$",
    cycle: "monthly",
  });
});

test("getBrandPriceForRegion falls back to getBrandPrice when no entry for that region", () => {
  // MEGOGO has a ₴ plan but no regional data.
  const hit = getBrandPriceForRegion("MEGOGO", "US");
  expect(hit).toEqual({ price: 199, cur: "₴", cycle: "monthly" });
});

test("getBrandPriceForRegion returns undefined for an unknown service", () => {
  expect(
    getBrandPriceForRegion("Totally Unknown Service", "US"),
  ).toBeUndefined();
});

test("getRegionalPrices returns the curated rows for Spotify", () => {
  expect(getRegionalPrices("Spotify").length).toBe(3);
  expect(getRegionalPrices("Totally Unknown Service")).toEqual([]);
});
