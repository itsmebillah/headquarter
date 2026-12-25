import { escapeHtml } from "./i18n";

/**
 * Headquarter Office — in-app virtual office for the AI team.
 *
 * Single source of truth: `officeState` below. The scene, header counters,
 * roster, side feed and notes panel all render from it, and every edit
 * (status, current task, role, plan, tasks, log entries) mutates it,
 * persists it to localStorage and re-renders. There is no simulated
 * activity feed: what you see is the stored agent data.
 */

export type OfficeAgentStatus =
  | "idle"
  | "working"
  | "waiting"
  | "blocked"
  | "done"
  | "offline";

export type OfficeTaskState = "ongoing" | "pending" | "done";

export interface OfficeTask {
  id: string;
  title: string;
  state: OfficeTaskState;
}

export interface OfficeAgent {
  id: string;
  name: string;
  role: string;
  avatar: string;
  color: string;
  desk: { x: number; y: number };
  status: OfficeAgentStatus;
  currentTask: string;
  lastReport: string;
  lastActiveAt: number;
  room: "ceo" | "manager" | "floor" | "lobby";
  plan: string;
  tasks: OfficeTask[];
}

export interface OfficeLogEntry {
  id: string;
  kind: "instruction" | "report";
  agentId: string;
  text: string;
  at: number;
}

interface OfficeState {
  agents: OfficeAgent[];
  logs: OfficeLogEntry[];
  selectedAgentId: string;
}

const OFFICE_STORAGE_KEY = "headquarter_office_v1";

export const OFFICE_STATUSES: OfficeAgentStatus[] = [
  "idle",
  "working",
  "waiting",
  "blocked",
  "done",
  "offline",
];

const STATUS_LABEL: Record<OfficeAgentStatus, string> = {
  idle: "Idle · ফাঁকা",
  working: "Working · কাজ চলছে",
  waiting: "Waiting · অপেক্ষা",
  blocked: "Blocked · আটকে আছে",
  done: "Done · শেষ",
  offline: "Offline · অফলাইন",
};

