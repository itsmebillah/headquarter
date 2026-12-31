<div align="center">

<img src="assets/headquarter-logo.png" alt="Headquarter by B-Tech" width="320" />

# Headquarter by B-Tech

### Manage Muse, ChatGPT, Gemini, Claude and more AI accounts in one app.

[![Latest release](https://img.shields.io/github/v/release/itsmebillah/headquarter)](https://github.com/itsmebillah/headquarter/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/itsmebillah/headquarter/total)](https://github.com/itsmebillah/headquarter/releases)
[![License](https://img.shields.io/github/license/itsmebillah/headquarter)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/itsmebillah/headquarter?style=social)](https://github.com/itsmebillah/headquarter/stargazers)
![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20Android-blue)
![Built with Tauri](https://img.shields.io/badge/built%20with-Tauri%202%20%2B%20Rust-orange)

**One app for all your AI accounts — group chat, a manager AI, PC control, and sync across devices, with no browser-tab chaos.**

[**⬇️ Download the latest release**](https://github.com/itsmebillah/headquarter/releases/latest) · [All releases](https://github.com/itsmebillah/headquarter/releases) · [Report an issue](https://github.com/itsmebillah/headquarter/issues)

<sub>Free & open source · Built with <strong>Tauri 2</strong>, <strong>Rust</strong>, and <strong>React</strong> · Made in Bangladesh 🇧🇩</sub>

</div>

---

## ✨ Features

- **∞ Unlimited Multi-AI Hub** — run accounts across Muse, ChatGPT, Gemini, Claude, DeepSeek, Grok, Manus & Perplexity in one workspace.
- **💬 Group Chat** — bring multiple AI accounts together in one conversation.
- **🧭 Manager AI** — let a manager AI help coordinate your other AI accounts and tasks.
- **🖥️ PC Control** — control your PC from the app as part of your AI workflow.
- **🔄 Sync Across Devices** — keep your setup in sync between desktop and Android with encrypted LAN/WebDAV/self-hosted sync.
- **🗂️ Isolated Containers** — every account gets its own isolated session storage with category tags.
- **📡 Broadcast & Compare** — send one prompt across multiple AI accounts and compare answers side by side.
- **🔒 Privacy PIN Lock** — protect logged-in AI sessions with a local PIN lock and encrypted local backups.
- **🌐 Per-Account Proxies** — assign dedicated HTTP/HTTPS/SOCKS5 proxies per account.
- **📱 Desktop + Android** — native Windows installer and Android APK.

## 📸 Screenshots

| Headquarter | Group Chat (Desktop) | Muse Accounts (Android) |
| :---: | :---: | :---: |
| ![Headquarter main screen](docs/screenshots/headquarter-main.png) | ![Desktop group chat](docs/screenshots/desktop-group-chat.png) | ![Android Muse accounts](docs/screenshots/android-muse-accounts.png) |

More screenshots are in [`docs/screenshots`](docs/screenshots).

## ⬇️ Install / Download

Download the latest Windows installer or Android APK from the [**Releases page**](https://github.com/itsmebillah/headquarter/releases/latest).

1. Open the latest release.
2. Download the installer for Windows, or the APK for Android.
3. Install it, sign in to your AI accounts, and start chatting.

## 🚀 How it works

1. **Add your accounts** — sign in to Muse, ChatGPT, Gemini, Claude, and other supported AI services inside Headquarter; each account stays in its own isolated container.
2. **Chat your way** — use accounts one by one, broadcast one prompt to many and compare answers, or bring them together in a group chat coordinated by the manager AI.
3. **Stay in sync** — optionally sync your setup across your Windows PC and Android phone with encrypted LAN, WebDAV, or self-hosted sync.

## 🔐 Privacy — your data stays yours

Headquarter is local-first: your accounts, sessions, and data stay on your devices. Sync, relay, telemetry, diagnostics, and update checks only contact a server **you** configure (see [Server configuration](#-server-configuration) below); with nothing configured, they contact no server at all. There are no ads and no extra sign-up.

## 🌍 English / বাংলা

**English:** Headquarter by B-Tech lets you manage Muse, ChatGPT, Gemini, Claude, and more AI accounts in one app — with group chat, a manager AI, PC control, and sync across devices.

**বাংলা:** B-Tech-এর Headquarter দিয়ে Muse, ChatGPT, Gemini, Claude সহ আরও অনেক AI অ্যাকাউন্ট একটিমাত্র অ্যাপেই পরিচালনা করুন — গ্রুপ চ্যাট, ম্যানেজার AI, পিসি কন্ট্রোল এবং সব ডিভাইসে সিঙ্কসহ।

---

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

Get the latest Windows and Android builds from the
[Releases page](https://github.com/itsmebillah/headquarter/releases/latest).

## 🛠️ Build from source

```bash
npm install
npm run tauri dev      # desktop dev
npm run tauri build    # desktop release build
```

Android builds use the Tauri Android toolchain (`npm run tauri android build`).

## 🙏 Credit

Headquarter is a fork of
[Claude-Session-Manager](https://github.com/Denialzz/claude-session-manager)
by Denialzz. Thank you to the original author and contributors.
