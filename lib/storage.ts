import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Cancellation, Subscription } from './types';
import { sanitizeCancellations, sanitizeSubscriptions } from './validate';

const SUBS_KEY = 'cancly.subscriptions.v1';
const CANCELLED_KEY = 'cancly.cancellations.v1';

/**
 * On-disk schema version. Bump when the stored shape changes and add a step to
 * MIGRATIONS. Stored payloads are wrapped in an envelope `{ v, data }`; bare
 * arrays are treated as the original unversioned format (v1) and upgraded on the
 * next write.
 */
const SCHEMA_VERSION = 2;

type Envelope = { v: number; data: unknown };

/** Per-version transforms applied in order, each upgrading data by one version. */
const MIGRATIONS: Record<number, (data: unknown) => unknown> = {
  // 1 -> 2: introduced the envelope + load-time validation. No field changes;
  // sanitizers handle missing/legacy fields, so this is a structural bump only.
  1: (data) => data,
};

function unwrap(parsed: unknown): Envelope {
  if (Array.isArray(parsed)) return { v: 1, data: parsed };
  if (parsed && typeof parsed === 'object' && Array.isArray((parsed as any).data)) {
    const v = (parsed as any).v;
    return { v: typeof v === 'number' ? v : 1, data: (parsed as any).data };
  }
  return { v: SCHEMA_VERSION, data: [] };
}

function migrate(env: Envelope): unknown {
  let { v, data } = env;
  while (v < SCHEMA_VERSION && MIGRATIONS[v]) {
    data = MIGRATIONS[v](data);
    v += 1;
  }
  return data;
}

async function readCollection<T>(key: string, sanitize: (raw: unknown) => T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return sanitize([]);
    return sanitize(migrate(unwrap(JSON.parse(raw))));
  } catch (e) {
    console.warn(`[cancly] failed to read ${key}`, e);
    return sanitize([]);
  }
}

async function writeCollection(key: string, data: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify({ v: SCHEMA_VERSION, data }));
  } catch (e) {
    console.warn(`[cancly] failed to write ${key}`, e);
  }
}

export async function loadSubscriptions(): Promise<Subscription[]> {
  return readCollection(SUBS_KEY, sanitizeSubscriptions);
}

export async function saveSubscriptions(subs: Subscription[]): Promise<void> {
  await writeCollection(SUBS_KEY, subs);
}

export async function loadCancellations(): Promise<Cancellation[]> {
  return readCollection(CANCELLED_KEY, sanitizeCancellations);
}

export async function saveCancellations(items: Cancellation[]): Promise<void> {
  await writeCollection(CANCELLED_KEY, items);
}
