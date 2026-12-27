//! Frontend hot-update (adapted from upstream c34fa71, solo-use).
//!
//! Source of truth is ONLY this project's own GitHub repo
//! (itsmebillah/headquarter releases). The bundle manifest lives in the
//! `frontendHot` section of the release `latest.json`; every file must carry
//! a download URL inside that repo's releases AND a valid SHA-256, and the
//! downloaded bytes must match that hash or the whole update is rejected.
//! No third-party server is contacted. A verified bundle is staged and
//! swapped into `hot_dist/active`, served to the manager webview through
//! the `hotdist` URI scheme on next load (apply-on-restart/reload), with
//! automatic rollback if the bundle fails to boot twice.

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
#[cfg(desktop)]
use tauri::Emitter;
use tauri::{AppHandle, Manager};
use url::Url;

/// Only our own repo's release manifest may describe a hot bundle.
const HOT_MANIFEST_URL: &str =
    match option_env!("APP_FRONTEND_HOT_MANIFEST_URL") {
        Some(v) => v,
        None => "https://github.com/itsmebillah/headquarter/releases/download/headquarter-hot-update/latest.json",
    };
const UPDATE_REPO_RELEASE_DOWNLOAD_PREFIX: &str = "/itsmebillah/headquarter/releases/download/";
const MAX_PENDING_BOOTS: u32 = 2;
const MAX_BLOB_BYTES: usize = 16 * 1024 * 1024;
const MAX_TOTAL_BYTES: u64 = 64 * 1024 * 1024;
const MAX_FILES: usize = 200;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FrontendBundleFile {
    pub path: String,
    /// Mandatory SHA-256 hex; missing/invalid rejects the whole bundle.
    pub sha256: String,
    #[serde(default)]
    pub size: u64,
    /// Mandatory download URL inside itsmebillah/headquarter releases.
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FrontendBundleManifest {
    pub bundle_version: String,
    pub min_core_version: String,
    pub max_core_version: String,
    pub entry_js: String,
    #[serde(default)]
    pub entry_css: Vec<String>,
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub pub_date: String,
    pub files: Vec<FrontendBundleFile>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct HotDistState {
    #[serde(default)]
    active_version: String,
    #[serde(default)]
    core_version: String,
    #[serde(default)]
    pending_boot: u32,
    #[serde(default)]
    verified: bool,
}

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct FrontendHotUpdateCheck {
    pub available: bool,
    pub bundle_version: Option<String>,
    pub notes: Option<String>,
    pub changed_files: usize,
    pub total_files: usize,
    pub changed_bytes: u64,
    pub active_version: Option<String>,
}

fn is_valid_sha256_hex(raw: &str) -> bool {
    raw.len() == 64 && raw.bytes().all(|b| b.is_ascii_hexdigit())
}

fn is_safe_rel_path(raw: &str) -> bool {
    let clean = raw.trim();
    if clean.is_empty()
        || clean.len() > 240
        || clean.starts_with('/')
        || clean.contains('\\')
        || clean.contains('\0')
    {
        return false;
    }
    clean.split('/').all(|seg| {
        !seg.is_empty()
            && seg != "."
            && seg != ".."
            && seg
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'-'))
    })
}

/// SECURITY: hot-bundle files may only come from this project's own GitHub
/// repository releases, same gate as full installer updates.
fn validate_hot_download_url(raw: &str) -> Result<(), String> {
    let parsed =
        Url::parse(raw.trim()).map_err(|_| "Hot update rejected: bad download URL.".to_string())?;
    let host_ok = parsed
        .host_str()
        .is_some_and(|h| h.eq_ignore_ascii_case("github.com"));
    let asset = parsed
        .path()
        .strip_prefix(UPDATE_REPO_RELEASE_DOWNLOAD_PREFIX)
        .unwrap_or("");
    let mut segments = asset.split('/');
    let tag_ok = segments.next().is_some_and(|s| !s.is_empty() && s != "..");
    let file_ok = segments.next().is_some_and(|s| !s.is_empty() && s != "..");
    if parsed.scheme() != "https" || !host_ok || !tag_ok || !file_ok {
        return Err(
            "Hot update rejected: files must come from itsmebillah/headquarter releases."
                .to_string(),
        );
    }
    Ok(())
}

