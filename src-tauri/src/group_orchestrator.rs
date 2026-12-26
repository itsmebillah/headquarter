use crate::storage::AccountKey;
use serde::Deserialize;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CommanderWorker {
  pub key: AccountKey,
  pub slot: String,
  pub alias: String,
  pub provider_short: String,
  pub display_tag: String,
  pub role: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CommanderDispatch {
  pub target_member: AccountKey,
  pub target_slot: String,
  pub target_alias: String,
  pub target_display_tag: String,
  pub instruction: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CommanderPlan {
  Dispatch {
    summary: String,
    tasks: Vec<CommanderDispatch>,
  },
  FinalAnswer(String),
}

#[derive(Debug, Deserialize)]
struct DispatchEnvelope {
  #[serde(default)]
  summary: Option<String>,
  tasks: Vec<DispatchItem>,
}

#[derive(Debug, Deserialize)]
struct DispatchItem {
  #[serde(default, alias = "target", alias = "name")]
  member: String,
  #[serde(default, alias = "instruction", alias = "prompt")]
  task: String,
}

const MAX_DISPATCHES_PER_ROUND: usize = 6;

pub fn slot_label(index: usize) -> String {
  if index < 26 {
    ((b'A' + index as u8) as char).to_string()
  } else {
    format!("M{}", index + 1)
  }
}

pub fn build_commander_system_instruction(
  round: u8,
  max_rounds: u8,
  user_goal: &str,
  workers: &[CommanderWorker],
  is_hark: bool,
) -> String {
  let goal_trim = user_goal.trim();
  if workers.is_empty() {
    return goal_trim.to_string();
  }

  let first_slot = workers[0].slot.as_str();
  if is_hark {
    let example_lines = if workers.len() >= 2 {
      let second_slot = workers[1].slot.as_str();
      format!(
        "@{first_slot}: {first_slot}\n@{second_slot}: {second_slot}"
      )
    } else {
      format!("@{first_slot}: {first_slot}")
    };
    let roster = workers
      .iter()
      .map(|w| match w.role.as_deref().map(str::trim).filter(|r| !r.is_empty()) {
        Some(r) => format!("- {}(: {})", w.slot, r),
        None => format!("- {}", w.slot),
      })
      .collect::<Vec<_>>()
      .join("\n");

    return format!(
      "MeParallel, MeDone: \n\n: {goal_trim}\n\n: \n{roster}\n\n: \n1. , All. \n2. : \n{example_lines}\n3. (''), . "
    );
  }

  let worker_tag = |w: &CommanderWorker| -> String {
    let tag = w.display_tag.trim().trim_start_matches('@');
    if !tag.is_empty() {
      return tag.to_string();
    }
    let alias = w.alias.trim();
    if !alias.is_empty() {
      alias.to_string()
    } else {
      w.provider_short.trim().to_string()
    }
  };

  let first_tag = worker_tag(&workers[0]);
  let example_lines = if workers.len() >= 2 {
    let second_tag = worker_tag(&workers[1]);
    format!(
      "@{first_tag}:  {first_tag} \n@{second_tag}:  {second_tag} "
    )
  } else {
    format!("@{first_tag}:  {first_tag} ")
  };

  let roster = workers
    .iter()
    .map(|w| {
      let tag = worker_tag(w);
      match w.role.as_deref().map(str::trim).filter(|r| !r.is_empty()) {
        Some(r) => format!("- @{tag}(: {r})"),
        None => format!("- @{tag}"),
      }
    })
    .collect::<Vec<_>>()
    .join("\n");

  format!(
    "( {round}/{max_rounds} ), MembersParallel. \n\n: \n{goal_trim}\n\n: \n{roster}\n\n: \n1. , All. \n2. ( @ Members,  A/B ): \n{example_lines}\n3. (''), . "
  )
}

pub fn build_worker_task_instruction(
  _commander_alias: &str,
  user_goal: &str,
  subtask: &str,
  is_hark: bool,
) -> String {
  let goal_clip: String = user_goal.trim().chars().take(1200).collect();
  let task_clip: String = subtask.trim().chars().take(3000).collect();
  if is_hark {
    format!(
      ": \n{goal_clip}\n\nDone: \n{task_clip}\n\n, . "
    )
  } else {
    format!(
      ": \n{goal_clip}\n\n: \n{task_clip}\n\nDone, . "
    )
  }
}

pub fn build_commander_synthesis_instruction(
  round: u8,
  max_rounds: u8,
  user_goal: &str,
  results: &[(String, String, Result<String, String>)],
  is_hark: bool,
) -> String {
  let goal_clip: String = user_goal.trim().chars().take(1000).collect();
  let mut parts = Vec::with_capacity(results.len());
  for (slot, label, res) in results {
    let header = if is_hark {
      format!("### {slot} ")
    } else {
      let clean_label = label.trim().trim_start_matches('@');
      if clean_label.is_empty() {
        format!("###  @{slot} ")
      } else {
        format!("### @{clean_label} ")
      }
    };
    match res {
      Ok(txt) => {
        let body: String = txt.trim().chars().take(2800).collect();
        parts.push(format!("{header}\n{body}"));
      }
      Err(err) => {
        parts.push(format!("{header}\n[Failed: {err}]"));
      }
    }
  }
  let joined = parts.join("\n\n");

  if is_hark {
    let round_hint = if round < max_rounds {
      ", Me( `@A:` ); Failed,  `@A: ` . "
    } else {
      ", Me( `@A:` ). "
    };
    return format!(
      ": \n{goal_clip}\n\n: \n{joined}\n\n{round_hint}"
    );
  }

  let first_example = results
    .first()
    .map(|(_, lbl, _)| lbl.trim().trim_start_matches('@'))
    .filter(|s| !s.is_empty())
    .unwrap_or("Members");
  let round_hint = if round < max_rounds {
    format!(
      " {round}/{max_rounds} : , ( `@{first_example}:` ); Failed,  `@{first_example}: ` Continue. "
    )
  } else {
    format!(
      "This roundLimit( {round}/{max_rounds} ), Members, ( `@{first_example}:` ). "
    )
  };
  format!(
    ": \n{goal_clip}\n\n: \n{joined}\n\n{round_hint}"
  )
}

fn strip_trailing_parens(raw: &str) -> &str {
  let trimmed = raw.trim();
  for (open, close) in [('(',')'), ('(',')')] {
    if trimmed.ends_with(close) {
      if let Some(pos) = trimmed.rfind(open) {
        let prefix = trimmed[..pos].trim();
        if !prefix.is_empty() {
          return prefix;
        }
      }
    }
  }
  trimmed
}

fn normalize_parens(raw: &str) -> String {
  raw.replace('(', "(").replace(')', ")")
}

fn match_worker<'a>(
  raw_name: &str,
  workers: &'a [CommanderWorker],
  commander_key: &AccountKey,
  allow_bare_slot: bool,
) -> Option<&'a CommanderWorker> {
  let trimmed = raw_name
    .trim()
    .trim_matches(['*','_','`'])
    .trim();
  if trimmed.is_empty() {
    return None;
  }

  let has_at = trimmed.starts_with('@');
  let clean = trimmed.trim_start_matches('@').trim();
  if clean.is_empty() {
    return None;
  }

  let norm_clean = normalize_parens(clean);
  if let Some(found) = workers.iter().find(|w| {
    if w.key == *commander_key {
      return false;
    }
    let tag = w.display_tag.trim().trim_start_matches('@');
    !tag.is_empty()
      && (tag.eq_ignore_ascii_case(clean)
        || normalize_parens(tag).eq_ignore_ascii_case(&norm_clean))
  }) {
    return Some(found);
  }

  let base_candidate = strip_trailing_parens(clean);
  let slot_candidate = if let Some(rest) = base_candidate.strip_prefix("") {
    Some(rest.trim())
  } else if has_at || allow_bare_slot {
    Some(base_candidate)
  } else {
    None
  };

  // 1. Unique slot match (e.g. @A, A, @A, or bare A when allow_bare_slot=true)
  if let Some(slot_cand) = slot_candidate {
    if !slot_cand.is_empty() {
      if let Some(found) = workers
        .iter()
        .find(|w| w.key != *commander_key && w.slot.eq_ignore_ascii_case(slot_cand))
      {
        return Some(found);
      }
    }
  }

  // 2. Exact alias match
  if let Some(found) = workers.iter().find(|w| {
    w.key != *commander_key
      && (w.alias.trim().eq_ignore_ascii_case(clean)
        || w.alias.trim().eq_ignore_ascii_case(base_candidate))
  }) {
    return Some(found);
  }

  // 3. Unique prefix match (e.g. Cue role name before "·" or partial unique prefix)
  let lower = base_candidate.to_ascii_lowercase();
  if lower.chars().count() >= 2 {
    let prefix_matches: Vec<&CommanderWorker> = workers
      .iter()
      .filter(|w| {
        if w.key == *commander_key {
          return false;
        }
        let a_trim = w.alias.trim();
        let a_low = a_trim.to_ascii_lowercase();
        !a_low.is_empty() && a_low.starts_with(&lower)
      })
      .collect();
    if prefix_matches.len() == 1 {
      return Some(prefix_matches[0]);
    }
  }
  None
}

