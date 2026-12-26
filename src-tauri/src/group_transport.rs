use crate::storage::{
  now_ms, normalize_uuid, AccountKey, ExternalAgentKind, ExternalAgentRecord,
};
#[cfg(desktop)]
use crate::storage::{
  ComputerUseApprovalMode, ComputerUseSettings, DirectApprovalOption, DirectApprovalRequest,
};
#[cfg(desktop)]
use std::future::Future;
#[cfg(desktop)]
use std::pin::Pin;
use url::Url;
use uuid::Uuid;

use serde_json::Value;
#[cfg(desktop)]
use std::io::{Read, Write};
#[cfg(desktop)]
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

#[derive(Debug, Clone)]
#[allow(dead_code)]
pub enum ResolvedMemberTransport {
  WebView { key: AccountKey },
  OpenAiApi { agent: ExternalAgentRecord },
  LocalCli { agent: ExternalAgentRecord },
}

#[allow(clippy::too_many_arguments)]
pub fn normalize_external_agent_input(
  id: Option<&str>,
  kind: ExternalAgentKind,
  name: &str,
  base_url: &str,
  api_key: &str,
  model: &str,
  command: &str,
  args: Vec<String>,
  workdir: Option<&str>,
  provider_preset: &str,
  supports_vision: bool,
  enable_computer_use: bool,
  created_at_ms: Option<u64>,
) -> Result<ExternalAgentRecord, String> {
  let clean_id = match id.map(str::trim).filter(|s| !s.is_empty()) {
    Some(raw) => normalize_uuid(raw).ok_or_else(|| "Members ID ".to_string())?,
    None => Uuid::new_v4().hyphenated().to_string(),
  };
  let clean_name: String = name.trim().chars().take(40).collect();
  if clean_name.is_empty() {
    return Err("Members".to_string());
  }

  match kind {
    ExternalAgentKind::OpenaiApi => {
      let raw_url = base_url.trim();
      if raw_url.is_empty() {
        return Err("API Base URL ".to_string());
      }
      let candidate = if raw_url.contains("://") {
        raw_url.to_string()
      } else {
        format!("https://{raw_url}")
      };
      let parsed = Url::parse(&candidate).map_err(|_| "API Base URL ".to_string())?;
      let host = parsed.host_str().unwrap_or("").to_ascii_lowercase();
      let is_local_http = parsed.scheme() == "http"
        && matches!(host.as_str(), "localhost" | "127.0.0.1" | "[::1]" | "::1");
      if parsed.scheme() != "https" && !is_local_http {
        return Err("API Base URL  https:// This device http://localhost".to_string());
      }
      if host.is_empty() {
        return Err("API Base URL ".to_string());
      }
      let clean_model: String = model.trim().chars().take(120).collect();
      if clean_model.is_empty() {
        return Err("Model Name(Model)".to_string());
      }
      Ok(ExternalAgentRecord {
        id: clean_id,
        kind,
        name: clean_name,
        base_url: parsed.to_string().trim_end_matches('/').to_string(),
        api_key: api_key.trim().chars().take(512).collect(),
        model: clean_model,
        command: String::new(),
        args: Vec::new(),
        workdir: None,
        created_at_ms: created_at_ms.unwrap_or_else(now_ms),
        provider_preset: provider_preset.trim().chars().take(40).collect(),
        supports_vision,
        enable_computer_use,
        host_device_id: None,
        host_device_name: None,
      })
    }
    ExternalAgentKind::LocalCli => {
      let clean_cmd = command.trim();
      if clean_cmd.is_empty() {
        return Err("CLI Command( claude  codex)".to_string());
      }
      if clean_cmd.contains('\n') || clean_cmd.contains('\r') || clean_cmd.contains('\0') {
        return Err("CLI Command".to_string());
      }
      if clean_cmd.chars().count() > 260 {
        return Err("CLI Command 260 ".to_string());
      }
      let clean_args: Vec<String> = args
        .into_iter()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .take(24)
        .collect();
      let clean_workdir = workdir
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.chars().take(260).collect());
      Ok(ExternalAgentRecord {
        id: clean_id,
        kind,
        name: clean_name,
        base_url: String::new(),
        api_key: String::new(),
        model: String::new(),
        command: clean_cmd.to_string(),
        args: clean_args,
        workdir: clean_workdir,
        created_at_ms: created_at_ms.unwrap_or_else(now_ms),
        provider_preset: String::new(),
        supports_vision: false,
        enable_computer_use: false,
        host_device_id: None,
        host_device_name: None,
      })
    }
  }
}

pub fn build_openai_models_endpoint(base_url: &str) -> Result<String, String> {
  let raw_url = base_url.trim();
  if raw_url.is_empty() {
    return Err("API Base URL ".to_string());
  }
  let candidate = if raw_url.contains("://") {
    raw_url.to_string()
  } else {
    format!("https://{raw_url}")
  };
  let parsed = Url::parse(&candidate).map_err(|_| "API Base URL ".to_string())?;
  let clean = parsed.to_string().trim_end_matches('/').to_string();
  let root = clean
    .strip_suffix("/chat/completions")
    .unwrap_or(&clean)
    .trim_end_matches('/');
  if root.ends_with("/models") {
    Ok(root.to_string())
  } else {
    Ok(format!("{root}/models"))
  }
}


/// Gateway model-list compat: accept OpenAI `data[].id`, plus common gateway
/// variants `models[]`, a bare array, and `name`/`model` string fields.
pub fn parse_gateway_model_list(parsed: &Value) -> Vec<String> {
  let arr = parsed.get("data").and_then(|v| v.as_array())
    .or_else(|| parsed.get("models").and_then(|v| v.as_array()))
    .or_else(|| parsed.as_array());
  let mut models: Vec<String> = arr.map(|items| {
    items.iter().filter_map(|item| {
      if let Some(s) = item.as_str() {
        return Some(s.trim().to_string());
      }
      ["id", "name", "model"].iter()
        .find_map(|k| item.get(k).and_then(|v| v.as_str()))
        .map(|s| s.trim().to_string())
    }).filter(|s| !s.is_empty()).take(200).collect()
  }).unwrap_or_default();
  models.sort();
  models.dedup();
  models
}

/// Gateway chat-response compat: content may be a string, an array of parts
/// ({type:"text",text} / {text}), or only reasoning_content on some gateways.
pub fn extract_gateway_message_text(msg_obj: &Value) -> String {
  if let Some(text) = msg_obj.get("content").and_then(|v| v.as_str()) {
    if !text.trim().is_empty() {
      return text.trim().to_string();
    }
  }
  if let Some(parts) = msg_obj.get("content").and_then(|v| v.as_array()) {
    let joined: Vec<String> = parts.iter().filter_map(|p| {
      p.as_str().map(ToString::to_string)
        .or_else(|| p.get("text").and_then(|v| v.as_str()).map(ToString::to_string))
    }).collect();
    if !joined.is_empty() {
      return joined.join("").trim().to_string();
    }
  }
  for key in ["reasoning_content", "reasoning", "text"] {
    if let Some(text) = msg_obj.get(key).and_then(|v| v.as_str()) {
      if !text.trim().is_empty() {
        return text.trim().to_string();
      }
    }
  }
  String::new()
}

/// True when a gateway 400 looks like an unsupported-parameter rejection we
/// can retry around (drop tool_choice first, then tools).
pub fn gateway_error_is_param_compat(status: u16, body: &str) -> bool {
  if status != 400 && status != 422 {
    return false;
  }
  let low = body.to_ascii_lowercase();
  ["tool_choice", "tools", "unsupported", "unknown parameter", "unrecognized", "invalid parameter", "not supported"]
    .iter().any(|k| low.contains(k))
}

