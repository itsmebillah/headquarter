import { english } from "./locales/en";
import { bangla } from "./locales/bn";

export type AppLanguage = "en" | "bn";

const LANGUAGE_STORAGE_KEY = "maam_language";
const translations: Readonly<Record<string, string>> = english;

function loadLanguage(): AppLanguage { try { const s=localStorage.getItem(LANGUAGE_STORAGE_KEY); if(s==="bn"||s==="en") return s; localStorage.setItem(LANGUAGE_STORAGE_KEY,"en"); } catch {} return "en"; }

let language = loadLanguage();
document.documentElement.lang = language;
document.title = "Headquarter by B-Tech";

export function getLanguage(): AppLanguage {
  return language;
}

export function setLanguage(next: AppLanguage): void { language = next==="bn"?"bn":"en"; document.documentElement.lang=language; document.title="Headquarter by B-Tech"; try{localStorage.setItem(LANGUAGE_STORAGE_KEY,language);}catch{} }

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type MessageValue = string | number | boolean | null | undefined;

function interpolate(message: string, values: MessageValue[]): string {
  if (values.length === 0) return message;
  return message.replace(/\{(\d+)\}/g, (placeholder, index) =>
    Number(index) < values.length ? String(values[Number(index)]) : placeholder
  );
}

export function t(source: string, ...values: MessageValue[]): string {
  const message = language==="bn" ? (bangla[source] ?? translations[source] ?? stripChinese(source)) : (translations[source] ?? stripChinese(source));
  return interpolate(message, values);
}

export function tHtml(source: string, ...values: MessageValue[]): string {
  const raw = language==="bn" ? (bangla[source] ?? translations[source] ?? stripChinese(source)) : (translations[source] ?? stripChinese(source)); const message = escapeHtml(raw);
  return interpolate(message, values);
}

const CJK_RE = /[\u4e00-\u9fff]/;

