import { BRAND_CATALOG, type CatalogBrand } from './brands';
import { toISODate } from './format';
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
 * Build subscription inputs for the picked services. Price/currency/cycle are
 * only taken from a curated catalog plan (accurate UAH tariffs for UA services).
 * Global services have no reliable price source, so they're added with price 0
 * (left blank in the user's own currency) for the user to fill in.
 */
export function buildQuickPickInputs(picked: Set<string>, reminderDays: number): SubscriptionInput[] {
  const next = new Date();
  next.setMonth(next.getMonth() + 1);
  const nextPayment = toISODate(next);

  return resolveQuickPicks()
    .filter((p) => picked.has(p.brand.match))
    .map(({ brand }) => {
      const plan = brand.plans?.[0];
      return {
        name: brand.name,
        price: plan?.price ?? 0,
        currency: plan?.cur,
        cycle: plan?.cycle ?? 'monthly',
        category: brand.category,
        nextPayment,
        reminderDays,
      };
    });
}
