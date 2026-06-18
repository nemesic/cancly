import type { Cancellation, Subscription } from './types';

/**
 * Savings levels and identity badges — all derived from on-device data, no
 * network, no leaderboard. The "social" hook is the share card, not a server.
 */

export type LevelTier = 'none' | 'bronze' | 'silver' | 'gold' | 'legend';

// Thresholds are yearly-saved amounts in USD; converted to the user's base
// currency by the caller so the ladder means the same everywhere.
const TIERS_USD: { tier: Exclude<LevelTier, 'none'>; usd: number }[] = [
  { tier: 'bronze', usd: 25 },
  { tier: 'silver', usd: 100 },
  { tier: 'gold', usd: 300 },
  { tier: 'legend', usd: 1000 },
];

export type Level = {
  tier: LevelTier;
  /** Progress toward the next tier, 0..1 (1 at legend). */
  ratio: number;
  /** Base-currency yearly-saved needed for the next tier; undefined at legend. */
  nextThreshold?: number;
};

const identity = (usd: number) => usd;

/** Resolve the level for a base-currency yearly-saved amount. */
export function getLevel(yearlySaved: number, usdToBase: (usd: number) => number = identity): Level {
  const tiers = TIERS_USD.map((t) => ({ tier: t.tier, amount: usdToBase(t.usd) }));

  let tier: LevelTier = 'none';
  let prevAmount = 0;
  for (const t of tiers) {
    if (yearlySaved >= t.amount) {
      tier = t.tier;
      prevAmount = t.amount;
    }
  }

  const next = tiers.find((t) => t.amount > yearlySaved);
  const ratio = next ? Math.min(1, Math.max(0, (yearlySaved - prevAmount) / (next.amount - prevAmount))) : 1;
  return { tier, ratio, nextThreshold: next?.amount };
}

export type BadgeId =
  | 'minimalist'
  | 'cinephile'
  | 'melomaniac'
  | 'saver'
  | 'cleaner'
  | 'splitter'
  | 'trialHunter';

export type Badge = { id: BadgeId; emoji: string; earned: boolean };

const SAVER_USD = 100;

/**
 * Earn flags for every badge (locked ones included, so the UI can show what's
 * left to unlock). Every rule reads only stored data — honest and verifiable.
 */
export function getBadges(
  subs: Subscription[],
  cancellations: Cancellation[],
  yearlySaved: number,
  usdToBase: (usd: number) => number = identity
): Badge[] {
  const active = subs.length;

  const byCat = new Map<string, number>();
  for (const s of subs) byCat.set(s.category, (byCat.get(s.category) ?? 0) + 1);
  const topCat = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const catCount = (id: string) => byCat.get(id) ?? 0;

  return [
    { id: 'minimalist', emoji: '🍃', earned: active >= 1 && active <= 3 },
    { id: 'cinephile', emoji: '🎬', earned: topCat === 'video' && catCount('video') >= 2 },
    { id: 'melomaniac', emoji: '🎧', earned: topCat === 'music' && catCount('music') >= 2 },
    { id: 'saver', emoji: '💰', earned: yearlySaved >= usdToBase(SAVER_USD) },
    { id: 'cleaner', emoji: '🧹', earned: cancellations.length >= 3 },
    { id: 'splitter', emoji: '🤝', earned: subs.some((s) => (s.splitWith ?? 1) > 1) },
    { id: 'trialHunter', emoji: '🎯', earned: subs.some((s) => s.isTrial) },
  ];
}

export function earnedCount(badges: Badge[]): number {
  return badges.filter((b) => b.earned).length;
}
