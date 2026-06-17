import { BRAND_CATALOG, getBrandPrice, type CatalogBrand } from './brands';
import { toISODate } from './format';
import type { Currency } from './settings';
import type { Subscription } from './types';

type SubscriptionInput = Omit<Subscription, 'id'>;

/** Popular services offered as one-tap chips during onboarding / empty state. */
const QUICK_PICKS: { match: string; price: number }[] = [
  { match: 'netflix', price: 12.99 },
  { match: 'spotify', price: 11.99 },
  { match: 'youtube', price: 13.99 },
  { match: 'disney', price: 9.99 },
  { match: 'megogo', price: 199 },
  { match: 'sweet', price: 200 },
  { match: 'chatgpt', price: 20 },
  { match: 'icloud', price: 2.99 },
  { match: 'playstation', price: 9.99 },
  { match: 'xbox', price: 14.99 },
  { match: 'telegram', price: 4.99 },
  { match: 'duolingo', price: 6.99 },
];

export type QuickPickItem = { brand: CatalogBrand; price: number };

/** Resolve the configured picks to their catalog brands (skips any not found). */
export function resolveQuickPicks(): QuickPickItem[] {
  return QUICK_PICKS.map((p) => {
    const brand = BRAND_CATALOG.find((b) => b.match === p.match);
    return brand ? { brand, price: p.price } : null;
  }).filter((x): x is QuickPickItem => x !== null);
}

/**
 * Build subscription inputs for the picked services. Prices/currency/cycle come
 * from the catalog (getBrandPrice — e.g. Megogo ₴199) so picks are realistic,
 * falling back to the listed USD price.
 */
export function buildQuickPickInputs(picked: Set<string>, reminderDays: number): SubscriptionInput[] {
  const next = new Date();
  next.setMonth(next.getMonth() + 1);
  const nextPayment = toISODate(next);

  return resolveQuickPicks()
    .filter((p) => picked.has(p.brand.match))
    .map(({ brand, price }) => {
      const hint = getBrandPrice(brand.name);
      return {
        name: brand.name,
        price: hint?.price ?? price,
        currency: (hint?.cur ?? '$') as Currency,
        cycle: hint?.cycle ?? 'monthly',
        category: brand.category,
        nextPayment,
        reminderDays,
      };
    });
}