const BACKEND_EXACT_EN: Readonly<Record<string, string>> = {
  "Limit": "Daily limit",
  "MonthlyLimit": "Monthly limit",
  "WkLimit": "Weekly limit",
  "5Limit": "5h limit",
  "5": "5h",
  "": "Daily",
  "Extra": "Extra",
  "Extra quota": "Extra quota",
  "": "Base quota",
  "": "Free quota",
  "": "Subscribed",
  "": "Complimentary",
  "Free": "Free",
  "": "Sufficient quota",
  "Low quota": "Low quota",
  "Used up": "Quota depleted",
  "": "Full",
  "At limit": "Rate limited",
  "": "Never expires",
  "Sync...": "Syncing quota...",
  "Connected": "Connected",
  "Dot ": "Dot connected",
  "ChatGPT Dot ": "ChatGPT Dot Protocol",
  "ChatGPT ": "ChatGPT Plan",
  "Hark ": "Hark Quota",
  "Xiaodou": "Xiaodou Quota",
  "Reset": "Resetting soon",
  "Credits ": "Credits available",
  "Credits Limit": "Unlimited credits",
  "Normal": "Normal",
  "": "Available",
  "": "Plan",
  "": "Today",
  "Wk": "Weekly",
  "Test": "Cloud connection verified",
  "WebDAV Test": "WebDAV connection verified",
  "": "Encrypted & uploaded to cloud",
  "Pull & merge": "Pulled and merged from cloud",
  "AutoSyncDone": "Auto sync completed",
  "Sign-inAutoSync": "Session update synced to cloud",
  "AutoSyncClose": "Auto sync is off",
  ", Auto": "No cloud backup yet; will create after changes",
  "Cue Signed in, ": "Cue signed in via direct protocol",
  "Hark Google Signed in, OpenAccount...": "Hark Google sign-in succeeded. Opening account...",
  "Sync ChatGPT Dot Status": "Synced ChatGPT Dot status and quota",
  "Sync Hark LightStatus": "Synced Hark status and quota",
  "Sync Muse LightStatus": "Synced Muse status and quota",
  "SyncXiaodouStatus": "Synced Xiaodou status and quota",
  " Cookie UpdateAccount Sign-InRefresh": "Session updated via cookie and page reloaded",
  " Cookie UpdateAccount Sign-In, Account": "Session updated via cookie. Click the account to load",
  " Cookie Account": "Account added via cookie",
  "SaveEnable": "Global relay proxy saved and enabled",
  "Close": "Global relay proxy disabled",
  ": Account, SettingsExport capture": "Packet diagnostics enabled. Trigger an auth click or upload, then export from Settings.",
  "Open Google , DoneAutoBack...": "Google sign-in popup opened. Returns automatically after completion...",
  "BrowserOpen Google ; DoneStatusAutoSync(Sign In, BrowserSign In Muse Account)": "Google sign-in opened in system browser. Sign in to the same Muse account to sync automatically.",
  "Google OAuth  WebView, , Sign In, Account settings'Import Cookie'BrowserSign-in": "Google OAuth blocks embedded WebViews. Sign in with email/phone or import cookies in Account Settings.",
  "BrowserOpen, Sign InAccount settingsImport Cookie": "Opened the site in your browser. Sign in there, then import cookies in Account Settings.",
  "Google OAuth Browser, /Sign In, Account settings'Import Cookie'Sign-in": "Google OAuth requires the system browser. Sign in with email/phone or import cookies in Account Settings.",
  "OpenAI BrowserTimeout(10 ), Sign In": "OpenAI browser sign-in timed out (10 min). Try signing in again.",
  "Account, Retry": "Account local data is still cleaning up. Retry shortly or recreate.",
  "AccountFailed, Manage": "Account ownership check failed; returned to manager.",
  "Account Profile , Manage": "Saved account system profile is missing; stayed on manager.",
  "Account Windows WebView2 , Manage": "Saved Windows WebView2 profile folder is missing; stayed on manager.",
  "Account, Manage": "Last active account no longer exists; returned to manager.",
  "HTTP Failed(401/403), ": "HTTP endpoint auth failed (401/403). Check auth header and token.",
  "HTTP Failed(401/403)": "HTTP endpoint auth failed (401/403)",
  "(404)": "No remote backup file found (404)",
  " HTTP ": "Remote HTTP backup is empty",
  " HTTP Limit": "Remote HTTP backup exceeds size limit",
  "HTTP Sync, ": "HTTP sync endpoint connected; remote encrypted backup found",
  "HTTP Sync(, )": "HTTP sync endpoint reachable (no remote backup yet; click upload to create)",
  "Cloudflare (401/403)": "Cloudflare slot access token mismatch (401/403)",
  "Cloudflare (404)": "No backup in Cloudflare slot (404)",
  "Cloudflare ": "Cloudflare slot content is empty",
  "Cloudflare Limit": "Cloudflare slot payload exceeds size limit",
  "Sync Cloudflare Worker Limit": "Sync bundle exceeds Cloudflare Worker size limit",
  "GitHub Token  gist Limit": "GitHub Token invalid or missing gist scope",
  "GitHub Token ": "GitHub Token invalid or expired",
  "GitHub Failed gist Limit(401/403)": "GitHub auth failed or missing gist scope (401/403)",
  "GitHub Token  Gist(401/403)": "GitHub Token invalid or cannot read Gist (401/403)",
  " GitHub Gist(404)": "GitHub Gist not found (404)",
  " Gist ID(404), Auto Gist": "Gist ID not found (404). Leave blank to auto-create a private Gist on upload.",
  " Gist ID(404), Clear Gist ID Auto Gist": "Gist ID not found (404). Clear Gist ID to auto-create a private Gist.",
  " GitHub Gist ID,  Gist ID": "GitHub Gist ID is not bound yet. Upload from source device first or enter an existing Gist ID.",
  " GitHub Token( gist Limit)": "Enter a valid GitHub Token (with gist scope)",
  " GitHub Token": "Enter a GitHub Token",
  "Cloudflare  8 ": "Cloudflare access token must be at least 8 characters",
  "Cloudflare  1~64 , , ": "Cloudflare slot ID supports 1–64 alphanumeric, _ or - chars only",
  "...": "Connecting to download server...",
  " SHA-256 Failed, Retry": "Installer SHA-256 verification failed. Please retry.",
  "Update SHA-256 Failed, Retry": "Update package SHA-256 verification failed. Please retry.",
  "'Allow', Back": "Enable \"Install unknown apps\" in settings, then return and tap Install again.",
  ", DoneUpdate": "System installer opened. Follow prompts to update.",
  "UpdateIn Progress": "An update task is already in progress",
  " GitHub Release . ": "No GitHub Release has been published yet.",
  "UpdateOpen": "Update downloaded and opened",
  ", Sign outDone...": "Installer launched, exiting to update...",
  " Safari OpenNew IPA , ": "Opened new IPA URL in Safari. Install via your sideloading tool.",
  "Open DMG ,  Applications Done": "Opened DMG image. Drag the app into Applications to update.",
  "Cue Session": "Cue session active",
  "Cue Sign-in": "Cue session invalid",
  "Cue  Agent Session": "No available Cue agent session found",
  "Cue Agent Back": "Cue Agent returned an error",
  "Cue Back": "Cue did not return a valid reply",
  "ChatGPT Dot Auth, Sign In": "ChatGPT Dot auth expired. Please sign in again.",
  "ChatGPT Signed out, Sign in again": "ChatGPT is not signed in. Please authorize again.",
  "ChatGPT , Open WebViewDone": "ChatGPT triggered verification. Switch to web view to complete it.",
  "Hark Session": "Hark session invalid",
  "Hark Signed out": "Hark is not signed in",
  "Hark Sign In": "Hark sign-in expired",
  "Muse SessionSigned out": "Muse is not signed in",
  "Muse Sign In": "Muse sign-in expired",
  "Muse CVM Web": "Muse CVM instance requires web view",
  "Muse VM ,  WebView": "Muse VM not ready; fell back to WebView",
  "XiaodouSign-inExpired, Sign InImport Cookie": "Xiaodou session expired. Sign in again or import cookies.",
  "XiaodouBack": "Xiaodou returned empty text",
  "XiaodouFailed": "Xiaodou stream reply failed",
  " Hark Sign In Cookie": "Missing Hark sign-in cookie",
  "Xiaodou()Sign In Cookie": "Missing Xiaodou (Doubao) sign-in cookie",
  "Proxies(SubscriptionSaveProxies)": "No available nodes in the selected proxy pool (save pool first if using subscription nodes)",
  "Built-in sing-box Test": "Chained sing-box proxy testing is not supported on this platform",
  "AccountManageSync": "Only Account Manager can pull cloud sync",
  "AccountManageSyncConfigure": "Only Account Manager can generate cloud sync config QR",
  "AccountManageSaveSyncConfigure": "Only Account Manager can save cloud sync config",
  "AccountManageTest": "Only Account Manager can test cloud connection",
  "AccountManageConfigureBrowser": "Only Account Manager can configure browser companion",
  "AccountManageOpenBrowser": "Only Account Manager can open browser extension folder",
  "AccountManageAccount": "Only Account Manager can prewarm accounts",
  "AccountManageSwitchLightMode": "Only Account Manager can batch switch lightweight mode",
  "SwitchAccount": "No accounts need switching",
  "AccountManage": "Only Account Manager can read cached media",
  "AccountManageSaveAttachment": "Only Account Manager can save attachments",
  "AccountManageSaveMessagesConfigure": "Only Account Manager can save messaging channel settings",
  "AccountManageDeleteMessages": "Only Account Manager can delete messaging channels",
  "AccountManageMessagesStatus": "Only Account Manager can view messaging channel status",
  "AccountManageScan WeChat QR": "Only Account Manager can start WeChat QR sign-in",
  "AccountManageRound-RobinStatus": "Only Account Manager can poll WeChat QR sign-in",
  "AccountManageSave note": "Only Account Manager can save notes",
  "AccountManageDelete Note": "Only Account Manager can delete notes",
  "AccountManageExportNote": "Only Account Manager can export notes",
  "AccountManageSwitch AI NotesLimit": "Only Account Manager can change AI notebook permissions",
  "AccountManage AI Note": "Only Account Manager can resolve AI note actions",
  "AccountManageUndo AI NoteActions": "Only Account Manager can undo AI note actions",
  "AccountManageGroup chat": "Only Account Manager can resolve group approvals",
  "AccountManageBrowserStatus": "Only Account Manager can view browser companion status",
  "Messages": "External messaging channels are desktop-only",
  "WeChat iLink ": "WeChat iLink channel is desktop-only",
  "Browser": "Browser companion is desktop-only",
  "": "Invalid cache filename",
  "": "Cached media file not found",
  ", Save": "Cached file is too large for inline preview; use Save to open locally",
  "Save to Downloads": "Saving to Downloads is not supported on this platform",
  "": "Cached file was cleared or does not exist",
  "AccountManageRefreshSession": "Only Account Manager can rotate proxy sessions",
  "AccountManageSign InSelf-Hosted Sync": "Only Account Manager can sign in to self-hosted sync",
  "AccountManageDevices": "Only Account Manager can list signed-in devices",
  "AccountManageRevokeSync": "Only Account Manager can revoke sync devices",
  "AccountManageSign outSyncSign In": "Only Account Manager can sign out of self-hosted sync",
  "AccountManageMessages": "Only Account Manager can pull realtime messages",
  "Sign InSyncAccount": "Please sign in or register a self-hosted sync account first",
  "Sync": "Invalid self-hosted sync server URL",
  "Sync, ": "Self-hosted sync connected; remote encrypted snapshot found",
  "Sync(, SendMessages)": "Self-hosted sync reachable (no remote snapshot yet)",
  "Self-Hosted SyncAccount": "Self-hosted sync account connected",
  "SyncSession expired, Sign In": "Self-hosted sync session expired. Please sign in again",
  "Self-Hosted SyncSave(404)": "No snapshot saved on self-hosted sync server (404)",
  "SyncLimit": "Self-hosted sync snapshot exceeds size limit",
  "Signed out of self-hosted sync": "Signed out of self-hosted sync",
  "ConfigureSync": "Self-hosted sync passphrase is not configured",
  "Self-Hosted Sync": "Invalid self-hosted sync server URL",
  "": "Access token contains illegal line breaks",
  "Username 3~64 ": "Username must be 3–64 characters",
  "Username,  . _ - @": "Username supports letters, digits, and . _ - @ only",
  "Sign InPassword 6~256 ": "Password must be 6–256 characters",
  "Password 6~256 ": "Password must be between 6 and 256 characters",
  "Registration failed": "Registration failed",
  "Sign InFailed": "Sign-in failed",
  "SyncSign InFailed": "Failed to parse self-hosted sync login response",
  "SyncSign InStatusExpired, Sign In": "Self-hosted sync session expired. Please sign in again",
  "SyncSession expiredSign out, Sign In": "Self-hosted sync session expired or revoked. Please sign in again",
  "ListFailed": "Failed to fetch device list",
  " ID ": "Invalid target device ID",
  "": "Target device not found",
  "Sign outFailed": "Failed to revoke device",
  "Self-Hosted Sync, Signed out(, Sign InAccount)": "Self-hosted sync reachable, not signed in (registration is open; register or sign in first)",
  "Self-Hosted Sync, Signed out(AccountPasswordSign In)": "Self-hosted sync reachable, not signed in (sign in with an existing account)",
  "TestSyncFailed": "Failed to test self-hosted sync",
  "SyncAccountReady(, AutoSync)": "Self-hosted sync ready (no snapshot yet; uploads automatically after changes)",
  "Update, ": "Cloud snapshot was updated by another device. Pull first before uploading",
  "Update, Retry": "Cloud snapshot was updated by another device. Pull and merge before retrying",
  "Push SnapshotSelf-HostedFailed": "Failed to upload snapshot to self-hosted server",
  "Self-HostedFailed": "Failed to pull snapshot from self-hosted server",
  "Failed": "Failed to push incremental events",
  "SyncAttachment SHA-256 ": "Invalid sync attachment SHA-256",
  "AttachmentFailed": "Failed to upload encrypted attachment",
  "SyncAttachment(Sync)": "Attachment not synced to cloud yet (sync from the original device first)",
  "SyncAttachmentFailed": "Synced attachment hash verification failed",
  "": "Invalid registration invite code",
  "ManageAccount, AutoClose": "Admin account exists; public registration is automatically closed",
  "Username": "Username already exists",
  "UsernamePassword": "Invalid username or password",
  "": "Missing access token",
  "Sign InExpiredSign out": "Access token expired or device revoked",
  "": "Snapshot ciphertext cannot be empty",
  "List": "Event list cannot be empty",
  " 200 ": "Maximum 200 incremental events per batch",
  "Blob ": "Blob content cannot be empty",
  "Blob  64  SHA-256": "Blob ID must be 64 lowercase hex SHA-256 chars",
  "Blob Limit": "Blob exceeds size limit",
  " SHA-256 Path": "Content SHA-256 does not match path",
  " Blob": "Target blob not found",
  "Save Blob Failed": "Failed to save blob",
  " Blob Failed": "Failed to write blob",
  "JSON ": "Invalid JSON format",
  "JSON Failed": "Failed to parse JSON",
  "Path": "Unknown endpoint path",
  "": "Server busy internally",
  "": "Server busy",
  "Muse  ID ": "Invalid Muse approval ID format",
  "WebSession": "New reply received in web session",
  "SyncDone": "Previous reply incomplete during sync",
  "": "Invalid incremental event ciphertext format",
  "": "Unsupported incremental event encryption version",
  " salt ": "Corrupted incremental event salt",
  " nonce ": "Corrupted incremental event nonce",
  "": "Corrupted incremental event ciphertext",
  "": "Invalid incremental event cipher parameter length",
  "Sync passcode": "Passphrase mismatch or corrupted incremental event",
  "Attachment": "Attachment content is empty",
  "Attachment 14MB SyncLimit": "Attachment size exceeds 14MB sync limit",
  "SyncAttachment": "Invalid sync attachment ciphertext format",
  "SyncAttachment salt ": "Corrupted sync attachment salt",
  "SyncAttachment nonce ": "Corrupted sync attachment nonce",
  "Sync passcodeAttachment": "Passphrase mismatch or corrupted attachment ciphertext",
  "Proxies": "Bound proxy pool or selected node is unavailable",
  "Open": "Unable to open folder picker",
  "": "Selecting a download folder is not supported on this platform",
  "Subscription": "Subscription node is missing a local port",
  "": "Unable to resolve downloads directory",
  "AutoSend...": "Waiting for page warm-up before sending...",
  ", RetrySend...": "Waiting for page to become ready, retrying send...",
  "Dot WebMode": "Dot web mode is only supported on desktop",
  " Cue AccountBrowser": "Already waiting for browser authorization for this Cue account",
  "Browser 10 , Sign In": "Browser authorization timed out after 10 minutes, please sign in again",
  "Hark Expired, Back to sign-inRetry": "Hark authorization expired, please return to the sign-in page and retry",
  "Hark Sign InFailed, Sign In": "Hark sign-in callback verification failed, please sign in again",
  "Account Cookie ": "Interrupted while writing account cookies",
  "Account Cookie Timeout": "Timed out while writing account cookies",
  "Account Cookie Failed": "Failed to read account cookies",
  "''''": "Enable at least one of Desktop Popup Notification or Sound Alert",
  "Timeout, Settings": "Subscription fetch timed out. Check your network connection or proxy settings.",
  "Anonymous usage statistics (helps improve common features and stability)": "Anonymous usage statistics (helps improve features & stability)",
  "Only anonymous metrics such as feature counts, version number and platform are reported; no accounts, Cookies, chat history, prompts or proxy addresses are included; unchecking stops statistics immediately.": "Only sends anonymous feature counts, app version, and platform. Never includes accounts, cookies, chats, prompts, or proxy URLs.",
  "Collect and report sanitized logs in one click": "One-click Sanitized Diagnostic Report",
  "When you encounter crashes, disconnections or errors, you can manually collect runtime logs; Cookies, Tokens, keys, emails, phone numbers and local usernames are automatically stripped, and logs are never uploaded automatically.": "Collect runtime logs manually when errors or crashes happen. Automatically redacts cookies, tokens, secrets, emails, phone numbers, and local usernames. Never auto-uploaded.",
  "Add a brief description of the problem (optional, e.g.: macOS crash when switching accounts / TLS error in group chat)": "Brief description (optional, e.g. crash on switch / group TLS error)",
  "Preview sanitized logs": "Preview Logs",
  "Report logs in one click": "Upload Report",
  "Export local logs": "Export Local File",
  "Generating...": "Collecting...",
  "Ticket number:": "Ticket ID: ",
  "Copy ticket number": "Copy Ticket ID",
  "Ticket number copied": "Ticket ID copied",
  "Environment summary (sanitized)": "Environment Summary (Sanitized)",
  "Sanitized log preview ({0} lines · {1} KB)": "Sanitized Log Preview ({0} lines · {1} KB)",
  "Shell and file read/write also join the global serial queue (prevents multiple members running commands concurrently and competing for resources)": "Also serialize Shell & File tools in global queue (prevents concurrent resource contention)",
  "Control queue: idle": "Control Queue: Idle",
  "Control queue: running {0} ({1}) · queued {2}": "Control Queue: Running {0} ({1}) · Waiting {2}",
  "Refresh queue": "Refresh Queue",
};

