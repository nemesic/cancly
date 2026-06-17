# Smart Pre-Charge Reminders — Design

**Date:** 2026-06-17
**Status:** Approved (pending final spec review)
**Target:** v1.1 (builds on the subscription advisor)

## 1. Summary

Upgrade the existing pre-charge notification so that, for subscriptions the
advisor would flag, the copy becomes an honest nudge instead of a flat "X charges
soon". Tapping any reminder now deep-links to that subscription's detail screen,
where the advisor card and cancel flow already live. No new screens; this extends
the reminder pipeline in `lib/notifications.ts` and adds tap-routing in the root
layout.

This depends on `getVerdict` from `lib/advisor.ts` (subscription-advisor feature)
and ships on the same branch.

## 2. Honesty principles (non-negotiable)

The same line we hold everywhere:

- **No usage-hours, ever.** Cancly does not measure how long a service was used
  (the Screen Time API was rejected on privacy grounds). The only real usage signals
  are the manual `lastUsed` date and the `unused` flag.
- **Only derivable numbers.** A staleness count comes from `lastUsed`
  (`{{days}}` = whole days since). The `unused` flag has no number.
- **Never invent staleness.** If a verdict is cancel/review driven purely by price
  (no usage signal, `confidence: 'low'`), the reminder uses a neutral "worth a quick
  review" line with **no number** — it does not claim the user hasn't used it.

## 3. Trigger

At scheduling time, `syncReminders` computes `getVerdict(sub, allSubs, base)` per
subscription:

- `call === 'cancel'` or `'review'` → smart nudge copy (per §5).
- `call === 'keep'` → the current plain charge copy, unchanged.
- `sub.isTrial` → the current trial copy, unchanged (trial framing already exists
  and is time-boxed; the advisor's trial handling is separate).

## 4. Architecture

Four touch points, no new screens.

### 4.1 `lib/notifications.ts`

- New **pure** function `reminderContent(sub, verdict)` → `{ titleKey, bodyKey,
  params }`. It decides *which* i18n keys to use and whether a `days` param is
  included. It does not touch i18n or native APIs, so it is unit-testable.
- `reminderBody(sub, verdict)` calls `reminderContent`, then formats `price`
  (`money(sub.price, undefined, sub.currency)`) and `cycle` (`cycleShort(sub.cycle)`)
  and runs the keys through `i18n.t`, merging `{ name, price, cycle, ...params }`.
- `syncReminders(subs, base)` gains a `base: Currency` parameter. For each sub it
  computes the verdict and passes it to `reminderBody`. Every scheduled
  notification gains `data: { id: sub.id }` so taps can deep-link.

### 4.2 `app/_layout.tsx`

- Add a notification-response handler that routes to the tapped subscription:
  - Warm path: `Notifications.addNotificationResponseReceivedListener` →
    read `response.notification.request.content.data.id` → `router.push('/subscription/' + id)`.
  - Cold start: `Notifications.getLastNotificationResponseAsync()` on mount, same routing.
  - Guard: route only when `id` is a non-empty string. No need to check the
    subscription still exists — the detail screen already renders a "not found"
    state for a missing id.
- This makes **all** reminders tappable-to-subscription, not just smart ones.

### 4.3 `hooks/use-subscriptions.tsx`

- The effect that calls `syncReminders(subscriptions)` now passes the base currency:
  `syncReminders(subscriptions, base)`. `base` is already available in this hook
  (used for the widget update).

### 4.4 i18n

New keys under `notif` in both locales (see §5).

## 5. Copy

`reminderContent` decision table (verdict already computed):

| Condition | titleKey | bodyKey | params |
|---|---|---|---|
| `isTrial` | `notif.trialTitle` | `notif.trialBody` | — (unchanged) |
| `keep` | `notif.chargeTitle` | `notif.chargeBody` | — (unchanged) |
| cancel + `unused` reason present | `notif.nudge.title` | `notif.nudge.unused` | — |
| cancel + staleness reason present | `notif.nudge.title` | `notif.nudge.staleCancel` | `days` |
| review + staleness reason present | `notif.nudge.title` | `notif.nudge.staleReview` | `days` |
| cancel/review, no usage signal | `notif.nudge.title` | `notif.nudge.neutral` | — |

Staleness `days` is read from the verdict's reason params: the `advisor.reason.staleLong`
or `advisor.reason.stale` reason carries `params.days`. The `unused` branch is keyed
off an `advisor.reason.unused` reason being present. "No usage signal" = neither a
staleness nor an unused reason is present (price-only / low-confidence verdict).

New strings (EN):

```json
"nudge": {
  "title": "Still using {{name}}?",
  "staleCancel": "{{price}} {{cycle}} charges soon, and you haven't opened it in {{days}} days. Cancel?",
  "staleReview": "{{price}} {{cycle}} charges soon — {{days}} days since you last used it. Worth a look?",
  "unused": "{{price}} {{cycle}} charges soon — you flagged this as unused. Cancel?",
  "neutral": "{{price}} {{cycle}} charges soon — worth a quick review first."
}
```

New strings (UK):

```json
"nudge": {
  "title": "Ще користуєшся {{name}}?",
  "staleCancel": "{{price}} {{cycle}} скоро спишеться, а ти не відкривав уже {{days}} дн. Скасувати?",
  "staleReview": "{{price}} {{cycle}} скоро спишеться — {{days}} дн. без використання. Переглянути?",
  "unused": "{{price}} {{cycle}} скоро спишеться — ти позначив це невикористовуваним. Скасувати?",
  "neutral": "{{price}} {{cycle}} скоро спишеться — варто швидко переглянути."
}
```

## 6. Timing

Unchanged. Reminders still fire `reminderDays` before the charge at 10:00 (existing
`reminderDate`). We do not move smart reminders earlier — `reminderDays` already
gives lead time, and changing it is out of scope (YAGNI).

## 7. Testing

Unit tests on the pure `reminderContent(sub, verdict)` (no native, no i18n):

- trial sub → trial keys regardless of verdict.
- keep verdict → plain charge keys.
- cancel + stale (lastUsed old) → `notif.nudge.staleCancel` with `params.days`.
- cancel + unused flag → `notif.nudge.unused`, no `days`.
- review + stale → `notif.nudge.staleReview` with `params.days`.
- cancel/review with no usage signal (price-only) → `notif.nudge.neutral`, no `days`.

The deep-link listener in `_layout.tsx` is verified manually (open from a
notification → lands on the subscription); it has no pure logic worth a unit test.

## 8. Out of scope (YAGNI)

- Native notification action buttons (Cancel / Mark used) — deep-link tap only.
- Changing reminder timing or frequency.
- Any new screen or settings toggle.
- Usage-hours or any data Cancly does not already store.

## 9. Files touched

- `lib/notifications.ts` — `reminderContent` (new pure fn), verdict-aware
  `reminderBody`, `syncReminders(subs, base)` + `data: { id }`.
- `lib/notifications.test.ts` — add `reminderContent` cases (file already exists
  from the advisor work).
- `app/_layout.tsx` — notification-response deep-link routing.
- `hooks/use-subscriptions.tsx` — pass `base` to `syncReminders`.
- `lib/i18n/locales/en.json`, `uk.json` — `notif.nudge.*` strings.