function seedState(): OfficeState {
  const now = Date.now();
  const agents: OfficeAgent[] = [
    {
      id: "masum",
      name: "Masum",
      role: "CEO",
      avatar: "👑",
      color: "#d97706",
      desk: { x: 14, y: 18 },
      status: "working",
      currentTask: "Office দেখছেন, সিদ্ধান্ত দিচ্ছেন",
      lastReport: "Office feature Headquarter app-এ add করতে বলেছেন",
      lastActiveAt: now - 2 * 60_000,
      room: "ceo",
      plan: "সব AI team এক office থেকে live দেখা ও নির্দেশ দেওয়া।",
      tasks: [
        { id: "masum-t1", title: "Team roster ঠিক করা", state: "done" },
        { id: "masum-t2", title: "Office update যাচাই করা", state: "ongoing" },
      ],
    },
    {
      id: "bro",
      name: "Bro",
      role: "Boss · Personal",
      avatar: "🧭",
      color: "#7c3aed",
      desk: { x: 82, y: 18 },
      status: "working",
      currentTask: "Team-কে নির্দেশ দিচ্ছেন, কাজ যাচাই করছেন",
      lastReport: "Dashboard fix list আর team roster পাঠিয়েছেন",
      lastActiveAt: now - 1 * 60_000,
      room: "manager",
      plan: "Masum-এর নির্দেশ team-এর মধ্যে ভাগ করে দেওয়া ও report নেওয়া।",
      tasks: [
        { id: "bro-t1", title: "Coder-কে office কাজ দেওয়া", state: "done" },
        { id: "bro-t2", title: "Office update test করা", state: "pending" },
      ],
    },
    {
      id: "coder",
      name: "Coder",
      role: "Code",
      avatar: "💻",
      color: "#2563eb",
      desk: { x: 24, y: 58 },
      status: "working",
      currentTask: "Headquarter app-এ Office feature add করা",
      lastReport: "Cleaned code তৈরি, donation বন্ধ, server ঠিকানা configurable",
      lastActiveAt: now - 30_000,
      room: "floor",
      plan: "App-এর code কাজ: feature add, fix, build verify।",
      tasks: [
        { id: "coder-t1", title: "Code clean করা", state: "done" },
        { id: "coder-t2", title: "Office feature add করা", state: "ongoing" },
        { id: "coder-t3", title: "Build verify করা", state: "pending" },
      ],
    },
    {
      id: "aranya",
      name: "Aranya",
      role: "Boi Aranya",
      avatar: "📚",
      color: "#059669",
      desk: { x: 44, y: 58 },
      status: "idle",
      currentTask: "নতুন কাজের অপেক্ষায়",
      lastReport: "—",
      lastActiveAt: now - 15 * 60_000,
      room: "floor",
      plan: "Boi Aranya-র কাজ।",
      tasks: [{ id: "aranya-t1", title: "কাজ assign হওয়ার অপেক্ষা", state: "pending" }],
    },
    {
      id: "office-assistant",
      name: "Office Assistant",
      role: "Office",
      avatar: "🗂️",
      color: "#db2777",
      desk: { x: 64, y: 58 },
      status: "waiting",
      currentTask: "Office-এর কাজের নির্দেশের অপেক্ষায়",
      lastReport: "—",
      lastActiveAt: now - 10 * 60_000,
      room: "lobby",
      plan: "Office-এর দৈনন্দিন কাজ সামলানো।",
      tasks: [{ id: "oa-t1", title: "কাজ assign হওয়ার অপেক্ষা", state: "pending" }],
    },
    {
      id: "md-billah",
      name: "Md. Billah",
      role: "TBD",
      avatar: "🧑‍💼",
      color: "#0891b2",
      desk: { x: 34, y: 84 },
      status: "offline",
      currentTask: "—",
      lastReport: "—",
      lastActiveAt: now - 60 * 60_000,
      room: "floor",
      plan: "Role ঠিক হলে এখানে বসবে।",
      tasks: [{ id: "billah-t1", title: "Role ঠিক করা", state: "pending" }],
    },
    {
      id: "pt-consumer",
      name: "PT Consumer",
      role: "TBD",
      avatar: "🏭",
      color: "#ea580c",
      desk: { x: 58, y: 84 },
      status: "offline",
      currentTask: "—",
      lastReport: "—",
      lastActiveAt: now - 60 * 60_000,
      room: "floor",
      plan: "Role ঠিক হলে এখানে বসবে।",
      tasks: [{ id: "ptc-t1", title: "Role ঠিক করা", state: "pending" }],
    },
  ];
  const logs: OfficeLogEntry[] = [
    {
      id: "log-seed-1",
      kind: "instruction",
      agentId: "bro",
      text: "Office dashboard বানান: Bro boss, Coder code-এ, Masum live দেখবেন।",
      at: now - 50 * 60_000,
    },
    {
      id: "log-seed-2",
      kind: "report",
      agentId: "coder",
      text: "Cleaned code তৈরি; telemetry থেকে account token পাঠানো সরানো হয়েছে।",
      at: now - 40 * 60_000,
    },
    {
      id: "log-seed-3",
      kind: "instruction",
      agentId: "masum",
      text: "Office-টা Headquarter app-এ feature হিসেবে add করুন, সবাইকে বসান।",
      at: now - 5 * 60_000,
    },
  ];
  return { agents, logs, selectedAgentId: "coder" };
}

function loadState(): OfficeState {
  const seed = seedState();
  try {
    const raw = localStorage.getItem(OFFICE_STORAGE_KEY);
    if (!raw) return seed;
    const parsed = JSON.parse(raw) as Partial<OfficeState>;
    if (!Array.isArray(parsed.agents) || !Array.isArray(parsed.logs)) return seed;
    // Always keep the full roster: re-add any seeded member missing from storage.
    const agents = parsed.agents as OfficeAgent[];
    for (const member of seed.agents) {
      if (!agents.some((a) => a.id === member.id)) agents.push(member);
    }
    return {
      agents,
      logs: parsed.logs as OfficeLogEntry[],
      selectedAgentId:
        typeof parsed.selectedAgentId === "string" ? parsed.selectedAgentId : "coder",
    };
  } catch {
    return seed;
  }
}

let officeState: OfficeState = loadState();

function saveState(): void {
  try {
    localStorage.setItem(OFFICE_STORAGE_KEY, JSON.stringify(officeState));
  } catch {
    // storage full/unavailable: office still works from memory
  }
}