fn strip_list_prefix(line: &str) -> &str {
  let mut s = line.trim_start();
  loop {
    let before = s;
    for marker in ["- ", "* ", "• "] {
      if let Some(rest) = s.strip_prefix(marker) {
        s = rest.trim_start();
      }
    }
    let digit_len = s.bytes().take_while(|b| b.is_ascii_digit()).count();
    if digit_len > 0 && digit_len <= 2 {
      let after_digits = &s[digit_len..];
      if let Some(rest) = after_digits
        .strip_prefix('.')
        .or_else(|| after_digits.strip_prefix(')'))
        .or_else(|| after_digits.strip_prefix(','))
      {
        if !rest.is_empty() {
          s = rest.trim_start();
        }
      }
    }
    if s == before {
      break;
    }
  }
  s
}

fn parse_directive_line<'a>(
  raw_line: &str,
  workers: &'a [CommanderWorker],
  commander_key: &AccountKey,
) -> Option<(&'a CommanderWorker, String)> {
  let after_list = strip_list_prefix(raw_line);
  let s = after_list.trim_start_matches(['*','_','`']).trim_start();
  if !(s.starts_with('@') || s.starts_with("")) {
    return None;
  }

  let (colon_pos, colon_len) = match (s.find(':'), s.find(':')) {
    (Some(a), Some(b)) => {
      if a < b {
        (a, 1)
      } else {
        (b, ':'.len_utf8())
      }
    }
    (Some(a), None) => (a, 1),
    (None, Some(b)) => (b, ':'.len_utf8()),
    (None, None) => return None,
  };

  let before = s[..colon_pos].trim().trim_end_matches(['*','_','`']).trim();
  if before.is_empty()
    || before.chars().count() > 96
        || before.contains(['.', '!', '?', ',', ';'])
  {
    return None;
  }

  let worker = match_worker(before, workers, commander_key, false)?;
  let after = s[colon_pos + colon_len..]
    .trim_start_matches(['*','_','`'])
    .trim();
  Some((worker, after.to_string()))
}

