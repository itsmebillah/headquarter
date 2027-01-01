//! ElevenLabs voice features with rotating API keys.
//!
//! The user enters one or more of their own ElevenLabs API keys in
//! Settings -> Voice. Keys are stored with the other app settings
//! (see `storage::ElevenLabsConfig`) and are only ever sent to
//! api.elevenlabs.io in the `xi-api-key` header. They are never logged
//! and never returned to the frontend except through the settings
//! snapshot the user themselves saved (same pattern as the existing
//! brain/gateway API keys).
//!
//! Rotation: requests start from the last key that worked. When a key
//! is rejected for quota/auth/rate-limit reasons (HTTP 401/402/403/429
//! or a quota/invalid-key error body), the next key is tried
//! automatically, wrapping around, until one succeeds or all fail.

use base64::Engine;
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Duration;

const API_BASE: &str = "https://api.elevenlabs.io/v1";
const MAX_TTS_CHARS: usize = 5000;
const MAX_CLONE_TOTAL_BYTES: usize = 25 * 1024 * 1024;

/// Index of the last key that succeeded, so an exhausted key is not
/// retried first on every request.
static ACTIVE_KEY_INDEX: AtomicUsize = AtomicUsize::new(0);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ElevenLabsVoice {
  pub voice_id: String,
  pub name: String,
  pub category: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ElevenLabsKeyStatus {
  pub index: usize,
  /// Masked label only (last 4 chars), never the full key.
  pub masked: String,
  pub ok: bool,
  pub tier: Option<String>,
  pub character_count: Option<i64>,
  pub character_limit: Option<i64>,
  pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ElevenLabsTtsResult {
  pub audio_base64: String,
  /// Which saved key (0-based) produced the audio.
  pub key_index: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ElevenLabsCloneResult {
  pub voice_id: String,
  pub key_index: usize,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ElevenLabsCloneFile {
  pub name: String,
  pub base64: String,
}

fn client() -> Result<reqwest::Client, String> {
  crate::platform::new_reqwest_client_builder()
    .connect_timeout(Duration::from_secs(15))
    .timeout(Duration::from_secs(180))
    .user_agent("Headquarter")
    .build()
    .map_err(|e| format!("ElevenLabs client error: {e}"))
}

fn mask_key(key: &str) -> String {
  let tail: String = key.chars().rev().take(4).collect::<Vec<_>>().into_iter().rev().collect();
  format!("••••{tail}")
}

/// True when the failure is about this key (quota finished, invalid,
/// not allowed, rate limited) so the next key should be tried.
fn is_rotatable(status: u16, body: &str) -> bool {
  if matches!(status, 401 | 402 | 403 | 429) {
    return true;
  }
  let lower = body.to_ascii_lowercase();
  lower.contains("quota_exceeded")
    || lower.contains("invalid_api_key")
    || lower.contains("insufficient")
    || lower.contains("too_many_concurrent_requests")
}

fn error_message(status: u16, body: &str) -> String {
  let detail = serde_json::from_str::<serde_json::Value>(body)
    .ok()
    .and_then(|v| {
      let d = v.get("detail")?;
      if let Some(s) = d.as_str() {
        return Some(s.to_string());
      }
      d.get("message")
        .and_then(|m| m.as_str())
        .map(|m| m.to_string())
        .or_else(|| d.get("status").and_then(|m| m.as_str()).map(|m| m.to_string()))
    })
    .unwrap_or_else(|| body.chars().take(300).collect());
  format!("ElevenLabs error (HTTP {status}): {detail}")
}

/// Key indexes in try order: last working key first, then the rest.
fn rotation_order(key_count: usize, start: usize) -> Vec<usize> {
  if key_count == 0 {
    return Vec::new();
  }
  let start = start % key_count;
  (0..key_count).map(|i| (start + i) % key_count).collect()
}

/// Send a request, rotating through `keys` on key-related failures.
/// `make` builds a fresh request for the given key (bodies such as
/// multipart forms cannot be reused across attempts).
async fn send_rotating<F, Fut>(
  keys: &[String],
  make: F,
) -> Result<(reqwest::Response, usize), String>
where
  F: Fn(String) -> Fut,
  Fut: std::future::Future<Output = Result<reqwest::Response, reqwest::Error>>,
{
  if keys.is_empty() {
    return Err("No ElevenLabs API key saved. Add one in Settings -> Voice.".to_string());
  }
  let order = rotation_order(keys.len(), ACTIVE_KEY_INDEX.load(Ordering::Relaxed));
  let mut last_error = String::new();
  for (attempt, &index) in order.iter().enumerate() {
    let is_last = attempt + 1 == order.len();
    match make(keys[index].clone()).await {
      Ok(resp) if resp.status().is_success() => {
        ACTIVE_KEY_INDEX.store(index, Ordering::Relaxed);
        return Ok((resp, index));
      }
      Ok(resp) => {
        let status = resp.status().as_u16();
        let body = resp.text().await.unwrap_or_default();
        last_error = error_message(status, &body);
        if is_last || !is_rotatable(status, &body) {
          return Err(last_error);
        }
      }
      Err(e) => {
        // Network-level failure: another key will not fix it, but
        // trying the next one is harmless and covers per-key routing.
        last_error = format!("ElevenLabs network error: {e}");
        if is_last {
          return Err(last_error);
        }
      }
    }
  }
  Err(last_error)
}

pub async fn list_voices(keys: &[String]) -> Result<Vec<ElevenLabsVoice>, String> {
  let client = client()?;
  let (resp, _index) = send_rotating(keys, |key| {
    let client = client.clone();
    async move {
      client
        .get(format!("{API_BASE}/voices"))
        .header("xi-api-key", key)
        .send()
        .await
    }
  })
  .await?;
  let value: serde_json::Value = resp
    .json()
    .await
    .map_err(|e| format!("ElevenLabs voices response error: {e}"))?;
  let voices = value
    .get("voices")
    .and_then(|v| v.as_array())
    .map(|arr| {
      arr
        .iter()
        .filter_map(|v| {
          Some(ElevenLabsVoice {
            voice_id: v.get("voice_id")?.as_str()?.to_string(),
            name: v
              .get("name")
              .and_then(|n| n.as_str())
              .unwrap_or("Voice")
              .to_string(),
            category: v
              .get("category")
              .and_then(|n| n.as_str())
              .unwrap_or("")
              .to_string(),
          })
        })
        .collect()
    })
    .unwrap_or_default();
  Ok(voices)
}

pub async fn text_to_speech(
  keys: &[String],
  text: &str,
  voice_id: &str,
  model_id: &str,
) -> Result<ElevenLabsTtsResult, String> {
  let text = text.trim();
  if text.is_empty() {
    return Err("Enter some text first.".to_string());
  }
  if text.chars().count() > MAX_TTS_CHARS {
    return Err(format!(
      "Text is too long for one request (max {MAX_TTS_CHARS} characters)."
    ));
  }
  let voice_id = voice_id.trim();
  if voice_id.is_empty()
    || !voice_id
      .chars()
      .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
  {
    return Err("Choose a voice first (load voices, or paste a voice ID).".to_string());
  }
  let model_id = if model_id.trim().is_empty() {
    "eleven_multilingual_v2"
  } else {
    model_id.trim()
  };
  let body = serde_json::json!({
    "text": text,
    "model_id": model_id,
    "voice_settings": { "stability": 0.5, "similarity_boost": 0.75 },
  });
  let client = client()?;
  let url = format!("{API_BASE}/text-to-speech/{voice_id}?output_format=mp3_44100_128");
  let (resp, key_index) = send_rotating(keys, |key| {
    let client = client.clone();
    let url = url.clone();
    let body = body.clone();
    async move {
      client
        .post(&url)
        .header("xi-api-key", key)
        .header(reqwest::header::ACCEPT, "audio/mpeg")
        .json(&body)
        .send()
        .await
    }
  })
  .await?;
  let bytes = resp
    .bytes()
    .await
    .map_err(|e| format!("ElevenLabs audio download error: {e}"))?;
  Ok(ElevenLabsTtsResult {
    audio_base64: base64::engine::general_purpose::STANDARD.encode(&bytes),
    key_index,
  })
}

fn mime_for_name(name: &str) -> &'static str {
  let lower = name.to_ascii_lowercase();
  if lower.ends_with(".wav") {
    "audio/wav"
  } else if lower.ends_with(".m4a") {
    "audio/x-m4a"
  } else if lower.ends_with(".ogg") {
    "audio/ogg"
  } else if lower.ends_with(".flac") {
    "audio/flac"
  } else {
    "audio/mpeg"
  }
}

/// Instant voice clone: POST /v1/voices/add (multipart).
/// Note: ElevenLabs only allows cloning on paid plans; on a free key
/// this returns a plan error, and rotation then tries the next key.
pub async fn clone_voice(
  keys: &[String],
  name: &str,
  description: &str,
  files: &[ElevenLabsCloneFile],
) -> Result<ElevenLabsCloneResult, String> {
  let name = name.trim();
  if name.is_empty() {
    return Err("Give the new voice a name.".to_string());
  }
  if files.is_empty() {
    return Err("Add at least one audio sample file.".to_string());
  }
  let mut decoded: Vec<(String, Vec<u8>)> = Vec::new();
  let mut total = 0usize;
  for file in files {
    let bytes = base64::engine::general_purpose::STANDARD
      .decode(file.base64.trim())
      .map_err(|_| format!("Could not read audio file: {}", file.name))?;
    total += bytes.len();
    if total > MAX_CLONE_TOTAL_BYTES {
      return Err("Audio samples are too large (max 25 MB total).".to_string());
    }
    let safe_name = file
      .name
      .rsplit(['/', '\\'])
      .next()
      .unwrap_or("sample.mp3")
      .to_string();
    decoded.push((safe_name, bytes));
  }
  let description = description.trim().to_string();
  let client = client()?;
  let (resp, key_index) = send_rotating(keys, |key| {
    let client = client.clone();
    let decoded = decoded.clone();
    let name = name.to_string();
    let description = description.clone();
    async move {
      let mut form = reqwest::multipart::Form::new().text("name", name);
      if !description.is_empty() {
        form = form.text("description", description);
      }
      for (file_name, bytes) in decoded {
        let fallback_bytes = bytes.clone();
        let fallback_name = file_name.clone();
        let part = reqwest::multipart::Part::bytes(bytes)
          .file_name(file_name.clone())
          .mime_str(mime_for_name(&file_name))
          .unwrap_or_else(|_| {
            reqwest::multipart::Part::bytes(fallback_bytes).file_name(fallback_name)
          });
        form = form.part("files", part);
      }
      client
        .post(format!("{API_BASE}/voices/add"))
        .header("xi-api-key", key)
        .multipart(form)
        .send()
        .await
    }
  })
  .await?;
  let value: serde_json::Value = resp
    .json()
    .await
    .map_err(|e| format!("ElevenLabs clone response error: {e}"))?;
  let voice_id = value
    .get("voice_id")
    .and_then(|v| v.as_str())
    .ok_or_else(|| "ElevenLabs did not return a voice ID.".to_string())?
    .to_string();
  Ok(ElevenLabsCloneResult { voice_id, key_index })
}

/// Per-key credit check (GET /v1/user/subscription), one row per key,
/// in saved order. Never returns the full key.
pub async fn check_keys(keys: &[String]) -> Result<Vec<ElevenLabsKeyStatus>, String> {
  if keys.is_empty() {
    return Err("No ElevenLabs API key saved. Add one in Settings -> Voice.".to_string());
  }
  let client = client()?;
  let mut out = Vec::new();
  for (index, key) in keys.iter().enumerate() {
    let masked = mask_key(key);
    let result = client
      .get(format!("{API_BASE}/user/subscription"))
      .header("xi-api-key", key)
      .send()
      .await;
    let status_row = match result {
      Ok(resp) if resp.status().is_success() => {
        let value: serde_json::Value = resp.json().await.unwrap_or_default();
        ElevenLabsKeyStatus {
          index,
          masked,
          ok: true,
          tier: value
            .get("tier")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string()),
          character_count: value.get("character_count").and_then(|v| v.as_i64()),
          character_limit: value.get("character_limit").and_then(|v| v.as_i64()),
          error: None,
        }
      }
      Ok(resp) => {
        let status = resp.status().as_u16();
        let body = resp.text().await.unwrap_or_default();
        ElevenLabsKeyStatus {
          index,
          masked,
          ok: false,
          tier: None,
          character_count: None,
          character_limit: None,
          error: Some(error_message(status, &body)),
        }
      }
      Err(e) => ElevenLabsKeyStatus {
        index,
        masked,
        ok: false,
        tier: None,
        character_count: None,
        character_limit: None,
        error: Some(format!("ElevenLabs network error: {e}")),
      },
    };
    out.push(status_row);
  }
  Ok(out)
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn rotation_starts_at_last_working_key() {
    assert_eq!(rotation_order(3, 0), vec![0, 1, 2]);
    assert_eq!(rotation_order(3, 1), vec![1, 2, 0]);
    assert_eq!(rotation_order(3, 5), vec![2, 0, 1]);
    assert!(rotation_order(0, 0).is_empty());
  }

  #[test]
  fn quota_and_auth_errors_rotate() {
    assert!(is_rotatable(401, "{\"detail\":{\"status\":\"quota_exceeded\"}}"));
    assert!(is_rotatable(401, "invalid_api_key"));
    assert!(is_rotatable(429, "too_many_concurrent_requests"));
    assert!(!is_rotatable(400, "voice_not_found"));
    assert!(!is_rotatable(422, "invalid_voice_sample"));
  }

  #[test]
  fn mask_never_shows_full_key() {
    assert_eq!(mask_key("testkey1234567890abcd"), "••••abcd");
  }
}