pub async fn fetch_openai_models(base_url: &str, api_key: &str) -> Result<Vec<String>, String> {
  let endpoint = build_openai_models_endpoint(base_url)?;
  let client = crate::platform::new_reqwest_client_builder_with_alpn(true)
    .http1_only()
    .tcp_nodelay(true)
    .connect_timeout(Duration::from_secs(10))
    .timeout(Duration::from_secs(15))
    .build()
    .map_err(|e| format!(" HTTP Failed: {e}"))?;
  let build_req = |cli: &reqwest::Client| {
    let mut req = cli.get(&endpoint);
    if !api_key.trim().is_empty() {
      req = req.bearer_auth(api_key.trim());
    }
    req
  };
  let resp = match build_req(&client).send().await {
    Ok(r) => r,
    Err(first_err) if crate::protocol_client::is_retryable_transport_or_tls_error(&first_err) => {
      let fresh = crate::platform::new_reqwest_client_builder_with_alpn(true)
        .http1_only()
        .tcp_nodelay(true)
        .pool_max_idle_per_host(0)
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| format!(" HTTP/1.1 Failed: {e}"))?;
      build_req(&fresh)
        .send()
        .await
        .map_err(|e| format!("Fetch ModelsListFailed: {}", crate::protocol_client::format_reqwest_error(&e)))?
    }
    Err(e) => {
      return Err(format!(
        "Fetch ModelsListFailed: {}",
        crate::protocol_client::format_reqwest_error(&e)
      ));
    }
  };
  let status = resp.status();
  let raw = resp
    .text()
    .await
    .map_err(|e| format!("ModelListFailed: {e}"))?;
  if !status.is_success() {
    return Err(format!(
      "Fetch ModelsListBack HTTP {}: {}",
      status.as_u16(),
      raw.chars().take(180).collect::<String>().trim()
    ));
  }
  let parsed: Value =
    serde_json::from_str(&raw).map_err(|e| format!("ModelList JSON Failed: {e}"))?;
  let mut models: Vec<String> = parse_gateway_model_list(&parsed);
  models.sort();
  models.dedup();
  if models.is_empty() {
    return Err("BackModelList".to_string());
  }
  Ok(models)
}

#[cfg_attr(not(desktop), allow(dead_code))]
pub fn build_openai_endpoint(base_url: &str) -> String {
  let clean = base_url.trim().trim_end_matches('/');
  if clean.ends_with("/chat/completions") {
    clean.to_string()
  } else {
    format!("{clean}/chat/completions")
  }
}

pub fn extract_openai_sse_delta(line: &str) -> Option<String> {
  let trimmed = line.trim();
  let payload = trimmed.strip_prefix("data:")?.trim();
  if payload.is_empty() || payload == "[DONE]" {
    return None;
  }
  let parsed: Value = serde_json::from_str(payload).ok()?;
  let choice = parsed.get("choices")?.get(0)?;
  if let Some(text) = choice
    .get("delta")
    .and_then(|d| d.get("content"))
    .and_then(|v| v.as_str())
  {
    if !text.is_empty() {
      return Some(text.to_string());
    }
  }
  if let Some(text) = choice
    .get("message")
    .and_then(|m| m.get("content"))
    .and_then(|v| v.as_str())
  {
    if !text.is_empty() {
      return Some(text.to_string());
    }
  }
  if let Some(text) = choice.get("text").and_then(|v| v.as_str()) {
    if !text.is_empty() {
      return Some(text.to_string());
    }
  }
  None
}

#[cfg_attr(not(desktop), allow(dead_code))]
pub fn build_cli_args_and_stdin(args: &[String], prompt: &str) -> (Vec<String>, Option<String>) {
  let uses_placeholder = args.iter().any(|a| a.contains("{prompt}"));
  if uses_placeholder {
    let resolved = args
      .iter()
      .map(|a| a.replace("{prompt}", prompt))
      .collect::<Vec<_>>();
    (resolved, None)
  } else {
    (args.to_vec(), Some(prompt.to_string()))
  }
}

pub async fn execute_openai_api_turn<F>(
  agent: &ExternalAgentRecord,
  system_prompt: &str,
  user_prompt: &str,
  on_progress: F,
) -> Result<String, String>
where
  F: FnMut(String),
{
  execute_openai_api_turn_with_attachments(agent, system_prompt, user_prompt, &[], on_progress).await
}

fn infer_attachment_mime(att: &crate::protocol_client::DirectUploadAttachment) -> String {
  let raw = att.mime_type.trim();
  if !raw.is_empty() && !raw.eq_ignore_ascii_case("application/octet-stream") {
    return raw.to_string();
  }
  let ext = att
    .name
    .rsplit('.')
    .next()
    .map(|s| s.trim().to_ascii_lowercase())
    .unwrap_or_default();
  match ext.as_str() {
    "png" => "image/png".to_string(),
    "jpg" | "jpeg" => "image/jpeg".to_string(),
    "gif" => "image/gif".to_string(),
    "webp" => "image/webp".to_string(),
    "bmp" => "image/bmp".to_string(),
    "svg" => "image/svg+xml".to_string(),
    "avif" => "image/avif".to_string(),
    "ico" => "image/x-icon".to_string(),
    "heic" => "image/heic".to_string(),
    "heif" => "image/heif".to_string(),
    "pdf" => "application/pdf".to_string(),
    "mp3" => "audio/mpeg".to_string(),
    "wav" => "audio/wav".to_string(),
    "ogg" => "audio/ogg".to_string(),
    "m4a" => "audio/mp4".to_string(),
    "mp4" => "video/mp4".to_string(),
    "webm" => "video/webm".to_string(),
    _ => {
      if raw.is_empty() {
        "application/octet-stream".to_string()
      } else {
        raw.to_string()
      }
    }
  }
}

const MAX_INLINE_ATTACHMENT_BYTES: usize = 20 * 1024 * 1024;

fn load_attachment_bytes_and_b64(
  att: &crate::protocol_client::DirectUploadAttachment,
) -> Option<(Vec<u8>, String)> {
  use base64::Engine as _;
  let b64 = att.data_base64.trim();
  if !b64.is_empty() {
    if let Ok(bytes) = base64::engine::general_purpose::STANDARD.decode(b64) {
      if bytes.len() <= MAX_INLINE_ATTACHMENT_BYTES {
        return Some((bytes, b64.to_string()));
      }
    }
    return None;
  }
  let lp = att
    .local_path
    .as_deref()
    .map(str::trim)
    .filter(|s| !s.is_empty())?;
  let meta = std::fs::metadata(lp).ok()?;
  if !meta.is_file() || meta.len() as usize > MAX_INLINE_ATTACHMENT_BYTES {
    return None;
  }
  let bytes = std::fs::read(lp).ok()?;
  let encoded = base64::engine::general_purpose::STANDARD.encode(&bytes);
  Some((bytes, encoded))
}

