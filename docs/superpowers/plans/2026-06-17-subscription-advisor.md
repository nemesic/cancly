# Subscription Advisor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an on-device, deterministic "Рекомендація Cancly" advisor that gives each subscription a keep / review / cancel verdict with honest reasons and actionable levers.

**Architecture:** A pure function `getVerdict(sub, allSubs, base)` in `lib/advisor.ts` scores one subscription from existing signals (usage staleness, price history, FX, cost share) and emits a structured `Verdict` (call + confidence + reasons + levers). A presentational `VerdictCard` renders it; the detail screen shows it behind a button, and a home chip opens a list screen that runs the same engine over all subs. No LLM, no network, nothing leaves the device.

**Tech Stack:** TypeScript, React Native 0.81 / Expo SDK 54, expo-router, react-i18next, jest-expo (new), expo-notifications.

## Global Constraints

- **Honesty (non-negotiable):** No fabricated competitor prices, no fabricated statistics/social proof. Every number shown must be computed from the user's own data. Split share (`price ÷ n`) and a cheaper-plan delta (only when the catalog genuinely lists a cheaper plan in the same currency) are real and may show numbers. The annual lever shows **no number** — it is a question.
- **No "AI" in UI copy.** Button label is **«Рекомендація Cancly»**.
- **Expo SDK 54** (`expo ~54.0.34`). Read https://docs.expo.dev/versions/v54.0.0/ before writing native-touching code.
- **i18n:** every user-facing string goes through `react-i18next` `t()`, with keys in both `lib/i18n/locales/en.json` and `lib/i18n/locales/uk.json`. Money values are formatted with `money()` in the component, not inside translation strings.
- **Scoring bands:** `score >= 4` → cancel, `score >= 2` → review, `score <= 1` → keep. Trial-ending forces `review` but still computes `confidence` normally.
- **Verdict colours:** keep → `colors.positive`; review → `colors.warn`; cancel → new `DANGER` red (reserved for cancel only).
- **Commit frequently**, conventional-commit messages, end with the Co-Authored-By trailer used in this repo.

---

## File Structure

- `lib/advisor.ts` — **new.** Pure engine: `Verdict`/`Lever`/`Reason` types + `getVerdict`. No React, no side effects.
- `lib/advisor.test.ts` — **new.** Unit tests for `getVerdict`.
- `lib/theme.ts` — **modify.** Add `DANGER` constant.
- `lib/notifications.ts` — **modify.** Add `scheduleRecheck(sub, days)`.
- `lib/notifications.test.ts` — **new.** Unit test for `scheduleRecheck`.
- `lib/i18n/locales/en.json`, `lib/i18n/locales/uk.json` — **modify.** Add `advisor.*` block.
- `components/cancly/verdict-card.tsx` — **new.** Presentational card mapping `Verdict` → UI; shared by detail + list.
- `app/subscription/[id].tsx` — **modify.** Add button + inline expand/collapse rendering `VerdictCard`.
- `app/(tabs)/index.tsx` — **modify.** Add "Рекомендації · N" chip.
- `app/recommendations.tsx` — **new.** List screen running `getVerdict` over all subs.
- `package.json`, `tsconfig.json` — **modify.** jest-expo setup.

---

## Task 1: Test infrastructure (jest-expo)

**Files:**
- Modify: `package.json`
- Modify: `tsconfig.json`
- Test: `lib/smoke.test.ts` (temporary, deleted at end of task)

**Interfaces:**
- Produces: a working `npm test` command using the `jest-expo` preset.

- [ ] **Step 1: Install dev dependencies**

Run: `npx expo install jest-expo jest @types/jest --dev`
Expected: `package.json` `devDependencies` now lists `jest-expo`, `jest`, `@types/jest`.

- [ ] **Step 2: Add the test script and jest preset to `package.json`**

In `package.json`, add `"test": "jest"` to `"scripts"` (use `jest`, not `--watchAll`, so CI/non-interactive runs exit), and add a top-level `"jest"` block:

```json
"jest": {
  "preset": "jest-expo",
  "testMatch": ["**/*.test.ts", "**/*.test.tsx"]
}
```

- [ ] **Step 3: Enable jest types in `tsconfig.json`**

In `tsconfig.json` `compilerOptions`, add `"types": ["jest"]` (merge with existing `types` if present).

- [ ] **Step 4: Write a temporary smoke test**

Create `lib/smoke.test.ts`:

```ts
import { toMonthly } from './format';

test('jest-expo harness loads project modules', () => {
  expect(toMonthly(120, 'yearly')).toBe(10);
});
```

(Importing `format.ts` pulls in `i18n` — this proves the preset transforms the app's module graph.)

- [ ] **Step 5: Run the smoke test**

Run: `npm test -- lib/smoke.test.ts`
Expected: PASS (1 test). If it fails on a native module, confirm `preset: "jest-expo"` is set.

- [ ] **Step 6: Delete the smoke test and commit**

```bash
rm lib/smoke.test.ts
git add package.json package-lock.json tsconfig.json
git commit -m "chore: add jest-expo unit test setup

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: Advisor engine — call, confidence, reasons

**Files:**
- Create: `lib/advisor.ts`
- Test: `lib/advisor.test.ts`

**Interfaces:**
- Consumes: `splitShare`, `toMonthly`, `daysUntil` from `lib/format`; `convert`, `fxTrend` from `lib/rates`; `Currency` from `lib/settings`; `Subscription` from `lib/types`.
- Produces: exported types `VerdictCall`, `Confidence`, `ReasonTone`, `Reason`, `Lever`, `VerdictAction`, `Verdict`; exported `getVerdict(sub, allSubs, base)`. (Levers are added in Task 3; this task ships them as an empty array.)

- [ ] **Step 1: Write failing tests for call/confidence/reasons**

Create `lib/advisor.test.ts`:

```ts
import { getVerdict } from './advisor';
import type { Subscription } from './types';

const DAY = 86_400_000;
const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * DAY).toISOString().slice(0, 10);

function sub(over: Partial<Subscription> = {}): Subscription {
  return { id: '1', name: 'Acme', price: 100, cycle: 'monthly', nextPayment: iso(-20), category: 'video', ...over };
}

test('explicitly unused → cancel', () => {
  const v = getVerdict(sub({ unused: true }), [sub({ unused: true })], '₴');
  expect(v.call).toBe('cancel');
  expect(v.reasons.some((r) => r.key === 'advisor.reason.unused')).toBe(true);
  expect(v.confidence).toBe('high');
});

test('stale ~100 days → review', () => {
  const s = sub({ lastUsed: iso(100) });
  expect(getVerdict(s, [s], '₴').call).toBe('review');
});

test('recently used → keep, high confidence', () => {
  const s = sub({ lastUsed: iso(5) });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('keep');
  expect(v.confidence).toBe('high');
  expect(v.reasons.some((r) => r.tone === 'pro')).toBe(true);
});

test('mild stale + recent price hike → review', () => {
  const s = sub({ lastUsed: iso(40), price: 120, priceHistory: [{ price: 100, changedAt: iso(10) }] });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('review');
  expect(v.reasons.some((r) => r.key === 'advisor.reason.priceUp')).toBe(true);
});

test('trial ending forces review regardless of score', () => {
  const s = sub({ isTrial: true, nextPayment: iso(-3), lastUsed: iso(2) });
  const v = getVerdict(s, [s], '₴');
  expect(v.call).toBe('review');
  expect(v.reasons[0].key).toBe('advisor.reason.trialEnding');
});

test('no usage data → keep + low confidence + noUsageData reason', () => {
  const a = sub({ id: 'a' });
  const b = sub({ id: 'b' });
  const v = getVerdict(a, [a, b], '₴');
  expect(v.call).toBe('keep');
  expect(v.confidence).toBe('low');
  expect(v.reasons.some((r) => r.key === 'advisor.reason.noUsageData')).toBe(true);
});

