# Cancly

A subscription tracker that keeps all your recurring payments in one place — see what you spend, get reminded before each charge, and find what to cancel. Fully on-device: your data never leaves the phone, no account, no backend.

Built with Expo + React Native + TypeScript. **Android first** — iOS is planned for a later release.

## Features

**Track**
- Add subscriptions with a built-in catalog of 180+ services (logos, colours, suggested prices) — including Ukrainian ones (Megogo, Sweet.tv, Kyivstar TV, OLL.TV, Setanta…).
- Monthly / yearly spend at a glance, "due soon" strip, next-charge dates.
- Weekly / monthly / yearly billing cycles, free-trial flag, split-with-others, price history.

**Multi-currency**
- ₴ UAH, $ USD, € EUR with live exchange rates from the official **National Bank of Ukraine** API (cached, offline-friendly, manual refresh).
- Everything converts to your base currency automatically.

**Insights**
- Smart cards: trials ending, price hikes, unused subs, category-heavy spend, upcoming spikes.
- **FX insight** — flags when a foreign-currency sub costs more *because the exchange rate moved, not the price*.

**Discover**
- **Scan a bank statement** (monobank / Privat24 CSV) — finds recurring charges on-device and suggests them as subscriptions.
- **Cancly Wrapped** — a shareable monthly / yearly summary poster.

**Manage & save**
- Per-service "how to cancel" guides with a direct cancellation link (Ukrainian + global services).
- Savings tracker: cancellations history, milestones, potential savings, trial radar.
- Charge calendar and spend breakdown (donut + forecast + top spend).

**Other**
- Local reminders before charges.
- Light / dark themes, English & Ukrainian.
- Import / export (JSON & CSV) and a printable annual PDF report.

## Tech stack

- **Expo SDK 54** (React Native, new architecture, React Compiler)
- **TypeScript**
- **Expo Router** — file-based navigation
- **i18next / react-i18next** — localization (en, uk)
- **react-native-reanimated** — animations
- **AsyncStorage** — on-device persistence (with schema versioning + validation)

## Getting started

```bash
npm install
npx expo start
```

Then run it on:
- an [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/) or a physical device via [Expo Go](https://expo.dev/go) — the primary target.

The project is Expo, so an [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/) and the web build (`w` in the Expo CLI) also work during development — but Android is what's being shipped first.

## Project structure

```
app/                file-based routes (tabs, form, detail, wrapped, import-statement…)
components/cancly/   UI building blocks (cards, charts, grids, settings panel…)
hooks/               app state (subscriptions, settings)
lib/                 domain logic
  brands.ts          service catalog + logo/price/cancel-guide lookup
  rates.ts           NBU exchange rates, history, FX trend
  statement.ts       bank-statement parser + recurring-charge detector
  insights.ts        smart insight engine
  validate.ts        storage/import data validation
  i18n/              translations
```

## Privacy

All data is stored locally on the device. Bank statements are parsed on-device and nothing is uploaded — there is no server and no sign-in.