fn build_openai_user_content(
  user_prompt: &str,
  attachments: &[crate::protocol_client::DirectUploadAttachment],
) -> Value {
  let mut parts: Vec<Value> = Vec::new();
  if !user_prompt.trim().is_empty() {
    parts.push(serde_json::json!({
      "type": "text",
      "text": user_prompt
    }));
  }
  for att in attachments {
    let loaded = load_attachment_bytes_and_b64(att);
    let sniffed = loaded
      .as_ref()
      .and_then(|(bytes, _)| crate::doc_extract::sniff_mime_from_bytes(bytes));

    if let (Some(img_mime), Some((_, b64))) = (
      sniffed.filter(|m| {
        matches!(
          *m,
          "image/png" | "image/jpeg" | "image/gif" | "image/webp"
        )
      }),
      loaded.as_ref(),
    ) {
      parts.push(serde_json::json!({
        "type": "image_url",
        "image_url": { "url": format!("data:{img_mime};base64,{b64}") }
      }));
      continue;
    }

    if sniffed == Some("application/pdf") {
      if let Some((_, b64)) = loaded.as_ref().filter(|(_, b)| !b.is_empty()) {
        let pdf_name = if att.name.to_ascii_lowercase().ends_with(".pdf") {
          att.name.clone()
        } else {
          format!("{}.pdf", att.name)
        };
        parts.push(serde_json::json!({
          "type": "file",
          "file": {
            "filename": pdf_name,
            "file_data": format!("data:application/pdf;base64,{b64}")
          }
        }));
        continue;
      }
      if let Some(doc_text) = crate::doc_extract::extract_attachment_text(att) {
        parts.push(serde_json::json!({
          "type": "text",
          "text": format!("[Attachment document: {}]\n{}", att.name, doc_text)
        }));
        continue;
      }
    }

    if let Some(doc_text) = crate::doc_extract::extract_attachment_text(att) {
      parts.push(serde_json::json!({
        "type": "text",
        "text": format!("[Attachment: {}]\n{}", att.name, doc_text)
      }));
      continue;
    }

    let display_mime = sniffed
      .map(str::to_string)
      .unwrap_or_else(|| infer_attachment_mime(att));
    let notice = if let Some(lp) = att
      .local_path
      .as_deref()
      .map(str::trim)
      .filter(|s| !s.is_empty())
    {
      format!(
        "[Attachment: {} ({display_mime}); this API does not support direct binary inline, local path: {lp}]",
        att.name
      )
    } else {
      format!(
        "[Attachment: {} ({display_mime}); this API does not support direct binary inline]",
        att.name
      )
    };
    parts.push(serde_json::json!({
      "type": "text",
      "text": notice
    }));
  }
  if parts.len() == 1
    && !user_prompt.trim().is_empty()
    && parts[0].get("type").and_then(|v| v.as_str()) == Some("text")
  {
    Value::String(user_prompt.to_string())
  } else if parts.is_empty() {
    Value::String(user_prompt.to_string())
  } else {
    Value::Array(parts)
  }
}

pub async fn execute_openai_api_turn_with_attachments<F>(
  agent: &ExternalAgentRecord,
  system_prompt: &str,
  user_prompt: &str,
  attachments: &[crate::protocol_client::DirectUploadAttachment],
  mut on_progress: F,
) -> Result<String, String>
where
  F: FnMut(String),
{
  let endpoint = build_openai_endpoint(&agent.base_url);
  let client = crate::platform::new_reqwest_client_builder_with_alpn(true)
    .http1_only()
    .tcp_nodelay(true)
    .connect_timeout(Duration::from_secs(15))
    .timeout(Duration::from_secs(120))
    .build()
    .map_err(|e| format!(" API HTTP Failed: {e}"))?;

  let mut messages = Vec::new();
  if !system_prompt.trim().is_empty() {
    messages.push(serde_json::json!({
      "role": "system",
      "content": system_prompt.trim()
    }));
  }
  messages.push(serde_json::json!({
    "role": "user",
    "content": build_openai_user_content(user_prompt, attachments)
  }));

  let body = serde_json::json!({
    "model": agent.model,
    "stream": true,
    "messages": messages,
  });

  let body_bytes = serde_json::to_vec(&body).map_err(|e| format!(" API Failed: {e}"))?;
  let build_req = |cli: &reqwest::Client| {
    let mut req = cli
      .post(&endpoint)
      .header(reqwest::header::CONTENT_TYPE, "application/json")
      .body(body_bytes.clone());
    if !agent.api_key.trim().is_empty() {
      req = req.bearer_auth(agent.api_key.trim());
    }
    req
  };

  let mut resp = match build_req(&client).send().await {
    Ok(r) => r,
    Err(first_err) if crate::protocol_client::is_pre_send_connect_or_tls_error(&first_err) => {
      let fresh_cli = crate::platform::new_reqwest_client_builder_with_alpn(true)
        .http1_only()
        .tcp_nodelay(true)
        .pool_max_idle_per_host(0)
        .connect_timeout(Duration::from_secs(15))
        .timeout(Duration::from_secs(120))
        .build()
        .map_err(|e| format!(" HTTP/1.1 API Failed: {e}"))?;
      build_req(&fresh_cli)
        .send()
        .await
        .map_err(|e| format!("Model API Failed: {}", crate::protocol_client::format_reqwest_error(&e)))?
    }
    Err(e) => {
      return Err(format!(
        "Model API Failed: {}",
        crate::protocol_client::format_reqwest_error(&e)
      ));
    }
  };

  let status = resp.status();
  if !status.is_success() {
    let raw_err = resp.text().await.unwrap_or_default();
    let msg = serde_json::from_str::<Value>(&raw_err)
      .ok()
      .and_then(|v| {
        v.get("error")
          .and_then(|e| e.get("message"))
          .and_then(|m| m.as_str())
          .map(|s| s.to_string())
      })
      .unwrap_or_else(|| raw_err.chars().take(240).collect());
    return Err(format!("HTTP {}: {}", status.as_u16(), msg.trim()));
  }

  let content_type = resp
    .headers()
    .get(reqwest::header::CONTENT_TYPE)
    .and_then(|v| v.to_str().ok())
    .unwrap_or("")
    .to_ascii_lowercase();

  if !content_type.contains("text/event-stream") && content_type.contains("json") {
    let raw_json = resp
      .text()
      .await
      .map_err(|e| format!("ModelFailed: {e}"))?;
    let parsed: Value =
      serde_json::from_str(&raw_json).map_err(|e| format!("Model JSON Failed: {e}"))?;
    let reply = parsed
      .get("choices")
      .and_then(|c| c.get(0))
      .and_then(|c0| c0.get("message"))
      .and_then(|m| m.get("content"))
      .and_then(|v| v.as_str())
      .map(|s| s.trim().to_string())
      .filter(|s| !s.is_empty())
      .ok_or_else(|| "API Back JSON ".to_string())?;
    return Ok(reply);
  }

  let mut accumulated = String::new();
  let mut line_buf: Vec<u8> = Vec::new();
  let mut raw_fallback: Vec<u8> = Vec::new();
  let mut last_emit = Instant::now()
    .checked_sub(Duration::from_secs(1))
    .unwrap_or_else(Instant::now);

  while let Some(chunk) = resp
    .chunk()
    .await
    .map_err(|e| format!(" API : {e}"))?
  {
    if raw_fallback.len() < 16384 {
      let take = (16384 - raw_fallback.len()).min(chunk.len());
      raw_fallback.extend_from_slice(&chunk[..take]);
    }
    line_buf.extend_from_slice(&chunk);
    while let Some(pos) = line_buf.iter().position(|&b| b == b'\n') {
      let line_bytes: Vec<u8> = line_buf.drain(..=pos).collect();
      let line = String::from_utf8_lossy(&line_bytes);
      if let Some(delta) = extract_openai_sse_delta(&line) {
        accumulated.push_str(&delta);
      }
    }
    if !accumulated.is_empty() && last_emit.elapsed() >= Duration::from_millis(180) {
      last_emit = Instant::now();
      on_progress(accumulated.trim().to_string());
    }
  }

  if !line_buf.is_empty() {
    let line = String::from_utf8_lossy(&line_buf);
    if let Some(delta) = extract_openai_sse_delta(&line) {
      accumulated.push_str(&delta);
    }
  }

  if accumulated.trim().is_empty() && !raw_fallback.is_empty() {
    let text_fallback = String::from_utf8_lossy(&raw_fallback);
    if let Ok(parsed) = serde_json::from_str::<Value>(text_fallback.trim()) {
      if let Some(content) = parsed
        .get("choices")
        .and_then(|c| c.get(0))
        .and_then(|c0| c0.get("message"))
        .and_then(|m| m.get("content"))
        .and_then(|v| v.as_str())
      {
        accumulated = content.to_string();
      }
    }
  }

  let final_text = accumulated.trim().to_string();
  if final_text.is_empty() {
    return Err("Model API Back".to_string());
  }
  Ok(final_text)
}

