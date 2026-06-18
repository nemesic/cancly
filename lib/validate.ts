import type { Currency } from './settings';
import type { Cancellation, Subscription } from './types';

const CYCLES = ['weekly', 'monthly', 'yearly'] as const;
const CURRENCIES = ['₴', '$', '€'] as const;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Coerce an untrusted value into a valid Subscription, or null when it can't be
 * salvaged. The single source of truth for "what a valid subscription is" —
 * used both when loading from storage and when importing a backup, so corrupt
 * or stale records are dropped instead of crashing the app downstream.
 */
export function sanitizeSubscription(raw: any): Subscription | null {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.name !== 'string' || !raw.name.trim()) return null;

  // Allow exactly 0 as an "unset" price (e.g. a quick-added global service the
  // user hasn't priced yet); only negative / non-numeric values are dropped.
  const price = typeof raw.price === 'number' ? raw.price : parseFloat(raw.price);
  if (!Number.isFinite(price) || price < 0) return null;

  if (typeof raw.nextPayment !== 'string' || !ISO_DATE.test(raw.nextPayment)) return null;

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    name: raw.name.trim(),
    price,
    cycle: (CYCLES as readonly string[]).includes(raw.cycle) ? raw.cycle : 'monthly',
    nextPayment: raw.nextPayment.slice(0, 10),
    category: typeof raw.category === 'string' && raw.category ? raw.category : 'other',
    lastUsed: typeof raw.lastUsed === 'string' ? raw.lastUsed : undefined,
    unused: !!raw.unused,
    isTrial: !!raw.isTrial,
    travel: !!raw.travel,
    reminderDays: typeof raw.reminderDays === 'number' ? raw.reminderDays : undefined,
    priceHistory: Array.isArray(raw.priceHistory)
      ? raw.priceHistory.filter((h: any) => h && typeof h.price === 'number' && typeof h.changedAt === 'string')
      : undefined,
    addedAt: typeof raw.addedAt === 'string' ? raw.addedAt : undefined,
    sharedWith: Array.isArray(raw.sharedWith)
      ? raw.sharedWith
          .filter((x: any) => typeof x === 'string' && x.trim())
          .map((x: string) => x.trim())
          .slice(0, 20)
      : undefined,
    currency: ((CURRENCIES as readonly string[]).includes(raw.currency) ? raw.currency : undefined) as
      | Currency
      | undefined,
    splitWith:
      typeof raw.splitWith === 'number' && raw.splitWith > 1 && raw.splitWith <= 20
        ? Math.round(raw.splitWith)
        : undefined,
  };
}

export function sanitizeSubscriptions(raw: unknown): Subscription[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(sanitizeSubscription).filter((s): s is Subscription => s !== null);
}

export function sanitizeCancellation(raw: any): Cancellation | null {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.name !== 'string' || !raw.name.trim()) return null;
  if (typeof raw.monthlySaved !== 'number' || !Number.isFinite(raw.monthlySaved)) return null;

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    name: raw.name.trim(),
    monthlySaved: raw.monthlySaved,
    cancelledAt:
      typeof raw.cancelledAt === 'string' && raw.cancelledAt
        ? raw.cancelledAt
        : new Date().toISOString().slice(0, 10),
  };
}

export function sanitizeCancellations(raw: unknown): Cancellation[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(sanitizeCancellation).filter((c): c is Cancellation => c !== null);
}
