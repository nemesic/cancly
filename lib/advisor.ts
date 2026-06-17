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

function daysSince(iso?: string): number {
  return iso ? (Date.now() - new Date(iso).getTime()) / DAY : Infinity;
}

function monthlyInBase(s: Subscription, base: Currency): number {
  return convert(splitShare(toMonthly(s.price, s.cycle), s.splitWith), s.currency ?? base, base);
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

  return { call, confidence, reasons, levers: [], suggestedAction: call === 'cancel' ? { kind: 'cancel' } : undefined };
}