fn sha256_hex(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

fn parse_version_tuple(raw: &str) -> Option<(Vec<u64>, bool)> {
    let clean = raw.trim().trim_start_matches(['v', 'V']);
    if clean.is_empty() {
        return None;
    }
    let no_build = clean.split('+').next().unwrap_or(clean);
    let (core, is_pre) = match no_build.split_once('-') {
        Some((c, pre)) => (c, !pre.trim().is_empty()),
        None => (no_build, false),
    };
    let mut nums = Vec::new();
    for seg in core.split('.') {
        let trimmed = seg.trim();
        if trimmed.is_empty() || !trimmed.bytes().all(|b| b.is_ascii_digit()) {
            return None;
        }
        nums.push(trimmed.parse::<u64>().ok()?);
    }
    if nums.is_empty() {
        None
    } else {
        Some((nums, is_pre))
    }
}

fn cmp_version(a: &str, b: &str) -> Option<std::cmp::Ordering> {
    let (an, ap) = parse_version_tuple(a)?;
    let (bn, bp) = parse_version_tuple(b)?;
    for i in 0..an.len().max(bn.len()) {
        let av = *an.get(i).unwrap_or(&0);
        let bv = *bn.get(i).unwrap_or(&0);
        if av != bv {
            return Some(av.cmp(&bv));
        }
    }
    Some(match (ap, bp) {
        (true, false) => std::cmp::Ordering::Less,
        (false, true) => std::cmp::Ordering::Greater,
        _ => std::cmp::Ordering::Equal,
    })
}

fn core_version_in_range(core: &str, min_core: &str, max_core: &str) -> bool {
    cmp_version(core, min_core).is_some_and(|o| o != std::cmp::Ordering::Less)
        && cmp_version(core, max_core).is_some_and(|o| o != std::cmp::Ordering::Greater)
}

/// Full manifest validation. Any failure rejects the bundle outright:
/// SHA-256 is mandatory for every file, URLs must be our repo, paths safe,
/// entry points listed, core version in range, size caps respected.
fn validate_manifest(manifest: &FrontendBundleManifest) -> Result<(), String> {
    if manifest.bundle_version.trim().is_empty()
        || manifest.files.is_empty()
        || manifest.files.len() > MAX_FILES
    {
        return Err("Hot update rejected: empty or oversized bundle manifest.".to_string());
    }
    if !core_version_in_range(
        env!("CARGO_PKG_VERSION"),
        &manifest.min_core_version,
        &manifest.max_core_version,
    ) {
        return Err(
            "Hot update rejected: bundle is not compatible with this app version.".to_string(),
        );
    }
    let mut total: u64 = 0;
    let mut paths = HashSet::new();
    for f in &manifest.files {
        if !is_safe_rel_path(&f.path) || !paths.insert(f.path.clone()) {
            return Err("Hot update rejected: unsafe or duplicate file path.".to_string());
        }
        if !is_valid_sha256_hex(f.sha256.trim()) {
            return Err("Hot update rejected: every file must carry a valid SHA-256.".to_string());
        }
        validate_hot_download_url(&f.url)?;
        if f.size > MAX_BLOB_BYTES as u64 {
            return Err("Hot update rejected: a file exceeds the size limit.".to_string());
        }
        total = total.saturating_add(f.size);
        if total > MAX_TOTAL_BYTES {
            return Err("Hot update rejected: bundle exceeds the total size limit.".to_string());
        }
    }
    let entry_ok = manifest
        .entry_js
        .strip_prefix('/')
        .is_some_and(|rel| is_safe_rel_path(rel) && paths.contains(rel));
    if !entry_ok {
        return Err("Hot update rejected: entry script is not in the bundle.".to_string());
    }
    for css in &manifest.entry_css {
        let ok = css
            .strip_prefix('/')
            .is_some_and(|rel| is_safe_rel_path(rel) && paths.contains(rel));
        if !ok {
            return Err("Hot update rejected: entry stylesheet is not in the bundle.".to_string());
        }
    }
    Ok(())
}

fn hot_root_dir(app_data_dir: &Path) -> PathBuf {
    app_data_dir.join("hot_dist")
}
fn hot_blobs_dir(app_data_dir: &Path) -> PathBuf {
    hot_root_dir(app_data_dir).join("blobs")
}
fn hot_active_dir(app_data_dir: &Path) -> PathBuf {
    hot_root_dir(app_data_dir).join("active")
}
fn hot_state_path(app_data_dir: &Path) -> PathBuf {
    hot_root_dir(app_data_dir).join("state.json")
}

fn load_hot_state(app_data_dir: &Path) -> HotDistState {
    std::fs::read_to_string(hot_state_path(app_data_dir))
        .ok()
        .and_then(|s| serde_json::from_str::<HotDistState>(&s).ok())
        .unwrap_or_default()
}

fn save_hot_state(app_data_dir: &Path, state: &HotDistState) {
    let root = hot_root_dir(app_data_dir);
    let _ = std::fs::create_dir_all(&root);
    if let Ok(json) = serde_json::to_string(state) {
        let tmp = root.join("state.json.tmp");
        if std::fs::write(&tmp, json).is_ok() {
            let _ = std::fs::rename(&tmp, hot_state_path(app_data_dir));
        }
    }
}

pub fn clear_active_hot_bundle(app_data_dir: &Path) {
    let active = hot_active_dir(app_data_dir);
    if active.exists() {
        let _ = std::fs::remove_dir_all(&active);
    }
    let _ = std::fs::remove_file(hot_state_path(app_data_dir));
}

pub fn mark_hot_bundle_boot_ok(app_data_dir: &Path) {
    if !hot_state_path(app_data_dir).is_file() {
        return;
    }
    let mut st = load_hot_state(app_data_dir);
    if !st.active_version.is_empty() && (st.pending_boot != 0 || !st.verified) {
        st.pending_boot = 0;
        st.verified = true;
        save_hot_state(app_data_dir, &st);
    }
}

pub fn active_hot_bundle_version(app: &AppHandle) -> Option<String> {
    let dir = app.path().app_data_dir().ok()?;
    let st = load_hot_state(&dir);
    if st.active_version.is_empty() || !hot_active_dir(&dir).join("manifest.json").is_file() {
        return None;
    }
    if st.core_version != env!("CARGO_PKG_VERSION") {
        return None;
    }
    Some(st.active_version)
}

fn mime_type_for_path(rel: &str) -> &'static str {
    let lower = rel.to_ascii_lowercase();
    if lower.ends_with(".js") || lower.ends_with(".mjs") {
        "text/javascript; charset=utf-8"
    } else if lower.ends_with(".css") {
        "text/css; charset=utf-8"
    } else if lower.ends_with(".html") {
        "text/html; charset=utf-8"
    } else if lower.ends_with(".json") {
        "application/json; charset=utf-8"
    } else if lower.ends_with(".svg") {
        "image/svg+xml"
    } else if lower.ends_with(".png") {
        "image/png"
    } else if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
        "image/jpeg"
    } else if lower.ends_with(".webp") {
        "image/webp"
    } else if lower.ends_with(".ico") {
        "image/x-icon"
    } else if lower.ends_with(".woff2") {
        "font/woff2"
    } else if lower.ends_with(".woff") {
        "font/woff"
    } else if lower.ends_with(".wasm") {
        "application/wasm"
    } else if lower.ends_with(".mp3") {
        "audio/mpeg"
    } else if lower.ends_with(".wav") {
        "audio/wav"
    } else if lower.ends_with(".ogg") {
        "audio/ogg"
    } else {
        "application/octet-stream"
    }
}