function agentById(id: string): OfficeAgent | undefined {
  return officeState.agents.find((a) => a.id === id);
}

function formatTime(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatLastActive(ms: number): string {
  const diff = Math.max(0, Date.now() - ms);
  if (diff < 60_000) return "এইমাত্র";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} মিনিট আগে`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} ঘণ্টা আগে`;
  return `${Math.floor(diff / 86_400_000)} দিন আগে`;
}

function statusCounts(): Record<OfficeAgentStatus, number> {
  const counts: Record<OfficeAgentStatus, number> = {
    idle: 0,
    working: 0,
    waiting: 0,
    blocked: 0,
    done: 0,
    offline: 0,
  };
  for (const agent of officeState.agents) counts[agent.status] += 1;
  return counts;
}

/**
 * In-world figure: the CEO (Masum) is a human; every worker is a white
 * humanoid robot with a per-agent accent colour, as in the reference video.
 */
function renderFigure(agent: OfficeAgent): string {
  if (agent.room === "ceo") {
    return `
      <span class="hq-figure hq-human" aria-hidden="true">
        <span class="hq-human-hair"></span>
        <span class="hq-human-head"><span class="hq-human-eye left"></span><span class="hq-human-eye right"></span><span class="hq-human-smile"></span></span>
        <span class="hq-human-body"></span>
        <span class="hq-human-arm left"></span>
        <span class="hq-human-arm right"></span>
      </span>
    `;
  }
  return `
    <span class="hq-figure hq-robot" aria-hidden="true">
      <span class="hq-robot-antenna"></span>
      <span class="hq-robot-head">
        <span class="hq-robot-visor"><span class="hq-robot-eye left"></span><span class="hq-robot-eye right"></span></span>
        <span class="hq-robot-mouth"></span>
        <span class="hq-robot-ear left"></span>
        <span class="hq-robot-ear right"></span>
      </span>
      <span class="hq-robot-body"><span class="hq-robot-chest"></span></span>
      <span class="hq-robot-arm left"></span>
      <span class="hq-robot-arm right"></span>
    </span>
  `;
}

function renderAgentDesk(agent: OfficeAgent): string {
  const selected = officeState.selectedAgentId === agent.id;
  const depth = 0.72 + (agent.desk.y / 100) * 0.45;
  return `
    <button
      class="hq-desk status-${agent.status} ${selected ? "selected" : ""}"
      style="left:${agent.desk.x}%;top:${agent.desk.y}%;--hq-agent-color:${escapeHtml(agent.color)};--hq-depth:${depth.toFixed(2)};z-index:${Math.round(agent.desk.y)}"
      data-office-agent="${escapeHtml(agent.id)}"
      type="button"
      title="${escapeHtml(agent.name)} — ${escapeHtml(agent.role)}"
    >
      <span class="hq-bubble">${escapeHtml(agent.currentTask)}</span>
      <span class="hq-figure-wrap">
        <span class="hq-chair" aria-hidden="true"></span>
        ${renderFigure(agent)}
        <span class="hq-status-dot" aria-label="${escapeHtml(STATUS_LABEL[agent.status])}"></span>
      </span>
      <span class="hq-desk-table" aria-hidden="true">
        <span class="hq-monitor"><span class="hq-monitor-code"></span></span>
        <span class="hq-keyboard"></span>
      </span>
      <span class="hq-nameplate">
        <span class="hq-desk-name">${escapeHtml(agent.name)}</span>
        <span class="hq-desk-role">${escapeHtml(agent.role)}</span>
      </span>
    </button>
  `;
}

function renderLogList(kind: "instruction" | "report"): string {
  const entries = officeState.logs
    .filter((entry) => entry.kind === kind)
    .sort((a, b) => a.at - b.at);
  if (entries.length === 0) {
    return `<div class="hq-log-empty">এখনো কিছু নেই</div>`;
  }
  return entries
    .map((entry) => {
      const agent = agentById(entry.agentId);
      return `
        <div class="hq-log-entry kind-${entry.kind}">
          <span class="hq-log-avatar" style="--hq-agent-color:${escapeHtml(agent?.color ?? "#64748b")}" aria-hidden="true">${escapeHtml(agent?.avatar ?? "🤖")}</span>
          <span class="hq-log-main">
            <span class="hq-log-meta">
              <span class="hq-log-agent" style="--hq-agent-color:${escapeHtml(agent?.color ?? "#64748b")}">${escapeHtml(agent?.name ?? entry.agentId)}</span>
              <span class="hq-log-role">${escapeHtml(agent?.role ?? "")}</span>
              <span class="hq-log-time">${formatTime(entry.at)}</span>
            </span>
            <span class="hq-log-text">${escapeHtml(entry.text)}</span>
          </span>
        </div>
      `;
    })
    .join("");
}

