const PBKDF2_ITERS = 100_000;
const SNAPSHOT_CHUNK_CHARS = 512 * 1024;
const BLOB_CHUNK_BYTES = 512 * 1024;
const MAX_EVENTS_BATCH = 200;
const MAX_EVENT_CIPHERTEXT_BYTES = 2 * 1024 * 1024;
const SHA256_HEX_RE = /^[a-f0-9]{64}$/;
const USERNAME_RE = /^[a-z0-9._@-]{3,64}$/;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const BASE_HEADERS = {
  ...CORS_HEADERS,
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Content-Type": "application/json; charset=utf-8",
};

function jsonResp(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: BASE_HEADERS,
  });
}

function jsonError(status, code, message) {
  return jsonResp(status, { error: code, message });
}

function parseRegisterMode(raw) {
  const val = String(raw || "").trim().toLowerCase();
  if (val === "true" || val === "1" || val === "yes" || val === "open") return "true";
  if (val === "false" || val === "0" || val === "no" || val === "closed") return "false";
  return "first_only";
}

function parsePositiveBound(raw, fallback) {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 64 * 1024 ? Math.floor(n) : fallback;
}

function toBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str) {
  if (typeof str !== "string" || !str) return null;
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  try {
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function constantTimeEqualBytes(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array) || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function constantTimeEqualText(a, b) {
  const enc = new TextEncoder();
  return constantTimeEqualBytes(enc.encode(String(a || "")), enc.encode(String(b || "")));
}

async function sha256HexBytes(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256HexText(text) {
  return sha256HexBytes(new TextEncoder().encode(text));
}

async function derivePbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    256
  );
  return new Uint8Array(bits);
}

async function hashPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const derived = await derivePbkdf2(password, salt, PBKDF2_ITERS);
  return `v1$${PBKDF2_ITERS}$${toBase64Url(salt)}$${toBase64Url(derived)}`;
}

async function verifyPassword(password, encoded) {
  if (typeof encoded !== "string") return false;
  const parts = encoded.split("$");
  if (parts.length !== 4 || parts[0] !== "v1") return false;
  const iters = Number(parts[1]);
  if (!Number.isInteger(iters) || iters < 10_000 || iters > PBKDF2_ITERS) return false;
  const salt = fromBase64Url(parts[2]);
  const expected = fromBase64Url(parts[3]);
  if (!salt || !expected || expected.length !== 32) return false;
  const actual = await derivePbkdf2(password, salt, iters);
  return constantTimeEqualBytes(actual, expected);
}

function generateAccessToken() {
  const raw = new Uint8Array(32);
  crypto.getRandomValues(raw);
  return toBase64Url(raw);
}

function normalizeUsername(raw) {
  const clean = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (clean.length < 3 || clean.length > 64) {
    return { err: jsonError(400, "invalid_username", "Username 3~64 ") };
  }
  if (!USERNAME_RE.test(clean)) {
    return { err: jsonError(400, "invalid_username", "Username,  . _ - @") };
  }
  return { username: clean };
}

function validatePasswordInput(raw) {
  if (typeof raw !== "string") {
    return { err: jsonError(400, "invalid_password", "Password 6~256 ") };
  }
  const chars = Array.from(raw).length;
  if (chars < 6 || raw.length > 256) {
    return { err: jsonError(400, "invalid_password", "Password 6~256 ") };
  }
  return { password: raw };
}

function extractBearerToken(request, url) {
  const auth = request.headers.get("authorization") || "";
  const trimmed = auth.trim();
  if (trimmed.toLowerCase().startsWith("bearer ")) {
    const tok = trimmed.slice(7).trim();
    if (tok) return tok;
  }
  const qTok = (url.searchParams.get("token") || "").trim();
  return qTok || null;
}

async function readJsonBody(request, maxBytes) {
  let raw;
  try {
    raw = await request.text();
  } catch {
    return { err: jsonError(400, "bad_body", "Failed") };
  }
  if (raw.length > maxBytes) {
    return { err: jsonError(413, "payload_too_large", "Limit") };
  }
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { err: jsonError(400, "invalid_json", "JSON ") };
    }
    return { data };
  } catch {
    return { err: jsonError(400, "invalid_json", "JSON Failed") };
  }
}

const PING_PLATFORMS = new Set(["windows", "macos", "linux", "android", "ios", "unknown"]);
const PING_VERSION_RE = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;
const PING_DAILY_LIMIT_PER_IP = 20;

function normalizePingInput(body) {
  const version = typeof body.version === "string" ? body.version.trim() : "";
  const platform = typeof body.platform === "string" ? body.platform.trim().toLowerCase() : "";
  if (version.length > 32 || !PING_VERSION_RE.test(version)) return null;
  if (!PING_PLATFORMS.has(platform)) return null;
  return { version, platform };
}

function normalizePingCountry(raw) {
  const country = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  return /^[A-Z]{2}$/.test(country) ? country : "ZZ";
}