fn empty_response(status: u16) -> tauri::http::Response<Vec<u8>> {
    tauri::http::Response::builder()
        .status(status)
        .header("Access-Control-Allow-Origin", "*")
        .header("Cache-Control", "no-store")
        .body(Vec::new())
        .expect("static hotdist response")
}

pub fn serve_hotdist_request(
    app_data_dir: &Path,
    raw_path: &str,
) -> tauri::http::Response<Vec<u8>> {
    let clean = raw_path.trim_start_matches('/');
    if clean == "__rollback__" {
        clear_active_hot_bundle(app_data_dir);
        return empty_response(204);
    }
    if clean == "__boot__.json" {
        let manifest_path = hot_active_dir(app_data_dir).join("manifest.json");
        if !manifest_path.is_file() {
            return empty_response(204);
        }
        let manifest: FrontendBundleManifest = match std::fs::read_to_string(&manifest_path)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
        {
            Some(m) => m,
            None => {
                clear_active_hot_bundle(app_data_dir);
                return empty_response(204);
            }
        };
        // Re-validate on every boot: a tampered on-disk bundle never loads.
        if validate_manifest(&manifest).is_err() {
            clear_active_hot_bundle(app_data_dir);
            return empty_response(204);
        }
        let mut st = load_hot_state(app_data_dir);
        if st.pending_boot >= MAX_PENDING_BOOTS {
            clear_active_hot_bundle(app_data_dir);
            return empty_response(204);
        }
        st.pending_boot = st.pending_boot.saturating_add(1);
        if st.active_version.is_empty() {
            st.active_version = manifest.bundle_version.clone();
        }
        if st.core_version.is_empty() {
            st.core_version = env!("CARGO_PKG_VERSION").to_string();
        }
        save_hot_state(app_data_dir, &st);
        let payload = serde_json::json!({
          "bundleVersion": manifest.bundle_version,
          "entryJs": manifest.entry_js,
          "entryCss": manifest.entry_css,
        })
        .to_string();
        return tauri::http::Response::builder()
            .status(200)
            .header("Content-Type", "application/json; charset=utf-8")
            .header("Access-Control-Allow-Origin", "*")
            .header("Cache-Control", "no-store")
            .body(payload.into_bytes())
            .unwrap_or_else(|_| empty_response(500));
    }
    if !is_safe_rel_path(clean) {
        return empty_response(404);
    }
    // Serve only files listed in the validated manifest, hash-checked.
    let manifest_path = hot_active_dir(app_data_dir).join("manifest.json");
    let manifest: Option<FrontendBundleManifest> = std::fs::read_to_string(&manifest_path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok());
    let Some(manifest) = manifest else {
        return empty_response(404);
    };
    let Some(file) = manifest.files.iter().find(|f| f.path == clean) else {
        return empty_response(404);
    };
    let bytes = match std::fs::read(hot_active_dir(app_data_dir).join(clean)) {
        Ok(b) => b,
        Err(_) => return empty_response(404),
    };
    if sha256_hex(&bytes) != file.sha256.trim().to_ascii_lowercase() {
        clear_active_hot_bundle(app_data_dir);
        return empty_response(404);
    }
    tauri::http::Response::builder()
        .status(200)
        .header("Content-Type", mime_type_for_path(clean))
        .header("Access-Control-Allow-Origin", "*")
        .header("Cache-Control", "public, max-age=31536000, immutable")
        .body(bytes)
        .unwrap_or_else(|_| empty_response(500))
}

