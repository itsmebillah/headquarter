//! Built-in Brain direct orchestration, split out of `mcp_bridge` (which is
//! desktop-only) so brain dispatch also works on Android/mobile. The tool
//! whitelist and parsing rules are unchanged.

use crate::session_manager::SessionManager;
use serde_json::{json, Value};
use std::sync::Arc;

// ---------------------------------------------------------------------------
// Built-in Brain direct orchestration (ported/adapted from upstream f0d0800).
// The local Built-in Brain may emit a ```brain_dispatch fenced JSON block
// (single object or up to 4 items) to ask accounts / send to a group / list
// status / save a note. Only the whitelisted hq_* tools below can run; the
// block is stripped from the displayed reply and results are appended.
// ---------------------------------------------------------------------------

pub const BRAIN_ORCHESTRATION_TOOLS: &[&str] = &[
  "hq_list_accounts",
  "hq_list_groups",
  "hq_ask_account",
  "hq_send_group",
  "hq_upsert_note",
];

pub fn is_brain_orchestration_tool(name: &str) -> bool {
  BRAIN_ORCHESTRATION_TOOLS.contains(&name.trim())
}

#[cfg_attr(not(desktop), allow(dead_code))] // used via mcp_bridge re-export on desktop
pub fn brain_orchestration_tool_schemas() -> Vec<Value> {
  let schema = |name: &str, desc: &str, props: Value, required: Value| {
    json!({
      "type": "function",
      "function": {
        "name": name,
        "description": desc,
        "parameters": { "type": "object", "properties": props, "required": required }
      }
    })
  };
  vec![
    schema("hq_list_accounts", "List signed-in accounts (alias, provider, uuid, video cooldown).", json!({}), json!([])),
    schema("hq_list_groups", "List group chats (id, name, member count).", json!({}), json!([])),
    schema("hq_ask_account", "Send a direct message to one account by alias or uuid.",
      json!({ "alias": {"type":"string"}, "uuid": {"type":"string"}, "provider": {"type":"string"}, "prompt": {"type":"string"} }),
      json!(["prompt"])),
    schema("hq_send_group", "Send a message to a group chat by group id or name.",
      json!({ "group_id": {"type":"string"}, "group_name": {"type":"string"}, "prompt": {"type":"string"} }),
      json!(["prompt"])),
    schema("hq_upsert_note", "Create or update a note.",
      json!({ "title": {"type":"string"}, "content": {"type":"string"} }),
      json!(["content"])),
  ]
}

pub fn summarize_brain_orchestration_tool(name: &str, args: &Value) -> String {
  let target = args.get("alias").and_then(|v| v.as_str())
    .or_else(|| args.get("group_name").and_then(|v| v.as_str()))
    .or_else(|| args.get("group_id").and_then(|v| v.as_str()))
    .or_else(|| args.get("title").and_then(|v| v.as_str()))
    .unwrap_or("");
  if target.is_empty() { name.to_string() } else { format!("{name}: {target}") }
}

fn push_brain_dispatch_value(val: &Value, out: &mut Vec<(String, Value)>) {
  const MAX_DISPATCH: usize = 4;
  if out.len() >= MAX_DISPATCH { return; }
  match val {
    Value::Array(items) => {
      for item in items { push_brain_dispatch_value(item, out); }
    }
    Value::Object(_) => {
      let tool = val.get("tool").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
      if !is_brain_orchestration_tool(&tool) { return; }
      let args = val.get("args").cloned().unwrap_or_else(|| json!({}));
      out.push((tool, args));
    }
    _ => {}
  }
}

/// Parse ```brain_dispatch blocks; non-whitelisted tools are dropped, cap 4.
pub fn parse_brain_dispatch_blocks(text: &str) -> Vec<(String, Value)> {
  let mut out = Vec::new();
  let mut rest = text;
  while let Some(start) = rest.find("```") {
    let after = &rest[start + 3..];
    let Some(nl) = after.find('\n') else { break };
    let lang = after[..nl].trim();
    let body_start = &after[nl + 1..];
    let Some(end) = body_start.find("```") else { break };
    if lang.eq_ignore_ascii_case("brain_dispatch") {
      if let Ok(parsed) = serde_json::from_str::<Value>(body_start[..end].trim()) {
        push_brain_dispatch_value(&parsed, &mut out);
      }
    }
    rest = &body_start[end + 3..];
    if out.len() >= 4 { break; }
  }
  out
}

pub fn strip_brain_dispatch_blocks_for_display(text: &str) -> String {
  let mut out = String::new();
  let mut rest = text;
  loop {
    let Some(start) = rest.find("```") else { out.push_str(rest); break };
    let after = &rest[start + 3..];
    let Some(nl) = after.find('\n') else { out.push_str(rest); break };
    let lang = after[..nl].trim();
    let body_start = &after[nl + 1..];
    let Some(end) = body_start.find("```") else { out.push_str(rest); break };
    if lang.eq_ignore_ascii_case("brain_dispatch") {
      out.push_str(&rest[..start]);
    } else {
      out.push_str(&rest[..start + 3 + nl + 1 + end + 3]);
    }
    rest = &body_start[end + 3..];
  }
  out.trim().to_string()
}