test('FX does not fire or flip the call without rate history', () => {
  const s = sub({ currency: '$', lastUsed: iso(5) });
  const v = getVerdict(s, [s], '₴');
  expect(v.reasons.some((r) => r.key === 'advisor.reason.fx')).toBe(false);
  expect(v.call).toBe('keep');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/advisor.test.ts`
Expected: FAIL with "Cannot find module './advisor'".

- [ ] **Step 3: Implement `lib/advisor.ts` (engine, empty levers for now)**

```ts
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- lib/advisor.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/advisor.ts lib/advisor.test.ts
git commit -m "feat: advisor engine (call, confidence, reasons)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 3: Advisor engine — levers

**Files:**
- Modify: `lib/advisor.ts`
- Test: `lib/advisor.test.ts` (append)

**Interfaces:**
- Consumes: `isShareable`, `getCatalogBrand` from `lib/brands` (added imports); existing engine from Task 2.
- Produces: populated `Verdict.levers` and refined `Verdict.suggestedAction`.

- [ ] **Step 1: Write failing lever tests (append to `lib/advisor.test.ts`)**

```ts
test('shareable + not split → split lever (÷2, real share)', () => {
  const s = sub({ name: 'Netflix', price: 200, lastUsed: iso(5) });
  const lever = getVerdict(s, [s], '₴').levers.find((l) => l.kind === 'split');
  expect(lever).toEqual({ kind: 'split', n: 2, share: 100, currency: undefined, icon: 'people-outline' });
});

test('already-split shareable → no split lever', () => {
  const s = sub({ name: 'Netflix', splitWith: 3, lastUsed: iso(5) });
  expect(getVerdict(s, [s], '₴').levers.some((l) => l.kind === 'split')).toBe(false);
});

test('cheaper catalog plan in same currency → cheaperPlan lever with real save', () => {
  // MEGOGO catalog plan is 199 ₴/mo; current sub is 300 ₴/mo.
  const s = sub({ name: 'MEGOGO', price: 300, currency: '₴', lastUsed: iso(5) });
  const lever = getVerdict(s, [s], '₴').levers.find((l) => l.kind === 'cheaperPlan');
  expect(lever).toMatchObject({ kind: 'cheaperPlan', price: 199, save: 101 });
});

test('no cheaper plan → no cheaperPlan lever', () => {
  const s = sub({ name: 'Acme Unknown', lastUsed: iso(5) });
  expect(getVerdict(s, [s], '₴').levers.some((l) => l.kind === 'cheaperPlan')).toBe(false);
});

test('monthly → annual lever; yearly → none', () => {
  const m = sub({ lastUsed: iso(5) });
  const y = sub({ cycle: 'yearly', lastUsed: iso(5) });
  expect(getVerdict(m, [m], '₴').levers.some((l) => l.kind === 'annual')).toBe(true);
  expect(getVerdict(y, [y], '₴').levers.some((l) => l.kind === 'annual')).toBe(false);
});

test('recheck lever only on review verdict', () => {
  const review = sub({ lastUsed: iso(100) });
  const keep = sub({ lastUsed: iso(5) });
  expect(getVerdict(review, [review], '₴').levers.some((l) => l.kind === 'recheck')).toBe(true);
  expect(getVerdict(keep, [keep], '₴').levers.some((l) => l.kind === 'recheck')).toBe(false);
});

test('logUsage lever only on low confidence', () => {
  const a = sub({ id: 'a' });
  const b = sub({ id: 'b' });
  expect(getVerdict(a, [a, b], '₴').levers.some((l) => l.kind === 'logUsage')).toBe(true);
  const used = sub({ lastUsed: iso(5) });
  expect(getVerdict(used, [used], '₴').levers.some((l) => l.kind === 'logUsage')).toBe(false);
});

test('suggestedAction: cancel verdict suggests cancel; review w/ recheck suggests recheck', () => {
  const cancel = sub({ unused: true });
  expect(getVerdict(cancel, [cancel], '₴').suggestedAction).toEqual({ kind: 'cancel' });
  const review = sub({ lastUsed: iso(100) });
  expect(getVerdict(review, [review], '₴').suggestedAction).toEqual({ kind: 'recheck', days: 30 });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/advisor.test.ts`
Expected: FAIL (levers array is empty / suggestedAction undefined for review).

- [ ] **Step 3: Add lever imports and helpers to `lib/advisor.ts`**

At the top, extend the brands import:

```ts
import { getCatalogBrand, isShareable } from './brands';
```

Add a constant near the others:

```ts
const RECHECK_DAYS = 30;
```

Add these helpers above `getVerdict`:

```ts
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
```

- [ ] **Step 4: Wire helpers into the `getVerdict` return**

Replace the final `return { ... }` line of `getVerdict` with:

```ts
  const levers = buildLevers(sub, base, call, confidence);
  return { call, confidence, reasons, levers, suggestedAction: pickAction(call, levers) };
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test -- lib/advisor.test.ts`
Expected: PASS (15 tests total).

- [ ] **Step 6: Commit**

```bash
git add lib/advisor.ts lib/advisor.test.ts
git commit -m "feat: advisor levers (split, cheaper plan, annual, recheck, log usage)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 4: i18n strings + DANGER colour

**Files:**
- Modify: `lib/i18n/locales/en.json`
- Modify: `lib/i18n/locales/uk.json`
- Modify: `lib/theme.ts`

**Interfaces:**
- Produces: `advisor.*` i18n keys (button, call headlines, confidence labels, summaries, reasons, levers, recheck toast, list/chip strings) in both locales; exported `DANGER` colour constant.

- [ ] **Step 1: Add the `advisor` block to `lib/i18n/locales/en.json`**

Add this top-level key (sibling of existing keys like `detail`, `home`):

```json
"advisor": {
  "button": "Cancly recommendation",
  "call": { "keep": "Worth keeping", "review": "Worth a review", "cancel": "Consider cancelling" },
  "confidence": { "low": "Low confidence", "med": "Medium confidence", "high": "High confidence" },
  "summary": {
    "keep": "Looks like money well spent.",
    "review": "A few things are worth a second look.",
    "cancel": "Signs suggest this isn't earning its place."
  },
  "reason": {
    "unused": "You marked this as unused",
    "staleLong": "Not opened in {{days}} days",
    "stale": "Not opened in {{days}} days",
    "recentlyUsed": "Used {{days}} days ago",
    "noUsageData": "No usage logged yet — add it for a sharper call",
    "priceUp": "Price rose from {{from}} to {{to}}",
    "fx": "Costs ~{{pct}}% more in your currency because {{currency}} moved",
    "bigShare": "{{pct}}% of your monthly subscription spend",
    "trialEnding": "Trial ends in {{days}} days — decide now"
  },
  "lever": {
    "split": "Split it {{n}} ways · {{share}} each",
    "cheaperPlan": "Cheaper plan: {{planName}} ({{price}}) — save {{save}}/mo",
    "cheaperPlanNoName": "A cheaper plan exists ({{price}}) — save {{save}}/mo",
    "annual": "Paying monthly — an annual plan is often cheaper. Check?",
    "recheck": "Remind me to re-check in {{days}} days",
    "logUsage": "Update usage data"
  },
  "recheckScheduled": "We'll remind you in {{days}} days",
  "list": { "title": "Recommendations", "empty": "Nothing to review — your subscriptions look healthy." },
  "chip": "Recommendations"
}
```

- [ ] **Step 2: Add the matching `advisor` block to `lib/i18n/locales/uk.json`**

```json
"advisor": {
  "button": "Рекомендація Cancly",
  "call": { "keep": "Варто залишити", "review": "Варто переглянути", "cancel": "Варто скасувати" },
  "confidence": { "low": "Низька впевненість", "med": "Середня впевненість", "high": "Висока впевненість" },
  "summary": {
    "keep": "Схоже, гроші витрачені недарма.",
    "review": "Кілька моментів варті уваги.",
    "cancel": "Ознаки вказують, що підписка не виправдовує себе."
  },
  "reason": {
    "unused": "Ти позначив це як невикористовуване",
    "staleLong": "Не відкривав уже {{days}} дн.",
    "stale": "Не відкривав уже {{days}} дн.",
    "recentlyUsed": "Користувався {{days}} дн. тому",
    "noUsageData": "Використання ще не внесено — додай для точнішої поради",
    "priceUp": "Ціна зросла з {{from}} до {{to}}",
    "fx": "Коштує на ~{{pct}}% більше у твоїй валюті через курс {{currency}}",
    "bigShare": "{{pct}}% твоїх щомісячних витрат на підписки",
    "trialEnding": "Пробний період завершується через {{days}} дн. — вирішуй зараз"
  },
  "lever": {
    "split": "Розділити на {{n}} · {{share}} з кожного",
    "cheaperPlan": "Дешевший план: {{planName}} ({{price}}) — економія {{save}}/міс",
    "cheaperPlanNoName": "Є дешевший план ({{price}}) — економія {{save}}/міс",
    "annual": "Платиш щомісяця — річний план часто виходить дешевшим. Перевірити?",
    "recheck": "Нагадати перевірити через {{days}} дн.",
    "logUsage": "Оновити дані використання"
  },
  "recheckScheduled": "Нагадаємо через {{days}} дн.",
  "list": { "title": "Рекомендації", "empty": "Немає що переглядати — твої підписки виглядають здорово." },
  "chip": "Рекомендації"
}
```

(Both locale blocks already place `trialEnding` inside `reason` — that matches the engine key `advisor.reason.trialEnding`. Do not add a top-level `advisor.trialEnding`.)

- [ ] **Step 3: Add the `DANGER` colour to `lib/theme.ts`**

After the `export const WARN = '#E0A86B';` line, add:

```ts
// Reserved for the advisor's "cancel" verdict only — kept distinct from WARN.
export const DANGER = '#F2655C';
```

- [ ] **Step 4: Verify JSON parses and types compile**

Run: `npx tsc --noEmit`
Expected: no errors. (If a JSON syntax error exists, `tsc` or the next test run will surface it.)

- [ ] **Step 5: Commit**

```bash
git add lib/i18n/locales/en.json lib/i18n/locales/uk.json lib/theme.ts
git commit -m "feat: advisor i18n strings + danger colour

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 5: Recheck scheduling + VerdictCard component

**Files:**
- Modify: `lib/notifications.ts`
- Test: `lib/notifications.test.ts`
- Create: `components/cancly/verdict-card.tsx`

**Interfaces:**
- Consumes: `Verdict`, `Lever`, `Reason`, `VerdictCall` from `lib/advisor`; `useMoney`/`useSettings` hooks; `DANGER`/`FONT` from theme.
- Produces: `scheduleRecheck(sub: Subscription, days: number): Promise<void>` in `lib/notifications.ts`; default-exported `VerdictCard` component taking `{ verdict, sub, onLever }`.

- [ ] **Step 1: Write a failing test for `scheduleRecheck`**

Create `lib/notifications.test.ts`:

```ts
import * as Notifications from 'expo-notifications';
import { scheduleRecheck } from './notifications';
import type { Subscription } from './types';

jest.mock('expo-notifications', () => ({
  __esModule: true,
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  setNotificationChannelAsync: jest.fn(async () => {}),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const sub: Subscription = { id: '1', name: 'Netflix', price: 100, cycle: 'monthly', nextPayment: '2026-07-01', category: 'video' };

test('scheduleRecheck schedules a notification ~30 days out', async () => {
  await scheduleRecheck(sub, 30);
  const call = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0];
  const fireMs = call.trigger.date.getTime();
  const expected = Date.now() + 30 * 86_400_000;
  expect(Math.abs(fireMs - expected)).toBeLessThan(2 * 86_400_000);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- lib/notifications.test.ts`
Expected: FAIL with "scheduleRecheck is not a function".

- [ ] **Step 3: Implement `scheduleRecheck` in `lib/notifications.ts`**

Add at the end of the file (it reuses the existing `CHANNEL_ID`, `REMINDER_HOUR`, `ensurePermissions`, `permissionGranted`):

```ts
/** Schedule a one-off "re-check this subscription" reminder N days from now. */
export async function scheduleRecheck(sub: Subscription, days: number): Promise<void> {
  if (Platform.OS === 'web') return;
  const granted = permissionGranted || (await ensurePermissions());
  if (!granted) return;

  const fire = new Date();
  fire.setDate(fire.getDate() + days);
  fire.setHours(REMINDER_HOUR, 0, 0, 0);

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: i18n.t('advisor.recheckTitle', { name: sub.name }),
        body: i18n.t('advisor.recheckBody', { name: sub.name }),
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null),
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fire },
    });
  } catch (e) {
    console.warn('[cancly] failed to schedule recheck', e);
  }
}
```

- [ ] **Step 4: Add the two notification strings to both locale files**

In `lib/i18n/locales/en.json` `advisor`, add:

```json
"recheckTitle": "Still using {{name}}?",
"recheckBody": "Time to re-check whether {{name}} is worth keeping."
```

In `lib/i18n/locales/uk.json` `advisor`, add:

```json
"recheckTitle": "Все ще користуєшся {{name}}?",
"recheckBody": "Час перевірити, чи варто залишати {{name}}."
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm test -- lib/notifications.test.ts`
Expected: PASS (1 test).

- [ ] **Step 6: Create `components/cancly/verdict-card.tsx`**

```tsx
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { GlassCard } from '@/components/cancly/glass-card';
import { Spring } from '@/components/cancly/spring';
import { useSettings, useMoney } from '@/hooks/use-settings';
import { FONT } from '@/lib/theme';
import { DANGER } from '@/lib/theme';
import type { Subscription } from '@/lib/types';
import type { Lever, Reason, Verdict, VerdictCall } from '@/lib/advisor';

export default function VerdictCard({
  verdict,
  sub,
  onLever,
}: {
  verdict: Verdict;
  sub: Subscription;
  onLever: (lever: Lever) => void;
}) {
  const { colors } = useSettings();
  const { t } = useTranslation();
  const money = useMoney();

  const callColor: Record<VerdictCall, string> = {
    keep: colors.positive,
    review: colors.warn,
    cancel: DANGER,
  };
  const callIcon: Record<VerdictCall, keyof typeof Ionicons.glyphMap> = {
    keep: 'checkmark-circle',
    review: 'alert-circle',
    cancel: 'close-circle',
  };
  const accent = callColor[verdict.call];

  const toneColor = (tone: Reason['tone']) =>
    tone === 'pro' ? colors.positive : tone === 'con' ? accent : colors.faint;

  // Money-valued params are formatted here, never inside translation strings.
  function reasonText(r: Reason): string {
    const p = { ...r.params };
    if (r.key === 'advisor.reason.priceUp') {
      p.from = money(Number(r.params?.from), 2, sub.currency);
      p.to = money(Number(r.params?.to), 2, sub.currency);
    }
    return t(r.key, p);
  }

  function leverText(l: Lever): string {
    switch (l.kind) {
      case 'split':
        return t('advisor.lever.split', { n: l.n, share: money(l.share, 2, l.currency) });
      case 'cheaperPlan':
        return l.planName
          ? t('advisor.lever.cheaperPlan', { planName: l.planName, price: money(l.price, 2, l.currency), save: money(l.save, 2, l.currency) })
          : t('advisor.lever.cheaperPlanNoName', { price: money(l.price, 2, l.currency), save: money(l.save, 2, l.currency) });
      case 'annual':
        return t('advisor.lever.annual');
      case 'recheck':
        return t('advisor.lever.recheck', { days: l.days });
      case 'logUsage':
        return t('advisor.lever.logUsage');
    }
  }

  return (
    <GlassCard radius={24}>
      <View style={{ padding: 20 }}>
        {/* headline */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Ionicons name={callIcon[verdict.call]} size={22} color={accent} />
          <Text style={{ fontFamily: FONT.display700, fontSize: 18, color: accent, letterSpacing: -0.3 }}>
            {t(`advisor.call.${verdict.call}`)}
          </Text>
          <View style={{ flex: 1 }} />
          <Text style={{ fontFamily: FONT.text600, fontSize: 11, color: colors.faint }}>
            {t(`advisor.confidence.${verdict.confidence}`)}
          </Text>
        </View>

        <Text style={{ fontFamily: FONT.text500, fontSize: 13, color: colors.dim, marginTop: 8, lineHeight: 19 }}>
          {t(`advisor.summary.${verdict.call}`)}
        </Text>

        {/* reasons */}
        {verdict.reasons.length > 0 && (
          <View style={{ gap: 10, marginTop: 16 }}>
            {verdict.reasons.map((r, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Ionicons name={r.icon as keyof typeof Ionicons.glyphMap} size={15} color={toneColor(r.tone)} />
                <Text style={{ flex: 1, fontFamily: FONT.text500, fontSize: 12.5, color: colors.dim }}>{reasonText(r)}</Text>
              </View>
            ))}
          </View>
        )}

        {/* levers */}
        {verdict.levers.length > 0 && (
          <View style={{ gap: 8, marginTop: 18 }}>
            {verdict.levers.map((l, i) => (
              <Spring key={i} onPress={() => onLever(l)}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.border }}>
                  <Ionicons name={(l.icon ?? 'ellipse-outline') as keyof typeof Ionicons.glyphMap} size={16} color={colors.accent} />
                  <Text style={{ flex: 1, fontFamily: FONT.text600, fontSize: 12.5, color: colors.text }}>{leverText(l)}</Text>
                  <Ionicons name="chevron-forward" size={14} color={colors.faint} />
                </View>
              </Spring>
            ))}
          </View>
        )}
      </View>
    </GlassCard>
  );
}
```

- [ ] **Step 7: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors. (Confirm `useMoney` accepts `(amount, decimals?, symbol?)` — it wraps `money()` from `lib/format`. If its signature differs, adjust the calls to match.)

- [ ] **Step 8: Commit**

```bash
git add lib/notifications.ts lib/notifications.test.ts components/cancly/verdict-card.tsx lib/i18n/locales/en.json lib/i18n/locales/uk.json
git commit -m "feat: recheck scheduling + VerdictCard component

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 6: Wire the advisor into the subscription detail screen

**Files:**
- Modify: `app/subscription/[id].tsx`

**Interfaces:**
- Consumes: `getVerdict` from `lib/advisor`, `VerdictCard` (default export), `scheduleRecheck` from `lib/notifications`. The subscriptions hook exposes the full list as `subscriptions` (confirmed in `hooks/use-subscriptions.tsx`); the detail screen already has `currency: base` from `useSettings()`.

- [ ] **Step 1: Add advisor imports and state to `app/subscription/[id].tsx`**

Add imports near the other `@/lib` imports:

```tsx
import { useState } from 'react';
import { getVerdict, type Lever } from '@/lib/advisor';
import VerdictCard from '@/components/cancly/verdict-card';
import { scheduleRecheck } from '@/lib/notifications';
```

The screen already destructures `const { getById, cancelAndSave } = useSubscriptions();` — extend it to also pull `subscriptions`:

```tsx
const { getById, cancelAndSave, subscriptions } = useSubscriptions();
```

Inside `DetailScreen`, after the `if (!sub)` guard, add:

```tsx
const [showVerdict, setShowVerdict] = useState(false);
const verdict = getVerdict(sub, subscriptions, base);

function onLever(lever: Lever) {
  switch (lever.kind) {
    case 'split':
    case 'logUsage':
      router.push(`/form?id=${sub!.id}`);
      break;
    case 'recheck':
      scheduleRecheck(sub!, lever.days);
      Alert.alert(t('advisor.recheckScheduled', { days: lever.days }));
      break;
    case 'cheaperPlan':
    case 'annual':
      // informational only — no destructive action
      break;
  }
}
```

- [ ] **Step 2: Add the button + inline card to the JSX**

In the card stack, immediately **before** the `{/* how to cancel */}` `GlassCard`, insert:

```tsx
<Spring onPress={() => setShowVerdict((v) => !v)}>
  <GlassCard radius={20}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, padding: 16 }}>
      <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="sparkles-outline" size={18} color={colors.accent} />
      </View>
      <Text style={{ flex: 1, fontFamily: FONT.text700, fontSize: 13.5, color: colors.text }}>
        {t('advisor.button')}
      </Text>
      <Ionicons name={showVerdict ? 'chevron-up' : 'chevron-down'} size={18} color={colors.faint} />
    </View>
  </GlassCard>