fn build_http_client(timeout_secs: u64) -> Result<reqwest::Client, String> {
    crate::platform::new_reqwest_client_builder()
        .user_agent(format!("Headquarter/{}", env!("CARGO_PKG_VERSION")))
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(timeout_secs))
        .redirect(reqwest::redirect::Policy::limited(10))
        .build()
        .map_err(|e| format!("Failed to start the network client: {e}"))
}

/// Fetch the `frontendHot` manifest from our own repo's latest.json only.
/// Returns Ok(None) when no compatible, fully valid bundle is published.
async fn fetch_hot_manifest() -> Result<Option<FrontendBundleManifest>, String> {
    let client = build_http_client(20)?;
    let resp = client
        .get(HOT_MANIFEST_URL)
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| format!("Failed to fetch the hot-update manifest: {e}"))?;
    if resp.url().scheme() != "https" || !resp.status().is_success() {
        return Ok(None);
    }
    let body: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse the hot-update manifest: {e}"))?;
    let Some(hot) = body.get("frontendHot").filter(|v| !v.is_null()) else {
        return Ok(None);
    };
    let manifest: FrontendBundleManifest = serde_json::from_value(hot.clone())
        .map_err(|e| format!("Hot update rejected: bad manifest ({e})."))?;
    validate_manifest(&manifest)?;
    Ok(Some(manifest))
}

