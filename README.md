<div align="center">

<img src="public/headquarter-logo-rounded.png" alt="Headquarter" width="128" height="128" />

# Headquarter

### One app. Every Muse account. Zero tab chaos.

A free, local-first multi-account client for **Muse** on **Windows** and **Android** —
no browser tab clutter, no ads, no extra sign-up.

<sub>Free & open source · Built with <strong>Tauri 2</strong>, <strong>Rust</strong>, and <strong>React</strong></sub>

</div>

---

## ✨ Features

- **∞ Unlimited Multi-AI Hub** — run accounts across Muse, ChatGPT, Gemini, Claude, DeepSeek, Grok, Manus & Perplexity in one workspace.
- **🗂️ Isolated Containers** — every account gets its own isolated session storage with category tags.
- **📡 Broadcast & Compare** — send one prompt across multiple AI accounts and compare answers side by side.
- **🔒 Privacy PIN Lock** — protect logged-in AI sessions with a local PIN lock and encrypted local backups.
- **🌐 Per-Account Proxies** — assign dedicated HTTP/HTTPS/SOCKS5 proxies per account.
- **🏢 Headquarter Office** — in-app virtual office: live team scene with manager/CEO rooms, agent status, instructions/reports logs and per-employee notes (desktop top bar / mobile bottom nav → Office).
- **📱 Desktop + Android** — native Windows installer and Android APK, with encrypted LAN/WebDAV/self-hosted sync.

## 🔧 Server configuration

Sync, relay, telemetry, diagnostics, and update checks only contact a server
**you** configure at build time. With nothing configured, they contact no
server at all:

| Build-time env var | Purpose |
| :--- | :--- |
| `APP_SERVER_URL` | Your sync/telemetry/diagnostics server base URL |
| `APP_RELAY_URL` | Your encrypted relay (Cloudflare Worker) URL |
| `APP_UPDATE_MANIFEST_URL` | Your update manifest (`latest.json`) URL |
| `APP_UPDATE_GITHUB_API_URL` | Your releases API URL (optional) |
| `APP_RELEASES_PAGE_URL` | Your releases page URL (optional) |
| `APP_PRO_PUBLIC_KEY_B64` | Public key for signed site-adapter configs (optional) |
| `APP_COMMUNITY_QR_URL` | Your community QR config JSON URL (runtime, optional) |

Telemetry, when a server is configured and telemetry is enabled in settings,
sends only anonymous feature-usage counts (no account, session, or token data).

Donations are **disabled** by default (`DONATION_ENABLED` / `DONATION_RECIPIENT`
in `src/main.ts`).

## ⬇️ Download

TODO: add links to your own releases here.

## 🛠️ Building from Source

**Frontend (Node.js 22+)**

```bash
npm ci
npm run build
```

**Windows Desktop App (Rust + MSVC Build Tools + WebView2)**

```bash
npm ci
node scripts/fetch-sing-box.mjs --targets x86_64-pc-windows-msvc
npm run tauri -- build --target x86_64-pc-windows-msvc --bundles nsis --config src-tauri/tauri.desktop.conf.json
```

**Android APK (JDK 17 + Android SDK/NDK + Rust `aarch64-linux-android`)**

```bash
npm ci
npm run tauri -- android init --ci --skip-targets-install
npm run tauri -- android build --apk --target aarch64
```

**iOS IPA (macOS + Xcode + `xcodegen`)**

```bash
npm ci
./scripts/build-ios-ipa.sh
```

## 🙏 Credit & License

Headquarter is based on the Apache-2.0 licensed
[ldjx7/multi-agent-account-manager](https://github.com/ldjx7/multi-agent-account-manager)
by **ldjx7**. All original copyright and license notices are preserved — see
[LICENSE](LICENSE) for full details.

<sub>Headquarter is an independent open-source project and is not affiliated with or endorsed by Meta.</sub>