fn extract_dispatch_fenced_block(reply: &str) -> Option<(&str, &str)> {
  let mut fenced: Vec<(usize, String, &str)> = Vec::new();
  let mut offset = 0usize;
  while let Some(rel_start) = reply[offset..].find("```") {
    let start = offset + rel_start;
    let after_open = &reply[start + 3..];
    let Some(nl) = after_open.find('\n') else {
      break;
    };
    let lang = after_open[..nl].trim().to_ascii_lowercase();
    let body_offset = start + 3 + nl + 1;
    let Some(rel_end) = reply[body_offset..].find("```") else {
      break;
    };
    let block = reply[body_offset..body_offset + rel_end].trim();
    fenced.push((start, lang, block));
    offset = body_offset + rel_end + 3;
  }

  for target_lang in ["dispatch", "json", ""] {
    for (pos, lang, block) in fenced.iter().rev() {
      if lang == target_lang && serde_json::from_str::<DispatchEnvelope>(block).is_ok() {
        return Some((reply[..*pos].trim(), *block));
      }
    }
  }
  None
}

pub fn dot_dispatch_instruction(instruction: &str) -> String {
  format!(
    "{instruction}\n\n ```dispatch ,  JSON. JSON  tasks ,  member  task. member Members, task . , , tasks . "
  )
}