fn has_valid_local_blob(blobs_dir: &Path, sha: &str, expected_size: u64) -> bool {
    let path = blobs_dir.join(sha);
    let Ok(bytes) = std::fs::read(&path) else {
        return false;
    };
    (expected_size == 0 || bytes.len() as u64 == expected_size) && sha256_hex(&bytes) == sha
}

pub async fn check_frontend_hot_update(app: &AppHandle) -> Option<FrontendHotUpdateCheck> {
    let app_data_dir = app.path().app_data_dir().ok()?;
    let active_ver = active_hot_bundle_version(app);
    let manifest = fetch_hot_manifest().await.ok().flatten()?;
    if active_ver.as_deref() == Some(manifest.bundle_version.as_str()) {
        return Some(FrontendHotUpdateCheck {
            available: false,
            active_version: active_ver,
            ..Default::default()
        });
    }
    let blobs_dir = hot_blobs_dir(&app_data_dir);
    let mut changed_files = 0usize;
    let mut changed_bytes = 0u64;
    let mut seen_shas = HashSet::new();
    for f in &manifest.files {
        let sha = f.sha256.trim().to_ascii_lowercase();
        if seen_shas.insert(sha.clone()) && !has_valid_local_blob(&blobs_dir, &sha, f.size) {
            changed_files += 1;
            changed_bytes = changed_bytes.saturating_add(f.size);
        }
    }
    Some(FrontendHotUpdateCheck {
        available: true,
        bundle_version: Some(manifest.bundle_version),
        notes: (!manifest.notes.trim().is_empty()).then_some(manifest.notes),
        changed_files,
        total_files: manifest.files.len(),
        changed_bytes,
        active_version: active_ver,
    })
}

fn emit_hot_progress(
    app: &AppHandle,
    stage: &str,
    downloaded: u64,
    total: Option<u64>,
    percent: Option<u8>,
    message: &str,
) {
    #[cfg(desktop)]
    {
        let _ = app.emit(
            "update-progress",
            crate::updater::UpdateProgressEvent {
                stage: stage.to_string(),
                downloaded,
                total,
                percent,
                message: message.to_string(),
            },
        );
    }
    #[cfg(not(desktop))]
    let _ = (app, stage, downloaded, total, percent, message);
}

static APPLY_IN_PROGRESS: AtomicBool = AtomicBool::new(false);

struct HotUpdateLockGuard;
impl Drop for HotUpdateLockGuard {
    fn drop(&mut self) {
        APPLY_IN_PROGRESS.store(false, Ordering::Release);
    }
}

