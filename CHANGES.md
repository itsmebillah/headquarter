# Changes — Headquarter (renamed from AccountHub) + Office feature

Base: the previously cleaned AccountHub source (itself cleaned from
`museprime.zip`, GitHub archive of shihabx01/museprime, commit
518bb3bfa166a51929b1b9c632f82df1059a9aff). Static edits only — no code was
run, installed, built, or tested. **Build-verify before release.**

All existing features are kept (sync, telemetry, proxy, auto-approve,
multi-account sessions, same colors/system). Server endpoints stay
configurable/empty (`APP_SERVER_URL`, `APP_RELAY_URL`, update URLs, etc.),
donations stay disabled (`DONATION_ENABLED = false`), and telemetry stays
anonymous-only (no account/session/token data). `LICENSE` and copyright
attribution are preserved exactly.

## Rename: AccountHub → Headquarter

- User-visible name, Tauri `productName`, package name (`headquarter`),
  Cargo package/lib (`headquarter` / `headquarter_lib`), sync-server crate
  and Docker image (`headquarter-sync-server`,
  `ghcr.io/YOUR_ORG/headquarter-sync-server`), website, browser extension,
  fastlane metadata, CI/release workflow, docs and asset file names
  (`public/headquarter-logo.png`, `docs/screenshots/headquarter-*.png`, …).
- App identifier is now the placeholder `com.example.headquarter` — set
  your own before publishing (changing it changes the app data directory /
  store identity).
- Internal identifiers renamed consistently, including sing-box FFI symbols
  (`HeadquarterSingBoxStart/Stop`, `libheadquarter_sing_box`) across the
  Go and Rust sides, and bridge globals (`headquarterBridge`, …).
- Storage keys renamed `accounthub_* → headquarter_*` (account tags,
  broadcast history, privacy PIN hash). **Migration note:** existing
  installs will not see values stored under the old keys (PIN/tags/history
  start fresh); no automatic migration is included.
- No `AccountHub`/`accounthub` branding remains in the source tree outside
  this history note (verified by grep).

## New feature: in-app Office (`src/office.ts`, `src/office.css`)

Reach it from the **🏢 Office** chip in the desktop top bar, or the
**Office** item in the mobile bottom navigation.

- Visual office scene in OpenHQ/HQ virtual-office style: animated office
  floor with windows, lobby/reception, a manager room for **Bro**, a CEO
  room for **Masum**, agents at desks with speech bubbles showing their
  current task, status dots and typing animation for working agents.
- Agent data model (`OfficeAgent`): `id`, `name`, `role`, `avatar`,
  `color`, `desk {x, y}`, `status`
  (`idle | working | waiting | blocked | done | offline`), `currentTask`,
  `lastReport`, `lastActiveAt`, plus `room`, `plan` and `tasks`.
- Seeded roster (no placeholders): Masum (CEO room), Bro (boss, personal;
  manager room), Coder (code), Aranya (Boi Aranya), Office Assistant
  (office, lobby), Md. Billah and PT Consumer (role `TBD`, editable in UI).
- Header live counters (total + per-status) are computed from the agent
  data on every render; the scene renders synchronously from local state,
  so there is no async load path that can blank the office or zero the
  counters.
- Separate **instructions log** and **reports log** in a side feed, each
  chronological with time and agent; entries can be added from the UI.
- Dynamic/live from a single store: changing an agent's status, role,
  current task or plan, toggling/adding tasks, or adding a log entry
  updates the scene, counters, roster, feed and notes together and
  persists to localStorage under `headquarter_office_v1`. No simulated
  activity lines are used as a source of truth.
- Clicking an employee (desk or roster card) opens their notes panel:
  plan, ongoing / pending / done tasks, last report, last active time,
  with in-place editing.
- Bengali-friendly labels (Bangla + English mix) throughout the Office UI.

## Caveats

- Not build-tested (static edits only): verify Tauri desktop/Android/iOS
  builds, the Office view on both layouts, and sync against your own
  server before release.
- Logo/icon artwork and screenshots are still the original artwork under
  new file names — replace before publishing.
- Identifier `com.example.headquarter` and Docker org `YOUR_ORG` are
  placeholders.
- Internal protocol/storage identifiers from upstream (e.g. Android/iOS
  plugin package `com.ldjx.accountmanager`, `MAAM_SYNC`/`maam_*` keys)
  were intentionally left unchanged for compatibility; they send no data.
