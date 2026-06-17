import i18n from './i18n';
import { getCurrencySymbol } from './settings';
import type { Cycle, Subscription } from './types';

const WEEKS_PER_MONTH = 4.33;

export function splitShare(price: number, splitWith?: number): number {
  const n = splitWith && splitWith > 1 ? splitWith : 1;
  return price / n;
}

export function toMonthly(price: number, cycle: Cycle): number {
  switch (cycle) {
    case 'weekly':
      return price * WEEKS_PER_MONTH;
    case 'yearly':
      return price / 12;
    case 'monthly':
    default:
      return price;
  }
}

export function money(amount: number, decimals?: number, symbol?: string): string {
  const rounded = Math.round(amount * 100) / 100;
  const isWhole = Number.isInteger(rounded);
  const min = decimals ?? (isWhole ? 0 : 2);
  return `${symbol ?? getCurrencySymbol()}${rounded.toLocaleString('en-US', {
    minimumFractionDigits: min,
    maximumFractionDigits: decimals ?? 2,
  })}`;
}

export function cycleLong(cycle: Cycle): string {
  return i18n.t(`cycleLong.${cycle}`);
}

export function cycleShort(cycle: Cycle): string {
  return i18n.t(`cycleShort.${cycle}`);
}

export function cycleWord(cycle: Cycle): string {
  return i18n.t(`cycleWord.${cycle}`);
}

export function daysUntil(iso: string): number {
  const today = startOfDay(new Date());
  const target = parseISODate(iso);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function startOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function toISODate(d: Date): string {
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDate(iso: string): string {
  const d = parseISODate(iso);
  const months = i18n.t('months', { returnObjects: true }) as string[];
  return `${d.getDate()} ${months[d.getMonth()]}`;
}

export function formatMonthYear(year: number, month: number): string {
  const months = i18n.t('monthsFull', { returnObjects: true }) as string[];
  return `${months[month]} ${year}`;
}

export function dueLabel(iso: string): string {
  const days = daysUntil(iso);
  if (days < 0) return i18n.t('due.overdue', { count: Math.abs(days) });
  if (days === 0) return i18n.t('due.today');
  if (days === 1) return i18n.t('due.tomorrow');
  return i18n.t('due.inDays', { count: days });
}

function stepCycle(d: Date, cycle: Cycle, dir: 1 | -1): void {
  if (cycle === 'weekly') d.setDate(d.getDate() + 7 * dir);
  else if (cycle === 'yearly') d.setFullYear(d.getFullYear() + dir);
  else d.setMonth(d.getMonth() + dir);
}

export function chargeDaysInMonth(sub: Subscription, year: number, month: number): number[] {
  const first = startOfDay(new Date(year, month, 1));
  const last = startOfDay(new Date(year, month + 1, 0));
  const cur = parseISODate(sub.nextPayment);

  let guard = 0;
  while (cur > last && guard++ < 4000) stepCycle(cur, sub.cycle, -1);
  while (cur < first && guard++ < 4000) stepCycle(cur, sub.cycle, 1);

  const days: number[] = [];
  while (cur <= last && guard++ < 4000) {
    if (cur >= first) days.push(cur.getDate());
    stepCycle(cur, sub.cycle, 1);
  }
  return days;
}

export function advancePayment(iso: string, cycle: Cycle): string {
  const next = parseISODate(iso);
  const today = startOfDay(new Date());
  let guard = 0;
  while (startOfDay(next) < today && guard < 600) {
    if (cycle === 'weekly') next.setDate(next.getDate() + 7);
    else if (cycle === 'yearly') next.setFullYear(next.getFullYear() + 1);
    else next.setMonth(next.getMonth() + 1);
    guard += 1;
  }
  return toISODate(next);
}