</Spring>

{showVerdict ? <VerdictCard verdict={verdict} sub={sub} onLever={onLever} /> : null}
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Manual verification (no automated RN UI tests in this repo)**

Run: `npm run start` and open a subscription. Verify:
- The "Рекомендація Cancly" button appears above "How to cancel" and toggles the card open/closed.
- A subscription marked unused shows a red "cancel" headline; a freshly-added one with no usage shows "keep" + low confidence + "Update usage data" lever.
- Tapping the split / log-usage lever opens the edit form; the recheck lever shows the "we'll remind you" alert.

- [ ] **Step 5: Commit**

```bash
git add app/subscription/[id].tsx
git commit -m "feat: show Cancly recommendation on subscription detail

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 7: Home chip + recommendations list screen

**Files:**
- Create: `app/recommendations.tsx`
- Modify: `app/(tabs)/index.tsx`

**Interfaces:**
- Consumes: `getVerdict`, `VerdictCard`, `useSubscriptions`, `useSettings`.
- Produces: route `/recommendations`; a chip on the home screen.

- [ ] **Step 1: Create `app/recommendations.tsx`**

```tsx
import { useMemo } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/cancly/screen';
import { GlassCard } from '@/components/cancly/glass-card';
import { Spring } from '@/components/cancly/spring';
import VerdictCard from '@/components/cancly/verdict-card';
import { useSettings } from '@/hooks/use-settings';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { getVerdict, type Lever } from '@/lib/advisor';
import { scheduleRecheck } from '@/lib/notifications';
import { FONT } from '@/lib/theme';

