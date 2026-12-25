# Changes — cleaned source

Base: `museprime.zip` as received (GitHub archive of shihabx01/museprime,
commit 518bb3bfa166a51929b1b9c632f82df1059a9aff). Static edits only — no code
was run, installed, or built. **Build-verify before release.**

All features are kept (sync, telemetry, proxy, auto-approve, multi-account
sessions, same colors/system). Nothing was removed feature-wise.

## Placeholder name

- Product renamed **MusePrime / 叠号 (diehao) → AccountHub** (placeholder;
  rename to your own name). This includes user-visible strings, Tauri
  `productName`, Cargo/package names (`accounthub`, `accounthub_lib`),
  sync-server crate/image names, sing-box FFI symbols
  (`AccountHubSingBoxStart/Stop`, `libaccounthub_sing_box`), logo/screenshot
  file names, website, fastlane, browser extension, and CI artifact names.
- App identifier changed to `com.example.accounthub` — **set your own**
  before publishing (changing it changes the app data directory / store
  identity). Internal storage keys were renamed `museprime_* → accounthub_*`,
  so existing installs will not see old PIN/tags/broadcast history.

## Server addresses — configurable, empty by default

No original-author server is contacted. Endpoints are build-time env vars,
empty unless you set them (see README "Server configuration"):

- `APP_SERVER_URL` (was `DIEHAO_SERVER_URL`) — sync / telemetry / diagnostics /
  server-side release & thanks endpoints.
- `APP_RELAY_URL` (was `MAAM_RELAY_URL`) — encrypted relay.
- `APP_PRO_PUBLIC_KEY_B64` (was `DIEHAO_PRO_PUBLIC_KEY_B64`).
- `APP_COMMUNITY_QR_URL` (was `MAAM_COMMUNITY_QR_URL`, runtime env).
- `src-tauri/build.rs` env-key list updated to match.

Removed original custom domains: `sync.ldjx7.qzz.io`
(`relay-worker/wrangler.toml`) and `diehao.ldjx7.qzz.io`
(`website/wrangler.jsonc`) — routes are now commented placeholders.
Sync-server Docker image changed to
`ghcr.io/YOUR_ORG/accounthub-sync-server:latest` (build/publish your own, or
use the included `sync-server/` source). WebDAV example host changed to
`dav.example.com`.

## Auto-updater

- Hardcoded update URLs to the original GitHub repo removed from
  `src-tauri/src/updater.rs`. Now configurable via `APP_UPDATE_MANIFEST_URL`,
  `APP_UPDATE_GITHUB_API_URL`, `APP_RELEASES_PAGE_URL` (empty by default).
  With no update server configured, update checks return
  "Update server not configured" and contact nothing.

## Donation — disabled

- Binance Pay QR image deleted (`public/sponsor-binance.png`), sponsor modal
  no longer shows QR, author name, or GitHub/Facebook links; it states
  donations are disabled.
- `DONATION_ENABLED = false` / `DONATION_RECIPIENT = ""` constants added in
  `src/main.ts` — set your own recipient to enable.
- `thanks.json` footer tip (Binance) cleared. README sponsor section removed.

## Telemetry — exists, token stripped

- Contrary to the original README's "zero telemetry" claim, the code **does**
  contain telemetry (`src-tauri/src/observability.rs`): anonymous
  feature-usage counts + persistent install ID + platform/locale/app version,
  sent to `APP_SERVER_URL` `/v1/telemetry/batch` when configured and enabled
  in settings (default enabled in settings, but with no server configured
  nothing is sent).
- **Removed:** the telemetry request no longer sends the account access token
  as a bearer header (it previously did when logged in to the official
  server). Payload is now anonymous usage events only.
- README telemetry claim corrected.

## Author name / mail / contact links removed

- Author name, GitHub/Facebook/X/Telegram links, F-Droid/Obtainium/download
  badges and release links, contributor table, and security-advisory link
  removed or replaced with TODO placeholders (README rewritten,
  `SECURITY.md`, `website/`, sponsor modal). Website release repo is now an
  empty `REPO` placeholder in `website/app.js`; download links point to `#`.
- Test-fixture emails containing the original author's handle replaced with
  `user@example.com` / `exampleuser`.

## Preserved (license)

- `LICENSE` untouched, including `Copyright 2026 ldjx7`. README credit to the
  upstream Apache-2.0 project kept. No copyright notices removed.

## Remaining internal identifiers (intentional, not endpoints)

- Android/iOS plugin package `com.ldjx.accountmanager` and data-dir fallback
  `com.ldjx.accountmanager` — renaming these is a larger refactor (Kotlin/
  Swift/Rust registration must move together); they send no data anywhere.
- Sync bundle magic `MAAM_SYNC`, `maam-sync.maam` filename, `maam_*` storage
  keys — protocol/storage compatibility identifiers.