/// Download + SHA-256-verify every changed file, stage the bundle, then
/// swap it in. It takes effect on the next UI load/restart; a bundle that
/// fails to boot is rolled back automatically (see serve_hotdist_request).
pub async fn apply_frontend_hot_update(
    app: &AppHandle,
) -> Result<crate::updater::InstallUpdateOutcome, String> {
    if APPLY_IN_PROGRESS
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_err()
    {
        return Err("A hot update is already being applied.".to_string());
    }
    let _lock_guard = HotUpdateLockGuard;
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to find the app data folder: {e}"))?;
    let manifest = fetch_hot_manifest()
        .await?
        .ok_or_else(|| "No compatible frontend hot update is available.".to_string())?;

    let blobs_dir = hot_blobs_dir(&app_data_dir);
    std::fs::create_dir_all(&blobs_dir)
        .map_err(|e| format!("Failed to create the hot-update cache: {e}"))?;

    let mut missing: Vec<&FrontendBundleFile> = Vec::new();
    let mut seen = HashSet::new();
    for f in &manifest.files {
        let sha = f.sha256.trim().to_ascii_lowercase();
        if seen.insert(sha.clone()) && !has_valid_local_blob(&blobs_dir, &sha, f.size) {
            missing.push(f);
        }
    }
    let total_bytes: u64 = missing.iter().map(|f| f.size).sum();
    let mut done_bytes = 0u64;
    let client = build_http_client(60)?;
    emit_hot_progress(
        app,
        "downloading",
        0,
        Some(total_bytes),
        Some(0),
        &format!(
            "Downloading frontend update ({} changed file(s))...",
            missing.len()
        ),
    );

    for (idx, f) in missing.iter().enumerate() {
        let sha = f.sha256.trim().to_ascii_lowercase();
        // Re-check the repo-only URL gate right before downloading.
        validate_hot_download_url(&f.url)?;
        let resp = client
            .get(f.url.trim())
            .send()
            .await
            .map_err(|e| format!("Failed to download a hot-update file: {e}"))?;
        if resp.url().scheme() != "https" || !resp.status().is_success() {
            return Err(format!(
                "Failed to download a hot-update file (HTTP {}).",
                resp.status()
            ));
        }
        let bytes = resp
            .bytes()
            .await
            .map_err(|e| format!("Failed to read a hot-update file: {e}"))?;
        if bytes.len() > MAX_BLOB_BYTES || (f.size > 0 && bytes.len() as u64 != f.size) {
            return Err("Hot update rejected: a file has an unexpected size.".to_string());
        }
        // SHA-256 is mandatory: any mismatch rejects the whole update.
        if sha256_hex(&bytes) != sha {
            return Err("Hot update rejected: SHA-256 verification failed.".to_string());
        }
        let tmp = blobs_dir.join(format!("{sha}.tmp"));
        std::fs::write(&tmp, &bytes)
            .map_err(|e| format!("Failed to save a hot-update file: {e}"))?;
        std::fs::rename(&tmp, blobs_dir.join(&sha))
            .map_err(|e| format!("Failed to save a hot-update file: {e}"))?;
        done_bytes = done_bytes.saturating_add(bytes.len() as u64);
        let pct = if total_bytes > 0 {
            ((done_bytes.saturating_mul(100)) / total_bytes).min(99) as u8
        } else {
            (((idx + 1) * 100) / missing.len().max(1)).min(99) as u8
        };
        emit_hot_progress(
            app,
            "downloading",
            done_bytes,
            Some(total_bytes),
            Some(pct),
            &format!(
                "Downloading frontend update ({}/{})...",
                idx + 1,
                missing.len()
            ),
        );
    }

    // Stage the full bundle from verified blobs, re-verifying every file.
    let root = hot_root_dir(&app_data_dir);
    let staging = root.join("staging");
    let active = hot_active_dir(&app_data_dir);
    let old = root.join("active.old");
    if staging.exists() {
        let _ = std::fs::remove_dir_all(&staging);
    }
    std::fs::create_dir_all(&staging)
        .map_err(|e| format!("Failed to create the staging folder: {e}"))?;
    for f in &manifest.files {
        let sha = f.sha256.trim().to_ascii_lowercase();
        let bytes = std::fs::read(blobs_dir.join(&sha))
            .map_err(|e| format!("Failed to assemble the hot update: {e}"))?;
        if sha256_hex(&bytes) != sha {
            let _ = std::fs::remove_dir_all(&staging);
            return Err("Hot update rejected: SHA-256 verification failed.".to_string());
        }
        let dst = staging.join(&f.path);
        if let Some(parent) = dst.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to assemble the hot update: {e}"))?;
        }
        std::fs::write(&dst, &bytes)
            .map_err(|e| format!("Failed to assemble the hot update: {e}"))?;
    }
    let manifest_json = serde_json::to_string(&manifest)
        .map_err(|e| format!("Failed to save the hot-update manifest: {e}"))?;
    std::fs::write(staging.join("manifest.json"), manifest_json)
        .map_err(|e| format!("Failed to save the hot-update manifest: {e}"))?;

    if old.exists() {
        let _ = std::fs::remove_dir_all(&old);
    }
    if active.exists() {
        std::fs::rename(&active, &old)
            .map_err(|e| format!("Failed to switch the frontend bundle: {e}"))?;
    }
    if let Err(e) = std::fs::rename(&staging, &active) {
        if old.exists() {
            let _ = std::fs::rename(&old, &active);
        }
        return Err(format!("Failed to activate the frontend bundle: {e}"));
    }
    if old.exists() {
        let _ = std::fs::remove_dir_all(&old);
    }
    save_hot_state(
        &app_data_dir,
        &HotDistState {
            active_version: manifest.bundle_version.clone(),
            core_version: env!("CARGO_PKG_VERSION").to_string(),
            pending_boot: 0,
            verified: false,
        },
    );
    // Prune blobs no longer referenced by the active manifest.
    if let Ok(entries) = std::fs::read_dir(&blobs_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
            if is_valid_sha256_hex(&name) && !seen.contains(&name) {
                let _ = std::fs::remove_file(entry.path());
            }
        }
    }
    emit_hot_progress(
        app,
        "ready",
        total_bytes,
        Some(total_bytes),
        Some(100),
        "Frontend update ready.",
    );
    Ok(crate::updater::InstallUpdateOutcome {
        status: "hot_applied".to_string(),
        message: format!(
            "Frontend update v{} is ready. Reloading the interface...",
            manifest.bundle_version
        ),
    })
}

