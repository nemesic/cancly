import type { Language } from './i18n';

export type CancelGuide = {
  /** Direct link to the provider's cancellation page (opened via Linking). */
  cancelUrl?: string;
  /** Steps per language; `uk` is the canonical fallback for UA services. */
  steps: Partial<Record<Language, string[]>>;
  note?: Partial<Record<Language, string>>;
};

/**
 * How-to-cancel guides keyed by CatalogBrand.cancelGuideId. Ukrainian services
 * are the differentiator here — no competitor ships UA cancellation guides.
 */
export const CANCEL_GUIDES: Record<string, CancelGuide> = {
  megogo: {
    cancelUrl: 'https://megogo.net/ua/subscriptions',
    steps: {
      uk: ['Відкрий megogo.net → Профіль', 'Розділ «Підписки» → обери активну', 'Натисни «Скасувати підписку»'],
      en: ['Open megogo.net → Profile', 'Go to "Subscriptions" → pick the active one', 'Tap "Cancel subscription"'],
    },
    note: {
      uk: 'Доступ лишиться до кінця оплаченого періоду.',
      en: 'Access remains until the end of the paid period.',
    },
  },
  sweettv: {
    cancelUrl: 'https://sweet.tv',
    steps: {
      uk: ['Зайди в застосунок SWEET.TV → Профіль', 'Обери «Мій тариф»', 'Натисни «Відмовитися від тарифу»'],
      en: ['Open the SWEET.TV app → Profile', 'Select "My plan"', 'Tap "Cancel plan"'],
    },
    note: { uk: 'Якщо платив через App Store/Google Play — скасовуй у підписках магазину.' },
  },
  kyivstartv: {
    cancelUrl: 'https://kyivstar.ua',
    steps: {
      uk: ['Відкрий «Мій Київстар» → ТБ', 'Обери активну підписку', 'Вимкни автопродовження'],
      en: ['Open "My Kyivstar" → TV', 'Pick the active subscription', 'Turn off auto-renewal'],
    },
  },
  vodafonetv: {
    cancelUrl: 'https://vodafone.ua',
    steps: {
      uk: ['Відкрий застосунок My Vodafone', 'Розділ ТБ → активна підписка', 'Натисни «Відключити»'],
      en: ['Open the My Vodafone app', 'TV section → active subscription', 'Tap "Disable"'],
    },
  },
  olltv: {
    cancelUrl: 'https://oll.tv',
    steps: {
      uk: ['Зайди на oll.tv → Кабінет', 'Підписки → обери активну', 'Натисни «Скасувати»'],
      en: ['Open oll.tv → Account', 'Subscriptions → pick the active one', 'Tap "Cancel"'],
    },
  },
  sportlife: {
    cancelUrl: 'https://sportlife.ua',
    steps: {
      uk: [
        'Скасування абонемента — лише через адміністратора клубу',
        'Звернись на ресепшн або в підтримку',
        'Уточни умови дострокового розірвання договору',
      ],
      en: [
        'Membership is cancelled only via the club administrator',
        'Contact the front desk or support',
        'Check the early-termination terms of your contract',
      ],
    },
    note: { uk: 'Договір може мати мінімальний строк — перевір умови.' },
  },
  netflix: {
    cancelUrl: 'https://www.netflix.com/cancelplan',
    steps: {
      uk: ['Відкрий netflix.com → Акаунт', 'Натисни «Скасувати підписку»', 'Підтверди скасування'],
      en: ['Open netflix.com → Account', 'Tap "Cancel Membership"', 'Confirm cancellation'],
    },
    note: { uk: 'Доступ зберігається до кінця оплаченого місяця.', en: 'Access stays until the end of the paid month.' },
  },
  spotify: {
    cancelUrl: 'https://www.spotify.com/account/subscription/',
    steps: {
      uk: ['Зайди на spotify.com → Акаунт', 'Розділ «Ваш план»', 'Натисни «Змінити план» → «Скасувати Premium»'],
      en: ['Open spotify.com → Account', 'Go to "Your plan"', 'Tap "Change plan" → "Cancel Premium"'],
    },
  },
  youtube: {
    cancelUrl: 'https://www.youtube.com/paid_memberships',
    steps: {
      uk: ['Відкрий youtube.com/paid_memberships', 'Обери Premium', 'Натисни «Деактивувати» → «Продовжити скасування»'],
      en: ['Open youtube.com/paid_memberships', 'Select Premium', 'Tap "Deactivate" → "Continue to cancel"'],
    },
  },
  disney: {
    cancelUrl: 'https://www.disneyplus.com/account/subscription',
    steps: {
      uk: ['Зайди на disneyplus.com → Акаунт', 'Підписка → «Скасувати підписку»', 'Підтверди'],
      en: ['Open disneyplus.com → Account', 'Subscription → "Cancel Subscription"', 'Confirm'],
    },
  },
};

/** Resolve a localized guide; falls back uk → en → any available language. */
export function getCancelGuide(
  id: string | undefined,
  lang: Language
): { steps: string[]; cancelUrl?: string; note?: string } | undefined {
  if (!id) return undefined;
  const g = CANCEL_GUIDES[id];
  if (!g) return undefined;
  const steps = g.steps[lang] ?? g.steps.uk ?? g.steps.en ?? Object.values(g.steps)[0] ?? [];
  if (steps.length === 0) return undefined;
  const note = g.note?.[lang] ?? g.note?.uk ?? g.note?.en;
  return { steps, cancelUrl: g.cancelUrl, note };
}
