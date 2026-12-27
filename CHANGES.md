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
  (`public/headquarter-logo.png`, `docs/screenshots/headquarter-*.png`, ...).
- App identifier is now the placeholder `com.example.headquarter` — set
  your own before publishing (changing it changes the app data directory /
  store identity).
- Internal identifiers renamed consistently, including sing-box FFI symbols
  (`HeadquarterSingBoxStart/Stop`, `libheadquarter_sing_box`) across the
  Go and Rust sides, and bridge globals (`headquarterBridge`, ...).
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

## v2: Office restyle — forest glasshouse (reference video style)

The in-app Office scene was restyled to match the OpenHQ virtual-office
reference video. Static CSS/DOM edits only (`src/office.ts`,
`src/office.css`); no code was run or built.

- **Forest glasshouse:** floor-to-ceiling glass walls with thin black
  mullions and a daylight sheen, dense layered green trees/foliage as the
  backdrop on every side, indoor potted plants, bright even daylight.
- **Dollhouse 3D feel:** CSS perspective floor plane (light wood planks),
  depth-scaled desks with soft shadows, glass-partition CEO/manager rooms,
  central meeting table, lobby/reception desk, long light-oak bench desks
  (`#D9B98F`–`#E8D3AC`) with black ergonomic chairs and black monitors
  showing dark code screens (animated while an agent is working).
- **Characters:** CEO **Masum is a human figure** (hair, face, suit);
  **all workers are white humanoid robots** (visor eyes, antenna with
  accent-coloured light, chest core, articulated arms) with per-agent
  accent colours. Robots sway idle, type with moving arms while working,
  shake while blocked, and dim/grey while offline. Small white speech
  bubbles with tails above heads show each agent's current task, with
  floating navy name/role nameplates and status dots.
- **Dark navy UI chrome** over the bright scene (`#0A1929`–`#10233A`
  translucent panels, white text, blue `#2F7CF6` / green accents): header
  counters, agent roster cards, notes panel, and the right-hand
  chat/activity feed (circular avatars, name, role, time, message) for the
  separate instructions/reports logs. A blue pill **Create agent** button
  sits at the lower-left of the scene and actually adds a new robot agent
  to the store (selected, logged as a join report, editable like the rest).
- **Functionality unchanged:** agent model (`id`, `name`, `role`,
  `avatar`, `color`, `desk {x, y}`, six statuses, `currentTask`,
  `lastReport`, `lastActiveAt`), full roster, manager/CEO rooms, live
  counters computed from data, chronological instructions/reports logs,
  dynamic local store with editing, click-employee notes
  (plan/tasks/done/pending/running), Bangla+English labels, synchronous
  reliable load. Rename, configurable/empty endpoints, disabled donation
  and `LICENSE` attribution are untouched.
- Caveat unchanged: not build-tested — verify the Office view on desktop
  and mobile layouts before release. Reduced-motion preferences disable
  the scene animations.
# Headquarter release hot-update migration\n+\n+Frontend hot-update assets are published in the separate `headquarter-hot-update` prerelease instead of the main installers release. Apps continue to use the existing update check; hot-update checks now read `latest.json` from that prerelease. Main releases contain only installer/APK assets plus `latest.json`.\n*** End Patch