pub fn has_complete_dispatch(reply: &str) -> bool {
  extract_dispatch_fenced_block(reply).is_some()
}

pub fn parse_commander_plan(
  reply: &str,
  workers: &[CommanderWorker],
  commander_key: &AccountKey,
) -> CommanderPlan {
  let trimmed = reply.trim();
  if trimmed.is_empty() {
    return CommanderPlan::FinalAnswer(String::new());
  }

  let mut tasks: Vec<CommanderDispatch> = Vec::new();
  let mut seen_keys: Vec<AccountKey> = Vec::new();

  // Strategy 1: Structured JSON ```dispatch``` / ```json``` block
  if let Some((lead_text, json_block)) = extract_dispatch_fenced_block(trimmed) {
    if let Ok(env) = serde_json::from_str::<DispatchEnvelope>(json_block) {
      for item in env.tasks {
        let inst = item.task.trim().to_string();
        if inst.is_empty() {
          continue;
        }
        if let Some(w) = match_worker(&item.member, workers, commander_key, true) {
          if !seen_keys.contains(&w.key) {
            seen_keys.push(w.key.clone());
            tasks.push(CommanderDispatch {
              target_member: w.key.clone(),
              target_slot: w.slot.clone(),
              target_alias: w.alias.clone(),
              target_display_tag: w.display_tag.clone(),
              instruction: inst,
            });
            if tasks.len() >= MAX_DISPATCHES_PER_ROUND {
              break;
            }
          }
        }
      }
      if !tasks.is_empty() {
        let summary = env
          .summary
          .as_deref()
          .map(str::trim)
          .filter(|s| !s.is_empty())
          .unwrap_or(lead_text)
          .to_string();
        return CommanderPlan::Dispatch { summary, tasks };
      }
      if commander_key.provider_id.is_dot() {
        return CommanderPlan::FinalAnswer(env.summary.unwrap_or_else(|| lead_text.to_string()));
      }
    }
  }

  // Strategy 2: Inline slot / collaborator / alias directives (including markdown & multi-line continuation)
  let mut summary_lines: Vec<String> = Vec::new();
  let mut active_directive_open = false;
  let mut in_code_fence = false;

  for line in trimmed.lines() {
    let l = line.trim();
    if l.starts_with("```") {
      in_code_fence = !in_code_fence;
      active_directive_open = false;
      summary_lines.push(l.to_string());
      continue;
    }
    if in_code_fence {
      summary_lines.push(line.to_string());
      continue;
    }
    if l.is_empty() {
      active_directive_open = false;
      continue;
    }

    if let Some((w, body)) = parse_directive_line(l, workers, commander_key) {
      active_directive_open = false;
      if !seen_keys.contains(&w.key) && tasks.len() < MAX_DISPATCHES_PER_ROUND {
        seen_keys.push(w.key.clone());
        tasks.push(CommanderDispatch {
          target_member: w.key.clone(),
          target_slot: w.slot.clone(),
          target_alias: w.alias.clone(),
          target_display_tag: w.display_tag.clone(),
          instruction: body,
        });
        active_directive_open = true;
      }
      continue;
    }

    if active_directive_open {
      if let Some(last) = tasks.last_mut() {
        if last.instruction.is_empty() {
          last.instruction.push_str(l);
        } else {
          last.instruction.push('\n');
          last.instruction.push_str(l);
        }
        continue;
      }
    }

    summary_lines.push(l.to_string());
  }

  tasks.retain(|t| !t.instruction.trim().is_empty());

  if !tasks.is_empty() {
    return CommanderPlan::Dispatch {
      summary: summary_lines.join("\n"),
      tasks,
    };
  }

  CommanderPlan::FinalAnswer(trimmed.to_string())
}