pub fn rollback_frontend_hot_update(app: &AppHandle) -> Result<(), String> {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to find the app data folder: {e}"))?;
    clear_active_hot_bundle(&app_data_dir);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn manifest_with(file: FrontendBundleFile) -> FrontendBundleManifest {
        FrontendBundleManifest {
            bundle_version: "1.0.1".to_string(),
            min_core_version: "0.0.1".to_string(),
            max_core_version: "99.0.0".to_string(),
            entry_js: "/assets/index.js".to_string(),
            entry_css: vec![],
            notes: String::new(),
            pub_date: String::new(),
            files: vec![file],
        }
    }

    fn good_file() -> FrontendBundleFile {
        FrontendBundleFile {
            path: "assets/index.js".to_string(),
            sha256: "a".repeat(64),
            size: 10,
            url: "https://github.com/itsmebillah/headquarter/releases/download/v1/index.js"
                .to_string(),
        }
    }

    #[test]
    fn valid_manifest_passes() {
        assert!(validate_manifest(&manifest_with(good_file())).is_ok());
    }

    #[test]
    fn missing_or_bad_sha256_is_rejected() {
        let mut f = good_file();
        f.sha256 = String::new();
        assert!(validate_manifest(&manifest_with(f)).is_err());
        let mut f = good_file();
        f.sha256 = "not-a-hash".to_string();
        assert!(validate_manifest(&manifest_with(f)).is_err());
    }

    #[test]
    fn foreign_download_url_is_rejected() {
        for url in [
            "https://github.com/other/headquarter/releases/download/v1/index.js",
            "https://example.com/itsmebillah/headquarter/releases/download/v1/index.js",
            "http://github.com/itsmebillah/headquarter/releases/download/v1/index.js",
        ] {
            let mut f = good_file();
            f.url = url.to_string();
            assert!(validate_manifest(&manifest_with(f)).is_err(), "{url}");
        }
    }

    #[test]
    fn unsafe_path_and_incompatible_core_are_rejected() {
        let mut f = good_file();
        f.path = "../index.js".to_string();
        assert!(validate_manifest(&manifest_with(f)).is_err());
        let mut m = manifest_with(good_file());
        m.min_core_version = "99.0.0".to_string();
        assert!(validate_manifest(&m).is_err());
    }
}