const BACKEND_PATTERN_RULES: ReadonlyArray<readonly [RegExp, (...args: string[]) => string]> = [
  [/^(.+?)\s*·\s*$/, (_, p) => `${tBackend(p)} · Daily`],
  [/^(.+?)\s*·\s*Monthly$/, (_, p) => `${tBackend(p)} · Monthly`],
  [/^(?:|)\s*(\d+(?:\.\d+)?)%$/, (_, pct) => `Used ${pct}%`],
  [/^\s*(.+?)\s*\/\s*(.+)$/, (_, u, total) => `Used ${u} / ${total}`],
  [/^(\d+(?:\.\d+)?)%(\s*(.+?))$/, (_, pct, rem) => `${pct}% (${rem} left)`],
  [/^\s*(\d+(?:\.\d+)?)%$/, (_, pct) => `${pct}% left`],
  [/^(?:)?\s*(.+)$/, (_, rem) => `${rem} left`],
  [/^\s*(.+?)\s*$/, (_, rem) => `${rem} credits left`],
  [/^\s*(.+)$/, (_, rem) => `${rem} left`],
  [/^(.+?)\s*$/, (_, n) => `${n} credits`],
  [/^Credits \s*(.+)$/, (_, bal) => `Credits: ${bal}`],
  [/^\s*(.+?)\s*\/\s*(.+)$/, (_, cur, max) => `${cur} / ${max}`],
  [/^\s*(.+?)\s*Reset$/, (_, tm) => `Resets today ${tm}`],
  [/^\s*(.+?)\s*Reset$/, (_, tm) => `Resets tomorrow ${tm}`],
  [/^(?:\s*)?(\d{4})(\d{1,2})Monthly(\d{1,2})(?:\s*([0-9:]+))?\s*Reset$/, (_, y, m, d, tm) => (tm ? `Resets ${y}-${m}-${d} ${tm}` : `Resets ${y}-${m}-${d}`)],
  [/^(?:\s*)?(\d{1,2})Monthly(\d{1,2})(?:\s*([0-9:]+))?\s*Reset$/, (_, m, d, tm) => (tm ? `Resets ${m}/${d} ${tm}` : `Resets ${m}/${d}`)],
  [/^(?:WkLimit|WkLimitReset[:: ]?|)\s*(.+?)\s*Reset$/, (_, val) => `Resets ${val}`],
  [/^(?:WkLimit|WkLimitReset[:: ]?|)\s*(.+)$/, (_, val) => `Resets ${val}`],
  [/^\s*(\d+)\s*Reset$/, (_, d) => `Resets in ~${d}d`],
  [/^\s*(\d+)\s*\s*(\d+)\s*\s*Reset$/, (_, h, m) => `Resets in ~${h}h ${m}m`],
  [/^\s*(\d+)\s*Reset$/, (_, h) => `Resets in ~${h}h`],
  [/^\s*(\d+)\s*Reset$/, (_, m) => `Resets in ~${m}m`],
  [/^(.+?)\s*Reset$/, (_, tm) => `Resets ${tm}`],
  [/^Wk[:: ]\s*(.+)$/, (_, period) => `Period: ${period}`],
  [/^Expires in\s*(.+)$/, (_, d) => `Valid until ${d}`],
  [/^(.+?)$/, (_, name) => `${tBackend(name)} quota`],
  [/^AutoSync(\s*(\d+)\s*\s*\/\s*Sign In)$/, (_, mins) => `Auto sync on (every ${mins} min / instant on sign-in)`],
  [/^AutoSync(\s*(\d+)\s*)$/, (_, mins) => `Auto sync on (every ${mins} min)`],
  [/^(|): $/, (_, phase) => `${phase === "" ? "Startup" : "Resume"} check: up to date`],
  [
    /^(|)Auto(\s*(\d+)\s*\/\s*Update\s*(\d+)\s*Account(?:\s*\/\s*Sync\s*(\d+)\s*Sign-in)?)$/,
    (_, phase, a, u, c) =>
      `${phase === "" ? "Startup" : "Resume"} auto-merged (+${a} added, ${u} updated${c ? `, ${c} sessions` : ""})`,
  ],
  [/^Sign InAccount\s+(.+)$/, (_, u) => `Registered and signed in as ${u}`],
  [/^Signed inAccount\s+(.+)$/, (_, u) => `Signed in as ${u}`],
  [/^Sync\s*(\d+)\s*Messages$/, (_, n) => `Synced ${n} new message(s) and update(s)`],
  [/^Sync, (\s*#(\d+))$/, (_, rev) => `Self-hosted sync connected; remote snapshot found (v${rev})`],
  [/^Muse VM Error \(([^)]+)\),  WebView$/, (_, s) => `Muse VM abnormal state (${s}); fell back to WebView`],
  [/^(|)Auto: (.*)$/, (_, phase, reason) => `${phase === "" ? "Startup" : "Resume"} auto-pull skipped: ${tBackend(reason)}`],
  [/^(|)AutoFailed: (.*)$/, (_, phase, reason) => `${phase === "" ? "Startup" : "Resume"} auto-merge failed: ${tBackend(reason)}`],
  [
    /^SyncDone: \s*(\d+)\s*Account, Update\s*(\d+)\s*Account, \s*(\d+)\s*Account Sign-In(?:, \s*(\d+)\s*Proxies)?(?:, ProxiesFailed to start((.*?)))?(?:, (\d+)\s*Account Sign-InFailed((.*)))?$/,
    (_, a, u, c, pools, proxyErr, failCnt, failErr) =>
      `Synced: +${a} added, ${u} updated, ${c} sessions written${pools ? `, ${pools} proxy pools merged` : ""}${proxyErr ? `, proxy pool start failed (${tBackend(proxyErr)})` : ""}${failCnt ? `, ${failCnt} failed (${tBackend(failErr || "")})` : ""}`,
  ],
  [/^Auto(|||Sync)Failed: (.*)$/, (_, kind, reason) => {
    const map: Record<string, string> = { "": "upload", "": "encryption", "": "decryption", "Sync": "packaging" };
    return `Auto-${map[kind] ?? "sync"} failed: ${tBackend(reason)}`;
  }],
  [/^Sync Cue Agent\/RoleList(\s*(\d+)\s*)$/, (_, count) => `Synced Cue roles (${count} total)`],
  [/^'(.+?)'LightChat, Web$/, (_, alias) => `Enabled lightweight chat for "${alias}" and released webview`],
  [/^'(.+?)'SwitchWebMode$/, (_, alias) => `Switched "${alias}" back to web view`],
  [/^'(.+?)'RefreshSession IP$/, (_, alias) => `Rotated proxy session IP for "${alias}"`],
  [/^Switch Cue Role: (.+)$/, (_, name) => `Switched Cue role: ${name}`],
  [/^Switch: (.+)$/, (_, title) => `Switched topic: ${title}`],
  [/^\s*(.+?)\s*$/, (_, name) => `Archived and started a new ${tBackend(name)} chat`],
  [/^Custom'(.+?)'$/, (_, name) => `Added custom site "${name}"`],
  [/^Delete custom site'(.+?)'$/, (_, name) => `Deleted custom site "${name}"`],
  [/^Export: (.+)$/, (_, file) => `Exported chat to Downloads: ${file}`],
  [/^Export capture((\d+)\s*\/, (\d+)\s*): (.+)$/, (_, r, s, p) => `Exported diagnostics (${r} requests/frames, ${s} script hints): ${p}`],
  [/^Cloudflare  \[(.+?)\] , $/, (_, slot) => `Connected to Cloudflare slot [${slot}]; remote backup found`],
  [/^Cloudflare  \[(.+?)\] (, Auto)$/, (_, slot) => `Cloudflare slot [${slot}] ready (empty; first upload binds this token)`],
  [/^GitHub Gist , \s*(.+)$/, (_, file) => `Connected to GitHub Gist; found file ${file}`],
  [/^GitHub Gist (\s*(.+?), )$/, (_, file) => `Connected to GitHub Gist (${file} not found yet; will create on upload)`],
  [/^GitHub Token ((.+?)), Auto Gist$/, (_, login) => `GitHub Token verified (${login}); first upload will create a private Gist`],
  [/^(OpenSessionFailed|SyncFailed|Failed|OpenAI Failed|BrowserDone Google Failed|BrowserFailed|Hark Failed| Cookie Failed|Account Cookie Failed| Windows WebView2 Failed|AccountFailed|UpdateFailed|Failed|CommunityConfigureFailed|Failed| Cloudflare Failed| GitHub Gist Failed| HTTP Failed| GitHub Gist Failed| Cloudflare Failed| HTTP Failed| WS Failed|SyncFailed|Failed|Failed|Failed|Failed|AttachmentFailed|Muse lease-vm Failed||Configure)[:: ]?\s*(.*)$/, (_, prefix, rest) => {
    const labelMap: Record<string, string> = {
      "OpenSessionFailed": "Failed to open session",
      "SyncFailed": "Cloud sync connection failed",
      "Failed": "Page load failed",
      "OpenAI Failed": "OpenAI auth failed",
      "BrowserDone Google Failed": "Failed to open system browser for Google sign-in",
      "BrowserFailed": "Failed to open system browser",
      "Hark Failed": "Hark authorization failed",
      " Cookie Failed": "Failed to write cookies",
      "Account Cookie Failed": "Failed to read account cookies",
      "Timeout(45), MembersActions, Retry": "Desktop control queue timed out (45s); another member is controlling the computer",
      "AccountManageStatus": "Only Account Manager can inspect desktop control queue status",
      " Windows WebView2 Failed": "Failed to access Windows WebView2",
      "AccountFailed": "Failed to save account record",
      "UpdateFailed": "Failed to download update",
      "CommunityConfigureFailed": "Failed to fetch community info",
      " Cloudflare Failed": "Cloudflare upload failed",
      " GitHub Gist Failed": "GitHub Gist upload failed",
      " HTTP Failed": "HTTP endpoint upload failed",
      " WS Failed": "Failed to build WebSocket request",
      "AttachmentFailed": "Failed to encode encrypted attachment",
      "Muse lease-vm Failed": "Muse lease-vm failed",
      "": "Failed to create temporary download directory",
      "Configure": "Proxy configuration is not ready",
    };
    const head = labelMap[prefix] ?? "Operation failed";
    return rest ? `${head}: ${tBackend(rest)}` : head;
  }],
  [/^(?:ChatGPT|Cue) Session expired \(HTTP (\d+)\)$/, (_, code) => `Sign-in expired (HTTP ${code})`],
  [/^Xiaodou(?:Session|Sign-in)Expired\s*\(([^)]+)\)$/, (_, code) => `Xiaodou session expired (${code})`],
  [/^(.+?)(HTTP\s*(\d+))$/, (_, msg, code) => `${tBackend(msg)} (HTTP ${code})`],
  [/^(.+?)\s*\(HTTP\s*(\d+)\)$/, (_, msg, code) => `${tBackend(msg)} (HTTP ${code})`],
  [/^Attachment'(.+?)'Failed[:: ]\s*(.*)$/, (_, name, err) => `Failed to parse attachment "${name}": ${tBackend(err)}`],
  [/^Attachment'(.+?)'Failed[:: ]\s*(.*)$/, (_, name, err) => `Failed to cache attachment "${name}": ${tBackend(err)}`],
  [/^Failed[:: ]\s*(.*)$/, (_, err) => `Failed to read cached media: ${tBackend(err)}`],
  [/^SaveFailed[:: ]\s*(.*)$/, (_, err) => `Failed to save file: ${tBackend(err)}`],
  [/^\s*·\s*R(\d+)$/, (_, r) => `Commander Dispatch · R${r}`],
  [/^\s*(\d+)\s*AccountSwitchLightMode$/, (_, n) => `Switched ${n} accounts to native lightweight mode`],
  [/^\s*(\d+)\s*AccountOpen WebViewMode$/, (_, n) => `Switched ${n} accounts back to web view mode`],
];

