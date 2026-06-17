# Smart Pre-Charge Reminders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the pre-charge notification verdict-aware (honest "you haven't used it — cancel?" nudge for review/cancel subs) and deep-link any reminder tap to that subscription.

**Architecture:** Extend the existing reminder pipeline in `lib/notifications.ts`: a new pure `reminderContent(sub, verdict)` picks i18n keys; `reminderBody` formats them; `syncReminders(subs, base)` computes `getVerdict` per sub and tags each notification with `data: { id }`. A notification-response listener in `app/_layout.tsx` routes taps to `/subscription/[id]`.

**Tech Stack:** TypeScript, Expo SDK 54, expo-notifications, expo-router, react-i18next, jest-expo.

## Global Constraints

- **Honesty (non-negotiable):** No usage-hours — Cancly does not measure them. Staleness `{{days}}` comes only from `lastUsed`; the `unused` flag carries no number. A cancel/review verdict with no usage signal (price-only, `confidence: 'low'`) uses the neutral copy with **no number** — never invent staleness.
- **Trigger:** smart copy only when `verdict.call` is `'cancel'` or `'review'`. `'keep'` and `isTrial` keep their current copy unchanged.
- **i18n:** all strings via `react-i18next`; keys in both `en.json` and `uk.json`. `price`/`cycle` formatted in `reminderBody`, not inside `reminderContent`.
- **Timing unchanged:** reminders still fire `reminderDays` before charge at 10:00.
- **Scope:** no native action buttons, no new screens, no timing changes.
- **Expo SDK 54** (`expo ~54.0.34`).
- **Commit frequently**, conventional-commit messages ending with the repo's Co-Authored-By trailer.

---

## File Structure

- `lib/notifications.ts` — **modify.** Add pure `reminderContent`; make `reminderBody` verdict-aware; `syncReminders(subs, base)` + `data: { id }`.
- `lib/notifications.test.ts` — **modify.** Add `reminderContent` cases (file exists from advisor work).
- `lib/i18n/locales/en.json`, `uk.json` — **modify.** Add `notif.nudge.*`.
- `hooks/use-subscriptions.tsx` — **modify.** Pass `base` to both `syncReminders` calls.
- `app/_layout.tsx` — **modify.** Notification-response deep-link routing.

---

## Task 1: Pure `reminderContent(sub, verdict)`

**Files:**
- Modify: `lib/notifications.ts`
- Test: `lib/notifications.test.ts`

**Interfaces:**
- Consumes: `Verdict` + `getVerdict` from `lib/advisor`; `Subscription` from `lib/types`.
- Produces: exported `ReminderContent = { titleKey: string; bodyKey: string; params: Record<string, string | number> }` and exported `reminderContent(sub: Subscription, verdict: Verdict): ReminderContent`.

- [ ] **Step 1: Write the failing tests (append to `lib/notifications.test.ts`)**

```ts
import { reminderContent } from './notifications';
import { getVerdict } from './advisor';

const DAY2 = 86_400_000;
const ago = (d: number) => new Date(Date.now() - d * DAY2).toISOString().slice(0, 10);
function rsub(over: Partial<Subscription> = {}): Subscription {
  return { id: '1', name: 'Netflix', price: 100, cycle: 'monthly', nextPayment: ago(-2), category: 'video', ...over };
}

test('trial → trial keys regardless of verdict', () => {
  const s = rsub({ isTrial: true, nextPayment: ago(-3) });
  expect(reminderContent(s, getVerdict(s, [s], '₴'))).toEqual({
    titleKey: 'notif.trialTitle',
    bodyKey: 'notif.trialBody',
    params: {},
  });
});

test('keep → plain charge keys', () => {
  const s = rsub({ lastUsed: ago(5) });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('keep');
  expect(reminderContent(s, v)).toEqual({ titleKey: 'notif.chargeTitle', bodyKey: 'notif.chargeBody', params: {} });
});

test('cancel + unused flag → unused body, no days', () => {
  const s = rsub({ unused: true });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('cancel');
  expect(reminderContent(s, v)).toEqual({ titleKey: 'notif.nudge.title', bodyKey: 'notif.nudge.unused', params: {} });
});

test('cancel + stale → staleCancel body with days', () => {
  // staleLong(+2) + priceUp(+1) + bigShare(+1) = 4 → cancel, with a staleness reason.
  const s = rsub({ lastUsed: ago(120), price: 120, priceHistory: [{ price: 100, changedAt: ago(10) }] });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('cancel');
  const c = reminderContent(s, v);
  expect(c.titleKey).toBe('notif.nudge.title');
  expect(c.bodyKey).toBe('notif.nudge.staleCancel');
  expect(Number(c.params.days)).toBeGreaterThanOrEqual(110);
});

test('review + stale → staleReview body with days', () => {
  const s = rsub({ lastUsed: ago(100) });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('review');
  const c = reminderContent(s, v);
  expect(c.bodyKey).toBe('notif.nudge.staleReview');
  expect(Number(c.params.days)).toBeGreaterThanOrEqual(90);
});

test('review with no usage signal (price-only) → neutral body, no days', () => {
  // No lastUsed, not unused: priceUp(+1) + bigShare(+1) = 2 → review, confidence low.
  const s = rsub({ price: 120, priceHistory: [{ price: 100, changedAt: ago(10) }] });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('review');
  expect(reminderContent(s, v)).toEqual({ titleKey: 'notif.nudge.title', bodyKey: 'notif.nudge.neutral', params: {} });
});
```