- Provider service domains (Muse, ChatGPT, Gemini, Cue, Hark, etc.),
  dependency/lockfile URLs, Google Fonts on the website, and the build-time
  sing-box download from its upstream (SagerNet) in
  `scripts/fetch-sing-box.mjs` — third-party services the app integrates
  with, not the original authors.
- Logo/icon artwork is the original artwork under new file names — replace
  with your own branding assets before publishing. Screenshots still show
  the original UI/branding.

## Not done / verify before release

- Not built or tested (static clean only). Verify: Tauri build, Android/iOS
  plugin registration, sing-box FFI names, updater flow with your env vars,
  sync against your own server (event scope renamed to
  `accounthub-self-hosted-v1` on both client and server — redeploy server
  together), and donation modal.
- No secrets/keys were found in the archive; none were included.

## Files changed (87) plus renamed/deleted assets

Renamed: `public/museprime-{banner.jpg,logo.png,logo-rounded.png}` →
`public/accounthub-*`; `docs/screenshots/museprime-*.png` →
`docs/screenshots/accounthub-*.png`. Deleted: `public/sponsor-binance.png`.
Added: `CHANGES.md` (this file).

- .github/ISSUE_TEMPLATE/bug_report.yml
- .github/ISSUE_TEMPLATE/feature_request.yml
- .github/workflows/release.yml
- CONTRIBUTING.md
- README.md
- SECURITY.md
- browser-extension/_locales/en/messages.json
- browser-extension/_locales/zh_CN/messages.json
- browser-extension/background.js
- browser-extension/cdp_engine.js
- browser-extension/content_bridge.js
- browser-extension/sidepanel.html
- browser-extension/sidepanel.js
- browser-extension/takeover_overlay.js
- fastlane/metadata/android/en-US/full_description.txt
- fastlane/metadata/android/en-US/title.txt
- index.html
- package-lock.json
- package.json
- relay-worker/wrangler.toml
- scripts/build-ios-ipa.sh
- scripts/sync-android-resources.mjs
- src/i18n.ts
- src/locales/en.ts
- src/main.ts
- src/prime_hub.css
- src/prime_hub.ts
- src-tauri/Cargo.toml
- src-tauri/build.rs
- src-tauri/mobile-sing-box/build.sh
- src-tauri/mobile-sing-box/go.mod
- src-tauri/mobile-sing-box/main.go
- src-tauri/nsis/installer.nsi
- src-tauri/plugins/account-session/android/src/main/java/com/ldjx/accountmanager/AccountSessionPlugin.kt
- src-tauri/plugins/account-session/android/src/main/java/com/ldjx/accountmanager/AccountWebActivity.kt
- src-tauri/plugins/account-session/android/src/main/java/com/ldjx/accountmanager/AndroidDownloads.kt
- src-tauri/plugins/account-session/android/src/main/res/xml/maam_download_paths.xml
- src-tauri/plugins/account-session/ios/Sources/AccountSessionPlugin.swift
- src-tauri/plugins/account-session/ios/Sources/AccountWebViewController.swift
- src-tauri/plugins/account-session/ios/Sources/QrScannerViewController.swift
- src-tauri/src/browser_bridge.rs
- src-tauri/src/desktop_tools.rs
- src-tauri/src/doc_extract.rs
- src-tauri/src/group_orchestrator.rs
- src-tauri/src/group_transport.rs
- src-tauri/src/im_channel.rs
- src-tauri/src/lib.rs
- src-tauri/src/main.rs
- src-tauri/src/mcp_bridge.rs
- src-tauri/src/observability.rs
- src-tauri/src/platform.rs
- src-tauri/src/protocol_gemini.rs
- src-tauri/src/protocol_muse.rs
- src-tauri/src/providers.rs
- src-tauri/src/self_hosted_sync.rs
- src-tauri/src/session_manager/auth_providers.rs
- src-tauri/src/session_manager/bridges_im.rs
- src-tauri/src/session_manager/cloud_sync.rs
- src-tauri/src/session_manager/direct_chat.rs
- src-tauri/src/session_manager/group_execution.rs
- src-tauri/src/session_manager/mod.rs
- src-tauri/src/session_manager/notes_desktop_tools.rs
- src-tauri/src/session_manager/webview_lifecycle.rs
- src-tauri/src/singbox_mobile.rs
- src-tauri/src/site_adapters.rs
- src-tauri/src/storage/database.rs
- src-tauri/src/sync_bundle.rs
- src-tauri/src/updater.rs
- src-tauri/tauri.conf.json
- sync-server/Cargo.lock
- sync-server/Cargo.toml
- sync-server/Dockerfile
- sync-server/README.md
- sync-server/docker-compose.yml
- sync-server/src/lib.rs
- sync-server/src/main.rs
- sync-server/tests/integration_test.rs
- sync-server-cf/package.json
- sync-server-cf/src/index.js
- sync-server-cf/tests/sync-hub.test.mjs
- sync-server-cf/wrangler.toml
- thanks.json
- website/app.js
- website/guide.html
- website/guide.js
- website/index.html
- website/wrangler.jsonc
