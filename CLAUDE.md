# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

DMoney is a Vietnamese personal-finance ledger built with Vue 3, Vite, and Supabase. It is also configured as an installable PWA. The UI is Vietnamese; source files use UTF-8.

## Commands

- `npm install` — install dependencies.
- `npm run dev` — start Vite at `http://localhost:3000`. `strictPort` is enabled, so the server exits instead of selecting another port; this URL must match the Supabase Magic Link redirect configuration.
- `npm run build` — create/validate the production bundle (includes Vue SFC compilation and PWA generation).
- `npm run preview` — serve the built bundle locally.
- `npm run build:android` — build into `dist-android/` and sync it into the Capacitor project in `android/` (needs Node 24+). See `README.md` for the APK build.
- `npm test` — run tests with Node's built-in test runner (`node --test`). No lint script is defined. Tests can be run individually with `node --test <test-file>`.

## Architecture

`src/main.js` only imports `@app-entry`, an alias set in `vite.config.js`: `src/web-entry.js` (mounts the web `src/App.vue` with `styles/tokens.css` and `styles/web.css`) or, in `android` mode, `src/mobile/main.js` (the separate Android UI: `MobileApp.vue`, `screens/`, `components/`, `mobile.css`). Business state and mutation handlers live in composables under `src/core/` (session, ledger data, entries, tags, debts, events, history, monthly report, preferences, notifications) so the web and Android UIs can share them. Changes to a composable affect both UIs. `App.vue` wires them together and keeps only web UI state (active view, modals, today pagination); it composes focused page and modal components under `src/components/`.

Composables read and write through `src/core/repository.js`, which forwards to `src/supabase.js` (web), `src/core/localBackend.js` (Android local-only mode) or `src/core/syncBackend.js` (Android sync mode: server snapshot plus an outbox replayed on top, sent by `src/core/syncRemote.js`). Both Android backends store data in IndexedDB through `src/mobile/local.js`. A new data write must be added to `src/supabase.js`, `src/core/dataApi.js` and the senders in `syncRemote.js` (idempotent; the `_v2` RPCs use `applied_ops`), and `src/utils/localLedger.js` mirrors the SQL constraints and debt RPCs, so change it together with `supabase_schema.sql`.

`src/supabase.js` creates the Supabase client and wraps authentication, table CRUD, and debt RPC calls. The root loads entries, tags, debt data, and events after a session is available. Event entries are also loaded per event. Debt mutations use database RPCs so their related ledger/debt updates remain coordinated.

Pure calculation and formatting logic is separated into `src/utils/`: `ledger.js` calculates chronological running balances and searches entries; `date.js` handles timezone-aware date keys and periods; `money.js` parses and formats amounts; `report.js` builds monthly summaries. For grouping or filtering by day, week or month use `preferences.utcDateKey` (the ledger day: selected time zone shifted by the configurable reset hour, default 00:00); use `calendarDateKey` to show when something actually happened. The balance calculation must use the complete transaction history, not a filtered or paginated view. Amounts below zero represent expenses and positive amounts represent income. Adjustment and transfer entries affect balances but are excluded from daily reporting; debt-linked ledger rows have special reporting handling in `App.vue`.

`supabase_schema.sql` is the database schema and rerunnable migration source, including row-level security, user ownership, ledger/event/tag/debt tables, and debt RPC functions. Coordinate schema changes with `src/supabase.js` and the UI; do not treat the SQL file as documentation only. `vite.config.js` configures Vue, the fixed local port, and PWA manifest/auto-update behavior.

## Supabase setup and data conventions

The app expects `.env` values `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; `VITE_APP_ENV=local` enables anonymous sign-in for local testing, which must also be enabled in Supabase Auth. Production uses the Magic Link login flow. See `README.md` for Supabase setup, redirect URLs, deployment, and existing-data migration notes. Never replace per-user RLS with public access without an explicit request.

The ledger table is `entries`; money is represented as signed amounts, and `entry_type` distinguishes ordinary transactions, adjustments, and transfers. A transfer is represented by paired entries linked with a `transfer_id`. Account types are `cash`, `bank`, and `wallet`. Debt accounts, debt entries, and monthly plans are maintained through SQL RPCs; preserve their coordinated money/debt accounting when changing that flow.

## Existing repository guidance

`AGENTS.md` contains the detailed Vietnamese UI behavior, styling, encoding, migration, commit, and push/PR requirements. Follow it alongside this file. In particular, follow the design tokens in `src/styles/tokens.css` (never px font sizes, so the three text sizes keep working; target style is in `docs/ui-upgrade-plan.md`), avoid unrelated restructuring or generated-file changes, and run `npm run build` after source changes. `README.md` documents Supabase setup and deployment. No Cursor or Copilot instruction files were found.