#[cfg(desktop)]
fn prune_old_screenshots(messages: &mut [Value], keep_latest: usize) {
  let screenshot_indices: Vec<usize> = messages
    .iter()
    .enumerate()
    .filter_map(|(idx, msg)| {
      if idx <= 1 || msg.get("role").and_then(|r| r.as_str()) != Some("user") {
        return None;
      }
      let has_img = msg
        .get("content")
        .and_then(|c| c.as_array())
        .map(|arr| arr.iter().any(|p| p.get("type").and_then(|t| t.as_str()) == Some("image_url")))
        .unwrap_or(false);
      has_img.then_some(idx)
    })
    .collect();
  if screenshot_indices.len() <= keep_latest {
    return;
  }
  let drop_count = screenshot_indices.len() - keep_latest;
  for idx in &screenshot_indices[..drop_count] {
    messages[*idx] = serde_json::json!({
      "role": "user",
      "content": "[,  desktop_screenshot]"
    });
  }
}

#[cfg(desktop)]
pub async fn execute_openai_computer_use_loop<FP, FA>(
  agent: &ExternalAgentRecord,
  system_prompt: &str,
  user_prompt: &str,
  attachments: &[crate::protocol_client::DirectUploadAttachment],
  settings: &ComputerUseSettings,
  mcp_servers: &[crate::storage::McpServerConfig],
  include_desktop_tools: bool,
  mut on_progress: FP,
  mut on_request_approval: FA,
) -> Result<String, String>
where
  FP: FnMut(u8, u8, String, String),
  FA: FnMut(DirectApprovalRequest) -> Pin<Box<dyn Future<Output = Result<String, String>> + Send>>,
{
  use crate::desktop_tools::{
    classify_tool_risk, desktop_tool_schemas, is_emergency_stopped,
    reset_emergency_stop, summarize_tool_call, DesktopToolRisk,
  };

  reset_emergency_stop();
  let endpoint = build_openai_endpoint(&agent.base_url);
  let mut client = crate::platform::new_reqwest_client_builder_with_alpn(true)
    .http1_only()
    .tcp_nodelay(true)
    .connect_timeout(Duration::from_secs(15))
    .timeout(Duration::from_secs(120))
    .build()
    .map_err(|e| format!(" API HTTP Failed: {e}"))?;

  let os_label = if cfg!(target_os = "macos") {
    "macOS"
  } else if cfg!(target_os = "windows") {
    "Windows"
  } else {
    "Linux"
  };
  let mcp_pool = crate::mcp_bridge::McpClientPool::new();
  let mut current_limit: u32 = u32::from(settings.max_steps.min(100));
  let has_enabled_mcp = mcp_servers.iter().any(|s| s.enabled);
  if has_enabled_mcp {
    on_progress(
      0,
      current_limit.min(255) as u8,
      " MCP ...".to_string(),
      " MCP ...".to_string(),
    );
  }
  let (mcp_schemas, mcp_bindings, mcp_warnings) = mcp_pool.discover_enabled_tools(mcp_servers).await;
  let tools = if include_desktop_tools {
    crate::mcp_bridge::build_openai_tool_schemas_with_mcp(&desktop_tool_schemas(), &mcp_schemas)
  } else {
    mcp_schemas.clone()
  };

  let mut mcp_server_summary_map: std::collections::BTreeMap<String, usize> =
    std::collections::BTreeMap::new();
  for binding in mcp_bindings.values() {
    *mcp_server_summary_map
      .entry(binding.server.name.clone())
      .or_insert(0) += 1;
  }
  let mcp_summary_note = if mcp_server_summary_map.is_empty() && mcp_warnings.is_empty() {
    String::new()
  } else {
    let mut parts = Vec::new();
    if !mcp_server_summary_map.is_empty() {
      let connected = mcp_server_summary_map
        .into_iter()
        .map(|(name, cnt)| format!("{name}({cnt} )"))
        .collect::<Vec<_>>()
        .join(", ");
      parts.push(format!(" MCP : {connected}.  function tool( `mcp__...`)Done. "));
    }
    if !mcp_warnings.is_empty() {
      parts.push(format!(
        ": Enabled MCP Failed, Failed: \n- {}",
        mcp_warnings.join("\n- ")
      ));
    }
    format!("\n\n{}", parts.join("\n"))
  };

  let base_sys = if system_prompt.trim().is_empty() {
    if include_desktop_tools {
      "'Headquarter'Assistant. "
    } else {
      "'Headquarter'Assistant,  MCP Done. "
    }
  } else {
    system_prompt.trim()
  };
  let full_sys = if include_desktop_tools {
    format!(
      "{base_sys}\n\nActions: {os_label}. \n\
      Actions. : \n\
      1.  0..1000 ( 0,0;  1000,1000). \n\
      2. : (desktop_browser, desktop_file, desktop_shell / CLI / AppleScript, desktop_clipboard  MCP Extensions)Done, Done, , ; /CLI  desktop_open / desktop_mouse / desktop_keyboard, Done. \n\
      3. /,  desktop_ui_tree ; Vision desktop_screenshot. \n\
      4. Web,  desktop_browser();  desktop_file,  {os_label}  desktop_shell Command. \n\
      5. , Actions'Headquarter'! (), Image,  desktop_send_file(path=\"...\") , Auto/ImageMessagesAttachmentCurrent chat(AutoSync). \n\
      6. Messages [AttachmentPath] ; Headquarter. Send****,  desktop_clipboard / desktop_open / Send. \n\
      7. , Done, . {mcp_summary_note}"
    )
  } else {
    format!(
      "{base_sys}\n\nActions: {os_label}. {mcp_summary_note}\n\
       MCP , Done, . "
    )
  };

  let mut messages: Vec<Value> = vec![
    serde_json::json!({
      "role": "system",
      "content": full_sys
    }),
    serde_json::json!({
      "role": "user",
      "content": build_openai_user_content(user_prompt, attachments)
    }),
  ];

  let format_step_label = |s: u32, lim: u32| -> String {
    if lim == 0 {
      format!(" {s} ")
    } else {
      format!(" {s}/{lim} ")
    }
  };
  let mut step: u32 = 0;
  let mut session_allow_gui = false;
  let mut session_allow_high_risk = false;
  let mut trace_log: Vec<String> = Vec::new();
  let mut sent_files: Vec<(String, Option<String>)> = Vec::new();
  let append_sent_files_markdown = |base: String, files: &[(String, Option<String>)]| -> String {
    if files.is_empty() {
      return base;
    }
    let mut links = Vec::new();
    for (abs_path, custom_name) in files {
      if base.contains(abs_path.as_str()) {
        continue;
      }
      let name = custom_name.clone().unwrap_or_else(|| {
        std::path::Path::new(abs_path)
          .file_name()
          .map(|s| s.to_string_lossy().to_string())
          .unwrap_or_else(|| "file".to_string())
      });
      let kind = crate::protocol_client::classify_media_kind("", None, Some(&name));
      if kind == "image" {
        links.push(format!("![{name}](<{abs_path}>)"));
      } else {
        links.push(format!("[{name}](<{abs_path}>)"));
      }
    }
    if links.is_empty() {
      base
    } else if base.trim().is_empty() {
      links.join("\n")
    } else {
      format!("{}\n\n{}", base.trim_end(), links.join("\n"))
    }
  };
  let mut consecutive_failures: u32 = 0;
  let mut gateway_compat_level: u8 = 0; // 1=drop tool_choice, 2=drop tools
  let mut last_call_sig: Option<String> = None;
  let mut repeat_count: u32 = 0;

  loop {
    step += 1;
    let step_u8 = step.min(255) as u8;
    let lim_u8 = current_limit.min(255) as u8;
    if is_emergency_stopped() {
      return Ok(", . ".to_string());
    }
    let loop_action_prefix = if include_desktop_tools {
      ""
    } else {
      ""
    };
    if step > 1 {
      let step_lbl = format_step_label(step, current_limit);
      on_progress(
        step_u8,
        lim_u8,
        "Actions...".to_string(),
        format!("{loop_action_prefix}({step_lbl}): Actions..."),
      );
    }

    let mut body = serde_json::json!({
      "model": agent.model,
      "stream": false,
      "messages": messages
    });
    if !tools.is_empty() && gateway_compat_level < 2 {
      if let Some(obj) = body.as_object_mut() {
        obj.insert("tools".to_string(), Value::Array(tools.clone()));
        if gateway_compat_level < 1 {
          obj.insert("tool_choice".to_string(), serde_json::json!("auto"));
        }
      }
    }
    let body_bytes = serde_json::to_vec(&body).map_err(|e| format!("Failed: {e}"))?;
    let build_step_req = |cli: &reqwest::Client| {
      let mut req = cli
        .post(&endpoint)
        .header(reqwest::header::CONTENT_TYPE, "application/json")
        .body(body_bytes.clone());
      if !agent.api_key.trim().is_empty() {
        req = req.bearer_auth(agent.api_key.trim());
      }
      req
    };
    let resp = match build_step_req(&client).send().await {
      Ok(r) => r,
      Err(first_err) if crate::protocol_client::is_pre_send_connect_or_tls_error(&first_err) => {
        let fresh_cli = crate::platform::new_reqwest_client_builder_with_alpn(true)
          .http1_only()
          .tcp_nodelay(true)
          .pool_max_idle_per_host(0)
          .connect_timeout(Duration::from_secs(15))
          .timeout(Duration::from_secs(120))
          .build()
          .map_err(|e| format!(" HTTP/1.1 API Failed: {e}"))?;
        client = fresh_cli;
        build_step_req(&client)
          .send()
          .await
          .map_err(|e| format!("Model API Failed: {}", crate::protocol_client::format_reqwest_error(&e)))?
      }
      Err(e) => {
        return Err(format!(
          "Model API Failed: {}",
          crate::protocol_client::format_reqwest_error(&e)
        ));
      }
    };
    let status = resp.status();
    let raw_json = resp
      .text()
      .await
      .map_err(|e| format!("ModelFailed: {e}"))?;
    if !status.is_success() {
      if gateway_compat_level < 2
        && !tools.is_empty()
        && gateway_error_is_param_compat(status.as_u16(), &raw_json)
      {
        gateway_compat_level += 1;
        step = step.saturating_sub(1);
        continue;
      }
      let msg = serde_json::from_str::<Value>(&raw_json)
        .ok()
        .and_then(|v| {
          v.get("error")
            .and_then(|e| e.get("message"))
            .and_then(|m| m.as_str())
            .map(|s| s.to_string())
        })
        .unwrap_or_else(|| raw_json.chars().take(240).collect());
      return Err(format!("HTTP {}: {}", status.as_u16(), msg.trim()));
    }

    let parsed: Value =
      serde_json::from_str(&raw_json).map_err(|e| format!("Model JSON Failed: {e}"))?;
    let msg_obj = parsed
      .get("choices")
      .and_then(|c| c.get(0))
      .and_then(|c0| c0.get("message"))
      .cloned()
      .ok_or_else(|| "API  choices[0].message".to_string())?;
    let text_content = extract_gateway_message_text(&msg_obj);
    let tool_calls = msg_obj
      .get("tool_calls")
      .and_then(|v| v.as_array())
      .cloned()
      .unwrap_or_default();

    if tool_calls.is_empty() {
      let base = if text_content.is_empty() {
        if trace_log.is_empty() {
          "ActionsDone. ".to_string()
        } else {
          trace_log.join("\n")
        }
      } else {
        text_content
      };
      return Ok(append_sent_files_markdown(base, &sent_files));
    }

    messages.push(msg_obj);
    let mut pending_screenshots: Vec<Value> = Vec::new();
    let mut has_new_image = false;

    for tc in tool_calls {
      if is_emergency_stopped() {
        return Ok(format!(
          "{}\n\n, . ",
          trace_log.join("\n")
        )
        .trim()
        .to_string());
      }
      let call_id = tc
        .get("id")
        .and_then(|v| v.as_str())
        .unwrap_or("call_0")
        .to_string();
      let func = tc.get("function").unwrap_or(&Value::Null);
      let tool_name = func
        .get("name")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
      let raw_args_owned: String = match func.get("arguments") {
        Some(Value::String(s)) => s.clone(),
        Some(other) if !other.is_null() => other.to_string(),
        _ => "{}".to_string(),
      };
      let raw_args = raw_args_owned.as_str();
      let args_val: Value = serde_json::from_str(raw_args).unwrap_or_else(|_| serde_json::json!({}));

      let mcp_binding = mcp_bindings.get(&tool_name).cloned();
      let risk = if mcp_binding.is_some() {
        DesktopToolRisk::Gui
      } else {
        classify_tool_risk(&tool_name, &args_val)
      };
      let summary = if let Some(ref b) = mcp_binding {
        format!("MCP  [{}]: {}", b.server.name, b.remote_name)
      } else {
        summarize_tool_call(&tool_name, &args_val)
      };
      let need_approval = match (settings.approval_mode, risk) {
        (_, DesktopToolRisk::ReadOnly) => false,
        (ComputerUseApprovalMode::AutoAll, _) => false,
        (ComputerUseApprovalMode::AutoGuiAskShell, DesktopToolRisk::Gui) => false,
        (ComputerUseApprovalMode::AutoGuiAskShell, DesktopToolRisk::HighRisk) => {
          !session_allow_high_risk
        }
        (ComputerUseApprovalMode::AlwaysAsk, DesktopToolRisk::Gui) => !session_allow_gui,
        (ComputerUseApprovalMode::AlwaysAsk, DesktopToolRisk::HighRisk) => {
          !session_allow_high_risk
        }
      };

      let mut approved = true;
      if need_approval {
        let step_lbl = format_step_label(step, current_limit);
        on_progress(step_u8, lim_u8, format!("Pending Confirm: {summary}"), trace_log.join("\n"));
        let approval_req = DirectApprovalRequest {
          provider: "desktop".to_string(),
          approval_id: Uuid::new_v4().hyphenated().to_string(),
          conversation_id: None,
          dispatch_id: None,
          display_hint: Some("Desktop Control".to_string()),
          message_revision: None,
          allow_always_scope: None,
          input_mode: None,
          input_placeholder: None,
          summary: format!("{step_lbl}: {summary}"),
          options: vec![
            DirectApprovalOption {
              label: "Allow this time".to_string(),
              decision: "allow_once".to_string(),
              destructive: false,
            },
            DirectApprovalOption {
              label: "Allow similar this round".to_string(),
              decision: "allow_session".to_string(),
              destructive: false,
            },
            DirectApprovalOption {
              label: "Deny".to_string(),
              decision: "deny".to_string(),
              destructive: true,
            },
          ],
        };
        let decision = on_request_approval(approval_req).await?;
        match decision.as_str() {
          "allow_once" => approved = true,
          "allow_session" => {
            approved = true;
            if risk == DesktopToolRisk::Gui {
              session_allow_gui = true;
            } else if risk == DesktopToolRisk::HighRisk {
              session_allow_high_risk = true;
            }
          }
          _ => approved = false,
        }
      }

      if is_emergency_stopped() {
        return Ok(format!(
          "{}\n\n, . ",
          trace_log.join("\n")
        )
        .trim()
        .to_string());
      }

      let compact_summary = {
        let collapsed = summary.split_whitespace().collect::<Vec<_>>().join(" ");
        if collapsed.chars().count() > 80 {
          format!("{}...", collapsed.chars().take(80).collect::<String>())
        } else {
          collapsed
        }
      };

      if !approved {
        trace_log.push(format!("• [ {step}] Deny: {compact_summary}"));
        let step_lbl = format_step_label(step, current_limit);
        on_progress(
          step_u8,
          lim_u8,
          format!("Deny: {compact_summary}"),
          format!("{loop_action_prefix}({step_lbl}): Deny {compact_summary}"),
        );
        messages.push(serde_json::json!({
          "role": "tool",
          "tool_call_id": call_id,
          "content": "DenyActions, Stop. "
        }));
        continue;
      }

      let call_sig = format!("{tool_name}::{args_val}");
      if last_call_sig.as_deref() == Some(call_sig.as_str()) {
        repeat_count += 1;
      } else {
        last_call_sig = Some(call_sig);
        repeat_count = 1;
      }
      if repeat_count >= 4 {
        return Ok(format!(
          "{}\n\n 4 ({}), Auto, Status. ",
          trace_log.join("\n"),
          compact_summary
        )
        .trim()
        .to_string());
      }

      let step_lbl = format_step_label(step, current_limit);
      on_progress(
        step_u8,
        lim_u8,
        compact_summary.clone(),
        format!("{loop_action_prefix}({step_lbl}): {compact_summary}"),
      );
      let exec_res = if let Some(ref b) = mcp_binding {
        mcp_pool
          .call_tool(b, args_val.clone())
          .await
          .map(|text| crate::desktop_tools::DesktopToolOutput {
            text,
            screenshot_jpeg_b64: None,
            outbound_file: None,
          })
      } else if include_desktop_tools {
        crate::desktop_tools::execute_desktop_tool_with_caller(
          &tool_name,
          &args_val,
          settings,
          Some("Group chatMembers"),
        )
        .await
      } else {
        Err("Off, Allow MCP Extensions. ".to_string())
      };
      match exec_res {
        Ok(out) => {
          consecutive_failures = 0;
          trace_log.push(format!("• [ {step}] {compact_summary}"));
          if let Some(file_entry) = out.outbound_file {
            if !sent_files.iter().any(|(p, _)| p == &file_entry.0) {
              sent_files.push(file_entry);
            }
          }
          messages.push(serde_json::json!({
            "role": "tool",
            "tool_call_id": call_id,
            "content": out.text
          }));
          if let Some(b64) = out.screenshot_jpeg_b64 {
            if agent.supports_vision {
              has_new_image = true;
              pending_screenshots.push(serde_json::json!({
                "role": "user",
                "content": [
                  { "type": "text", "text": format!(" {step} ( 0..1000): ") },
                  { "type": "image_url", "image_url": { "url": format!("data:image/jpeg;base64,{b64}") } }
                ]
              }));
            } else {
              pending_screenshots.push(serde_json::json!({
                "role": "user",
                "content": "ModelOffVision, ,  desktop_ui_tree. "
              }));
            }
          }
        }
        Err(err) => {
          consecutive_failures += 1;
          trace_log.push(format!("• [ {step}] Failed: {compact_summary} ({err})"));
          if consecutive_failures >= 5 {
            return Ok(format!(
              "{}\n\n 5 Failed(Recent: {err}), Auto. ",
              trace_log.join("\n")
            )
            .trim()
            .to_string());
          }
          messages.push(serde_json::json!({
            "role": "tool",
            "tool_call_id": call_id,
            "content": format!("ERROR: {err}")
          }));
        }
      }
      on_progress(
        step_u8,
        lim_u8,
        compact_summary.clone(),
        format!("{loop_action_prefix}({step_lbl}): {compact_summary}"),
      );
    }
    if !pending_screenshots.is_empty() {
      messages.extend(pending_screenshots);
      if has_new_image {
        prune_old_screenshots(&mut messages, 2);
      }
    }

    if current_limit > 0 && step >= current_limit {
      let batch: u8 = settings.max_steps.max(20);
      on_progress(
        step_u8,
        lim_u8,
        format!(" {step} Limit, Continue"),
        trace_log.join("\n"),
      );
      let checkpoint_req = DirectApprovalRequest {
        provider: "desktop".to_string(),
        approval_id: Uuid::new_v4().hyphenated().to_string(),
        conversation_id: None,
        dispatch_id: None,
        display_hint: Some("Limit".to_string()),
        message_revision: None,
        allow_always_scope: None,
        input_mode: None,
        input_placeholder: None,
        summary: format!("Applied {step} , Done, Continue? "),
        options: vec![
          DirectApprovalOption {
            label: format!("Continue {batch} more steps"),
            decision: "continue_more".to_string(),
            destructive: false,
          },
          DirectApprovalOption {
            label: "No step limit this time".to_string(),
            decision: "continue_unlimited".to_string(),
            destructive: false,
          },
          DirectApprovalOption {
            label: "Stop task".to_string(),
            decision: "stop".to_string(),
            destructive: true,
          },
        ],
      };
      let decision = on_request_approval(checkpoint_req).await?;
      match decision.as_str() {
        "continue_more" => {
          current_limit = step + u32::from(batch);
        }
        "continue_unlimited" => {
          current_limit = 0;
        }
        _ => {
          let stopped = format!(
            "{}\n\n {} . ",
            trace_log.join("\n"),
            step
          )
          .trim()
          .to_string();
          return Ok(append_sent_files_markdown(stopped, &sent_files));
        }
      }
    }
  }
}

