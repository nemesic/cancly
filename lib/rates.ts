import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Currency } from './settings';

const FALLBACK: Record<Currency, number> = { $: 1, '€': 0.92, '₴': 44.8 };

let rates: Record<Currency, number> = { ...FALLBACK };
let lastFetchedAt = 0; // when rates last came from network/cache (0 = fallback only)
let usingFallback = true; // true until real rates load from network or cache

const KEY = 'cancly.rates.v1';
const HISTORY_KEY = 'cancly.rates.history.v1';
const TTL = 12 * 3600_000;
const DAY = 86_400_000;
const MAX_SNAPSHOTS = 120;

type Snapshot = { at: number; rates: Record<Currency, number> };
let history: Snapshot[] = [];

export function convert(amount: number, from: Currency, to: Currency): number {
  if (from === to) return amount;
  return (amount / rates[from]) * rates[to];
}

/** FX rate expressed as units of `to` per 1 unit of `from`. */
function fxRate(from: Currency, to: Currency, r: Record<Currency, number>): number {
  return r[to] / r[from];
}

/**
 * Percent change of the `from`→`to` exchange rate between now and the most recent
 * snapshot at least `minDays` old (within `maxDays`). Positive means `from` got
 * stronger against `to` — e.g. fxTrend('$','₴') > 0 means a USD sub now costs
 * more in UAH purely because the dollar rose. Null when there's no old-enough
 * snapshot yet (history accrues over time).
 */
export function fxTrend(
  from: Currency,
  to: Currency,
  minDays = 14,
  maxDays = 120
): { pct: number; days: number } | null {
  if (from === to) return null;
  const now = Date.now();
  const old = history
    .filter((h) => h.at <= now - minDays * DAY && h.at >= now - maxDays * DAY && h.rates[from] && h.rates[to])
    .sort((a, b) => b.at - a.at)[0];
  if (!old) return null;
  const then = fxRate(from, to, old.rates);
  const cur = fxRate(from, to, rates);
  if (!then || !cur) return null;
  return { pct: (cur - then) / then, days: Math.round((now - old.at) / DAY) };
}

async function fetchLiveRates(): Promise<{ eur: number; uah: number } | null> {
  // 1) National Bank of Ukraine — official, free, no key. Gives UAH per 1 USD
  //    and UAH per 1 EUR; our model is USD-based, so € = EUR-per-USD = usd/eur.
  try {
    const arr = await (await fetch('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json')).json();
    if (Array.isArray(arr)) {
      const usd = arr.find((c: any) => c?.cc === 'USD')?.rate;
      const eur = arr.find((c: any) => c?.cc === 'EUR')?.rate;
      if (typeof usd === 'number' && typeof eur === 'number' && usd > 0 && eur > 0) {
        return { eur: usd / eur, uah: usd };
      }
    }
  } catch {
  }
  // 2) fallback: open.er-api (USD base)
  try {
    const j = await (await fetch('https://open.er-api.com/v6/latest/USD')).json();
    if (typeof j?.rates?.UAH === 'number' && typeof j?.rates?.EUR === 'number') {
      return { eur: j.rates.EUR, uah: j.rates.UAH };
    }
  } catch {
  }
  try {
    const j = await (
      await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json')
    ).json();
    if (typeof j?.usd?.uah === 'number' && typeof j?.usd?.eur === 'number') {
      return { eur: j.usd.eur, uah: j.usd.uah };
    }
  } catch {
  }
  return null;
}

async function loadHistory(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed)) {
      history = parsed.filter(
        (h: any) => h && typeof h.at === 'number' && h.rates && typeof h.rates.$ === 'number'
      );
    }
  } catch {
  }
}

/** Record (or refresh) today's snapshot of current rates; keep history bounded. */
async function recordSnapshot(): Promise<void> {
  const startOfDay = (ms: number) => Math.floor(ms / DAY);
  const today = startOfDay(Date.now());
  const last = history[history.length - 1];
  const snap: Snapshot = { at: Date.now(), rates: { ...rates } };
  if (last && startOfDay(last.at) === today) history[history.length - 1] = snap;
  else history.push(snap);
  if (history.length > MAX_SNAPSHOTS) history = history.slice(-MAX_SNAPSHOTS);
  try {
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
  }
}

function applyLive(live: { eur: number; uah: number }): void {
  rates = { $: 1, '€': live.eur, '₴': live.uah };
  lastFetchedAt = Date.now();
  usingFallback = false;
}

async function persistRates(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify({ at: lastFetchedAt, rates }));
  } catch {
  }
}

/** Last successful update timestamp + whether we're on built-in fallback values. */
export function getRatesMeta(): { updatedAt: number; isFallback: boolean } {
  return { updatedAt: lastFetchedAt, isFallback: usingFallback };
}

/** Force a refresh regardless of TTL (e.g. a "Refresh rate" button). */
export async function refreshRates(): Promise<boolean> {
  const live = await fetchLiveRates();
  if (!live) return false;
  applyLive(live);
  await persistRates();
  await recordSnapshot();
  return true;
}

export async function initRates(): Promise<void> {
  await loadHistory();

  let fetchedAt = 0;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const j = JSON.parse(raw);
      if (j?.rates?.$ && j.rates['€'] && j.rates['₴']) {
        rates = j.rates;
        fetchedAt = j.at ?? 0;
        lastFetchedAt = fetchedAt;
        usingFallback = false;
      }
    }
  } catch {
  }

  if (Date.now() - fetchedAt >= TTL) {
    const live = await fetchLiveRates();
    if (live) {
      applyLive(live);
      await persistRates();
    }
  }

  await recordSnapshot();
}