(`Subscription` is already imported at the top of `lib/notifications.test.ts` from the advisor work.)

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx jest lib/notifications.test.ts`
Expected: FAIL — `reminderContent` is not exported.

- [ ] **Step 3: Add `reminderContent` to `lib/notifications.ts`**

Add the advisor import near the other `./` imports at the top:

```ts
import { getVerdict, type Verdict } from './advisor';
```

Add the type and function just above the existing `reminderBody` function:

```ts
export type ReminderContent = { titleKey: string; bodyKey: string; params: Record<string, string | number> };

/**
 * Pick the i18n keys for a reminder from the advisor verdict. Pure — no i18n, no
 * native. `price`/`cycle`/`name` are merged in by reminderBody; this only adds a
 * `days` param when there is a real staleness signal.
 */
export function reminderContent(sub: Subscription, verdict: Verdict): ReminderContent {
  if (sub.isTrial) {
    return { titleKey: 'notif.trialTitle', bodyKey: 'notif.trialBody', params: {} };
  }

  if (verdict.call === 'cancel' || verdict.call === 'review') {
    const stale = verdict.reasons.find(
      (r) => r.key === 'advisor.reason.staleLong' || r.key === 'advisor.reason.stale'
    );
    const unused = verdict.reasons.some((r) => r.key === 'advisor.reason.unused');

    if (verdict.call === 'cancel' && unused) {
      return { titleKey: 'notif.nudge.title', bodyKey: 'notif.nudge.unused', params: {} };
    }
    if (stale) {
      return {
        titleKey: 'notif.nudge.title',
        bodyKey: verdict.call === 'cancel' ? 'notif.nudge.staleCancel' : 'notif.nudge.staleReview',
        params: { days: Number(stale.params?.days ?? 0) },
      };
    }
    return { titleKey: 'notif.nudge.title', bodyKey: 'notif.nudge.neutral', params: {} };
  }

  return { titleKey: 'notif.chargeTitle', bodyKey: 'notif.chargeBody', params: {} };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx jest lib/notifications.test.ts`
Expected: PASS (7 tests total — the existing `scheduleRecheck` test plus the 6 new ones).

- [ ] **Step 5: Commit**

```bash
git add lib/notifications.ts lib/notifications.test.ts
git commit -m "feat: pure reminderContent verdict→i18n-key selector

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: Verdict-aware `reminderBody`, `syncReminders(subs, base)`, i18n

**Files:**
- Modify: `lib/notifications.ts`
- Modify: `lib/i18n/locales/en.json`, `lib/i18n/locales/uk.json`
- Modify: `hooks/use-subscriptions.tsx`

**Interfaces:**
- Consumes: `reminderContent` (Task 1), `getVerdict` from `lib/advisor`, `Currency` from `lib/settings`.
- Produces: `syncReminders(subs: Subscription[], base: Currency): Promise<void>` (signature change — second arg added); every scheduled notification carries `content.data = { id: sub.id }`.

- [ ] **Step 1: Add the `Currency` import to `lib/notifications.ts`**

At the top, add:

```ts
import type { Currency } from './settings';
```

(`getDefaultReminderDays` is already imported from `./settings`; add the type import on its own line.)

- [ ] **Step 2: Replace `reminderBody` with the verdict-aware version**

Replace the existing `reminderBody` function with:

```ts
function reminderBody(sub: Subscription, verdict: Verdict): { title: string; body: string } {
  const { titleKey, bodyKey, params } = reminderContent(sub, verdict);
  const merged = {
    name: sub.name,
    price: money(sub.price, undefined, sub.currency),
    cycle: cycleShort(sub.cycle),
    ...params,
  };
  return { title: i18n.t(titleKey, merged), body: i18n.t(bodyKey, merged) };
}
```

- [ ] **Step 3: Update `syncReminders` to take `base`, compute the verdict, and tag `data`**

Replace the existing `syncReminders` function with:

```ts
export async function syncReminders(subs: Subscription[], base: Currency): Promise<void> {
  if (Platform.OS === 'web') return;
  const granted = permissionGranted || (await ensurePermissions());
  if (!granted) return;

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const sub of subs) {
      const date = reminderDate(sub);
      if (!date) continue;
      const { title, body } = reminderBody(sub, getVerdict(sub, subs, base));
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data: { id: sub.id },
          ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
        },
      });
    }
  } catch (e) {
    console.warn('[cancly] failed to sync reminders', e);
  }
}
```

- [ ] **Step 4: Add `notif.nudge.*` strings to `lib/i18n/locales/en.json`**

Inside the existing `"notif"` object, add a `"nudge"` key (sibling of `chargeBody`):

```json
"nudge": {
  "title": "Still using {{name}}?",
  "staleCancel": "{{price}} {{cycle}} charges soon, and you haven't opened it in {{days}} days. Cancel?",
  "staleReview": "{{price}} {{cycle}} charges soon — {{days}} days since you last used it. Worth a look?",
  "unused": "{{price}} {{cycle}} charges soon — you flagged this as unused. Cancel?",
  "neutral": "{{price}} {{cycle}} charges soon — worth a quick review first."
}
```

- [ ] **Step 5: Add `notif.nudge.*` strings to `lib/i18n/locales/uk.json`**

Inside the existing `"notif"` object, add:

```json
"nudge": {
  "title": "Ще користуєшся {{name}}?",
  "staleCancel": "{{price}} {{cycle}} скоро спишеться, а ти не відкривав уже {{days}} дн. Скасувати?",
  "staleReview": "{{price}} {{cycle}} скоро спишеться — {{days}} дн. без використання. Переглянути?",
  "unused": "{{price}} {{cycle}} скоро спишеться — ти позначив це невикористовуваним. Скасувати?",
  "neutral": "{{price}} {{cycle}} скоро спишеться — варто швидко переглянути."
}
```

- [ ] **Step 6: Update the two `syncReminders` callers in `hooks/use-subscriptions.tsx`**

`base` is already in scope (`const { currency: base } = useSettings();` at line ~49).

Change the init-effect call:

```tsx
ensurePermissions().then(() => syncReminders(rolled, base));
```

Change the subscriptions-effect call and its dependency array:

```tsx
  useEffect(() => {
    if (!hydrated.current) return;
    saveSubscriptions(subscriptions);
    syncReminders(subscriptions, base);
  }, [subscriptions, base]);
```

- [ ] **Step 7: Typecheck, JSON validity, and full test run**

Run: `node -e "JSON.parse(require('fs').readFileSync('lib/i18n/locales/en.json','utf8'));JSON.parse(require('fs').readFileSync('lib/i18n/locales/uk.json','utf8'));console.log('JSON OK')" && npx tsc --noEmit && npx jest`
Expected: `JSON OK`, no type errors, all tests pass.

- [ ] **Step 8: Commit**

```bash
git add lib/notifications.ts lib/i18n/locales/en.json lib/i18n/locales/uk.json hooks/use-subscriptions.tsx
git commit -m "feat: verdict-aware reminder copy + base-aware syncReminders

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 3: Deep-link reminder taps to the subscription

**Files:**
- Modify: `app/_layout.tsx`

**Interfaces:**
- Consumes: `content.data = { id }` set by `syncReminders` (Task 2).
- Produces: tapping a reminder (warm or cold start) navigates to `/subscription/[id]`.

- [ ] **Step 1: Add imports to `app/_layout.tsx`**

Add `useRouter` to the expo-router import and add the notifications import:

```tsx
import { Stack, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
```

(`useEffect` is already imported from `react` on line 1.)

- [ ] **Step 2: Add the deep-link listener inside the `Root` component**

In `function Root()`, add the router and effect at the top of the function body (before `return`):

```tsx
function Root() {
  const { colors } = useSettings();
  const router = useRouter();

  useEffect(() => {
    function handle(response: Notifications.NotificationResponse | null) {
      const id = response?.notification.request.content.data?.id;
      if (typeof id === 'string' && id.length > 0) router.push(`/subscription/${id}`);
    }
    Notifications.getLastNotificationResponseAsync().then(handle);
    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    return () => subscription.remove();
  }, [router]);

  return (
```

(Leave the rest of `Root` unchanged.)

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Manual verification (no automated test — native navigation)**

Run: `npm run start` on a device/emulator with notifications permitted. Then:
- Create a subscription with `lastUsed` ~60 days ago and a near-future `nextPayment` so a reminder schedules; confirm the delivered notification reads as the "Still using …? … Cancel?" nudge, not the plain charge text.
- Tap the notification (both with the app backgrounded and fully closed) → it opens that subscription's detail screen.
- Confirm a freshly-used / `keep` subscription still gets the plain "Upcoming charge" text.

- [ ] **Step 5: Commit**

```bash
git add "app/_layout.tsx"
git commit -m "feat: deep-link reminder taps to the subscription detail

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Notes for the implementer

- **Honesty:** the only place a number reaches the user is the `{{days}}` staleness count, sourced from the verdict's `staleLong`/`stale` reason. If you ever find yourself adding a count to the `unused` or `neutral` copy, stop — those have no real number behind them.
- **`syncReminders` is called in two places** in `hooks/use-subscriptions.tsx` (init effect + subscriptions effect). Both must pass `base`, or TypeScript will fail the build.
- **No new pure logic in Task 3** — the listener is thin glue; it's covered by manual verification, consistent with the repo having no RN navigation tests.