#[cfg(desktop)]
fn build_augmented_path() -> Option<String> {
  #[cfg(unix)]
  {
    let cur = std::env::var("PATH").unwrap_or_default();
    let home = std::env::var("HOME").unwrap_or_default();
    let mut parts: Vec<String> = if cur.is_empty() {
      Vec::new()
    } else {
      cur.split(':').map(|s| s.to_string()).collect()
    };
    let mut extras = vec![
      "/opt/homebrew/bin".to_string(),
      "/usr/local/bin".to_string(),
      "/usr/bin".to_string(),
      "/bin".to_string(),
    ];
    if !home.is_empty() {
      extras.push(format!("{home}/.local/bin"));
      extras.push(format!("{home}/.npm-global/bin"));
      extras.push(format!("{home}/.cargo/bin"));
    }
    for ex in extras {
      if !parts.iter().any(|p| p == &ex) {
        parts.push(ex);
      }
    }
    Some(parts.join(":"))
  }
  #[cfg(not(unix))]
  {
    None
  }
}

#[cfg(desktop)]
fn drain_valid_utf8_prefix(buf: &mut Vec<u8>, flush_all: bool) -> String {
  if buf.is_empty() {
    return String::new();
  }
  let mut out = String::new();
  loop {
    match std::str::from_utf8(buf) {
      Ok(s) => {
        out.push_str(s);
        buf.clear();
        break;
      }
      Err(err) => {
        let valid_up_to = err.valid_up_to();
        if valid_up_to > 0 {
          if let Ok(prefix) = std::str::from_utf8(&buf[..valid_up_to]) {
            out.push_str(prefix);
          }
          buf.drain(..valid_up_to);
        }
        if let Some(err_len) = err.error_len() {
          out.push('\u{FFFD}');
          let drop_n = err_len.min(buf.len());
          buf.drain(..drop_n);
        } else {
          if flush_all && !buf.is_empty() {
            out.push('\u{FFFD}');
            buf.clear();
          }
          break;
        }
      }
    }
  }
  out
}

