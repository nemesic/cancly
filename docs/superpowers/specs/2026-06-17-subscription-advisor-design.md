# Subscription Advisor — "Should I keep this?" — Design

**Date:** 2026-06-17
**Status:** Approved (pending final spec review)
**Target:** v1.1

## 1. Summary

A deterministic, on-device advisor that produces a **verdict** for a single
subscription — *keep*, *review*, or *cancel* — from the data Cancly already has.
No LLM, no network, nothing leaves the device. It reuses the same signals
`lib/insights.ts` already trusts (usage/staleness, price history, FX, shareable
brands) but evaluates one subscription at a time and returns a structured result.

It is surfaced as a button on the subscription detail screen
(`app/subscription/[id].tsx`) that expands an inline verdict card, plus a small
entry chip on the home screen leading to a list of all verdicts.

There is intentionally **no free-text chat and no LLM** — the original idea was
framed as an "AI assistant", but on-device honesty and privacy are worth more to
this app than conversational framing. The UI avoids the word "AI".

## 2. Honesty principles (non-negotiable)

These define what the advisor may and may not say. They are the reason the
feature exists in this shape.

- **No fabricated competitor prices.** We do not have reliable competitor pricing
  on-device, so we never list competitors with prices or invented savings.
- **No fabricated statistics or social proof.** No "many users save 20–40%". Any
  number shown must be computed from this user's actual data.
- **Only derivable numbers.** Split share (`price ÷ N`) and a cheaper-plan delta
  (when the catalog genuinely lists a lower plan in the same currency) are real
  and may show numbers. The annual lever shows **no number** — it is a question.
- **Honest about uncertainty.** When usage data is missing, the verdict says so
  (`confidence: 'low'`) and nudges the user to log last-used rather than pretending.

## 3. The engine — `lib/advisor.ts` (new, pure, testable)

A single pure function with no side effects:

```ts
getVerdict(sub: Subscription, allSubs: Subscription[], base: Currency): Verdict
```

### Types

```ts
type VerdictCall = 'keep' | 'review' | 'cancel';
type Confidence = 'low' | 'med' | 'high';

type ReasonTone = 'pro' | 'con' | 'neutral';
type Reason = {
  tone: ReasonTone;
  icon: string;        // Ionicons name, for the UI
  key: string;         // i18n key under advisor.reason.*
  params?: Record<string, string | number>;
};

type Lever =
  | { kind: 'split'; n: number; share: number; currency?: Currency; icon?: string }  // ÷N (default 2), real share
  | { kind: 'cheaperPlan'; planName?: string; price: number; save: number; currency?: Currency; icon?: string }
  | { kind: 'annual'; icon?: string }                                  // question only, no number
  | { kind: 'recheck'; days: number; icon?: string }                   // schedule a re-check reminder
  | { kind: 'logUsage'; icon?: string };                               // update last-used (low confidence)

type Verdict = {
  call: VerdictCall;
  confidence: Confidence;
  reasons: Reason[];       // evidence bullets (ordered: cons, then pros, then neutral)
  levers: Lever[];         // honest actions, computed independently of `call`
  suggestedAction?: VerdictAction;  // forward-compat hook for future one-tap actions; unused in v1.1
};

type VerdictAction =
  | { kind: 'cancel' }
  | { kind: 'split' }
  | { kind: 'recheck'; days: number };
```

`suggestedAction` is populated with the single most relevant action (e.g.
`{ kind: 'cancel' }` on a strong cancel) so a future "one-tap downgrade/cancel"
can read it without re-deriving. The v1.1 UI does not act on it yet.

### Scoring (habits + price → call)

Start `score = 0`. Cons add to score (toward cancel), pros subtract (toward keep).
Each rule that fires also pushes a `Reason`.

Usage / habits:
- `sub.unused === true` → **+4**, con (`reason.unused`) — an explicit "I don't use
  this" is the strongest signal and should land in *cancel* on its own.
- else staleness from `lastUsed`:
  - ≥ 90 days → **+2**, con (`reason.staleLong`, params: days)
  - ≥ 30 days → **+1**, con (`reason.stale`, params: days)
  - < 14 days → **−2**, pro (`reason.recentlyUsed`, params: days)
- no `lastUsed` and not `unused` → no score change, `confidence: 'low'`, neutral
  reason `reason.noUsageData` (nudge to log last-used)

Price:
- recent price hike — last `priceHistory` entry within 60 days and `price` rose →
  **+1**, con (`reason.priceUp`, params: from, to)
- FX-driven rise (reuse `fxTrend`, same guard as insights: native price stable) →
  **0** (neutral note only), `reason.fx` (params: pct, currency)
- cost weight — this sub's monthly cost (in base, after split) is ≥ 25% of the
  user's total monthly subscription spend → **+1**, con (`reason.bigShare`,
  params: pct)

Trial:
- `sub.isTrial` and due within 7 days → force `call: 'review'` regardless of score,
  with `reason.trialEnding` (params: days). Trial framing always wins because the
  decision is genuinely time-boxed. Trial forcing overrides the normal banding,
  but still respects `confidence` (computed as usual from usage data).

### Banding

After scoring (and unless trial forced `review`):
- `score >= 4` → **cancel**
- `score >= 2` → **review**
- `score <= 1` → **keep**

These thresholds are deliberately strict so that a single mild signal (one +1
con) does not push a subscription into *review* — it stays *keep*. Must be
validated against 5–10 representative real subscriptions via the unit tests.

