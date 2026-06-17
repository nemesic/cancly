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
};

export type Cancellation = {
  id: string;
  name: string;
  monthlySaved: number;
  cancelledAt: string;
};