#[cfg(desktop)]
enum CliStreamEvent {
  Stdout(String),
  Stderr(String),
  Finished(Result<Option<i32>, String>),
}

#[cfg(desktop)]
pub async fn execute_local_cli_turn<F>(
  agent: &ExternalAgentRecord,
  full_prompt: &str,
  mut on_progress: F,
) -> Result<String, String>
where
  F: FnMut(String),
{
  let (final_args, stdin_payload) = build_cli_args_and_stdin(&agent.args, full_prompt);
  let mut cmd = Command::new(&agent.command);
  cmd.args(&final_args);
  if let Some(dir) = agent.workdir.as_deref().filter(|d| !d.trim().is_empty()) {
    cmd.current_dir(dir);
  }
  if let Some(path_val) = build_augmented_path() {
    cmd.env("PATH", path_val);
  }
  if stdin_payload.is_some() {
    cmd.stdin(Stdio::piped());
  } else {
    cmd.stdin(Stdio::null());
  }
  cmd.stdout(Stdio::piped());
  cmd.stderr(Stdio::piped());

  #[cfg(windows)]
  {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;
    cmd.creation_flags(CREATE_NO_WINDOW);
  }

  let mut child = cmd
    .spawn()
    .map_err(|e| format!("Local CLI'{}'Failed: {e}", agent.command))?;

  if let (Some(mut stdin_handle), Some(input_text)) = (child.stdin.take(), stdin_payload) {
    std::thread::spawn(move || {
      let _ = stdin_handle.write_all(input_text.as_bytes());
      let _ = stdin_handle.flush();
    });
  }

  let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel::<CliStreamEvent>();

  if let Some(mut stdout) = child.stdout.take() {
    let tx_out = tx.clone();
    std::thread::spawn(move || {
      let mut buf = [0u8; 4096];
      let mut pending: Vec<u8> = Vec::new();
      while let Ok(n) = stdout.read(&mut buf) {
        if n == 0 {
          break;
        }
        pending.extend_from_slice(&buf[..n]);
        let s = drain_valid_utf8_prefix(&mut pending, false);
        if !s.is_empty() {
          let _ = tx_out.send(CliStreamEvent::Stdout(s));
        }
      }
      let tail = drain_valid_utf8_prefix(&mut pending, true);
      if !tail.is_empty() {
        let _ = tx_out.send(CliStreamEvent::Stdout(tail));
      }
    });
  }

  if let Some(mut stderr) = child.stderr.take() {
    let tx_err = tx.clone();
    std::thread::spawn(move || {
      let mut buf = [0u8; 2048];
      let mut pending: Vec<u8> = Vec::new();
      while let Ok(n) = stderr.read(&mut buf) {
        if n == 0 {
          break;
        }
        pending.extend_from_slice(&buf[..n]);
        let s = drain_valid_utf8_prefix(&mut pending, false);
        if !s.is_empty() {
          let _ = tx_err.send(CliStreamEvent::Stderr(s));
        }
      }
      let tail = drain_valid_utf8_prefix(&mut pending, true);
      if !tail.is_empty() {
        let _ = tx_err.send(CliStreamEvent::Stderr(tail));
      }
    });
  }

  let (kill_tx, kill_rx) = std::sync::mpsc::channel::<()>();
  let tx_done = tx.clone();
  drop(tx);
  std::thread::spawn(move || {
    loop {
      match child.try_wait() {
        Ok(Some(status)) => {
          let _ = tx_done.send(CliStreamEvent::Finished(Ok(status.code())));
          return;
        }
        Ok(None) => {
          if kill_rx.try_recv().is_ok() {
            let _ = child.kill();
            let _ = child.wait();
            let _ = tx_done.send(CliStreamEvent::Finished(Err(
              "Local CLI Timeout(120 )".to_string(),
            )));
            return;
          }
          std::thread::sleep(Duration::from_millis(80));
        }
        Err(err) => {
          let _ = tx_done.send(CliStreamEvent::Finished(Err(format!(
            " CLI Sign outFailed: {err}"
          ))));
          return;
        }
      }
    }
  });

  let mut stdout_acc = String::new();
  let mut stderr_acc = String::new();
  let mut exit_result: Option<Result<Option<i32>, String>> = None;
  let mut last_emit = Instant::now()
    .checked_sub(Duration::from_secs(1))
    .unwrap_or_else(Instant::now);
  let deadline = tokio::time::Instant::now() + Duration::from_secs(120);

  loop {
    let remain = deadline.saturating_duration_since(tokio::time::Instant::now());
    if remain.is_zero() {
      let _ = kill_tx.send(());
      return Err("Local CLI Timeout(120 )".to_string());
    }
    match tokio::time::timeout(remain, rx.recv()).await {
      Ok(Some(CliStreamEvent::Stdout(chunk))) => {
        stdout_acc.push_str(&chunk);
        if last_emit.elapsed() >= Duration::from_millis(180) && !stdout_acc.trim().is_empty() {
          last_emit = Instant::now();
          on_progress(stdout_acc.trim().to_string());
        }
      }
      Ok(Some(CliStreamEvent::Stderr(chunk))) => {
        if stderr_acc.len() < 2048 {
          stderr_acc.push_str(&chunk);
        }
      }
      Ok(Some(CliStreamEvent::Finished(res))) => {
        exit_result = Some(res);
      }
      Ok(None) => break,
      Err(_) => {
        let _ = kill_tx.send(());
        return Err("Local CLI Timeout(120 )".to_string());
      }
    }
  }

  let final_out = stdout_acc.trim().to_string();
  match exit_result {
    Some(Err(timeout_err)) => Err(timeout_err),
    Some(Ok(Some(code))) if code != 0 && final_out.is_empty() => {
      let err_detail: String = stderr_acc.trim().chars().take(240).collect();
      if err_detail.is_empty() {
        Err(format!("Local CLI Sign out {code}, Back"))
      } else {
        Err(format!("CLI ({code}): {err_detail}"))
      }
    }
    _ => {
      if final_out.is_empty() {
        let err_detail: String = stderr_acc.trim().chars().take(240).collect();
        if err_detail.is_empty() {
          Err("Local CLI ".to_string())
        } else {
          Err(err_detail)
        }
      } else {
        Ok(final_out)
      }
    }
  }
}

