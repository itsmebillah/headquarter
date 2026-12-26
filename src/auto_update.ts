// Auto-update: checks GitHub Releases (via the Rust `check_for_updates`
// command) shortly after launch and every 6 hours, then offers a
// one-click download + install. Failures are silent so an offline
// launch never blocks the app.
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

type UpdateCheckResult = {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  downloadUrl: string | null;
  releasePageUrl: string | null;
  sha256: string | null;
  filename: string | null;
  releaseNotes: string;
  pubDate: string | null;
  minSupportedVersion?: string | null;
  minVersionEnforceAtMs?: number | null;
  minVersionNotice?: string | null;
  forceUpdateRequired?: boolean;
  graceUpdateRequired?: boolean;
  hotUpdateAvailable?: boolean;
  hotUpdateVersion?: string | null;
  hotUpdateNotes?: string | null;
  source: string;
  message: string | null;
};

type UpdateProgress = {
  downloaded: number;
  total: number | null;
  percent: number | null;
  stage: string; message: string;
};

const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
const SNOOZE_MS = 24 * 60 * 60 * 1000;
const SNOOZE_KEY = "hq-update-snoozed";

let checking = false;
let bannerShownFor: string | null = null;
let lastCheckAt = 0;

function isTauri(): boolean {
  return "__TAURI_INTERNALS__" in window;
}