fn is_word_boundary_char(ch: char) -> bool {
  ch.is_ascii_alphanumeric() || ch == '_'
}

pub fn replace_slot_mentions_for_display(reply: &str, workers: &[CommanderWorker]) -> String {
  if reply.is_empty() || workers.is_empty() {
    return reply.to_string();
  }
  let mut ordered: Vec<(&str, String)> = workers
    .iter()
    .filter_map(|w| {
      let slot = w.slot.trim();
      if slot.is_empty() {
        return None;
      }
      let tag = w.display_tag.trim().trim_start_matches('@');
      let label = if !tag.is_empty() {
        tag.to_string()
      } else {
        w.alias.trim().to_string()
      };
      if label.is_empty() {
        return None;
      }
      Some((slot, format!("@{label}")))
    })
    .collect();
  ordered.sort_by(|a, b| b.0.len().cmp(&a.0.len()));

  let mut out = String::with_capacity(reply.len() + 32);
  let mut idx = 0;
  let bytes = reply.as_bytes();
  while idx < bytes.len() {
    let rest = &reply[idx..];
    let mut matched = false;
    if rest.starts_with('@') {
      let prev_ok = reply[..idx]
        .chars()
        .next_back()
        .map(|c| !is_word_boundary_char(c))
        .unwrap_or(true);
      if prev_ok {
        let after_at = &rest[1..];
        for prefix in ["", ""] {
          if let Some(after_prefix) = after_at.strip_prefix(prefix) {
            for (slot, rep) in &ordered {
              if after_prefix.starts_with(slot) {
                let after_slot = &after_prefix[slot.len()..];
                let next_ok = after_slot
                  .chars()
                  .next()
                  .map(|c| !is_word_boundary_char(c))
                  .unwrap_or(true);
                if next_ok {
                  out.push_str(rep);
                  idx += 1 + prefix.len() + slot.len();
                  matched = true;
                  break;
                }
              }
            }
          }
          if matched {
            break;
          }
        }
      }
    } else if let Some(after_prefix) = rest.strip_prefix("") {
      for (slot, rep) in &ordered {
        if after_prefix.starts_with(slot) {
          let after_slot = &after_prefix[slot.len()..];
          let next_ok = after_slot
            .chars()
            .next()
            .map(|c| !is_word_boundary_char(c))
            .unwrap_or(true);
          if next_ok {
            out.push_str(rep);
            idx += "".len() + slot.len();
            matched = true;
            break;
          }
        }
      }
    }

    if !matched {
      if let Some(ch) = rest.chars().next() {
        out.push(ch);
        idx += ch.len_utf8();
      } else {
        break;
      }
    }
  }
  out
}

#[cfg(test)]
mod tests {
  use super::*;
  use crate::providers::ProviderId;

  fn mk(pid: ProviderId, id: &str) -> AccountKey {
    AccountKey {
      provider_id: pid,
      uuid: format!("00000000-0000-4000-8000-00000000000{id}"),
    }
  }

  fn cw(key: AccountKey, slot: &str, alias: &str, provider_short: &str, role: Option<&str>) -> CommanderWorker {
    CommanderWorker {
      key,
      slot: slot.to_string(),
      alias: alias.to_string(),
      provider_short: provider_short.to_string(),
      display_tag: alias.to_string(),
      role: role.map(ToString::to_string),
    }
  }

  fn cwd(
    key: AccountKey,
    slot: &str,
    alias: &str,
    provider_short: &str,
    display_tag: &str,
    role: Option<&str>,
  ) -> CommanderWorker {
    CommanderWorker {
      key,
      slot: slot.to_string(),
      alias: alias.to_string(),
      provider_short: provider_short.to_string(),
      display_tag: display_tag.to_string(),
      role: role.map(ToString::to_string),
    }
  }