pub fn brain_dispatch_prompt() -> &'static str {
  "You are the Built-in Brain orchestration hub in Headquarter. Only when the user explicitly asks you to direct/ask other AI accounts or a group chat, or to check account/group status, emit a ```brain_dispatch code block (single JSON object or array of up to 4). Tools: hq_list_accounts, hq_list_groups, hq_ask_account {alias|uuid, provider?, prompt}, hq_send_group {group_id|group_name, prompt}, hq_upsert_note {title, content}. Example: {\"tool\":\"hq_ask_account\",\"args\":{\"alias\":\"Muse1\",\"prompt\":\"hello\"}}. For normal conversation, reply directly without any code block."
}

pub async fn execute_brain_orchestration_tool(
  mgr: &Arc<SessionManager>,
  app: &tauri::AppHandle,
  tool_name: &str,
  args: &Value,
) -> Result<String, String> {
  if !is_brain_orchestration_tool(tool_name) {
    return Err(format!("Tool not allowed: {tool_name}"));
  }
  let snap = mgr.get_snapshot().await;
  match tool_name {
    "hq_list_accounts" => {
      let now = crate::storage::now_ms();
      let rows: Vec<String> = snap.accounts.iter().map(|a| {
        let cooled = a.video_quota_cooldown_until_ms.is_some_and(|u| u > now);
        format!("- {} ({}, {}){}", a.alias, a.provider_id.as_str(), a.uuid,
          if cooled { " [video cooldown]" } else { "" })
      }).collect();
      Ok(if rows.is_empty() { "No accounts.".to_string() } else { rows.join("\n") })
    }
    "hq_list_groups" => {
      let rows: Vec<String> = snap.group_chats.iter()
        .map(|g| format!("- {} ({}, {} members)", g.name, g.id, g.members.len()))
        .collect();
      Ok(if rows.is_empty() { "No group chats.".to_string() } else { rows.join("\n") })
    }
    "hq_ask_account" => {
      let prompt = args.get("prompt").and_then(|v| v.as_str()).unwrap_or("").trim();
      if prompt.is_empty() { return Err("prompt is required".to_string()); }
      let alias = args.get("alias").and_then(|v| v.as_str()).unwrap_or("").trim();
      let uuid_arg = args.get("uuid").and_then(|v| v.as_str()).unwrap_or("").trim();
      let provider_arg = args.get("provider").and_then(|v| v.as_str()).unwrap_or("").trim();
      let acc = snap.accounts.iter().find(|a| {
        (!uuid_arg.is_empty() && a.uuid.eq_ignore_ascii_case(uuid_arg))
          || (!alias.is_empty() && a.alias.eq_ignore_ascii_case(alias)
              && (provider_arg.is_empty() || a.provider_id.as_str() == provider_arg))
      }).ok_or_else(|| "Account not found (check alias/uuid)".to_string())?;
      let (pid, uuid, label) = (acc.provider_id.as_str().to_string(), acc.uuid.clone(), acc.alias.clone());
      mgr.send_direct_message(app, &pid, &uuid, prompt, None).await?;
      Ok(format!("Sent to {label}. Reply will appear in that direct chat."))
    }
    "hq_send_group" => {
      let prompt = args.get("prompt").and_then(|v| v.as_str()).unwrap_or("").trim();
      if prompt.is_empty() { return Err("prompt is required".to_string()); }
      let gid = args.get("group_id").and_then(|v| v.as_str()).unwrap_or("").trim();
      let gname = args.get("group_name").and_then(|v| v.as_str()).unwrap_or("").trim();
      let grp = snap.group_chats.iter().find(|g| {
        (!gid.is_empty() && g.id == gid) || (!gname.is_empty() && g.name.eq_ignore_ascii_case(gname))
      }).ok_or_else(|| "Group not found (check group_id/group_name)".to_string())?;
      let (id, label) = (grp.id.clone(), grp.name.clone());
      mgr.send_group_message(app, id, prompt.to_string(), None, None, None, None, None).await?;
      Ok(format!("Sent to group {label}."))
    }
    "hq_upsert_note" => {
      let title = args.get("title").and_then(|v| v.as_str()).unwrap_or("").trim();
      let content = args.get("content").and_then(|v| v.as_str()).unwrap_or("").trim();
      if content.is_empty() { return Err("content is required".to_string()); }
      mgr.upsert_note(app, None, title, content, Vec::new(), false, Some("Built-in Brain")).await?;
      Ok("Note saved.".to_string())
    }
    _ => Err(format!("Tool not allowed: {tool_name}")),
  }
}

#[cfg(test)]
mod brain_dispatch_tests {
  use super::*;
  #[test]
  fn schemas_cover_whitelisted_tools() {
    let schemas = brain_orchestration_tool_schemas();
    assert_eq!(schemas.len(), BRAIN_ORCHESTRATION_TOOLS.len());
    for s in &schemas {
      let name = s["function"]["name"].as_str().unwrap();
      assert!(is_brain_orchestration_tool(name));
    }
  }
  #[test]
  fn parse_and_strip_filters_and_caps() {
    let sample = "Working on it.\n```brain_dispatch\n[{\"tool\":\"hq_list_accounts\",\"args\":{}},{\"tool\":\"evil_tool\",\"args\":{}},{\"tool\":\"hq_send_group\",\"args\":{\"group_name\":\"Team\",\"prompt\":\"hi\"}}]\n```\nDone.";
    let parsed = parse_brain_dispatch_blocks(sample);
    assert_eq!(parsed.len(), 2);
    assert_eq!(parsed[0].0, "hq_list_accounts");
    let stripped = strip_brain_dispatch_blocks_for_display(sample);
    assert!(!stripped.contains("brain_dispatch"));
    assert!(stripped.contains("Working on it."));
  }
}
