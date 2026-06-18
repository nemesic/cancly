import AsyncStorage from '@react-native-async-storage/async-storage';

import { advancePayment, daysUntil, money } from '@/lib/format';
import { loadSubscriptions } from '@/lib/storage';
import type { Currency } from '@/lib/settings';
import type { Subscription } from '@/lib/types';

export type NextChargeProps = {
  header: string;
  empty: boolean;
  emptyText?: string;
  name?: string;
  amount?: string;
  when?: string;
};

type Lang = 'uk' | 'en';

const L = {
  uk: { header: 'НАСТУПНЕ СПИСАННЯ', empty: 'Немає підписок', today: 'сьогодні', tomorrow: 'завтра', inDays: (n: number) => `за ${n} дн` },
  en: { header: 'NEXT CHARGE', empty: 'No subscriptions', today: 'today', tomorrow: 'tomorrow', inDays: (n: number) => `in ${n} days` },
} as const;

function pickLang(code: string | null): Lang {
  return code === 'en' ? 'en' : 'uk';
}

/** Compute widget props from an in-memory subscription list (used by the app). */
export function computeNextChargeProps(subs: Subscription[], lang: Lang, base: Currency): NextChargeProps {
  const t = L[lang];
  const next = subs
    .map((s) => ({ s, d: daysUntil(advancePayment(s.nextPayment, s.cycle)) }))
    .filter((x) => x.d >= 0)
    .sort((a, b) => a.d - b.d)[0];

  if (!next) return { header: t.header, empty: true, emptyText: t.empty };

  const when = next.d === 0 ? t.today : next.d === 1 ? t.tomorrow : t.inDays(next.d);
  return {
    header: t.header,
    empty: false,
    name: next.s.name,
    amount: money(next.s.price, undefined, next.s.currency ?? base),
    when,
  };
}

/** Read storage (subscriptions, language, base currency) and compute props. */
export async function loadNextChargeProps(): Promise<NextChargeProps> {
  const [subs, langRaw, settingsRaw] = await Promise.all([
    loadSubscriptions(),
    AsyncStorage.getItem('cancly.language'),
    AsyncStorage.getItem('cancly.settings.v1'),
  ]);
  let base: Currency = '$';
  try {
    const cur = settingsRaw ? JSON.parse(settingsRaw)?.currency : undefined;
    if (cur === '₴' || cur === '$' || cur === '€') base = cur;
  } catch {
  }
  return computeNextChargeProps(subs, pickLang(langRaw), base);
}