  #[test]
  fn parse_json_dispatch_block_extracts_tasks_dedups_and_excludes_commander() {
    let cmd = mk(ProviderId::muse(), "1");
    let w1 = mk(ProviderId::hark(), "2");
    let w2 = mk(ProviderId::cue(), "3#role_code");
    let workers = vec![
      cw(w1.clone(), "A", "Hark", "Hark", None),
      cw(w2.clone(), "B", "Assistant·Cue1", "Cue", None),
    ];

    let reply = r#"MeParallel. 
```dispatch
{
  "tasks": [
    {"member": "@Muse", "task": ""},
    {"member": "Hark", "task": ""},
    {"member": "@Assistant·Cue1", "task": ""},
    {"member": "Hark", "task": "Ignore"}
  ]
}
```"#;

    let CommanderPlan::Dispatch { summary, tasks } = parse_commander_plan(reply, &workers, &cmd) else {
      panic!("expected dispatch");
    };
    assert_eq!(summary, "MeParallel. ");
    assert_eq!(tasks.len(), 2);
    assert_eq!(tasks[0].target_member, w1);
    assert_eq!(tasks[0].target_slot, "A");
    assert_eq!(tasks[0].instruction, "");
    assert_eq!(tasks[1].target_member, w2);
    assert_eq!(tasks[1].target_slot, "B");
    assert_eq!(tasks[1].instruction, "");
  }

  #[test]
  fn parse_inline_at_lines_fallback_works() {
    let cmd = mk(ProviderId::muse(), "1");
    let w1 = mk(ProviderId::hark(), "2");
    let w2 = mk(ProviderId::dot(), "3");
    let workers = vec![
      cw(w1.clone(), "A", "", "Hark", None),
      cw(w2.clone(), "B", "", "Dot", None),
    ];

    let reply = ": \n- @:  2026 Q4 \n@: ";
    let CommanderPlan::Dispatch { summary, tasks } = parse_commander_plan(reply, &workers, &cmd) else {
      panic!("expected inline dispatch");
    };
    assert_eq!(summary, ": ");
    assert_eq!(tasks.len(), 2);
    assert_eq!(tasks[0].target_member, w1);
    assert_eq!(tasks[0].instruction, " 2026 Q4 ");
    assert_eq!(tasks[1].target_member, w2);
    assert_eq!(tasks[1].instruction, "");
  }

  #[test]
  fn parse_slot_directives_disambiguates_same_alias_workers_and_multiline_bullets() {
    let cmd = mk(ProviderId::cue(), "1");
    let w_muse = mk(ProviderId::muse(), "2");
    let w_hark = mk(ProviderId::hark(), "3");
    let workers = vec![
      cw(w_muse.clone(), "A", "brave.heart.jie@gmail.com", "Muse", Some("")),
      cw(w_hark.clone(), "B", "brave.heart.jie@gmail.com", "Hark", Some("")),
    ];

    let reply = r#": , . 

1. **@A(Muse)**: 
-  Rust CLI 
- 
- **B**:  Rust Path

. "#;

    let CommanderPlan::Dispatch { summary, tasks } = parse_commander_plan(reply, &workers, &cmd) else {
      panic!("expected slot dispatch");
    };
    assert_eq!(tasks.len(), 2);
    assert_eq!(tasks[0].target_member, w_muse);
    assert_eq!(tasks[0].target_slot, "A");
    assert_eq!(tasks[0].instruction, "-  Rust CLI \n- ");
    assert_eq!(tasks[1].target_member, w_hark);
    assert_eq!(tasks[1].target_slot, "B");
    assert_eq!(tasks[1].instruction, " Rust Path");
    assert_eq!(summary, ": , . \n. ");
  }

  #[test]
  fn hark_commander_prompt_avoids_wrapper_jargon_and_emails() {
    let w1 = mk(ProviderId::muse(), "2");
    let w2 = mk(ProviderId::cue(), "3");
    let workers = vec![
      cw(w1, "A", "brave.heart.jie@gmail.com", "Muse", Some("")),
      cw(w2, "B", "user@example.com", "Cue", None),
    ];

    let prompt = build_commander_system_instruction(1, 2, "MeRust", &workers, true);
    assert!(!prompt.contains("Group chat"));
    assert!(!prompt.contains("Commander"));
    assert!(!prompt.contains(""));
    assert!(!prompt.contains(""));
    assert!(!prompt.contains("dispatch"));
    assert!(!prompt.contains("@gmail.com"));
    assert!(!prompt.contains("Muse"));
    assert!(!prompt.contains("Cue"));
    assert!(prompt.contains("A(: )"));
    assert!(prompt.contains("B"));
    assert!(prompt.contains("@A:"));
    assert!(prompt.contains("MeRust"));
  }

