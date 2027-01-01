import { invoke } from "@tauri-apps/api/core";
import { escapeHtml, t, tHtml } from "./i18n";
import type { AppSettings, ManagerSnapshot } from "./types";

// Settings -> Voice (ElevenLabs): rotating API keys, text-to-speech
// play + MP3 download, and instant voice cloning. All network calls go
// through Rust commands (the webview CSP blocks direct API fetch), and
// keys are saved through the normal app-settings store. Key rotation
// (quota finished -> next key) happens in src-tauri/src/elevenlabs.rs.

interface ElevenLabsVoice {
  voiceId: string;
  name: string;
  category: string;
}

interface ElevenLabsKeyStatus {
  index: number;
  masked: string;
  ok: boolean;
  tier?: string | null;
  characterCount?: number | null;
  characterLimit?: number | null;
  error?: string | null;
}

interface ElevenLabsTtsResult {
  audioBase64: string;
  keyIndex: number;
}

interface ElevenLabsCloneResult {
  voiceId: string;
  keyIndex: number;
}

const MODELS = [
  { id: "eleven_multilingual_v2", label: "Multilingual v2 (Bangla + English)" },
  { id: "eleven_flash_v2_5", label: "Flash v2.5 (fast)" },
  { id: "eleven_turbo_v2_5", label: "Turbo v2.5" },
];

interface VoiceTabState {
  keysDraft: string[] | null;
  voices: ElevenLabsVoice[];
  voiceId: string;
  modelId: string;
  text: string;
  busy: string;
  message: string;
  error: string;
  keyStatuses: ElevenLabsKeyStatus[];
  audioUrl: string;
  audioBlob: Blob | null;
  cloneName: string;
  cloneDescription: string;
  cloneFiles: Array<{ name: string; base64: string }>;
}

const state: VoiceTabState = {
  keysDraft: null,
  voices: [],
  voiceId: "",
  modelId: "eleven_multilingual_v2",
  text: "",
  busy: "",
  message: "",
  error: "",
  keyStatuses: [],
  audioUrl: "",
  audioBlob: null,
  cloneName: "",
  cloneDescription: "",
  cloneFiles: [],
};

function ensureDraft(settings: AppSettings): string[] {
  if (state.keysDraft === null) {
    const saved = settings.elevenlabs?.apiKeys ?? [];
    state.keysDraft = saved.length > 0 ? [...saved] : [""];
    if (!state.voiceId) state.voiceId = settings.elevenlabs?.voiceId ?? "";
    if (settings.elevenlabs?.modelId) state.modelId = settings.elevenlabs.modelId;
  }
  return state.keysDraft;
}