const RANK = { cancel: 0, review: 1, keep: 2 } as const;

export default function RecommendationsScreen() {
  const { colors, currency: base } = useSettings();
  const { t } = useTranslation();
  const router = useRouter();
  const { subscriptions } = useSubscriptions();

  const items = useMemo(() => {
    return subscriptions
      .map((sub) => ({ sub, verdict: getVerdict(sub, subscriptions, base) }))
      .filter((x) => x.verdict.call !== 'keep')
      .sort((a, b) => RANK[a.verdict.call] - RANK[b.verdict.call]);
  }, [subscriptions, base]);

  function onLever(subId: string, lever: Lever) {
    const target = subscriptions.find((s) => s.id === subId);
    if (!target) return;
    if (lever.kind === 'split' || lever.kind === 'logUsage') router.push(`/form?id=${subId}`);
    else if (lever.kind === 'recheck') scheduleRecheck(target, lever.days);
  }

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10 }}>
          <Spring onPress={() => router.back()}>
            <GlassCard radius={13}>
              <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="chevron-back" size={20} color={colors.text} />
              </View>
            </GlassCard>
          </Spring>
          <Text style={{ fontFamily: FONT.display700, fontSize: 20, color: colors.text }}>{t('advisor.list.title')}</Text>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 18, paddingBottom: 40, gap: 14 }}>
          {items.length === 0 ? (
            <Text style={{ fontFamily: FONT.text500, fontSize: 14, color: colors.dim, textAlign: 'center', marginTop: 40 }}>
              {t('advisor.list.empty')}
            </Text>
          ) : (
            items.map(({ sub, verdict }) => (
              <View key={sub.id} style={{ gap: 8 }}>
                <Spring onPress={() => router.push(`/subscription/${sub.id}`)}>
                  <Text style={{ fontFamily: FONT.text700, fontSize: 14, color: colors.text, paddingHorizontal: 4 }}>{sub.name}</Text>
                </Spring>
                <VerdictCard verdict={verdict} sub={sub} onLever={(l) => onLever(sub.id, l)} />
              </View>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
```

- [ ] **Step 2: Add the chip to `app/(tabs)/index.tsx`**

This file already destructures `const { subscriptions, ... } = useSubscriptions();` and `const { colors, ..., currency, ... } = useSettings();`, and already imports `useMemo`. It does **not** currently import `useRouter` — add it:

```tsx
import { useRouter } from 'expo-router';
// ...inside HomeScreen, near the other hook calls:
const router = useRouter();
```

Then compute the advisor count from the existing `subscriptions` array and `currency`:

```tsx
import { getVerdict } from '@/lib/advisor';
// ...inside the component:
const adviceCount = useMemo(
  () => subscriptions.filter((s) => getVerdict(s, subscriptions, currency).call !== 'keep').length,
  [subscriptions, currency]
);
```

Render the chip just above the section title (only when `adviceCount > 0`):

```tsx
{adviceCount > 0 ? (
  <Spring onPress={() => router.push('/recommendations')}>
    <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 30, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent + '40', marginBottom: 12 }}>
      <Ionicons name="sparkles-outline" size={15} color={colors.accent} />
      <Text style={{ fontFamily: FONT.text700, fontSize: 12.5, color: colors.accent }}>
        {t('advisor.chip')} · {adviceCount}
      </Text>
    </View>
  </Spring>
) : null}
```

Confirm `Ionicons`, `Spring`, and `FONT` are imported in this file (the home screen already uses all three) and add any that are missing.

- [ ] **Step 3: Typecheck and run the full test suite**

Run: `npx tsc --noEmit && npm test`
Expected: no type errors; all advisor + notifications tests pass.

- [ ] **Step 4: Manual verification**

Run: `npm run start`. On the home screen, confirm the "Рекомендації · N" chip appears when at least one subscription is review/cancel, is hidden when none are, and opens the list (cancel cards before review cards). Tapping a card's name opens that subscription.

- [ ] **Step 5: Commit**

```bash
git add app/recommendations.tsx "app/(tabs)/index.tsx"
git commit -m "feat: recommendations list + home entry chip

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Notes for the implementer

- **Honesty is the product.** If you find yourself about to display a number that isn't computed from this user's data (a competitor price, a generic "save 20–40%"), stop — that violates the Global Constraints and the spec's section 2.
- **`useMoney` signature:** detail screen calls `money(amount, decimals?, symbol?)`. Match that. If the hook's wrapper differs, adjust the `VerdictCard` calls rather than changing the hook.
- **Subscriptions list property:** the hook returns the array as `subscriptions` (confirmed in `hooks/use-subscriptions.tsx`); the home screen uses the base currency as `currency` while the detail screen aliases it to `base`. Use these exact names.
- **No FX in unit tests:** `fxTrend` needs accrued rate history that doesn't exist in tests, so the FX note is covered only by the "does not fire/flip" test. That's intentional.