function snoozed(version: string): boolean {
  try {
    const raw = localStorage.getItem(SNOOZE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { version?: string; at?: number };
    return parsed.version === version && Date.now() - (parsed.at ?? 0) < SNOOZE_MS;
  } catch {
    return false;
  }
}

function snooze(version: string): void {
  try {
    localStorage.setItem(SNOOZE_KEY, JSON.stringify({ version, at: Date.now() }));
  } catch {
    // Storage may be unavailable; the banner simply shows again next launch.
  }
}

function showBanner(result: UpdateCheckResult): void {
  const bn = localStorage.getItem("maam_language") === "bn";
  const hotOnly = Boolean(
    result.hotUpdateAvailable && !result.hasUpdate && !result.forceUpdateRequired
  );
  const version = hotOnly
    ? `hot-${result.hotUpdateVersion ?? ""}`
    : result.latestVersion;
  if (!version || bannerShownFor === version) return;
  if (!result.forceUpdateRequired && snoozed(version)) return;
  bannerShownFor = version;
  document.getElementById("hq-update-banner")?.remove();

  const banner = document.createElement("div");
  banner.id = "hq-update-banner";
  banner.setAttribute("role", "alert");
  banner.style.cssText =
    "position:fixed;right:16px;bottom:16px;z-index:99999;max-width:min(360px,calc(100vw - 32px));" +
    "background:#111827;color:#f9fafb;border:1px solid #374151;border-radius:14px;" +
    "padding:14px 16px;box-shadow:0 16px 40px rgba(0,0,0,.45);font:14px/1.45 system-ui,sans-serif";

  const title = document.createElement("div");
  title.textContent = result.forceUpdateRequired
    ? bn
      ? "আপডেট জরুরি / Update required"
      : "Update required"
    : hotOnly
      ? bn
        ? `ফ্রন্টএন্ড আপডেট v${result.hotUpdateVersion ?? ""} এসেছে`
        : `Frontend update v${result.hotUpdateVersion ?? ""} is available`
      : `Headquarter ${result.latestVersion} is available`;
  title.style.cssText = "font-weight:700;font-size:15px";

  const body = document.createElement("div");
  body.textContent = result.forceUpdateRequired
    ? result.minVersionNotice?.trim() ||
      (bn
        ? `এই সংস্করণটি পুরনো। চালিয়ে যেতে v${result.minSupportedVersion ?? result.latestVersion} বা নতুন সংস্করণে আপডেট করুন।`
        : `This version is too old. Please update to v${result.minSupportedVersion ?? result.latestVersion} or newer to keep using Headquarter.`)
    : result.graceUpdateRequired && result.minVersionEnforceAtMs
      ? bn
        ? `${new Date(result.minVersionEnforceAtMs).toLocaleString()}-এর আগে v${result.minSupportedVersion ?? ""} বা নতুন সংস্করণে আপডেট করুন।`
        : `Please update to v${result.minSupportedVersion ?? ""} or newer before ${new Date(result.minVersionEnforceAtMs).toLocaleString()}.`
      : hotOnly
        ? (result.hotUpdateNotes?.trim().slice(0, 240) ||
            (bn
              ? "শুধু ইন্টারফেস আপডেট হবে, SHA-256 যাচাই করে।"
              : "Interface-only update, SHA-256 verified."))
        : (bn ? "নতুন কী আছে:\n" : "What's new:\n") +
          (result.releaseNotes.trim().slice(0, 240) ||
            `You are on ${result.currentVersion}. Update now to get the latest fixes.`);
  body.style.cssText = "margin-top:4px;color:#d1d5db;white-space:pre-wrap;word-break:break-word";

  const status = document.createElement("div");
  status.style.cssText = "margin-top:8px;color:#93c5fd;min-height:1.2em";

  const row = document.createElement("div");
  row.style.cssText = "display:flex;gap:8px;margin-top:10px";

  const updateBtn = document.createElement("button");
  updateBtn.type = "button";
  updateBtn.textContent = hotOnly
    ? bn
      ? "ফ্রন্টএন্ড আপডেট করুন"
      : "Apply frontend update"
    : result.downloadUrl
      ? "Update now"
      : "View release";
  updateBtn.style.cssText =
    "flex:1;background:#2563eb;color:#fff;border:0;border-radius:9px;padding:9px 12px;font-weight:600;cursor:pointer";

  const laterBtn = document.createElement("button");
  laterBtn.type = "button";
  laterBtn.textContent = bn ? "পরে" : "Later";
  if (result.forceUpdateRequired) laterBtn.style.display = "none";
  laterBtn.style.cssText =
    "background:transparent;color:#d1d5db;border:1px solid #4b5563;border-radius:9px;padding:9px 12px;cursor:pointer";
  laterBtn.addEventListener("click", () => {
    snooze(version);
    bannerShownFor = null;
    banner.remove();
  });

  updateBtn.addEventListener("click", () => {
    if (hotOnly) {
      void installHot(result, updateBtn, laterBtn, status);
      return;
    }
    if (!result.downloadUrl) {
      if (result.releasePageUrl) window.open(result.releasePageUrl, "_blank", "noopener");
      return;
    }
    void install(result, updateBtn, laterBtn, status);
  });

  row.append(updateBtn, laterBtn);
  banner.append(title, body, status, row);
  document.body.appendChild(banner);
}

async function install(
  result: UpdateCheckResult,
  updateBtn: HTMLButtonElement,
  laterBtn: HTMLButtonElement,
  status: HTMLElement,
): Promise<void> {
  updateBtn.disabled = true;
  laterBtn.disabled = true;
  updateBtn.textContent = "Downloading...";
  status.textContent = "Starting download...";
  const unlisten = await listen<UpdateProgress>("update-progress", (event) => {
    const p = event.payload;
    status.textContent =
      p.percent != null ? `${p.message} — ${Math.round(p.percent)}%` : p.message;
  }).catch(() => null);
  try {
    const outcome = await invoke<{ status: string; message: string }>(
      "download_and_install_update",
      {
        request: {
          version: result.latestVersion,
          downloadUrl: result.downloadUrl,
          sha256: result.sha256,
          filename: result.filename,
        },
      },
    );
    status.textContent = outcome.message;
    updateBtn.textContent = "Installer opened";
  } catch (error) {
    status.textContent = `Update failed: ${String(error)}`;
    updateBtn.disabled = false;
    laterBtn.disabled = false;
    updateBtn.textContent = "Retry update";
  } finally {
    unlisten?.();
  }
}

async function installHot(
  _result: UpdateCheckResult,
  updateBtn: HTMLButtonElement,
  laterBtn: HTMLButtonElement,
  status: HTMLElement,
): Promise<void> {
  const bn = localStorage.getItem("maam_language") === "bn";
  updateBtn.disabled = true;
  laterBtn.disabled = true;
  status.textContent = bn ? "ডাউনলোড ও যাচাই হচ্ছে..." : "Downloading and verifying...";
  try {
    const outcome = await invoke<{ status: string; message: string }>(
      "apply_frontend_hot_update",
    );
    status.textContent = outcome.message;
    if (outcome.status === "hot_applied") {
      window.setTimeout(() => window.location.reload(), 600);
    }
  } catch (error) {
    status.textContent = `${bn ? "আপডেট ব্যর্থ" : "Update failed"}: ${String(error)}`;
    updateBtn.disabled = false;
    laterBtn.disabled = false;
  }
}

export async function checkForUpdates(): Promise<void> {
  if (!isTauri() || checking) return;
  checking = true;
  lastCheckAt = Date.now();
  try {
    const result = await invoke<UpdateCheckResult>("check_for_updates");
    if (
      (result.hasUpdate && result.latestVersion) ||
      result.hotUpdateAvailable ||
      result.forceUpdateRequired ||
      result.graceUpdateRequired
    ) {
      showBanner(result);
    }
  } catch {
    // Offline or endpoint unreachable: stay silent, retry on next interval.
  } finally {
    checking = false;
  }
}

// Side-effect entry point: imported once from main.ts.
if (isTauri()) {
  window.setTimeout(() => void checkForUpdates(), 4000);
  window.setInterval(() => void checkForUpdates(), CHECK_INTERVAL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Date.now() - lastCheckAt > CHECK_INTERVAL_MS) {
      void checkForUpdates();
    }
  });
}