function adminDashboardHtml() {
  // Login page for the owner only. Credentials are kept in page memory
  // for one stats request and are never stored in the browser.
  // Transparency: the anonymous ping sends only app version + platform
  // (country is derived by Cloudflare, IP is never stored). Account
  // mail below comes only from accounts users themselves registered
  // on this sync server; it is never collected from the ping.
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Headquarter Admin</title><style>
body{font-family:system-ui,sans-serif;margin:24px;max-width:960px}
table{border-collapse:collapse;width:100%;margin:12px 0}td,th{border:1px solid #ccc;padding:6px;text-align:left}
input,button{padding:8px;margin:4px 4px 4px 0}.muted{color:#555}</style></head><body>
<h1>Headquarter Admin</h1>
<p class="muted">Anonymous ping: app version + device platform only, country from Cloudflare, no IP or mail stored.
Account mail is shown only for accounts registered on this server.</p>
<form id="f"><input id="u" placeholder="Admin username / mail" autocomplete="username" required>
<input id="p" type="password" placeholder="Password" autocomplete="current-password" required>
<button>Login</button></form><p id="msg"></p><div id="out"></div>
<script>
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const tbl=(title,heads,rows)=>"<h2>"+esc(title)+"</h2><table><tr>"+heads.map(h=>"<th>"+esc(h)+"</th>").join("")+"</tr>"+
 rows.map(r=>"<tr>"+r.map(c=>"<td>"+esc(c)+"</td>").join("")+"</tr>").join("")+"</table>";
document.getElementById("f").onsubmit=async e=>{e.preventDefault();
 const msg=document.getElementById("msg");msg.textContent="Loading...";
 try{const r=await fetch("/v1/admin/stats",{method:"POST",headers:{"Content-Type":"application/json"},
 body:JSON.stringify({username:document.getElementById("u").value,password:document.getElementById("p").value})});
 const d=await r.json();if(!r.ok)throw new Error(d.message||"Login failed");
 msg.textContent="Users today: "+d.ping.today+" | Last 30 days: "+d.ping.total30d+" | Accounts: "+d.accounts.length;
 document.getElementById("out").innerHTML=
 tbl("Recent pings (time / device / area)",["Time","Device","Area","Version"],
   d.ping.recent.map(x=>[new Date(x.atMs).toLocaleString(),x.platform,x.country,x.version]))+
 tbl("By device",["Device","Count"],d.ping.byPlatform.map(x=>[x.platform,x.count]))+
 tbl("By area",["Area","Count"],d.ping.byCountry.map(x=>[x.country,x.count]))+
 tbl("Registered accounts (mail only if account opened)",["Account / mail","Created","Devices","Last seen"],
   d.accounts.map(a=>[a.username,new Date(a.createdAtMs).toLocaleString(),a.deviceCount,
     a.lastSeenMs?new Date(a.lastSeenMs).toLocaleString():"-"]))+
 tbl("Account devices",["Account","Device","Platform","Last seen"],
   d.accounts.flatMap(a=>a.devices.map(v=>[a.username,v.name,v.platform,new Date(v.lastSeenMs).toLocaleString()])));
 }catch(err){msg.textContent=err.message}};
</script></body></html>`;
}

export class SyncHubDO {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env || {};
    this.sql = ctx.storage.sql;
    this.pingRate = new Map();
    this.schemaReady = false;
  }

  ensureSchema() {
    if (this.schemaReady) return;
    this.sql.exec("CREATE TABLE IF NOT EXISTS login_attempts (attempt_key TEXT PRIMARY KEY, failures INTEGER NOT NULL, window_start_ms INTEGER NOT NULL)");
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS devices (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        platform TEXT NOT NULL,
        token_hash TEXT UNIQUE NOT NULL,
        created_at_ms INTEGER NOT NULL,
        last_seen_ms INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_devices_user ON devices(user_id);

      CREATE TABLE IF NOT EXISTS snapshots (
        user_id TEXT PRIMARY KEY,
        revision INTEGER NOT NULL,
        size_bytes INTEGER NOT NULL,
        chunk_count INTEGER NOT NULL,
        updated_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS snapshot_chunks (
        user_id TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        chunk_text TEXT NOT NULL,
        PRIMARY KEY(user_id, chunk_index)
      );

      CREATE TABLE IF NOT EXISTS events (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        event_id TEXT NOT NULL,
        device_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        ciphertext TEXT NOT NULL,
        created_at_ms INTEGER NOT NULL,
        UNIQUE(user_id, event_id)
      );

      CREATE INDEX IF NOT EXISTS idx_events_user_seq ON events(user_id, seq);

      CREATE TABLE IF NOT EXISTS blobs (
        user_id TEXT NOT NULL,
        sha256 TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        chunk_count INTEGER NOT NULL,
        created_at_ms INTEGER NOT NULL,
        PRIMARY KEY(user_id, sha256)
      );

      CREATE TABLE IF NOT EXISTS blob_chunks (
        user_id TEXT NOT NULL,
        sha256 TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        chunk_data BLOB NOT NULL,
        PRIMARY KEY(user_id, sha256, chunk_index)
      );

      CREATE TABLE IF NOT EXISTS anon_ping_daily (
        day TEXT NOT NULL,
        version TEXT NOT NULL,
        platform TEXT NOT NULL,
        country TEXT NOT NULL,
        count INTEGER NOT NULL,
        PRIMARY KEY(day, version, platform, country)
      );

      CREATE TABLE IF NOT EXISTS anon_ping_recent (
        at_ms INTEGER NOT NULL,
        version TEXT NOT NULL,
        platform TEXT NOT NULL,
        country TEXT NOT NULL
      );
    `);
    this.schemaReady = true;
  }

  getConfig() {
    const allowRegister = parseRegisterMode(this.env.ALLOW_REGISTER);
    const inviteCodeRaw =
      typeof this.env.INVITE_CODE === "string" ? this.env.INVITE_CODE.trim() : "";
    return {
      allowRegister,
      inviteCode: inviteCodeRaw || null,
      maxSnapshotBytes: parsePositiveBound(this.env.MAX_SNAPSHOT_BYTES, 16 * 1024 * 1024),
      maxBlobBytes: parsePositiveBound(this.env.MAX_BLOB_BYTES, 20 * 1024 * 1024),
    };
  }

  async authenticate(request, url) {
    const token = extractBearerToken(request, url);
    if (!token) {
      return { err: jsonError(401, "missing_token", "") };
    }
    const tokenHash = await sha256HexText(token);
    const rows = this.sql
      .exec(
        `SELECT d.id AS device_id, d.user_id AS user_id, u.username AS username
         FROM devices d
         JOIN users u ON u.id = d.user_id
         WHERE d.token_hash = ?`,
        tokenHash
      )
      .toArray();
    if (rows.length === 0) {
      return { err: jsonError(401, "invalid_token", "Sign InExpiredSign out") };
    }
    const row = rows[0];
    this.sql.exec("UPDATE devices SET last_seen_ms = ? WHERE id = ?", Date.now(), row.device_id);
    return {
      userId: String(row.user_id),
      username: String(row.username),
      deviceId: String(row.device_id),
    };
  }

  async createDeviceSession(userId, deviceName, platform, requestedDeviceId) {
    const token = generateAccessToken();
    const tokenHash = await sha256HexText(token);
    const cleanName =
      typeof deviceName === "string" && deviceName.trim()
        ? Array.from(deviceName.trim()).slice(0, 80).join("")
        : "Headquarter Client";
    const cleanPlatform =
      typeof platform === "string" && platform.trim()
        ? Array.from(platform.trim()).slice(0, 32).join("")
        : "unknown";
    const rawReqId = typeof requestedDeviceId === "string" ? requestedDeviceId.trim() : "";
    const validReqId = /^[A-Za-z0-9_-]{8,64}$/.test(rawReqId) ? rawReqId : "";
    const ts = Date.now();

    if (validReqId) {
      const existingById = this.sql
        .exec("SELECT id FROM devices WHERE id = ? AND user_id = ?", validReqId, userId)
        .toArray();
      if (existingById.length > 0) {
        this.sql.exec(
          "UPDATE devices SET name = ?, platform = ?, token_hash = ?, last_seen_ms = ? WHERE id = ? AND user_id = ?",
          cleanName,
          cleanPlatform,
          tokenHash,
          ts,
          validReqId,
          userId
        );
        return { deviceId: validReqId, token };
      }
    }

    const staleCutoff = ts - 7 * 86_400_000;
    const sameKindRows = this.sql
      .exec(
        "SELECT id FROM devices WHERE user_id = ? AND name = ? AND platform = ? AND last_seen_ms < ?",
        userId,
        cleanName,
        cleanPlatform,
        staleCutoff
      )
      .toArray();
    for (const row of sameKindRows) {
      const rowId = String(row.id);
      if (this.ctx.getWebSockets(`device:${rowId}`).length === 0) {
        this.sql.exec("DELETE FROM devices WHERE id = ? AND user_id = ?", rowId, userId);
      }
    }

    let deviceId = crypto.randomUUID();
    if (validReqId) {
      const conflict = this.sql.exec("SELECT id FROM devices WHERE id = ?", validReqId).toArray();
      if (conflict.length === 0) {
        deviceId = validReqId;
      }
    }

    this.sql.exec(
      "INSERT INTO devices (id, user_id, name, platform, token_hash, created_at_ms, last_seen_ms) VALUES (?, ?, ?, ?, ?, ?, ?)",
      deviceId,
      userId,
      cleanName,
      cleanPlatform,
      tokenHash,
      ts,
      ts
    );
    return { deviceId, token };
  }

  broadcastUser(userId, excludeDeviceId, payloadText) {
    const sockets = this.ctx.getWebSockets(`user:${userId}`);
    for (const ws of sockets) {
      try {
        const meta = typeof ws.deserializeAttachment === "function" ? ws.deserializeAttachment() : null;
        if (excludeDeviceId && meta && meta.deviceId === excludeDeviceId) {
          continue;
        }
        ws.send(payloadText);
      } catch {
        // IgnoreSendError
      }
    }
  }

  disconnectDevice(deviceId) {
    const sockets = this.ctx.getWebSockets(`device:${deviceId}`);
    for (const ws of sockets) {
      try {
        ws.close(1000, "device_revoked");
      } catch {
        // IgnoreClose
      }
    }
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== "string") return;
    try {
      const parsed = JSON.parse(message);
      if (parsed && parsed.type === "ping") {
        ws.send(JSON.stringify({ type: "pong", ts: Date.now() }));
      }
    } catch {
      // Ignore
    }
  }

  async webSocketClose(ws) {
    try {
      ws.close();
    } catch {
      // IgnoreCloseError
    }
  }

  async authenticateAdmin(body, request) {
    // Admin = ADMIN_USERNAME env if set, otherwise the first registered
    // account (registration is first_only by default, i.e. the owner).
    const normUser = normalizeUsername(body && body.username);
    if (normUser.err) return { err: jsonError(401, "invalid_credentials", "Invalid username or password.") };
    const clientIp = request.headers.get("cf-connecting-ip") || "unknown";
    const rlKey = "admin:" + clientIp;
    const now = Date.now();
    const rlRow = this.sql.exec("SELECT failures, window_start_ms FROM login_attempts WHERE attempt_key = ?", rlKey).toArray()[0];
    if (rlRow && now - rlRow.window_start_ms < 15 * 60 * 1000 && rlRow.failures >= 10) {
      return { err: jsonError(429, "rate_limited", "Too many failed login attempts. Try again in 15 minutes.") };
    }
    const adminName = typeof this.env.ADMIN_USERNAME === "string" ? this.env.ADMIN_USERNAME.trim().toLowerCase() : "";
    const rows = adminName
      ? this.sql.exec("SELECT id, username, password_hash FROM users WHERE username = ?", adminName).toArray()
      : this.sql.exec("SELECT id, username, password_hash FROM users ORDER BY created_at_ms ASC LIMIT 1").toArray();
    const user = rows[0];
    const ok = user && normUser.username === String(user.username) &&
      await verifyPassword(typeof body.password === "string" ? body.password : "", String(user.password_hash));
    if (!ok) {
      if (!rlRow || now - rlRow.window_start_ms >= 15 * 60 * 1000) {
        this.sql.exec("INSERT OR REPLACE INTO login_attempts (attempt_key, failures, window_start_ms) VALUES (?, 1, ?)", rlKey, now);
      } else {
        this.sql.exec("UPDATE login_attempts SET failures = failures + 1 WHERE attempt_key = ?", rlKey);
      }
      return { err: jsonError(401, "invalid_credentials", "Invalid username or password.") };
    }
    this.sql.exec("DELETE FROM login_attempts WHERE attempt_key = ?", rlKey);
    return { userId: String(user.id), username: String(user.username) };
  }

  async fetch(request) {
    this.ensureSchema();

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: BASE_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method.toUpperCase();
    const cfg = this.getConfig();

    if (path === "/health" && method === "GET") {
      const row = this.sql.exec("SELECT EXISTS(SELECT 1 FROM users LIMIT 1) AS has_users").toArray()[0];
      const hasUsers = Boolean(row && Number(row.has_users) !== 0);
      const registrationOpen =
        cfg.allowRegister === "true"
          ? true
          : cfg.allowRegister === "false"
            ? false
            : !hasUsers;
      return jsonResp(200, {
        ok: true,
        version: "0.6.1-cf",
        allowRegister: cfg.allowRegister,
        registrationOpen,
        hasUsers,
        requiresInviteCode: Boolean(cfg.inviteCode),
      });
    }

    if (path === "/admin" && method === "GET") {
      return new Response(adminDashboardHtml(), {
        status: 200,
        headers: { ...CORS_HEADERS, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Type": "text/html; charset=utf-8" },
      });
    }

    if (path === "/v1/ping" && method === "POST") {
      // Anonymous daily user-count ping, openly documented on /admin:
      // only app version + platform are accepted; country is derived
      // server-side by Cloudflare (x-hq-country is overwritten by the
      // outer worker). No install id, account, mail, token, locale,
      // arch, or IP is stored. Client sends at most once per day and
      // only while telemetry is enabled, so the daily total
      // approximates active installs.
      const parsed = await readJsonBody(request, 1024);
      if (parsed.err) return parsed.err;
      const input = normalizePingInput(parsed.data);
      if (!input) return jsonError(400, "invalid_ping", "Invalid ping");
      const country = normalizePingCountry(request.headers.get("x-hq-country"));
      const now = Date.now();
      const day = new Date(now).toISOString().slice(0, 10);
      const clientIp = request.headers.get("cf-connecting-ip") || "unknown";
      const rateKey = await sha256HexText(day + ":" + clientIp);
      if (this.pingRate.size > 10000) this.pingRate.clear();
      const rate = this.pingRate.get(rateKey);
      if (rate && rate.day === day && rate.count >= PING_DAILY_LIMIT_PER_IP) {
        return jsonError(429, "rate_limited", "Too many pings");
      }
      this.pingRate.set(rateKey, { day, count: rate && rate.day === day ? rate.count + 1 : 1 });
      this.sql.exec(
        "INSERT INTO anon_ping_daily (day, version, platform, country, count) VALUES (?, ?, ?, ?, 1) ON CONFLICT(day, version, platform, country) DO UPDATE SET count = count + 1",
        day, input.version, input.platform, country
      );
      this.sql.exec(
        "INSERT INTO anon_ping_recent (at_ms, version, platform, country) VALUES (?, ?, ?, ?)",
        now, input.version, input.platform, country
      );
      this.sql.exec("DELETE FROM anon_ping_recent WHERE at_ms < ?", now - 30 * 24 * 60 * 60 * 1000);
      return jsonResp(200, { ok: true });
    }

    if (path === "/v1/admin/stats" && method === "POST") {
      const parsed = await readJsonBody(request, 16 * 1024);
      if (parsed.err) return parsed.err;
      const admin = await this.authenticateAdmin(parsed.data, request);
      if (admin.err) return admin.err;
      const today = new Date().toISOString().slice(0, 10);
      const daily = this.sql.exec(
        "SELECT day, version, platform, country, count FROM anon_ping_daily WHERE day >= date('now', '-30 days') ORDER BY day DESC, count DESC"
      ).toArray();
      const sumBy = (key) => {
        const map = new Map();
        for (const r of daily) map.set(String(r[key]), (map.get(String(r[key])) || 0) + Number(r.count || 0));
        return [...map.entries()].map(([k, count]) => ({ [key]: k, count })).sort((a, b) => b.count - a.count);
      };
      const recent = this.sql.exec(
        "SELECT at_ms, version, platform, country FROM anon_ping_recent ORDER BY at_ms DESC LIMIT 100"
      ).toArray().map((r) => ({ atMs: Number(r.at_ms), version: String(r.version), platform: String(r.platform), country: String(r.country) }));
      // Mail/username list: only accounts users registered themselves.
      const accounts = this.sql.exec(
        "SELECT id, username, created_at_ms FROM users ORDER BY created_at_ms ASC"
      ).toArray().map((u) => {
        const devices = this.sql.exec(
          "SELECT name, platform, created_at_ms, last_seen_ms FROM devices WHERE user_id = ? ORDER BY last_seen_ms DESC", u.id
        ).toArray().map((d) => ({ name: String(d.name), platform: String(d.platform), createdAtMs: Number(d.created_at_ms), lastSeenMs: Number(d.last_seen_ms) }));
        return {
          username: String(u.username),
          createdAtMs: Number(u.created_at_ms),
          deviceCount: devices.length,
          lastSeenMs: devices.length ? devices[0].lastSeenMs : null,
          devices,
        };
      });
      return jsonResp(200, {
        ok: true,
        ping: {
          today: daily.filter((r) => String(r.day) === today).reduce((n, r) => n + Number(r.count || 0), 0),
          total30d: daily.reduce((n, r) => n + Number(r.count || 0), 0),
          daily: daily.map((r) => ({ day: String(r.day), version: String(r.version), platform: String(r.platform), country: String(r.country), count: Number(r.count) })),
          byPlatform: sumBy("platform"),
          byCountry: sumBy("country"),
          recent,
        },
        accounts,
      });
    }

    if (path === "/v1/auth/register" && method === "POST") {
      const parsed = await readJsonBody(request, 16 * 1024);
      if (parsed.err) return parsed.err;
      const body = parsed.data;
      const normUser = normalizeUsername(body.username);
      if (normUser.err) return normUser.err;
      const validPwd = validatePasswordInput(body.password);
      if (validPwd.err) return validPwd.err;

      if (cfg.inviteCode) {
        const provided = typeof body.inviteCode === "string" ? body.inviteCode.trim() : "";
        if (!constantTimeEqualText(provided, cfg.inviteCode)) {
          return jsonError(403, "invalid_invite_code", "");
        }
      }

      const pwdHash = await hashPassword(validPwd.password);
      const countRow = this.sql.exec("SELECT COUNT(*) AS cnt FROM users").toArray()[0];
      const userCount = Number(countRow?.cnt || 0);
      if (cfg.allowRegister === "false") {
        return jsonError(403, "register_disabled", "Close");
      }
      if (cfg.allowRegister === "first_only" && userCount > 0) {
        return jsonError(403, "register_locked", "ManageAccount, AutoClose");
      }

      const existsRow = this.sql
        .exec("SELECT COUNT(*) AS cnt FROM users WHERE username = ?", normUser.username)
        .toArray()[0];
      if (Number(existsRow?.cnt || 0) > 0) {
        return jsonError(409, "username_taken", "Username");
      }

      const userId = crypto.randomUUID();
      this.sql.exec(
        "INSERT INTO users (id, username, password_hash, created_at_ms) VALUES (?, ?, ?, ?)",
        userId,
        normUser.username,
        pwdHash,
        Date.now()
      );
      const session = await this.createDeviceSession(
        userId,
        body.deviceName,
        body.platform,
        body.deviceId
      );
      return jsonResp(200, {
        userId,
        username: normUser.username,
        deviceId: session.deviceId,
        accessToken: session.token,
      });
    }

    if (path === "/v1/auth/login" && method === "POST") {
      const parsed = await readJsonBody(request, 16 * 1024);
      if (parsed.err) return parsed.err;
      const body = parsed.data;
      const normUser = normalizeUsername(body.username);
      if (normUser.err) return normUser.err;
        const clientIp = request.headers.get("cf-connecting-ip") || (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
        const rlNow = Date.now();
        const rlWindow = 15 * 60 * 1000;
        const rlKeys = [["user:" + normUser.username, 5], ["ip:" + clientIp, 20]];
        for (const [rlKey, rlLimit] of rlKeys) {
          const rlRow = this.sql.exec("SELECT failures, window_start_ms FROM login_attempts WHERE attempt_key = ?", rlKey).toArray()[0];
          if (rlRow && rlNow - rlRow.window_start_ms < rlWindow && rlRow.failures >= rlLimit) return jsonError(429, "rate_limited", "Too many failed login attempts. Try again in 15 minutes.");
        }
        // Count the attempt before the slow password check. Counting afterwards
        // let parallel requests all pass the limit together.
        const recordLoginAttempt = () => {
          for (const [rlKey] of rlKeys) {
            const rlRow = this.sql.exec("SELECT failures, window_start_ms FROM login_attempts WHERE attempt_key = ?", rlKey).toArray()[0];
            if (!rlRow || rlNow - rlRow.window_start_ms >= rlWindow) this.sql.exec("INSERT OR REPLACE INTO login_attempts (attempt_key, failures, window_start_ms) VALUES (?, 1, ?)", rlKey, rlNow);
            else this.sql.exec("UPDATE login_attempts SET failures = failures + 1 WHERE attempt_key = ?", rlKey);
          }
        };
      recordLoginAttempt();
      const rows = this.sql
        .exec("SELECT id, password_hash FROM users WHERE username = ?", normUser.username)
        .toArray();
      if (rows.length === 0) {
        return jsonError(401, "invalid_credentials", "UsernamePassword");
      }
      const user = rows[0];
      const pwdOk = await verifyPassword(
        typeof body.password === "string" ? body.password : "",
        String(user.password_hash)
      );
      if (!pwdOk) {
        return jsonError(401, "invalid_credentials", "UsernamePassword");
      }
      this.sql.exec("DELETE FROM login_attempts WHERE attempt_key = ?", "user:" + normUser.username);
      this.sql.exec("UPDATE login_attempts SET failures = failures - 1 WHERE attempt_key = ?", "ip:" + clientIp);
        const userId = String(user.id);
      const session = await this.createDeviceSession(
        userId,
        body.deviceName,
        body.platform,
        body.deviceId
      );
      return jsonResp(200, {
        userId,
        username: normUser.username,
        deviceId: session.deviceId,
        accessToken: session.token,
      });
    }

    if (path === "/v1/auth/devices" && method === "GET") {
      const auth = await this.authenticate(request, url);
      if (auth.err) return auth.err;
      const rows = this.sql
        .exec(
          "SELECT id, name, platform, created_at_ms, last_seen_ms FROM devices WHERE user_id = ? ORDER BY last_seen_ms DESC",
          auth.userId
        )
        .toArray();
      return jsonResp(200, {
        username: auth.username,
        devices: rows.map((r) => ({
          deviceId: String(r.id),
          deviceName: String(r.name),
          platform: String(r.platform),
          createdAtMs: Number(r.created_at_ms),
          lastSeenMs: Number(r.last_seen_ms),
          current: String(r.id) === auth.deviceId,
        })),
      });
    }

    if (path.startsWith("/v1/auth/devices/") && method === "DELETE") {
      const auth = await this.authenticate(request, url);
      if (auth.err) return auth.err;
      const targetId = decodeURIComponent(path.slice("/v1/auth/devices/".length)).trim();
      if (!targetId) {
        return jsonError(404, "device_not_found", "");
      }
      const existing = this.sql
        .exec("SELECT id FROM devices WHERE id = ? AND user_id = ?", targetId, auth.userId)
        .toArray();
      if (existing.length === 0) {
        return jsonError(404, "device_not_found", "");
      }
      this.sql.exec("DELETE FROM devices WHERE id = ? AND user_id = ?", targetId, auth.userId);
      this.disconnectDevice(targetId);
      return jsonResp(200, { ok: true, revokedDeviceId: targetId });
    }

    if (path === "/v1/auth/logout" && method === "POST") {
      const auth = await this.authenticate(request, url);
      if (auth.err) return auth.err;
      this.sql.exec("DELETE FROM devices WHERE id = ? AND user_id = ?", auth.deviceId, auth.userId);
      this.disconnectDevice(auth.deviceId);
      return jsonResp(200, { ok: true });
    }

    if (path === "/v1/auth/change-password" && method === "POST") {
      const auth = await this.authenticate(request, url);
      if (auth.err) return auth.err;
      const parsed = await readJsonBody(request, 16 * 1024);
      if (parsed.err) return parsed.err;
      const validPwd = validatePasswordInput(parsed.data.newPassword);
      if (validPwd.err) return validPwd.err;
      const rows = this.sql
        .exec("SELECT password_hash FROM users WHERE id = ?", auth.userId)
        .toArray();
      if (rows.length === 0) return jsonError(401, "invalid_token", "Sign-in expired. Please sign in again.");
      const oldOk = await verifyPassword(
        typeof parsed.data.oldPassword === "string" ? parsed.data.oldPassword : "",
        String(rows[0].password_hash)
      );
      if (!oldOk) return jsonError(401, "invalid_credentials", "Current password is incorrect.");
      const newHash = await hashPassword(validPwd.password);
      const others = this.sql
        .exec("SELECT id FROM devices WHERE user_id = ? AND id != ?", auth.userId, auth.deviceId)
        .toArray();
      this.ctx.storage.transactionSync(() => {
        this.sql.exec("UPDATE users SET password_hash = ? WHERE id = ?", newHash, auth.userId);
        this.sql.exec("DELETE FROM devices WHERE user_id = ? AND id != ?", auth.userId, auth.deviceId);
      });
      for (const row of others) this.disconnectDevice(String(row.id));
      return jsonResp(200, { ok: true, revokedDevices: others.length });
    }

    if (path === "/v1/auth/password-reset/send-code" && method === "POST") {
      const parsed = await readJsonBody(request, 16 * 1024);
      if (parsed.err) return parsed.err;
      const email = typeof parsed.data.email === "string" ? parsed.data.email.trim().toLowerCase() : "";
      if (!email || !email.includes("@") || email.length > 128) {
        return jsonError(400, "invalid_email", "Enter a valid email address.");
      }
      // Delivery is only via the operator's own webhook (e.g. own mail relay).
      // Without it we refuse honestly instead of pretending a code was sent.
      const webhook = typeof this.env.PASSWORD_RESET_WEBHOOK_URL === "string"
        ? this.env.PASSWORD_RESET_WEBHOOK_URL.trim() : "";
      if (!webhook) {
        return jsonError(501, "email_reset_not_configured",
          "Email password reset is not configured on this server. Sign in and use Change Password, or contact the server admin.");
      }
      this.sql.exec(`CREATE TABLE IF NOT EXISTS password_reset_codes (
        email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at_ms INTEGER NOT NULL,
        attempts INTEGER NOT NULL, last_sent_ms INTEGER NOT NULL)`);
      const now = Date.now();
      const prev = this.sql.exec(
        "SELECT last_sent_ms FROM password_reset_codes WHERE email = ?", email).toArray()[0];
      if (prev && now - Number(prev.last_sent_ms) < 60_000) {
        return jsonResp(200, { ok: true, cooldownSecs: 60 });
      }
      const userRows = this.sql.exec(
        "SELECT id, username FROM users WHERE username = ?", email).toArray();
      // Always answer ok to avoid account enumeration; only deliver if the
      // verified email (= email-shaped username) belongs to an account.
      if (userRows.length > 0) {
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
        const codeHash = await sha256HexText(`${email}:${code}`);
        this.sql.exec(
          "INSERT OR REPLACE INTO password_reset_codes (email, code_hash, expires_at_ms, attempts, last_sent_ms) VALUES (?, ?, ?, 0, ?)",
          email, codeHash, now + 10 * 60_000, now);
        try {
          const webhookResp = await fetch(webhook, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, username: String(userRows[0].username), code, expiresInSecs: 600 }),
          });
        if (!webhookResp.ok) throw new Error('webhook delivery failed');
        } catch {
          this.sql.exec("DELETE FROM password_reset_codes WHERE email = ?", email);
          return jsonError(502, "reset_delivery_failed", "Could not deliver the verification code. Try again later.");
        }
      }
      return jsonResp(200, { ok: true, cooldownSecs: 60 });
    }

    if (path === "/v1/auth/password-reset/confirm" && method === "POST") {
      const parsed = await readJsonBody(request, 16 * 1024);
      if (parsed.err) return parsed.err;
      const email = typeof parsed.data.email === "string" ? parsed.data.email.trim().toLowerCase() : "";
      const code = typeof parsed.data.code === "string" ? parsed.data.code.trim() : "";
      if (!email.includes("@") || !/^\d{6}$/.test(code)) {
        return jsonError(400, "invalid_code", "Enter the 6-digit verification code.");
      }
      const validPwd = validatePasswordInput(parsed.data.newPassword);
      if (validPwd.err) return validPwd.err;
      this.sql.exec(`CREATE TABLE IF NOT EXISTS password_reset_codes (
        email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at_ms INTEGER NOT NULL,
        attempts INTEGER NOT NULL, last_sent_ms INTEGER NOT NULL)`);
      const row = this.sql.exec(
        "SELECT code_hash, expires_at_ms, attempts FROM password_reset_codes WHERE email = ?",
        email).toArray()[0];
      const fail = () => jsonError(401, "invalid_code", "Verification code is invalid or expired.");
      if (!row || Date.now() > Number(row.expires_at_ms) || Number(row.attempts) >= 5) return fail();
      // A new code resets row.attempts, so also cap guesses per email per day.
      const resetKey = "reset:" + email;
      const dayMs = 24 * 60 * 60 * 1000;
      const nowMs = Date.now();
      const used = this.sql.exec("SELECT failures, window_start_ms FROM login_attempts WHERE attempt_key = ?", resetKey).toArray()[0];
      const fresh = !used || nowMs - Number(used.window_start_ms) >= dayMs;
      if (!fresh && Number(used.failures) >= 10) return fail();
      // Both counters go up before any await, so parallel guesses cannot slip through.
      if (fresh) this.sql.exec("INSERT OR REPLACE INTO login_attempts (attempt_key, failures, window_start_ms) VALUES (?, 1, ?)", resetKey, nowMs);
      else this.sql.exec("UPDATE login_attempts SET failures = failures + 1 WHERE attempt_key = ?", resetKey);
      this.sql.exec("UPDATE password_reset_codes SET attempts = attempts + 1 WHERE email = ?", email);
      const codeHash = await sha256HexText(`${email}:${code}`);
      if (!constantTimeEqualText(codeHash, String(row.code_hash))) return fail();
      this.sql.exec("DELETE FROM login_attempts WHERE attempt_key = ?", resetKey);
      const userRows = this.sql.exec(
        "SELECT id, username FROM users WHERE username = ?", email).toArray();
      if (userRows.length === 0) return fail();
      const userId = String(userRows[0].id);
      const devices = this.sql.exec("SELECT id FROM devices WHERE user_id = ?", userId).toArray();
      const newHash = await hashPassword(validPwd.password);
      this.ctx.storage.transactionSync(() => {
        this.sql.exec("UPDATE users SET password_hash = ? WHERE id = ?", newHash, userId);
        this.sql.exec("DELETE FROM devices WHERE user_id = ?", userId);
        this.sql.exec("DELETE FROM password_reset_codes WHERE email = ?", email);
      });
      for (const d of devices) this.disconnectDevice(String(d.id));
      return jsonResp(200, { ok: true, username: String(userRows[0].username) });
    }

    if (path === "/v1/sync/reset-e2ee" && method === "POST") {
      const auth = await this.authenticate(request, url);
      if (auth.err) return auth.err;
      // Explicit reset only: drop this account's old ciphertext so a new
      // E2EE passphrase can start clean. Local device data is untouched.
      this.ctx.storage.transactionSync(() => {
        this.sql.exec("DELETE FROM snapshot_chunks WHERE user_id = ?", auth.userId);
        this.sql.exec("DELETE FROM snapshots WHERE user_id = ?", auth.userId);
        this.sql.exec("DELETE FROM events WHERE user_id = ?", auth.userId);
        this.sql.exec("DELETE FROM blob_chunks WHERE user_id = ?", auth.userId);
        this.sql.exec("DELETE FROM blobs WHERE user_id = ?", auth.userId);
      });
      return jsonResp(200, { ok: true });
    }

    if (path === "/v1/snapshot" && method === "GET") {
      const auth = await this.authenticate(request, url);
      if (auth.err) return auth.err;
      const metas = this.sql
        .exec(
          "SELECT revision, size_bytes, chunk_count, updated_at_ms FROM snapshots WHERE user_id = ?",
          auth.userId
        )
        .toArray();
      if (metas.length === 0) {
        return jsonResp(200, {
          exists: false,
          revision: 0,
          updatedAtMs: 0,
          sizeBytes: 0,
          payload: "",
        });
      }
      const meta = metas[0];
      const chunks = this.sql
        .exec(
          "SELECT chunk_text FROM snapshot_chunks WHERE user_id = ? ORDER BY chunk_index ASC",
          auth.userId
        )
        .toArray();
      const payload = chunks.map((c) => String(c.chunk_text)).join("");
      return jsonResp(200, {
        exists: true,
        revision: Number(meta.revision),
        updatedAtMs: Number(meta.updated_at_ms),
        sizeBytes: Number(meta.size_bytes),
        payload,
      });
    }

    if (path === "/v1/snapshot" && method === "PUT") {
      const auth = await this.authenticate(request, url);
      if (auth.err) return auth.err;
      const parsed = await readJsonBody(request, cfg.maxSnapshotBytes + 1024 * 1024);
      if (parsed.err) return parsed.err;
      const body = parsed.data;
      const cleanPayload = typeof body.payload === "string" ? body.payload.trim() : "";
      if (!cleanPayload) {
        return jsonError(400, "empty_payload", "");
      }
      if (cleanPayload.length > cfg.maxSnapshotBytes) {
        return jsonError(413, "payload_too_large", "Limit");
      }

      const curRows = this.sql
        .exec("SELECT revision FROM snapshots WHERE user_id = ?", auth.userId)
        .toArray();
      const currentRev = curRows.length > 0 ? Number(curRows[0].revision) : 0;
      if (body.expectedRevision !== undefined && body.expectedRevision !== null) {
        const expRev = Number(body.expectedRevision);
        if (expRev !== currentRev) {
          return jsonResp(409, {
            error: "revision_conflict",
            message: "Update, Retry",
            currentRevision: currentRev,
          });
        }
      }

      const nextRev = currentRev + 1;
      const updatedAtMs = Date.now();
      const chunkCount = Math.ceil(cleanPayload.length / SNAPSHOT_CHUNK_CHARS);

      this.ctx.storage.transactionSync(() => {
        this.sql.exec("DELETE FROM snapshot_chunks WHERE user_id = ?", auth.userId);
        for (let i = 0; i < chunkCount; i += 1) {
          const slice = cleanPayload.slice(i * SNAPSHOT_CHUNK_CHARS, (i + 1) * SNAPSHOT_CHUNK_CHARS);
          this.sql.exec(
            "INSERT INTO snapshot_chunks (user_id, chunk_index, chunk_text) VALUES (?, ?, ?)",
            auth.userId,
            i,
            slice
          );
        }
        this.sql.exec(
          `INSERT INTO snapshots (user_id, revision, size_bytes, chunk_count, updated_at_ms)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(user_id) DO UPDATE SET
             revision = excluded.revision,
             size_bytes = excluded.size_bytes,
             chunk_count = excluded.chunk_count,
             updated_at_ms = excluded.updated_at_ms`,
          auth.userId,
          nextRev,
          cleanPayload.length,
          chunkCount,
          updatedAtMs
        );
      });

      this.broadcastUser(
        auth.userId,
        auth.deviceId,
        JSON.stringify({
          type: "snapshot_updated",
          revision: nextRev,
          updatedAtMs,
          sourceDeviceId: auth.deviceId,
        })
      );

      return jsonResp(200, {
        ok: true,
        revision: nextRev,
        updatedAtMs,
        sizeBytes: cleanPayload.length,
      });
    }

    if (path === "/v1/events" && method === "POST") {
      const auth = await this.authenticate(request, url);
      if (auth.err) return auth.err;
      const parsed = await readJsonBody(request, 16 * 1024 * 1024);
      if (parsed.err) return parsed.err;
      const items = parsed.data.events;
      if (!Array.isArray(items) || items.length === 0) {
        return jsonError(400, "empty_events", "List");
      }
      if (items.length > MAX_EVENTS_BATCH) {
        return jsonError(400, "too_many_events", " 200 ");
      }
      const cleanItems = [];
      for (const ev of items) {
        const eventId = typeof ev?.eventId === "string" ? ev.eventId.trim() : "";
        const kind = typeof ev?.kind === "string" ? ev.kind.trim() : "";
        const entityId = typeof ev?.entityId === "string" ? ev.entityId.trim() : "";
        const ciphertext = typeof ev?.ciphertext === "string" ? ev.ciphertext.trim() : "";
        if (
          !eventId ||
          eventId.length > 128 ||
          !kind ||
          kind.length > 64 ||
          !entityId ||
          entityId.length > 192 ||
          !ciphertext ||
          ciphertext.length > MAX_EVENT_CIPHERTEXT_BYTES
        ) {
          return jsonError(400, "invalid_event", "Limit");
        }
        cleanItems.push({ eventId, kind, entityId, ciphertext });
      }

      const ts = Date.now();
      const insertedEvents = [];
      let latestSeq = 0;

      this.ctx.storage.transactionSync(() => {
        for (const ev of cleanItems) {
          const dup = this.sql
            .exec("SELECT 1 FROM events WHERE user_id = ? AND event_id = ?", auth.userId, ev.eventId)
            .toArray();
          if (dup.length > 0) {
            continue;
          }
          this.sql.exec(
            "INSERT INTO events (user_id, event_id, device_id, kind, entity_id, ciphertext, created_at_ms) VALUES (?, ?, ?, ?, ?, ?, ?)",
            auth.userId,
            ev.eventId,
            auth.deviceId,
            ev.kind,
            ev.entityId,
            ev.ciphertext,
            ts
          );
          const seqRow = this.sql.exec("SELECT last_insert_rowid() AS seq").toArray()[0];
          insertedEvents.push({
            seq: Number(seqRow.seq),
            eventId: ev.eventId,
            deviceId: auth.deviceId,
            kind: ev.kind,
            entityId: ev.entityId,
            ciphertext: ev.ciphertext,
            createdAtMs: ts,
          });
        }
        const seqRow = this.sql
          .exec("SELECT COALESCE(MAX(seq), 0) AS latest_seq FROM events WHERE user_id = ?", auth.userId)
          .toArray()[0];
        latestSeq = Number(seqRow?.latest_seq || 0);
      });

      if (insertedEvents.length > 0) {
        this.broadcastUser(
          auth.userId,
          auth.deviceId,
          JSON.stringify({
            type: "events",
            latestSeq,
            sourceDeviceId: auth.deviceId,
            events: insertedEvents,
          })
        );
      }

      return jsonResp(200, {
        accepted: insertedEvents.length,
        latestSeq,
      });
    }

    if (path === "/v1/events" && method === "GET") {
      const auth = await this.authenticate(request, url);
      if (auth.err) return auth.err;
      const sinceRaw = Number(url.searchParams.get("since") || "0");
      const since = Number.isFinite(sinceRaw) && sinceRaw > 0 ? Math.floor(sinceRaw) : 0;
      const limitRaw = Number(url.searchParams.get("limit") || "100");
      const limit = Number.isFinite(limitRaw)
        ? Math.min(200, Math.max(1, Math.floor(limitRaw)))
        : 100;

      const latestRow = this.sql
        .exec("SELECT COALESCE(MAX(seq), 0) AS latest_seq FROM events WHERE user_id = ?", auth.userId)
        .toArray()[0];
      const latestSeq = Number(latestRow?.latest_seq || 0);

      const rows = this.sql
        .exec(
          "SELECT seq, event_id, device_id, kind, entity_id, ciphertext, created_at_ms FROM events WHERE user_id = ? AND seq > ? ORDER BY seq ASC LIMIT ?",
          auth.userId,
          since,
          limit + 1
        )
        .toArray();
      const hasMore = rows.length > limit;
      const slice = hasMore ? rows.slice(0, limit) : rows;
      return jsonResp(200, {
        latestSeq,
        hasMore,
        events: slice.map((r) => ({
          seq: Number(r.seq),
          eventId: String(r.event_id),
          deviceId: String(r.device_id),
          kind: String(r.kind),
          entityId: String(r.entity_id),
          ciphertext: String(r.ciphertext),
          createdAtMs: Number(r.created_at_ms),
        })),
      });
    }

    if (path === "/v1/ws" && method === "GET") {
      const auth = await this.authenticate(request, url);
      if (auth.err) return auth.err;
      const upgrade = (request.headers.get("upgrade") || "").toLowerCase();
      if (upgrade !== "websocket") {
        return jsonError(426, "upgrade_required", "Expected WebSocket upgrade");
      }

      const seqRow = this.sql
        .exec("SELECT COALESCE(MAX(seq), 0) AS latest_seq FROM events WHERE user_id = ?", auth.userId)
        .toArray()[0];
      const snapRow = this.sql
        .exec("SELECT revision FROM snapshots WHERE user_id = ?", auth.userId)
        .toArray()[0];
      const latestSeq = Number(seqRow?.latest_seq || 0);
      const snapshotRevision = Number(snapRow?.revision || 0);

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server, [`user:${auth.userId}`, `device:${auth.deviceId}`]);
      server.serializeAttachment({ userId: auth.userId, deviceId: auth.deviceId });
      server.send(
        JSON.stringify({
          type: "welcome",
          deviceId: auth.deviceId,
          latestSeq,
          snapshotRevision,
        })
      );

      return new Response(null, { status: 101, webSocket: client });
    }

    if (path.startsWith("/v1/blobs/")) {
      const auth = await this.authenticate(request, url);
      if (auth.err) return auth.err;
      const sha256 = decodeURIComponent(path.slice("/v1/blobs/".length)).trim().toLowerCase();
      if (!SHA256_HEX_RE.test(sha256)) {
        return jsonError(400, "invalid_sha256", "Blob  64  SHA-256");
      }

      if (method === "HEAD") {
        const rows = this.sql
          .exec("SELECT size_bytes FROM blobs WHERE user_id = ? AND sha256 = ?", auth.userId, sha256)
          .toArray();
        return new Response(null, { status: rows.length > 0 ? 200 : 404, headers: CORS_HEADERS });
      }

      if (method === "PUT") {
        const bytes = new Uint8Array(await request.arrayBuffer());
        if (bytes.length === 0) {
          return jsonError(400, "empty_blob", "Blob ");
        }
        if (bytes.length > cfg.maxBlobBytes) {
          return jsonError(413, "blob_too_large", "Blob Limit");
        }
        const actual = await sha256HexBytes(bytes);
        if (actual !== sha256) {
          return jsonError(400, "sha256_mismatch", " SHA-256 Path");
        }
        const exists = this.sql
          .exec("SELECT 1 FROM blobs WHERE user_id = ? AND sha256 = ?", auth.userId, sha256)
          .toArray();
        if (exists.length === 0) {
          const chunkCount = Math.ceil(bytes.length / BLOB_CHUNK_BYTES);
          const ts = Date.now();
          this.ctx.storage.transactionSync(() => {
            this.sql.exec(
              "DELETE FROM blob_chunks WHERE user_id = ? AND sha256 = ?",
              auth.userId,
              sha256
            );
            for (let i = 0; i < chunkCount; i += 1) {
              const part = bytes.subarray(i * BLOB_CHUNK_BYTES, (i + 1) * BLOB_CHUNK_BYTES);
              this.sql.exec(
                "INSERT INTO blob_chunks (user_id, sha256, chunk_index, chunk_data) VALUES (?, ?, ?, ?)",
                auth.userId,
                sha256,
                i,
                part
              );
            }
            this.sql.exec(
              "INSERT OR IGNORE INTO blobs (user_id, sha256, size_bytes, chunk_count, created_at_ms) VALUES (?, ?, ?, ?, ?)",
              auth.userId,
              sha256,
              bytes.length,
              chunkCount,
              ts
            );
          });
        }
        return jsonResp(200, { ok: true, sha256, sizeBytes: bytes.length });
      }

      if (method === "GET") {
        const metas = this.sql
          .exec(
            "SELECT size_bytes FROM blobs WHERE user_id = ? AND sha256 = ?",
            auth.userId,
            sha256
          )
          .toArray();
        if (metas.length === 0) {
          return jsonError(404, "blob_not_found", " Blob");
        }
        const totalSize = Number(metas[0].size_bytes);
        const rows = this.sql
          .exec(
            "SELECT chunk_data FROM blob_chunks WHERE user_id = ? AND sha256 = ? ORDER BY chunk_index ASC",
            auth.userId,
            sha256
          )
          .toArray();
        const out = new Uint8Array(totalSize);
        let offset = 0;
        for (const r of rows) {
          const part = new Uint8Array(r.chunk_data);
          out.set(part, offset);
          offset += part.length;
        }
        return new Response(out, {
          status: 200,
          headers: {
            ...CORS_HEADERS,
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Type": "application/octet-stream",
          },
        });
      }
    }

    return jsonError(404, "not_found", "Path");
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: BASE_HEADERS });
    }
    const id = env.SYNC_HUB.idFromName("primary");
    const stub = env.SYNC_HUB.get(id);
    const url = new URL(request.url);
    if (url.pathname.replace(/\/+$/, "") === "/v1/ping" && request.method === "POST") {
      const headers = new Headers(request.headers);
      headers.set("x-hq-country", normalizePingCountry(request.cf && request.cf.country));
      return stub.fetch(new Request(request, { headers }));
    }
    return stub.fetch(request);
  },
};