function renderNotesPanel(agent: OfficeAgent): string {
  const taskGroup = (state: OfficeTaskState, label: string) => {
    const items = agent.tasks.filter((task) => task.state === state);
    return `
      <div class="hq-notes-group">
        <div class="hq-notes-group-title">${label} (${items.length})</div>
        ${
          items.length === 0
            ? `<div class="hq-log-empty">—</div>`
            : items
                .map(
                  (task) => `
              <label class="hq-task-row state-${task.state}">
                <input type="checkbox" data-office-task-toggle="${escapeHtml(task.id)}" ${task.state === "done" ? "checked" : ""} />
                <span>${escapeHtml(task.title)}</span>
              </label>
            `
                )
                .join("")
        }
      </div>
    `;
  };
  return `
    <section class="hq-notes" aria-label="${escapeHtml(agent.name)} notes">
      <header class="hq-notes-head">
        <span class="hq-avatar big" style="--hq-agent-color:${escapeHtml(agent.color)}">${escapeHtml(agent.avatar)}</span>
        <div>
          <div class="hq-notes-name">${escapeHtml(agent.name)}</div>
          <div class="hq-notes-meta">${escapeHtml(agent.role)} · ${escapeHtml(STATUS_LABEL[agent.status])} · শেষ active: ${formatLastActive(agent.lastActiveAt)}</div>
        </div>
      </header>
      <div class="hq-notes-section">
        <div class="hq-notes-group-title">Plan · পরিকল্পনা</div>
        <textarea class="hq-input" data-office-field="plan" rows="2">${escapeHtml(agent.plan)}</textarea>
      </div>
      ${taskGroup("ongoing", "চলছে · Ongoing")}
      ${taskGroup("pending", "বাকি · Pending")}
      ${taskGroup("done", "করেছে · Done")}
      <form class="hq-inline-form" data-office-add-task>
        <input class="hq-input" name="title" placeholder="নতুন task যোগ করুন…" required />
        <button class="hq-btn" type="submit">যোগ</button>
      </form>
      <div class="hq-notes-section">
        <div class="hq-notes-group-title">Last report · শেষ report</div>
        <div class="hq-notes-report">${escapeHtml(agent.lastReport)}</div>
      </div>
      <div class="hq-edit-grid">
        <label>Status
          <select class="hq-input" data-office-field="status">
            ${OFFICE_STATUSES.map(
              (status) =>
                `<option value="${status}" ${agent.status === status ? "selected" : ""}>${escapeHtml(STATUS_LABEL[status])}</option>`
            ).join("")}
          </select>
        </label>
        <label>Role · ভূমিকা
          <input class="hq-input" data-office-field="role" value="${escapeHtml(agent.role)}" />
        </label>
        <label class="hq-edit-wide">Current task · এখনকার কাজ
          <input class="hq-input" data-office-field="currentTask" value="${escapeHtml(agent.currentTask)}" />
        </label>
      </div>
    </section>
  `;
}