  #[test]
  fn plain_reply_with_bare_letter_colon_returns_final_answer() {
    let cmd = mk(ProviderId::muse(), "1");
    let w1 = mk(ProviderId::hark(), "2");
    let workers = vec![cw(w1, "A", "", "Hark", None)];
    let reply = ": \nA: \n. ";
    assert_eq!(
      parse_commander_plan(reply, &workers, &cmd),
      CommanderPlan::FinalAnswer(reply.to_string())
    );
  }

  #[test]
  fn non_hark_commander_prompt_uses_display_tags_instead_of_slot_letters() {
    let w1 = mk(ProviderId::muse(), "2");
    let w2 = mk(ProviderId::hark(), "3");
    let workers = vec![
      cwd(
        w1,
        "A",
        "brave.heart.jie@gmail.com",
        "Muse",
        "brave.heart.jie@gmail.com(Muse)",
        Some(""),
      ),
      cwd(w2, "B", "", "Hark", "", None),
    ];

    let prompt = build_commander_system_instruction(1, 2, "", &workers, false);
    assert!(prompt.contains("@brave.heart.jie@gmail.com(Muse)"));
    assert!(prompt.contains("@"));
    assert!(!prompt.contains("@A:"));
    assert!(!prompt.contains("@B:"));
  }

  #[test]
  fn parse_commander_plan_matches_disambiguated_display_tags_and_fullwidth_parens() {
    let cmd = mk(ProviderId::cue(), "1");
    let w1 = mk(ProviderId::muse(), "aa1122");
    let w2 = mk(ProviderId::muse(), "bb3344");
    let w3 = mk(ProviderId::hark(), "cc5566");
    let workers = vec![
      cwd(
        w1.clone(),
        "A",
        "brave.heart.jie@gmail.com",
        "Muse",
        "brave.heart.jie@gmail.com(Muse#000000)",
        None,
      ),
      cwd(
        w2.clone(),
        "B",
        "brave.heart.jie@gmail.com",
        "Muse",
        "brave.heart.jie@gmail.com(Muse#000000-2)",
        None,
      ),
      cwd(w3.clone(), "C", "Me", "Hark", "Me(Hark)", None),
    ];

    let reply = ": \n@brave.heart.jie@gmail.com(Muse#000000): \n- **@Me(Hark)**: ";
    let CommanderPlan::Dispatch { tasks, .. } = parse_commander_plan(reply, &workers, &cmd) else {
      panic!("expected dispatch");
    };
    assert_eq!(tasks.len(), 2);
    assert_eq!(tasks[0].target_member, w1);
    assert_eq!(tasks[0].target_display_tag, "brave.heart.jie@gmail.com(Muse#000000)");
    assert_eq!(tasks[0].instruction, "");
    assert_eq!(tasks[1].target_member, w3);
    assert_eq!(tasks[1].target_display_tag, "Me(Hark)");
    assert_eq!(tasks[1].instruction, "");
  }

  #[test]
  fn replace_slot_mentions_rewrites_hark_slots_safely() {
    let w1 = mk(ProviderId::muse(), "2");
    let w2 = mk(ProviderId::cue(), "3");
    let workers = vec![
      cwd(w1, "A", "brave.heart.jie@gmail.com", "Muse", "brave.heart.jie@gmail.com(Muse)", None),
      cwd(w2, "B", "", "Cue", "", None),
    ];

    let raw = ": \n@A: \n@B: \nA @API  user@A.com . ";
    let out = replace_slot_mentions_for_display(raw, &workers);
    assert_eq!(
      out,
      ": \n@brave.heart.jie@gmail.com(Muse): \n@: \n@brave.heart.jie@gmail.com(Muse) @API  user@A.com . "
    );
  }
}