export function tBackend(source: string): string {
  if (!source) return source; if(!CJK_RE.test(source)) return language==="bn" ? (bangla[source.trim()] ?? source) : source;
  const trimmed = source.trim();
  if (Object.hasOwn(translations, trimmed)) {
    const en=translations[trimmed]; return language==="bn"?(bangla[trimmed]??bangla[en]??en):en;
  }
  if (Object.hasOwn(BACKEND_EXACT_EN, trimmed)) {
    const en=BACKEND_EXACT_EN[trimmed]; return language==="bn"?(bangla[trimmed]??bangla[en]??en):en;
  }
  for (const [re, formatter] of BACKEND_PATTERN_RULES) {
    const match = trimmed.match(re);
    if (match) {
      return formatter(...match);
    }
  }
  const en = stripChinese(trimmed) || "Something went wrong. Please try again."; return language==="bn" ? (bangla[en] ?? en) : en;
}

export function tError(err: unknown): string {
  return tBackend(String(err));
}
// Chinese UI removed: English only. Any Chinese text that reaches the DOM
// (untranslated template or backend message) is translated when a known
// translation exists and stripped otherwise, so no Chinese shows in the app.
const CJK_STRIP_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef]+/g;

export function stripChinese(text: string): string {
  return text.replace(CJK_STRIP_RE, "").replace(/[ \t]{2,}/g, " ");
}