Confidence:
- `low` when there is no usage signal at all (no `lastUsed`, not `unused`)
- `high` when there is a clear, recent usage signal (used < 14 days, or `unused`)
- `med` otherwise

### Levers (computed independently of `call`)

Each lever is included only when genuinely applicable:

- **split** — `isShareable(sub.name)` and (`!sub.splitWith || sub.splitWith <= 1`).
  `n` defaults to 2; `share = splitShare(sub.price, n)` is the real per-person cost.
  Copy always shows the concrete number it suggests — **"Розділити на 2"**, never
  the abstract "N". Tapping opens **edit**, where the user picks the real number of
  people (2 / 3 / 4+) — the lever is the entry point, the exact split is set in the form.
- **cheaperPlan** — only when `getCatalogBrand(sub.name)` has a `plans` entry whose
  monthly-equivalent price (same currency as the sub) is strictly below the sub's
  current monthly-equivalent. `save = current − plan` (real delta), with `planName`.
  Omitted entirely when no such plan exists.
- **annual** — `sub.cycle === 'monthly'`. No number and **no fabricated social
  proof**. Honest generic prompt framed as a question:
  "Платиш щомісяця — річний план часто виходить дешевшим. Перевірити?"
- **recheck** — included only when `call === 'review'`. Offers to schedule a
  reminder in 30 days to re-evaluate. Wired to `lib/notifications.ts`.
- **logUsage** — included when `confidence === 'low'` (no usage data). "Оновити
  дані" → opens **edit** so the user can set `lastUsed`, which then yields a more
  confident verdict. This is the actionable counterpart to the honest
  `reason.noUsageData` nudge.

## 4. UI — verdict card on the detail screen

- A button labelled **«Рекомендація Cancly»** — honest, branded, no "AI".
  Placed in the card stack on `app/subscription/[id].tsx` **just above the
  "How to cancel" card**, so a cancel verdict flows straight into the guide.
- Tapping toggles an inline expand/collapse (`Spring`, matching the existing flat
  card styling — `GlassCard`/flat as currently rendered). No modal, no new route.
- Card contents:
  - **Headline call** with colour + icon (cancel must read as clearly redder than
    review — amber vs red, not two ambers):
    - keep → `colors.positive` (green `#34D399`), icon e.g. `checkmark-circle`
    - review → `colors.warn` (amber `#E0A86B`), icon e.g. `alert-circle`
    - cancel → a dedicated **danger red** (new local constant, e.g. `DANGER = '#F2655C'`
      added to `lib/theme.ts`, since the palette has no red), icon e.g. `close-circle`.
      This red is reserved **specifically for the cancel verdict**, so it stays
      visually distinct from the existing amber `warn` used for due-soon/other warnings.
  - **One-line summary** keyed off `call` + `confidence`.
  - **2–4 evidence bullets** from `reasons`, each with its icon and tone colour.
  - **Lever chips** from `levers`, each with an icon:
    - split → opens edit (set split) — reuses existing flow
    - cheaperPlan → shows the real delta; informational (no destructive action)
    - annual → text question only
    - recheck → schedules the 30-day reminder via `lib/notifications.ts`
    - logUsage → opens edit to set `lastUsed`
  - **cancel** verdict's primary action reuses the existing `onCancel` flow.

## 5. Home entry point

- A small chip above the "Your subscriptions" section on `app/(tabs)/index.tsx`:
  **«Рекомендації · N»**, where N = count of subs whose verdict is `cancel` or
  `review`. Hidden when N is 0.
- Tapping opens a thin list screen (new route, e.g. `app/recommendations.tsx`)
  that runs `getVerdict` over all subscriptions, filters to `cancel`/`review`,
  sorts `cancel` before `review` (then by monthly cost desc), and renders the same
  verdict cards. Reuses the engine and card component — no new logic.

## 6. i18n & tests

- New `advisor.*` keys in `lib/i18n/locales/en.json` and `uk.json`: button label,
  verdict headlines/summaries per `call`×`confidence`, every `reason.*` template,
  every lever label, and the recommendations-list strings.
- Unit tests for `getVerdict` (pure, no RN deps) covering:
  - each band (keep / review / cancel) from representative inputs
  - trial-forced review
  - each lever included/omitted correctly (split, cheaperPlan present & absent,
    annual, recheck only on review)
  - low-confidence / no-usage-data path
  - FX neutral note does not by itself flip the call
- This also chips away at the "tests TODO" in the pre-v1 hardening backlog.

## 7. Out of scope (YAGNI)

- Free-text chat and any LLM.
- Competitor comparisons or any fabricated savings/statistics.
- Acting on `suggestedAction` (one-tap downgrade/cancel) — field reserved only.
- Batch actions on the recommendations list (e.g. "Скасувати всі" / apply all
  cancellations) — a sensible v1.2+ follow-up, explicitly **not** v1.1.
- Editing billing cadence on the user's behalf (we can't reschedule a provider).

## 8. Files touched

- `lib/advisor.ts` — new pure engine + types.
- `app/subscription/[id].tsx` — verdict button + inline card.
- `app/(tabs)/index.tsx` — recommendations chip.
- `app/recommendations.tsx` — new list route.
- `components/cancly/verdict-card.tsx` — shared card (used by detail + list).
- `lib/notifications.ts` — re-check reminder scheduling (extend, don't rewrite).
- `lib/i18n/locales/en.json`, `uk.json` — `advisor.*` strings.
- `lib/advisor.test.ts` (or project test location) — unit tests.