#[cfg(test)]
mod tests {
  use super::{
    build_cli_args_and_stdin, build_openai_endpoint, extract_gateway_message_text,
    extract_openai_sse_delta, gateway_error_is_param_compat, normalize_external_agent_input,
    parse_gateway_model_list,
  };

  #[test]
  fn gateway_model_and_message_compat() {
    let v = serde_json::json!({"models":[{"name":"b-model"},{"id":"a-model"},"c-model"]});
    assert_eq!(parse_gateway_model_list(&v), vec!["a-model","b-model","c-model"]);
    let v2 = serde_json::json!([{"model":"x"}]);
    assert_eq!(parse_gateway_model_list(&v2), vec!["x"]);
    let msg = serde_json::json!({"content":[{"type":"text","text":"hi "},{"text":"there"}]});
    assert_eq!(extract_gateway_message_text(&msg), "hi there");
    let msg2 = serde_json::json!({"content":"","reasoning_content":"fallback"});
    assert_eq!(extract_gateway_message_text(&msg2), "fallback");
    assert!(gateway_error_is_param_compat(400, "unknown parameter: tool_choice"));
    assert!(!gateway_error_is_param_compat(401, "unauthorized"));
  }
  use crate::storage::ExternalAgentKind;

  #[test]
  fn openai_endpoint_and_sse_delta_parse_cleanly() {
    assert_eq!(
      build_openai_endpoint("https://api.deepseek.com/v1/"),
      "https://api.deepseek.com/v1/chat/completions"
    );
    assert_eq!(
      build_openai_endpoint("https://api.openai.com/v1/chat/completions"),
      "https://api.openai.com/v1/chat/completions"
    );

    let chunks = [
      "data: {\"choices\":[{\"delta\":{\"role\":\"assistant\"}}]}",
      "data: {\"choices\":[{\"delta\":{\"content\":\"Valkey-\"}}]}",
      "data: {\"choices\":[{\"delta\":{\"content\":\"9921\"}}]}",
      "data: [DONE]",
    ];
    let combined: String = chunks
      .iter()
      .filter_map(|line| extract_openai_sse_delta(line))
      .collect();
    assert_eq!(combined, "Valkey-9921");
  }