function base64ToBlob(base64: string, type: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

async function fileToBase64(file: File): Promise<string> {
  const buffer = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < buffer.length; i += chunk) {
    binary += String.fromCharCode(...buffer.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function renderElevenLabsTab(settings: AppSettings): string {
  const keys = ensureDraft(settings);
  const busy = state.busy !== "";
  const keyRows = keys
    .map(
      (key, i) => `
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;">
        <span class="modal-hint" style="min-width:52px;">${tHtml("Key {0}", String(i + 1))}</span>
        <input class="modal-input el-key-input" data-el-key-index="${i}" type="password"
          autocomplete="off" spellcheck="false" maxlength="512"
          placeholder="${tHtml("Paste ElevenLabs API key")}" value="${escapeHtml(key)}" />
        <button class="btn el-key-remove" data-el-key-index="${i}" type="button" ${busy ? "disabled" : ""}>${tHtml("Remove")}</button>
      </div>`
    )
    .join("");
  const statusRows = state.keyStatuses
    .map((s) => {
      if (!s.ok) {
        return `<div class="modal-hint">${tHtml("Key {0}", String(s.index + 1))} (${escapeHtml(s.masked)}): ${escapeHtml(s.error ?? t("Not working"))}</div>`;
      }
      const used = s.characterCount ?? 0;
      const limit = s.characterLimit ?? 0;
      const left = Math.max(0, limit - used);
      return `<div class="modal-hint">${tHtml("Key {0}", String(s.index + 1))} (${escapeHtml(s.masked)}${s.tier ? `, ${escapeHtml(s.tier)}` : ""}): ${tHtml("{0} credits left ({1} of {2} used)", String(left), String(used), String(limit))}</div>`;
    })
    .join("");
  const voiceOptions = state.voices
    .map(
      (v) =>
        `<option value="${escapeHtml(v.voiceId)}" ${state.voiceId === v.voiceId ? "selected" : ""}>${escapeHtml(v.name)}${v.category ? ` (${escapeHtml(v.category)})` : ""}</option>`
    )
    .join("");
  const modelOptions = MODELS.map(
    (m) =>
      `<option value="${m.id}" ${state.modelId === m.id ? "selected" : ""}>${escapeHtml(m.label)}</option>`
  ).join("");

  return `
    <div class="appearance-section">
      <div class="appearance-row-head">
        <div>
          <div class="appearance-title">${tHtml("ElevenLabs API keys")}</div>
          <div class="appearance-sub">${tHtml("Add one or more of your own keys. When a key's credits finish, the next key is used automatically. Keys stay on this device in app settings.")}</div>
        </div>
      </div>
      ${keyRows}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
        <button id="el-key-add" class="btn" type="button" ${busy ? "disabled" : ""}>${tHtml("Add another key")}</button>
        <button id="el-keys-save" class="btn primary" type="button" ${busy ? "disabled" : ""}>${state.busy === "save" ? tHtml("Saving...") : tHtml("Save keys")}</button>
        <button id="el-keys-check" class="btn" type="button" ${busy ? "disabled" : ""}>${state.busy === "check" ? tHtml("Checking...") : tHtml("Check credits")}</button>
      </div>
      ${statusRows}
    </div>

    <div class="appearance-section">
      <div class="appearance-row-head">
        <div>
          <div class="appearance-title">${tHtml("Text to speech")}</div>
          <div class="appearance-sub">${tHtml("Write text, generate the voice, listen here, or download the MP3.")}</div>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
        <button id="el-voices-load" class="btn" type="button" ${busy ? "disabled" : ""}>${state.busy === "voices" ? tHtml("Loading...") : tHtml("Load voices")}</button>
        <select id="el-voice-select" class="modal-input" style="flex:1;min-width:180px;" ${busy ? "disabled" : ""}>
          <option value="">${tHtml("Choose a voice")}</option>
          ${voiceOptions}
        </select>
        <select id="el-model-select" class="modal-input" style="min-width:180px;" ${busy ? "disabled" : ""}>${modelOptions}</select>
      </div>
      <input id="el-voice-id" class="modal-input" type="text" autocomplete="off" spellcheck="false"
        placeholder="${tHtml("Voice ID (filled when you choose a voice; you can also paste one)")}"
        value="${escapeHtml(state.voiceId)}" style="margin-bottom:8px;" />
      <textarea id="el-tts-text" class="modal-input" rows="5" maxlength="5000"
        placeholder="${tHtml("Write the text to speak (Bangla or English, up to 5000 characters)")}">${escapeHtml(state.text)}</textarea>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center;">
        <button id="el-tts-generate" class="btn primary" type="button" ${busy ? "disabled" : ""}>${state.busy === "tts" ? tHtml("Generating...") : tHtml("Generate and play")}</button>
        <button id="el-tts-download" class="btn" type="button" ${busy || !state.audioBlob ? "disabled" : ""}>${tHtml("Download MP3")}</button>
      </div>
      ${state.audioUrl ? `<audio id="el-audio" controls autoplay src="${state.audioUrl}" style="width:100%;margin-top:10px;"></audio>` : ""}
    </div>

    <div class="appearance-section">
      <div class="appearance-row-head">
        <div>
          <div class="appearance-title">${tHtml("Create a cloned voice")}</div>
          <div class="appearance-sub">${tHtml("Upload clear voice samples (MP3/WAV/M4A) to clone a voice. ElevenLabs allows cloning on paid plans; if one key cannot, the next key is tried.")}</div>
        </div>
      </div>
      <input id="el-clone-name" class="modal-input" type="text" maxlength="100"
        placeholder="${tHtml("New voice name")}" value="${escapeHtml(state.cloneName)}" style="margin-bottom:8px;" />
      <input id="el-clone-desc" class="modal-input" type="text" maxlength="500"
        placeholder="${tHtml("Description (optional)")}" value="${escapeHtml(state.cloneDescription)}" style="margin-bottom:8px;" />
      <input id="el-clone-files" class="modal-input" type="file" accept="audio/*" multiple ${busy ? "disabled" : ""} />
      ${state.cloneFiles.length ? `<div class="modal-hint">${tHtml("{0} sample file(s) ready", String(state.cloneFiles.length))}: ${escapeHtml(state.cloneFiles.map((f) => f.name).join(", "))}</div>` : ""}
      <div style="margin-top:8px;">
        <button id="el-clone-create" class="btn primary" type="button" ${busy ? "disabled" : ""}>${state.busy === "clone" ? tHtml("Creating voice...") : tHtml("Create cloned voice")}</button>
      </div>
    </div>

    ${state.message ? `<div class="modal-hint" role="status">${escapeHtml(state.message)}</div>` : ""}
    ${state.error ? `<div class="update-error-box" role="alert">${escapeHtml(state.error)}</div>` : ""}
  `;
}

async function run(
  busyKey: string,
  rerender: () => void,
  action: () => Promise<void>
): Promise<void> {
  if (state.busy) return;
  state.busy = busyKey;
  state.error = "";
  state.message = "";
  rerender();
  try {
    await action();
  } catch (err) {
    state.error = String(err);
  } finally {
    state.busy = "";
    rerender();
  }
}

export function bindElevenLabsTab(settings: AppSettings, rerender: () => void): void {
  const root = document.querySelector("#el-keys-save");
  if (!root) return;
  const keys = ensureDraft(settings);

  document.querySelectorAll<HTMLInputElement>(".el-key-input").forEach((input) => {
    input.addEventListener("input", () => {
      const index = Number(input.dataset.elKeyIndex ?? -1);
      if (index >= 0 && index < keys.length) keys[index] = input.value;
    });
  });
  document.querySelectorAll<HTMLButtonElement>(".el-key-remove").forEach((btn) => {
    btn.addEventListener("click", () => {
      const index = Number(btn.dataset.elKeyIndex ?? -1);
      if (index >= 0) keys.splice(index, 1);
      if (keys.length === 0) keys.push("");
      rerender();
    });
  });
  document.querySelector("#el-key-add")?.addEventListener("click", () => {
    keys.push("");
    rerender();
  });
  document.querySelector("#el-keys-save")?.addEventListener("click", () => {
    void run("save", rerender, async () => {
      const clean = keys.map((k) => k.trim()).filter(Boolean);
      await invoke<ManagerSnapshot>("update_elevenlabs_settings", {
        settings: {
          apiKeys: clean,
          voiceId: state.voiceId,
          modelId: state.modelId,
        },
      });
      state.keysDraft = clean.length > 0 ? [...clean] : [""];
      state.message = t("ElevenLabs keys saved ({0}).", String(clean.length));
    });
  });
  document.querySelector("#el-keys-check")?.addEventListener("click", () => {
    void run("check", rerender, async () => {
      state.keyStatuses = await invoke<ElevenLabsKeyStatus[]>("elevenlabs_check_keys");
    });
  });
  document.querySelector("#el-voices-load")?.addEventListener("click", () => {
    void run("voices", rerender, async () => {
      state.voices = await invoke<ElevenLabsVoice[]>("elevenlabs_list_voices");
      if (!state.voiceId && state.voices.length > 0) {
        state.voiceId = state.voices[0].voiceId;
      }
      state.message = t("{0} voice(s) loaded.", String(state.voices.length));
    });
  });
  document
    .querySelector<HTMLSelectElement>("#el-voice-select")
    ?.addEventListener("change", (event) => {
      state.voiceId = (event.currentTarget as HTMLSelectElement).value;
      rerender();
    });
  document
    .querySelector<HTMLSelectElement>("#el-model-select")
    ?.addEventListener("change", (event) => {
      state.modelId = (event.currentTarget as HTMLSelectElement).value;
    });
  document
    .querySelector<HTMLInputElement>("#el-voice-id")
    ?.addEventListener("input", (event) => {
      state.voiceId = (event.currentTarget as HTMLInputElement).value.trim();
    });
  document
    .querySelector<HTMLTextAreaElement>("#el-tts-text")
    ?.addEventListener("input", (event) => {
      state.text = (event.currentTarget as HTMLTextAreaElement).value;
    });
  document.querySelector("#el-tts-generate")?.addEventListener("click", () => {
    void run("tts", rerender, async () => {
      const result = await invoke<ElevenLabsTtsResult>("elevenlabs_tts", {
        text: state.text,
        voiceId: state.voiceId,
        modelId: state.modelId,
      });
      if (state.audioUrl) URL.revokeObjectURL(state.audioUrl);
      state.audioBlob = base64ToBlob(result.audioBase64, "audio/mpeg");
      state.audioUrl = URL.createObjectURL(state.audioBlob);
      state.message = t("Voice ready (used key {0}).", String(result.keyIndex + 1));
    });
  });
  document.querySelector("#el-tts-download")?.addEventListener("click", () => {
    if (!state.audioBlob) return;
    const url = URL.createObjectURL(state.audioBlob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "headquarter-voice.mp3";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  });
  document
    .querySelector<HTMLInputElement>("#el-clone-name")
    ?.addEventListener("input", (event) => {
      state.cloneName = (event.currentTarget as HTMLInputElement).value;
    });
  document
    .querySelector<HTMLInputElement>("#el-clone-desc")
    ?.addEventListener("input", (event) => {
      state.cloneDescription = (event.currentTarget as HTMLInputElement).value;
    });
  document
    .querySelector<HTMLInputElement>("#el-clone-files")
    ?.addEventListener("change", (event) => {
      const files = Array.from((event.currentTarget as HTMLInputElement).files ?? []);
      void (async () => {
        state.cloneFiles = await Promise.all(
          files.map(async (file) => ({ name: file.name, base64: await fileToBase64(file) }))
        );
        rerender();
      })();
    });
  document.querySelector("#el-clone-create")?.addEventListener("click", () => {
    void run("clone", rerender, async () => {
      const result = await invoke<ElevenLabsCloneResult>("elevenlabs_clone_voice", {
        name: state.cloneName,
        description: state.cloneDescription,
        files: state.cloneFiles,
      });
      state.voiceId = result.voiceId;
      state.message = t(
        "Cloned voice created (used key {0}). Voice ID: {1}",
        String(result.keyIndex + 1),
        result.voiceId
      );
    });
  });
}