export function renderOfficeView(): string {
  const counts = statusCounts();
  const selected = agentById(officeState.selectedAgentId) ?? officeState.agents[0];
  const sceneAgents = officeState.agents;
  return `
    <div class="hq-office">
      <header class="hq-office-head">
        <div>
          <div class="hq-office-title">🏢 Headquarter Office</div>
          <div class="hq-office-subtitle">Live office — কে কী করছে, সব এক জায়গায়</div>
        </div>
        <div class="hq-counters" aria-label="Live counters">
          <span class="hq-counter"><strong>${officeState.agents.length}</strong> মোট</span>
          <span class="hq-counter status-working"><strong>${counts.working}</strong> working</span>
          <span class="hq-counter status-waiting"><strong>${counts.waiting}</strong> waiting</span>
          <span class="hq-counter status-blocked"><strong>${counts.blocked}</strong> blocked</span>
          <span class="hq-counter status-done"><strong>${counts.done}</strong> done</span>
          <span class="hq-counter status-idle"><strong>${counts.idle}</strong> idle</span>
          <span class="hq-counter status-offline"><strong>${counts.offline}</strong> offline</span>
        </div>
      </header>
      <div class="hq-office-body">
        <div class="hq-office-main">
          <div class="hq-scene" role="group" aria-label="Virtual office">
            <div class="hq-forest" aria-hidden="true">
              <span class="hq-tree t1"></span><span class="hq-tree t2"></span>
              <span class="hq-tree t3"></span><span class="hq-tree t4"></span>
              <span class="hq-tree t5"></span><span class="hq-tree t6"></span>
              <span class="hq-tree t7"></span><span class="hq-tree t8"></span>
            </div>
            <div class="hq-glass" aria-hidden="true"></div>
            <div class="hq-floor" aria-hidden="true"></div>
            <div class="hq-room hq-room-ceo" aria-hidden="true">
              <span class="hq-room-label">CEO রুম</span>
            </div>
            <div class="hq-room hq-room-manager" aria-hidden="true">
              <span class="hq-room-label">Manager রুম</span>
            </div>
            <div class="hq-meeting" aria-hidden="true">
              <span class="hq-meeting-top"></span>
              <span class="hq-meeting-leg left"></span>
              <span class="hq-meeting-leg right"></span>
              <span class="hq-meeting-plant">🪴</span>
            </div>
            <div class="hq-bench hq-bench-back" aria-hidden="true"></div>
            <div class="hq-bench hq-bench-front" aria-hidden="true"></div>
            <div class="hq-lobby" aria-hidden="true">
              <span class="hq-lobby-desk"></span>
              <span class="hq-lobby-label">Lobby · Reception</span>
            </div>
            <div class="hq-plant hq-plant-a" aria-hidden="true">🪴</div>
            <div class="hq-plant hq-plant-b" aria-hidden="true">🌿</div>
            <div class="hq-plant hq-plant-c" aria-hidden="true">🪴</div>
            ${sceneAgents.map(renderAgentDesk).join("")}
            <button class="hq-create-agent" data-office-create-agent type="button">＋ Create agent</button>
          </div>
          <div class="hq-roster" aria-label="Team">
            ${officeState.agents
              .map(
                (agent) => `
              <button class="hq-roster-card status-${agent.status} ${selected?.id === agent.id ? "selected" : ""}"
                data-office-agent="${escapeHtml(agent.id)}" type="button"
                style="--hq-agent-color:${escapeHtml(agent.color)}">
                <span class="hq-avatar">${escapeHtml(agent.avatar)}</span>
                <span class="hq-roster-text">
                  <span class="hq-roster-name">${escapeHtml(agent.name)}</span>
                  <span class="hq-roster-role">${escapeHtml(agent.role)} · ${escapeHtml(STATUS_LABEL[agent.status])}</span>
                  <span class="hq-roster-task">${escapeHtml(agent.currentTask)}</span>
                </span>
              </button>
            `
              )
              .join("")}
          </div>
          ${selected ? renderNotesPanel(selected) : ""}
        </div>
        <aside class="hq-feed" aria-label="Instructions and reports">
          <section class="hq-feed-section">
            <h3>📋 Instructions log · নির্দেশ</h3>
            <div class="hq-log-list">${renderLogList("instruction")}</div>
          </section>
          <section class="hq-feed-section">
            <h3>📣 Reports log · report</h3>
            <div class="hq-log-list">${renderLogList("report")}</div>
          </section>
          <form class="hq-log-form" data-office-add-log>
            <select class="hq-input" name="kind" aria-label="Log type">
              <option value="instruction">Instruction</option>
              <option value="report">Report</option>
            </select>
            <select class="hq-input" name="agentId" aria-label="Agent">
              ${officeState.agents
                .map(
                  (agent) =>
                    `<option value="${escapeHtml(agent.id)}" ${selected?.id === agent.id ? "selected" : ""}>${escapeHtml(agent.name)}</option>`
                )
                .join("")}
            </select>
            <input class="hq-input" name="text" placeholder="নতুন entry লিখুন…" required />
            <button class="hq-btn" type="submit">যোগ করুন</button>
          </form>
        </aside>
      </div>
    </div>
  `;
}