function cleanChineseText(text: string): string {
  if (!CJK_RE.test(text)) return text;
  return stripChinese(tBackend(text));
}

function cleanChineseNode(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    const parent = root.parentElement;
    if (parent?.closest("textarea, input, [contenteditable], script, style, code, pre")) return;
    const value = root.nodeValue ?? "";
    const cleaned = cleanChineseText(value);
    if (cleaned !== value) root.nodeValue = cleaned;
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const element = root as Element;
  for (const attr of ["placeholder", "title", "aria-label"]) {
    const value = element.getAttribute(attr);
    if (value) {
      const cleaned = cleanChineseText(value);
      if (cleaned !== value) element.setAttribute(attr, cleaned);
    }
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) cleanChineseNode(node);
  for (const child of element.querySelectorAll("*")) {
    for (const attr of ["placeholder", "title", "aria-label"]) {
      const value = child.getAttribute(attr);
      if (value) {
        const cleaned = cleanChineseText(value);
        if (cleaned !== value) child.setAttribute(attr, cleaned);
      }
    }
  }
}

function startChineseStripper(): void {
  if (!document.body) return;
  cleanChineseNode(document.body);
  let cleaning = false;
  const observer = new MutationObserver((mutations) => {
    if (cleaning) return;
    cleaning = true;
    try {
      for (const mutation of mutations) {
        if (mutation.type === "characterData") cleanChineseNode(mutation.target);
        for (const node of mutation.addedNodes) cleanChineseNode(node);
      }
    } finally {
      cleaning = false;
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startChineseStripper, { once: true });
  } else {
    startChineseStripper();
  }
}
