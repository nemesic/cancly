import type { Currency } from './settings';

export type Cycle = 'weekly' | 'monthly' | 'yearly';

export type PriceChange = {
  price: number;
  changedAt: string;
};

export type Subscription = {
  id: string;
  name: string;
  price: number;
  cycle: Cycle;
  nextPayment: string;
  category: string;
  lastUsed?: string;
  unused?: boolean;
  isTrial?: boolean;
  reminderDays?: number;
  priceHistory?: PriceChange[];
  currency?: Currency;
  splitWith?: number;
  /** Names of the other people you split this with (you are implicit). */
  sharedWith?: string[];
  /** Needed abroad (VPN, transport, eSIM…) — shown in tourist mode. */
  travel?: boolean;
  /** When the subscription was first added — used to avoid nudging fresh adds. */
  addedAt?: string;
};

export type Cancellation = {
  id: string;
  name: string;
  monthlySaved: number;
  cancelledAt: string;
};