export function bindOfficeEvents(rerender: () => void): void {
  const root = document.querySelector(".hq-office");
  if (!root) return;
  const commit = () => {
    saveState();
    rerender();
  };

  root.querySelector<HTMLElement>("[data-office-create-agent]")?.addEventListener("click", () => {
    const n = officeState.agents.length + 1;
    const spots = [
      { x: 84, y: 84 },
      { x: 14, y: 84 },
      { x: 50, y: 84 },
      { x: 84, y: 58 },
      { x: 14, y: 58 },
    ];
    const spot = spots[(n - 1) % spots.length];
    const agent: OfficeAgent = {
      id: `agent-${Date.now()}`,
      name: `New Agent ${n}`,
      role: "TBD",
      avatar: "🤖",
      color: "#2f7cf6",
      desk: spot,
      status: "idle",
      currentTask: "নতুন কাজের অপেক্ষায়",
      lastReport: "—",
      lastActiveAt: Date.now(),
      room: "floor",
      plan: "Role ঠিক হলে এখানে বসবে।",
      tasks: [{ id: `task-${Date.now()}`, title: "Role ঠিক করা", state: "pending" }],
    };
    officeState.agents.push(agent);
    officeState.selectedAgentId = agent.id;
    officeState.logs.push({
      id: `log-${Date.now()}`,
      kind: "report",
      agentId: agent.id,
      text: "নতুন agent office-এ join করেছে, সবার সাথে পরিচিত হচ্ছে।",
      at: Date.now(),
    });
    commit();
  });

  root.querySelectorAll<HTMLElement>("[data-office-agent]").forEach((el) => {
    el.addEventListener("click", () => {
      const id = el.dataset.officeAgent;
      if (!id) return;
      officeState.selectedAgentId = id;
      commit();
    });
  });

  const selected = agentById(officeState.selectedAgentId);
  if (selected) {
    root.querySelectorAll<HTMLElement>("[data-office-field]").forEach((el) => {
      el.addEventListener("change", () => {
        const field = el.dataset.officeField;
        const value = (el as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
        if (field === "status" && OFFICE_STATUSES.includes(value as OfficeAgentStatus)) {
          selected.status = value as OfficeAgentStatus;
        } else if (field === "role") {
          selected.role = value.trim() || selected.role;
        } else if (field === "currentTask") {
          selected.currentTask = value;
        } else if (field === "plan") {
          selected.plan = value;
        } else {
          return;
        }
        selected.lastActiveAt = Date.now();
        commit();
      });
    });

    root.querySelectorAll<HTMLInputElement>("[data-office-task-toggle]").forEach((el) => {
      el.addEventListener("change", () => {
        const task = selected.tasks.find((t) => t.id === el.dataset.officeTaskToggle);
        if (!task) return;
        task.state = el.checked ? "done" : "ongoing";
        selected.lastActiveAt = Date.now();
        commit();
      });
    });

    root.querySelector<HTMLFormElement>("[data-office-add-task]")?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const input = (ev.currentTarget as HTMLFormElement).querySelector<HTMLInputElement>(
        'input[name="title"]'
      );
      const title = input?.value.trim();
      if (!title) return;
      selected.tasks.push({ id: `task-${Date.now()}`, title, state: "ongoing" });
      selected.lastActiveAt = Date.now();
      commit();
    });
  }

  root.querySelector<HTMLFormElement>("[data-office-add-log]")?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const form = ev.currentTarget as HTMLFormElement;
    const kind = form.querySelector<HTMLSelectElement>('select[name="kind"]')?.value;
    const agentId = form.querySelector<HTMLSelectElement>('select[name="agentId"]')?.value;
    const text = form.querySelector<HTMLInputElement>('input[name="text"]')?.value.trim();
    if (!text || !agentId || (kind !== "instruction" && kind !== "report")) return;
    officeState.logs.push({ id: `log-${Date.now()}`, kind, agentId, text, at: Date.now() });
    const agent = agentById(agentId);
    if (agent) {
      agent.lastActiveAt = Date.now();
      if (kind === "report") agent.lastReport = text;
      if (kind === "instruction") agent.currentTask = text;
    }
    commit();
  });
}
