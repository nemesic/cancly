import { getCatalogBrand, isShareable } from './brands';
import { daysUntil, splitShare, toMonthly } from './format';
import { convert, fxTrend } from './rates';
import type { Currency } from './settings';
import type { Subscription } from './types';

export type VerdictCall = 'keep' | 'review' | 'cancel';
export type Confidence = 'low' | 'med' | 'high';
export type ReasonTone = 'pro' | 'con' | 'neutral';

export type Reason = {
  tone: ReasonTone;
  icon: string; // Ionicons name
  key: string; // i18n key under advisor.reason.*
  params?: Record<string, string | number>;
};

export type Lever =
  | { kind: 'split'; n: number; share: number; currency?: Currency; icon?: string }
  | { kind: 'cheaperPlan'; planName?: string; price: number; save: number; currency?: Currency; icon?: string }
  | { kind: 'annual'; icon?: string }
  | { kind: 'recheck'; days: number; icon?: string }
  | { kind: 'logUsage'; icon?: string };

export type VerdictAction = { kind: 'cancel' } | { kind: 'split' } | { kind: 'recheck'; days: number };

export type Verdict = {
  call: VerdictCall;
  confidence: Confidence;
  reasons: Reason[];
  levers: Lever[];
  suggestedAction?: VerdictAction;
};

const DAY = 86_400_000;
const FX_THRESHOLD = 0.05;
const BIG_SHARE = 0.25;
const RECHECK_DAYS = 30;

function daysSince(iso?: string): number {
  return iso ? (Date.now() - new Date(iso).getTime()) / DAY : Infinity;
}

function monthlyInBase(s: Subscription, base: Currency): number {
  return convert(splitShare(toMonthly(s.price, s.cycle), s.splitWith), s.currency ?? base, base);
}

function buildLevers(sub: Subscription, base: Currency, call: VerdictCall, confidence: Confidence): Lever[] {
  const levers: Lever[] = [];

  if (isShareable(sub.name) && (!sub.splitWith || sub.splitWith <= 1)) {
    const n = 2;
    levers.push({ kind: 'split', n, share: splitShare(sub.price, n), currency: sub.currency, icon: 'people-outline' });
  }

  const subCur = sub.currency ?? base;
  const curMonthly = toMonthly(sub.price, sub.cycle);
  let best: { name?: string; price: number; save: number } | null = null;
  for (const plan of getCatalogBrand(sub.name)?.plans ?? []) {
    if (plan.cur !== subCur) continue; // same currency only — never compare across currencies
    const planMonthly = toMonthly(plan.price, plan.cycle);
    if (planMonthly < curMonthly - 0.001) {
      const save = curMonthly - planMonthly;
      if (!best || save > best.save) best = { name: plan.name, price: plan.price, save };
    }
  }
  if (best) {
    levers.push({ kind: 'cheaperPlan', planName: best.name, price: best.price, save: best.save, currency: subCur, icon: 'pricetag-outline' });
  }

  if (sub.cycle === 'monthly') levers.push({ kind: 'annual', icon: 'calendar-outline' });
  if (call === 'review') levers.push({ kind: 'recheck', days: RECHECK_DAYS, icon: 'alarm-outline' });
  if (confidence === 'low') levers.push({ kind: 'logUsage', icon: 'create-outline' });

  return levers;
}

function pickAction(call: VerdictCall, levers: Lever[]): VerdictAction | undefined {
  if (call === 'cancel') return { kind: 'cancel' };
  if (call === 'review') {
    const recheck = levers.find((l) => l.kind === 'recheck');
    if (recheck && recheck.kind === 'recheck') return { kind: 'recheck', days: recheck.days };
    if (levers.some((l) => l.kind === 'split')) return { kind: 'split' };
  }
  return undefined;
}

export function getVerdict(sub: Subscription, allSubs: Subscription[], base: Currency): Verdict {
  const reasons: Reason[] = [];
  let score = 0;
  let hasUsageSignal = false;

  // usage / habits
  if (sub.unused) {
    score += 4;
    hasUsageSignal = true;
    reasons.push({ tone: 'con', icon: 'eye-off-outline', key: 'advisor.reason.unused' });
  } else {
    const since = daysSince(sub.lastUsed);
    if (since !== Infinity) {
      hasUsageSignal = true;
      if (since >= 90) {
        score += 2;
        reasons.push({ tone: 'con', icon: 'time-outline', key: 'advisor.reason.staleLong', params: { days: Math.floor(since) } });
      } else if (since >= 30) {
        score += 1;
        reasons.push({ tone: 'con', icon: 'time-outline', key: 'advisor.reason.stale', params: { days: Math.floor(since) } });
      } else if (since < 14) {
        score -= 2;
        reasons.push({ tone: 'pro', icon: 'checkmark-circle-outline', key: 'advisor.reason.recentlyUsed', params: { days: Math.floor(since) } });
      }
    } else {
      reasons.push({ tone: 'neutral', icon: 'help-circle-outline', key: 'advisor.reason.noUsageData' });
    }
  }

  // price: recent hike
  const last = sub.priceHistory?.[sub.priceHistory.length - 1];
  if (last && (Date.now() - new Date(last.changedAt).getTime()) / DAY <= 60 && sub.price > last.price) {
    score += 1;
    reasons.push({ tone: 'con', icon: 'trending-up-outline', key: 'advisor.reason.priceUp', params: { from: last.price, to: sub.price } });
  }

  // price: FX neutral note (informational only, never changes score)
  if (sub.currency && sub.currency !== base) {
    const trend = fxTrend(sub.currency, base);
    if (trend && trend.pct >= FX_THRESHOLD) {
      const repriced = last && (Date.now() - new Date(last.changedAt).getTime()) / DAY <= trend.days;
      if (!repriced) {
        reasons.push({ tone: 'neutral', icon: 'swap-horizontal-outline', key: 'advisor.reason.fx', params: { pct: Math.round(trend.pct * 100), currency: sub.currency } });
      }
    }
  }

  // price: cost share of total
  const total = allSubs.reduce((sum, s) => sum + monthlyInBase(s, base), 0);
  const mine = monthlyInBase(sub, base);
  if (total > 0 && mine / total >= BIG_SHARE) {
    score += 1;
    reasons.push({ tone: 'con', icon: 'pie-chart-outline', key: 'advisor.reason.bigShare', params: { pct: Math.round((mine / total) * 100) } });
  }

  // confidence
  const confidence: Confidence = !hasUsageSignal
    ? 'low'
    : sub.unused || daysSince(sub.lastUsed) < 14
      ? 'high'
      : 'med';

  // call (trial forces review)
  const trialDays = daysUntil(sub.nextPayment);
  const trialEnding = !!sub.isTrial && trialDays >= 0 && trialDays <= 7;
  let call: VerdictCall;
  if (trialEnding) {
    call = 'review';
    reasons.unshift({ tone: 'con', icon: 'hourglass-outline', key: 'advisor.reason.trialEnding', params: { days: trialDays } });
  } else if (score >= 4) call = 'cancel';
  else if (score >= 2) call = 'review';
  else call = 'keep';

  // order: con, pro, neutral (stable)
  const rank: Record<ReasonTone, number> = { con: 0, pro: 1, neutral: 2 };
  reasons.sort((a, b) => rank[a.tone] - rank[b.tone]);

  const levers = buildLevers(sub, base, call, confidence);
  return { call, confidence, reasons, levers, suggestedAction: pickAction(call, levers) };
}