  #[test]
  fn cli_args_placeholder_or_stdin_fallback() {
    let (args1, stdin1) =
      build_cli_args_and_stdin(&["-p".into(), "{prompt}".into()], "hello world");
    assert_eq!(args1, vec!["-p", "hello world"]);
    assert_eq!(stdin1, None);

    let (args2, stdin2) = build_cli_args_and_stdin(&["exec".into()], "hello world");
    assert_eq!(args2, vec!["exec"]);
    assert_eq!(stdin2.as_deref(), Some("hello world"));
  }

  #[test]
  fn normalize_external_agent_validates_api_and_cli() {
    let bad_url = normalize_external_agent_input(
      None,
      ExternalAgentKind::OpenaiApi,
      "BadApi",
      "http://example.com/v1",
      "sk-1",
      "gpt-4o",
      "",
      vec![],
      None,
      "custom",
      false,
      false,
      None,
    );
    assert!(bad_url.is_err());

    let local_ok = normalize_external_agent_input(
      None,
      ExternalAgentKind::OpenaiApi,
      "LocalOllama",
      "http://127.0.0.1:11434/v1/",
      "",
      "qwen2.5",
      "",
      vec![],
      None,
      "ollama",
      true,
      true,
      None,
    )
    .expect("localhost http should succeed");
    assert_eq!(local_ok.base_url, "http://127.0.0.1:11434/v1");
    assert!(local_ok.supports_vision);
    assert!(local_ok.enable_computer_use);
    assert_eq!(
      super::build_openai_models_endpoint(&local_ok.base_url).unwrap(),
      "http://127.0.0.1:11434/v1/models"
    );
    assert_eq!(
      super::build_openai_models_endpoint("https://api.openai.com/v1/chat/completions").unwrap(),
      "https://api.openai.com/v1/models"
    );

    let cli_ok = normalize_external_agent_input(
      None,
      ExternalAgentKind::LocalCli,
      "Claude Code",
      "",
      "",
      "",
      "claude",
      vec!["-p".into()],
      Some("/tmp"),
      "",
      false,
      false,
      None,
    )
    .expect("cli agent should succeed");
    assert_eq!(cli_ok.command, "claude");
    assert_eq!(cli_ok.account_key().provider_id.as_str(), "cli");
  }

  #[cfg(desktop)]
  #[test]
  fn prune_old_screenshots_preserves_initial_user_prompt_with_image() {
    let img_part = || {
      serde_json::json!({
        "type": "image_url",
        "image_url": { "url": "data:image/jpeg;base64,abc" }
      })
    };
    let mut messages = vec![
      serde_json::json!({ "role": "system", "content": "sys" }),
      serde_json::json!({
        "role": "user",
        "content": [
          { "type": "text", "text": "OpenImageAssistant" },
          img_part()
        ]
      }),
      serde_json::json!({ "role": "user", "content": [{ "type": "text", "text": "shot1" }, img_part()] }),
      serde_json::json!({ "role": "user", "content": [{ "type": "text", "text": "shot2" }, img_part()] }),
      serde_json::json!({ "role": "user", "content": [{ "type": "text", "text": "shot3" }, img_part()] }),
    ];
    super::prune_old_screenshots(&mut messages, 2);
    assert!(messages[1]["content"].is_array());
    assert_eq!(
      messages[1]["content"][0]["text"].as_str(),
      Some("OpenImageAssistant")
    );
    assert_eq!(
      messages[2]["content"].as_str(),
      Some("[,  desktop_screenshot]")
    );
    assert!(messages[3]["content"].is_array());
    assert!(messages[4]["content"].is_array());
  }

  #[test]
  fn build_openai_user_content_routes_attachments_by_sniffed_bytes() {
    use base64::Engine as _;
    let mk = |name: &str, mime: &str, bytes: &[u8]| crate::protocol_client::DirectUploadAttachment {
      name: name.to_string(),
      mime_type: mime.to_string(),
      data_base64: base64::engine::general_purpose::STANDARD.encode(bytes),
      size: bytes.len(),
      local_path: None,
      extracted_text: None,
    };

    let pdf_out = super::build_openai_user_content(
      "Summarize",
      &[mk("blob", "application/octet-stream", b"%PDF-1.7\n1 0 obj\n<<>>\nendobj\n")],
    );
    assert_eq!(pdf_out[1]["type"].as_str(), Some("file"));
    assert_eq!(pdf_out[1]["file"]["filename"].as_str(), Some("blob.pdf"));
    assert!(pdf_out[1]["file"]["file_data"]
      .as_str()
      .unwrap()
      .starts_with("data:application/pdf;base64,"));

    let png_out = super::build_openai_user_content(
      "Look at image",
      &[mk("img_blob", "application/octet-stream", b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR")],
    );
    assert_eq!(png_out[1]["type"].as_str(), Some("image_url"));
    assert!(png_out[1]["image_url"]["url"]
      .as_str()
      .unwrap()
      .starts_with("data:image/png;base64,"));

    let md_out = super::build_openai_user_content(
      "Read",
      &[mk("notes_blob", "application/octet-stream", "# Plan\nFix completed".as_bytes())],
    );
    assert_eq!(md_out[1]["type"].as_str(), Some("text"));
    assert!(md_out[1]["text"].as_str().unwrap().contains("Fix completed"));

    let fake_pdf_out = super::build_openai_user_content(
      "Read",
      &[mk("fake.pdf", "application/pdf", "# Actually Markdown".as_bytes())],
    );
    assert_eq!(fake_pdf_out[1]["type"].as_str(), Some("text"));
    assert!(fake_pdf_out[1]["text"].as_str().unwrap().contains("Actually Markdown"));

    let mp3_out = super::build_openai_user_content(
      "Check",
      &[mk("clip.mp3", "application/octet-stream", b"ID3\x03\x00\x00\x00\x00\x00\x00")],
    );
    assert_eq!(mp3_out[1]["type"].as_str(), Some("text"));
    assert!(mp3_out[1]["text"].as_str().unwrap().contains("audio/mpeg"));

    let bin_out = super::build_openai_user_content(
      "Check",
      &[mk("data.bin", "application/octet-stream", &[0x00, 0x01, 0x02, 0xFF])],
    );
    assert_eq!(bin_out[1]["type"].as_str(), Some("text"));
    assert!(bin_out[1]["text"].as_str().unwrap().contains("application/octet-stream"));

    let svg_out = super::build_openai_user_content(
      "Check",
      &[mk("icon.svg", "image/svg+xml", b"<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>")],
    );
    assert_eq!(svg_out[1]["type"].as_str(), Some("text"));
    assert!(svg_out[1]["text"].as_str().unwrap().contains("<svg"));
  }
}
