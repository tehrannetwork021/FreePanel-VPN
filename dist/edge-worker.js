// deploy/worker/src/core/sha224.ts
var K = new Uint32Array([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);
var rotr = (value, shift) => value >>> shift | value << 32 - shift;
function sha224Hex(text3) {
  const message = new TextEncoder().encode(text3);
  const bitLength = BigInt(message.length) * 8n;
  const paddedLength = Math.ceil((message.length + 1 + 8) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(message);
  padded[message.length] = 128;
  for (let i = 0; i < 8; i += 1) {
    padded[paddedLength - 1 - i] = Number(bitLength >> BigInt(i * 8) & 0xffn);
  }
  const h = new Uint32Array([
    3238371032,
    914150663,
    812702999,
    4144912697,
    4290775857,
    1750603025,
    1694076839,
    3204075428
  ]);
  const w = new Uint32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      const j = offset + i * 4;
      w[i] = (padded[j] << 24 | padded[j + 1] << 16 | padded[j + 2] << 8 | padded[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i += 1) {
      const x = w[i - 15];
      const y = w[i - 2];
      const s0 = (rotr(x, 7) ^ rotr(x, 18) ^ x >>> 3) >>> 0;
      const s1 = (rotr(y, 17) ^ rotr(y, 19) ^ y >>> 10) >>> 0;
      w[i] = w[i - 16] + s0 + w[i - 7] + s1 >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const s1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
      const ch = (e & f ^ ~e & g) >>> 0;
      const t1 = hh + s1 + ch + K[i] + w[i] >>> 0;
      const s0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
      const maj = (a & b ^ a & c ^ b & c) >>> 0;
      const t2 = s0 + maj >>> 0;
      hh = g;
      g = f;
      f = e;
      e = d + t1 >>> 0;
      d = c;
      c = b;
      b = a;
      a = t1 + t2 >>> 0;
    }
    h[0] = h[0] + a >>> 0;
    h[1] = h[1] + b >>> 0;
    h[2] = h[2] + c >>> 0;
    h[3] = h[3] + d >>> 0;
    h[4] = h[4] + e >>> 0;
    h[5] = h[5] + f >>> 0;
    h[6] = h[6] + g >>> 0;
    h[7] = h[7] + hh >>> 0;
  }
  return [...h.slice(0, 7)].map((value) => value.toString(16).padStart(8, "0")).join("");
}

// deploy/worker/src/config/store.ts
var CONFIG_KEY = "protocol:config:v1";
function randomHex(bytes) {
  const data = new Uint8Array(bytes);
  crypto.getRandomValues(data);
  return [...data].map((value) => value.toString(16).padStart(2, "0")).join("");
}
function isConfig(value) {
  if (!value || typeof value !== "object") return false;
  const c = value;
  return c.schemaVersion === 1 && typeof c.createdAt === "string" && typeof c.vless?.uuid === "string" && typeof c.vless?.path === "string" && typeof c.vless?.enabled === "boolean" && typeof c.trojan?.password === "string" && typeof c.trojan?.passwordHash === "string" && typeof c.trojan?.path === "string" && typeof c.trojan?.enabled === "boolean" && c.xhttp?.mode === "stream-one" && typeof c.xhttp?.path === "string" && typeof c.xhttp?.enabled === "boolean" && typeof c.subscription?.token === "string" && typeof c.subscription?.path === "string";
}
async function loadProtocolConfig(env) {
  const raw = await env.C.get(CONFIG_KEY);
  if (!raw) return null;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("invalid-protocol-config");
  }
  if (!isConfig(parsed)) throw new Error("invalid-protocol-config");
  return parsed;
}
async function ensureProtocolConfig(env) {
  const existing = await loadProtocolConfig(env);
  if (existing) return existing;
  const password = randomHex(24);
  const created = {
    schemaVersion: 1,
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    vless: { enabled: true, uuid: crypto.randomUUID(), path: "/vless" },
    trojan: { enabled: true, password, passwordHash: sha224Hex(password), path: "/trojan" },
    xhttp: { enabled: true, path: "/xhttp", mode: "stream-one" },
    subscription: { token: randomHex(24), path: "/sub" }
  };
  await env.C.put(CONFIG_KEY, JSON.stringify(created));
  return created;
}
function publicProtocolStatus(config) {
  return {
    schemaVersion: 1,
    vless: { enabled: config.vless.enabled, path: config.vless.path },
    trojan: { enabled: config.trojan.enabled, path: config.trojan.path },
    xhttp: { enabled: config.xhttp.enabled, path: config.xhttp.path, mode: config.xhttp.mode }
  };
}

// deploy/worker/src/core/bytes.ts
function toBytes(input) {
  if (typeof input === "string") return new TextEncoder().encode(input);
  if (input instanceof Uint8Array) return input;
  return new Uint8Array(input);
}
function concatBytes(...parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
function constantTimeEqual(a, b) {
  const max = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < max; i += 1) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

// deploy/worker/migrations/0001_control_plane.sql
var control_plane_default = "PRAGMA foreign_keys = ON;\nCREATE TABLE IF NOT EXISTS schema_migrations (\n  version INTEGER PRIMARY KEY,\n  name TEXT NOT NULL,\n  checksum TEXT NOT NULL,\n  applied_at INTEGER NOT NULL\n);\nCREATE TABLE IF NOT EXISTS installation_state (\n  id INTEGER PRIMARY KEY CHECK(id = 1),\n  secret_seed TEXT NOT NULL,\n  admin_bootstrap_generation TEXT NOT NULL DEFAULT '',\n  created_at INTEGER NOT NULL,\n  updated_at INTEGER NOT NULL\n);\nCREATE TABLE IF NOT EXISTS admin_credentials (\n  id INTEGER PRIMARY KEY CHECK(id = 1),\n  password_salt TEXT NOT NULL,\n  password_hash TEXT NOT NULL,\n  iterations INTEGER NOT NULL,\n  password_version INTEGER NOT NULL DEFAULT 1,\n  created_at INTEGER NOT NULL,\n  updated_at INTEGER NOT NULL\n);\nCREATE TABLE IF NOT EXISTS sessions (\n  id_hash TEXT PRIMARY KEY,\n  csrf_hash TEXT NOT NULL,\n  password_version INTEGER NOT NULL,\n  created_at INTEGER NOT NULL,\n  expires_at INTEGER NOT NULL,\n  last_seen_at INTEGER NOT NULL\n);\nCREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);\nCREATE TABLE IF NOT EXISTS users (\n  id TEXT PRIMARY KEY,\n  name TEXT NOT NULL,\n  enabled INTEGER NOT NULL DEFAULT 1,\n  quota_bytes INTEGER,\n  daily_quota_bytes INTEGER,\n  expires_at INTEGER,\n  total_used_bytes INTEGER NOT NULL DEFAULT 0,\n  allow_vless INTEGER NOT NULL DEFAULT 1,\n  allow_trojan INTEGER NOT NULL DEFAULT 1,\n  allow_xhttp INTEGER NOT NULL DEFAULT 1,\n  notes TEXT NOT NULL DEFAULT '',\n  last_subscription_at INTEGER,\n  last_tunnel_at INTEGER,\n  version INTEGER NOT NULL DEFAULT 1,\n  created_at INTEGER NOT NULL,\n  updated_at INTEGER NOT NULL\n);\nCREATE TABLE IF NOT EXISTS user_credentials (\n  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  protocol TEXT NOT NULL CHECK(protocol IN ('vless','trojan')),\n  secret_version INTEGER NOT NULL DEFAULT 1,\n  lookup_hash TEXT NOT NULL UNIQUE,\n  enabled INTEGER NOT NULL DEFAULT 1,\n  PRIMARY KEY(user_id, protocol)\n);\nCREATE TABLE IF NOT EXISTS subscription_tokens (\n  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,\n  token_version INTEGER NOT NULL DEFAULT 1,\n  lookup_hash TEXT NOT NULL UNIQUE,\n  created_at INTEGER NOT NULL,\n  rotated_at INTEGER NOT NULL\n);\nCREATE TABLE IF NOT EXISTS usage_daily (\n  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  day_utc TEXT NOT NULL,\n  upload_bytes INTEGER NOT NULL DEFAULT 0,\n  download_bytes INTEGER NOT NULL DEFAULT 0,\n  total_bytes INTEGER NOT NULL DEFAULT 0,\n  connections INTEGER NOT NULL DEFAULT 0,\n  updated_at INTEGER NOT NULL,\n  PRIMARY KEY(user_id, day_utc)\n);\nCREATE TABLE IF NOT EXISTS audit_log (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  ts INTEGER NOT NULL,\n  actor TEXT NOT NULL,\n  action TEXT NOT NULL,\n  target_type TEXT NOT NULL,\n  target_id TEXT,\n  detail_json TEXT NOT NULL DEFAULT '{}'\n);\nCREATE INDEX IF NOT EXISTS idx_audit_ts ON audit_log(ts DESC);\nCREATE TABLE IF NOT EXISTS login_events (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  ts INTEGER NOT NULL,\n  success INTEGER NOT NULL,\n  country TEXT,\n  colo TEXT,\n  user_agent_hash TEXT\n);\nCREATE INDEX IF NOT EXISTS idx_login_events_ts ON login_events(ts DESC);\nCREATE TABLE IF NOT EXISTS login_throttle (\n  key_hash TEXT PRIMARY KEY,\n  window_start INTEGER NOT NULL,\n  failures INTEGER NOT NULL\n);\n";

// deploy/worker/src/db/migrations.ts
var CONTROL_PLANE_SCHEMA_VERSION = 1;
var MIGRATION_001_NAME = "0001_control_plane";
var ready = /* @__PURE__ */ new WeakMap();
async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}
function isValidSeed(value) {
  try {
    const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const decoded = atob(padded);
    return decoded.length === 32 && toBase64Url(Uint8Array.from(decoded, (c) => c.charCodeAt(0))) === value;
  } catch {
    return false;
  }
}
async function migration001Checksum() {
  return sha256Hex(control_plane_default);
}
function normalizeForD1Exec(sql) {
  return sql.split(";").map((statement) => statement.replace(/\s+/gu, " ").trim()).filter(Boolean).map((statement) => `${statement};`).join("\n");
}
async function applyMigrations(db) {
  await db.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, checksum TEXT NOT NULL, applied_at INTEGER NOT NULL);"
  );
  const maxRow = await db.prepare("SELECT MAX(version) AS version FROM schema_migrations").first();
  const maxVersion = maxRow?.version ?? 0;
  if (maxVersion > CONTROL_PLANE_SCHEMA_VERSION) throw new Error("schema-too-new");
  const checksum = await migration001Checksum();
  const existing = await db.prepare("SELECT version, name, checksum, applied_at FROM schema_migrations WHERE version = ?").bind(1).first();
  if (existing) {
    if (existing.checksum !== checksum) throw new Error("migration-checksum-mismatch");
    return CONTROL_PLANE_SCHEMA_VERSION;
  }
  await db.exec(normalizeForD1Exec(control_plane_default));
  await db.prepare(
    "INSERT OR IGNORE INTO schema_migrations(version, name, checksum, applied_at) VALUES (?, ?, ?, ?)"
  ).bind(1, MIGRATION_001_NAME, checksum, Date.now()).run();
  const inserted = await db.prepare("SELECT version, name, checksum, applied_at FROM schema_migrations WHERE version = ?").bind(1).first();
  if (!inserted || inserted.checksum !== checksum) throw new Error("migration-checksum-mismatch");
  return CONTROL_PLANE_SCHEMA_VERSION;
}
function ensureControlPlaneSchema(db) {
  const existing = ready.get(db);
  if (existing) return existing;
  const pending = applyMigrations(db).catch((error) => {
    ready.delete(db);
    throw error;
  });
  ready.set(db, pending);
  return pending;
}
async function ensureInstallationState(db, now = () => Date.now(), randomBytes = () => crypto.getRandomValues(new Uint8Array(32))) {
  const candidate = randomBytes();
  if (candidate.byteLength !== 32) throw new Error("invalid-installation-state");
  const timestamp = now();
  await db.prepare(
    "INSERT OR IGNORE INTO installation_state(id, secret_seed, admin_bootstrap_generation, created_at, updated_at) VALUES (1, ?, '', ?, ?)"
  ).bind(toBase64Url(candidate), timestamp, timestamp).run();
  const row = await db.prepare(
    "SELECT secret_seed, admin_bootstrap_generation, created_at, updated_at FROM installation_state WHERE id = 1"
  ).first();
  if (!row || !isValidSeed(row.secret_seed)) throw new Error("invalid-installation-state");
  return {
    secretSeed: row.secret_seed,
    adminBootstrapGeneration: row.admin_bootstrap_generation,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

// deploy/worker/src/db/auth.ts
var PBKDF2_ITERATIONS = 1e5;
var PBKDF2_HASH = "SHA-256";
function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}
function fromBase64url(value) {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}
async function derivePasswordHash(password, salt, iterations = PBKDF2_ITERATIONS) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: PBKDF2_HASH, salt, iterations },
      key,
      256
    )
  );
}
function view(row) {
  return {
    passwordSalt: row.password_salt,
    passwordHash: row.password_hash,
    iterations: row.iterations,
    passwordVersion: row.password_version,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}
async function loadAdminCredential(db) {
  const row = await db.prepare(
    "SELECT password_salt, password_hash, iterations, password_version, created_at, updated_at FROM admin_credentials WHERE id = 1"
  ).first();
  return row ? view(row) : null;
}
async function hashCredential(password, createdAt, version, now) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePasswordHash(password, salt);
  return {
    passwordSalt: base64url(salt),
    passwordHash: base64url(hash),
    iterations: PBKDF2_ITERATIONS,
    passwordVersion: version,
    createdAt,
    updatedAt: now
  };
}
function credentialStatement(db, value) {
  return db.prepare(
    `INSERT INTO admin_credentials(
        id, password_salt, password_hash, iterations, password_version, created_at, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        password_salt=excluded.password_salt,
        password_hash=excluded.password_hash,
        iterations=excluded.iterations,
        password_version=excluded.password_version,
        updated_at=excluded.updated_at`
  ).bind(
    value.passwordSalt,
    value.passwordHash,
    value.iterations,
    value.passwordVersion,
    value.createdAt,
    value.updatedAt
  );
}
async function ensureAdminCredential(db, configuredSecret, installGeneration, now) {
  const state = await ensureInstallationState(db);
  const existing = await loadAdminCredential(db);
  if (existing && state.adminBootstrapGeneration === installGeneration) return existing;
  const credential = await hashCredential(
    configuredSecret,
    existing?.createdAt ?? now,
    (existing?.passwordVersion ?? 0) + 1,
    now
  );
  await db.batch([
    credentialStatement(db, credential),
    db.prepare("DELETE FROM sessions"),
    db.prepare(
      "UPDATE installation_state SET admin_bootstrap_generation = ?, updated_at = ? WHERE id = 1"
    ).bind(installGeneration, now)
  ]);
  return credential;
}
async function verifyAdminCredential(db, candidate) {
  const credential = await loadAdminCredential(db);
  if (!credential) return null;
  let salt;
  let expected;
  try {
    salt = fromBase64url(credential.passwordSalt);
    expected = fromBase64url(credential.passwordHash);
  } catch {
    return null;
  }
  const actual = await derivePasswordHash(candidate, salt, credential.iterations);
  return constantTimeEqual(actual, expected) ? credential : null;
}
async function changeAdminPassword(db, currentPassword, newPassword, now) {
  if (!newPassword) return null;
  const existing = await verifyAdminCredential(db, currentPassword);
  if (!existing) return null;
  const credential = await hashCredential(
    newPassword,
    existing.createdAt,
    existing.passwordVersion + 1,
    now
  );
  await db.batch([credentialStatement(db, credential), db.prepare("DELETE FROM sessions")]);
  return credential;
}

// deploy/worker/src/observability/xhttpDiagnostics.ts
var KV_KEY = "diag:xhttp:v1";
var DEFAULT_FLUSH_INTERVAL_MS = 5 * 60 * 1e3;
function dayOf(timestampMs) {
  return new Date(timestampMs).toISOString().slice(0, 10);
}
function isRecord(value) {
  if (!value || typeof value !== "object") return false;
  const record = value;
  return typeof record.day === "string" && typeof record.attempts === "number" && typeof record.success === "number" && (record.lastStatus === null || typeof record.lastStatus === "number") && (record.lastAt === null || typeof record.lastAt === "string");
}
function createXhttpDiagnostics(kv, options = {}) {
  const now = options.now ?? Date.now;
  const flushIntervalMs = options.flushIntervalMs ?? DEFAULT_FLUSH_INTERVAL_MS;
  const startedAtMs = now();
  let day = dayOf(startedAtMs);
  let attempts = 0;
  let success = 0;
  let lastStatus = null;
  let lastAt = null;
  let lastFlushAtMs = Number.NEGATIVE_INFINITY;
  let flushedAttempts = 0;
  function rotateDayIfNeeded() {
    const currentDay = dayOf(now());
    if (currentDay === day) return;
    day = currentDay;
    attempts = 0;
    success = 0;
    lastStatus = null;
    lastAt = null;
    flushedAttempts = 0;
  }
  function localRecord() {
    return { day, attempts, success, lastStatus, lastAt };
  }
  async function readPersisted() {
    try {
      const raw = await kv.get(KV_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return isRecord(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return {
    record(status) {
      rotateDayIfNeeded();
      attempts += 1;
      if (status === 200) success += 1;
      lastStatus = status;
      lastAt = new Date(now()).toISOString();
    },
    async flushIfNeeded() {
      if (attempts === flushedAttempts) return;
      const currentMs = now();
      if (currentMs - lastFlushAtMs < flushIntervalMs) return;
      lastFlushAtMs = currentMs;
      flushedAttempts = attempts;
      try {
        await kv.put(KV_KEY, JSON.stringify(localRecord()));
      } catch {
      }
    },
    async snapshot() {
      const local = localRecord();
      const persisted = await readPersisted();
      if (!persisted) return local;
      if (persisted.day !== local.day) {
        return persisted.day > local.day ? persisted : local;
      }
      const persistedFresher = (persisted.lastAt ?? "") > (local.lastAt ?? "") || persisted.attempts > local.attempts;
      return persistedFresher ? persisted : local;
    }
  };
}

// node_modules/uqr/dist/index.mjs
var QrCodeDataType = /* @__PURE__ */ ((QrCodeDataType2) => {
  QrCodeDataType2[QrCodeDataType2["Border"] = -1] = "Border";
  QrCodeDataType2[QrCodeDataType2["Data"] = 0] = "Data";
  QrCodeDataType2[QrCodeDataType2["Function"] = 1] = "Function";
  QrCodeDataType2[QrCodeDataType2["Position"] = 2] = "Position";
  QrCodeDataType2[QrCodeDataType2["Timing"] = 3] = "Timing";
  QrCodeDataType2[QrCodeDataType2["Alignment"] = 4] = "Alignment";
  return QrCodeDataType2;
})(QrCodeDataType || {});
var LOW = [0, 1];
var MEDIUM = [1, 0];
var QUARTILE = [2, 3];
var HIGH = [3, 2];
var EccMap = {
  L: LOW,
  M: MEDIUM,
  Q: QUARTILE,
  H: HIGH
};
var NUMERIC_REGEX = /^\d*$/;
var ALPHANUMERIC_REGEX = /^[A-Z0-9 $%*+./:-]*$/;
var ALPHANUMERIC_CHARSET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
var MIN_VERSION = 1;
var MAX_VERSION = 40;
var PENALTY_N1 = 3;
var PENALTY_N2 = 3;
var PENALTY_N3 = 40;
var PENALTY_N4 = 10;
var ECC_CODEWORDS_PER_BLOCK = [
  // Version: (note that index 0 is for padding, and is set to an illegal value)
  // 0,  1,  2,  3,  4,  5,  6,  7,  8,  9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40    Error correction level
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  // Low
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  // Medium
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  // Quartile
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
  // High
];
var NUM_ERROR_CORRECTION_BLOCKS = [
  // Version: (note that index 0 is for padding, and is set to an illegal value)
  // 0, 1, 2, 3, 4, 5, 6, 7, 8, 9,10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40    Error correction level
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  // Low
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  // Medium
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  // Quartile
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
  // High
];
var QrCode = class {
  /* -- Constructor (low level) and fields -- */
  // Creates a new QR Code with the given version number,
  // error correction level, data codeword bytes, and mask number.
  // This is a low-level API that most users should not use directly.
  // A mid-level API is the encodeSegments() function.
  constructor(version, ecc, dataCodewords, msk) {
    this.version = version;
    this.ecc = ecc;
    if (version < MIN_VERSION || version > MAX_VERSION)
      throw new RangeError("Version value out of range");
    if (msk < -1 || msk > 7)
      throw new RangeError("Mask value out of range");
    this.size = version * 4 + 17;
    const row = Array.from({ length: this.size }).fill(false);
    for (let i = 0; i < this.size; i++) {
      this.modules.push(row.slice());
      this.types.push(row.map(() => 0));
    }
    this.drawFunctionPatterns();
    const allCodewords = this.addEccAndInterleave(dataCodewords);
    this.drawCodewords(allCodewords);
    if (msk === -1) {
      let minPenalty = 1e9;
      for (let i = 0; i < 8; i++) {
        this.applyMask(i);
        this.drawFormatBits(i);
        const penalty = this.getPenaltyScore();
        if (penalty < minPenalty) {
          msk = i;
          minPenalty = penalty;
        }
        this.applyMask(i);
      }
    }
    this.mask = msk;
    this.applyMask(msk);
    this.drawFormatBits(msk);
  }
  /* -- Fields -- */
  // The width and height of this QR Code, measured in modules, between
  // 21 and 177 (inclusive). This is equal to version * 4 + 17.
  size;
  // The index of the mask pattern used in this QR Code, which is between 0 and 7 (inclusive).
  // Even if a QR Code is created with automatic masking requested (mask = -1),
  // the resulting object still has a mask value between 0 and 7.
  mask;
  // The modules of this QR Code (false = light, true = dark).
  // Immutable after constructor finishes. Accessed through getModule().
  modules = [];
  types = [];
  /* -- Accessor methods -- */
  // Returns the color of the module (pixel) at the given coordinates, which is false
  // for light or true for dark. The top left corner has the coordinates (x=0, y=0).
  // If the given coordinates are out of bounds, then false (light) is returned.
  getModule(x, y) {
    return x >= 0 && x < this.size && y >= 0 && y < this.size && this.modules[y][x];
  }
  /* -- Private helper methods for constructor: Drawing function modules -- */
  // Reads this object's version field, and draws and marks all function modules.
  drawFunctionPatterns() {
    for (let i = 0; i < this.size; i++) {
      this.setFunctionModule(6, i, i % 2 === 0, QrCodeDataType.Timing);
      this.setFunctionModule(i, 6, i % 2 === 0, QrCodeDataType.Timing);
    }
    this.drawFinderPattern(3, 3);
    this.drawFinderPattern(this.size - 4, 3);
    this.drawFinderPattern(3, this.size - 4);
    const alignPatPos = this.getAlignmentPatternPositions();
    const numAlign = alignPatPos.length;
    for (let i = 0; i < numAlign; i++) {
      for (let j = 0; j < numAlign; j++) {
        if (!(i === 0 && j === 0 || i === 0 && j === numAlign - 1 || i === numAlign - 1 && j === 0))
          this.drawAlignmentPattern(alignPatPos[i], alignPatPos[j]);
      }
    }
    this.drawFormatBits(0);
    this.drawVersion();
  }
  // Draws two copies of the format bits (with its own error correction code)
  // based on the given mask and this object's error correction level field.
  drawFormatBits(mask) {
    const data = this.ecc[1] << 3 | mask;
    let rem = data;
    for (let i = 0; i < 10; i++)
      rem = rem << 1 ^ (rem >>> 9) * 1335;
    const bits = (data << 10 | rem) ^ 21522;
    for (let i = 0; i <= 5; i++)
      this.setFunctionModule(8, i, getBit(bits, i));
    this.setFunctionModule(8, 7, getBit(bits, 6));
    this.setFunctionModule(8, 8, getBit(bits, 7));
    this.setFunctionModule(7, 8, getBit(bits, 8));
    for (let i = 9; i < 15; i++)
      this.setFunctionModule(14 - i, 8, getBit(bits, i));
    for (let i = 0; i < 8; i++)
      this.setFunctionModule(this.size - 1 - i, 8, getBit(bits, i));
    for (let i = 8; i < 15; i++)
      this.setFunctionModule(8, this.size - 15 + i, getBit(bits, i));
    this.setFunctionModule(8, this.size - 8, true);
  }
  // Draws two copies of the version bits (with its own error correction code),
  // based on this object's version field, iff 7 <= version <= 40.
  drawVersion() {
    if (this.version < 7)
      return;
    let rem = this.version;
    for (let i = 0; i < 12; i++)
      rem = rem << 1 ^ (rem >>> 11) * 7973;
    const bits = this.version << 12 | rem;
    for (let i = 0; i < 18; i++) {
      const color = getBit(bits, i);
      const a = this.size - 11 + i % 3;
      const b = Math.floor(i / 3);
      this.setFunctionModule(a, b, color);
      this.setFunctionModule(b, a, color);
    }
  }
  // Draws a 9*9 finder pattern including the border separator,
  // with the center module at (x, y). Modules can be out of bounds.
  drawFinderPattern(x, y) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        const xx = x + dx;
        const yy = y + dy;
        if (xx >= 0 && xx < this.size && yy >= 0 && yy < this.size)
          this.setFunctionModule(xx, yy, dist !== 2 && dist !== 4, QrCodeDataType.Position);
      }
    }
  }
  // Draws a 5*5 alignment pattern, with the center module
  // at (x, y). All modules must be in bounds.
  drawAlignmentPattern(x, y) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        this.setFunctionModule(
          x + dx,
          y + dy,
          Math.max(Math.abs(dx), Math.abs(dy)) !== 1,
          QrCodeDataType.Alignment
        );
      }
    }
  }
  // Sets the color of a module and marks it as a function module.
  // Only used by the constructor. Coordinates must be in bounds.
  setFunctionModule(x, y, isDark, type = QrCodeDataType.Function) {
    this.modules[y][x] = isDark;
    this.types[y][x] = type;
  }
  /* -- Private helper methods for constructor: Codewords and masking -- */
  // Returns a new byte string representing the given data with the appropriate error correction
  // codewords appended to it, based on this object's version and error correction level.
  addEccAndInterleave(data) {
    const ver = this.version;
    const ecl = this.ecc;
    if (data.length !== getNumDataCodewords(ver, ecl))
      throw new RangeError("Invalid argument");
    const numBlocks = NUM_ERROR_CORRECTION_BLOCKS[ecl[0]][ver];
    const blockEccLen = ECC_CODEWORDS_PER_BLOCK[ecl[0]][ver];
    const rawCodewords = Math.floor(getNumRawDataModules(ver) / 8);
    const numShortBlocks = numBlocks - rawCodewords % numBlocks;
    const shortBlockLen = Math.floor(rawCodewords / numBlocks);
    const blocks = [];
    const rsDiv = reedSolomonComputeDivisor(blockEccLen);
    for (let i = 0, k = 0; i < numBlocks; i++) {
      const dat = data.slice(k, k + shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1));
      k += dat.length;
      const ecc = reedSolomonComputeRemainder(dat, rsDiv);
      if (i < numShortBlocks)
        dat.push(0);
      blocks.push(dat.concat(ecc));
    }
    const result = [];
    for (let i = 0; i < blocks[0].length; i++) {
      blocks.forEach((block, j) => {
        if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks)
          result.push(block[i]);
      });
    }
    return result;
  }
  // Draws the given sequence of 8-bit codewords (data and error correction) onto the entire
  // data area of this QR Code. Function modules need to be marked off before this is called.
  drawCodewords(data) {
    if (data.length !== Math.floor(getNumRawDataModules(this.version) / 8))
      throw new RangeError("Invalid argument");
    let i = 0;
    for (let right = this.size - 1; right >= 1; right -= 2) {
      if (right === 6)
        right = 5;
      for (let vert = 0; vert < this.size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = (right + 1 & 2) === 0;
          const y = upward ? this.size - 1 - vert : vert;
          if (!this.types[y][x] && i < data.length * 8) {
            this.modules[y][x] = getBit(data[i >>> 3], 7 - (i & 7));
            i++;
          }
        }
      }
    }
  }
  // XORs the codeword modules in this QR Code with the given mask pattern.
  // The function modules must be marked and the codeword bits must be drawn
  // before masking. Due to the arithmetic of XOR, calling applyMask() with
  // the same mask value a second time will undo the mask. A final well-formed
  // QR Code needs exactly one (not zero, two, etc.) mask applied.
  applyMask(mask) {
    if (mask < 0 || mask > 7)
      throw new RangeError("Mask value out of range");
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        let invert;
        switch (mask) {
          case 0:
            invert = (x + y) % 2 === 0;
            break;
          case 1:
            invert = y % 2 === 0;
            break;
          case 2:
            invert = x % 3 === 0;
            break;
          case 3:
            invert = (x + y) % 3 === 0;
            break;
          case 4:
            invert = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
            break;
          case 5:
            invert = x * y % 2 + x * y % 3 === 0;
            break;
          case 6:
            invert = (x * y % 2 + x * y % 3) % 2 === 0;
            break;
          case 7:
            invert = ((x + y) % 2 + x * y % 3) % 2 === 0;
            break;
          default:
            throw new Error("Unreachable");
        }
        if (!this.types[y][x] && invert)
          this.modules[y][x] = !this.modules[y][x];
      }
    }
  }
  // Calculates and returns the penalty score based on state of this QR Code's current modules.
  // This is used by the automatic mask choice algorithm to find the mask pattern that yields the lowest score.
  getPenaltyScore() {
    let result = 0;
    for (let y = 0; y < this.size; y++) {
      let runColor = false;
      let runX = 0;
      const runHistory = [0, 0, 0, 0, 0, 0, 0];
      for (let x = 0; x < this.size; x++) {
        if (this.modules[y][x] === runColor) {
          runX++;
          if (runX === 5)
            result += PENALTY_N1;
          else if (runX > 5)
            result++;
        } else {
          this.finderPenaltyAddHistory(runX, runHistory);
          if (!runColor)
            result += this.finderPenaltyCountPatterns(runHistory) * PENALTY_N3;
          runColor = this.modules[y][x];
          runX = 1;
        }
      }
      result += this.finderPenaltyTerminateAndCount(runColor, runX, runHistory) * PENALTY_N3;
    }
    for (let x = 0; x < this.size; x++) {
      let runColor = false;
      let runY = 0;
      const runHistory = [0, 0, 0, 0, 0, 0, 0];
      for (let y = 0; y < this.size; y++) {
        if (this.modules[y][x] === runColor) {
          runY++;
          if (runY === 5)
            result += PENALTY_N1;
          else if (runY > 5)
            result++;
        } else {
          this.finderPenaltyAddHistory(runY, runHistory);
          if (!runColor)
            result += this.finderPenaltyCountPatterns(runHistory) * PENALTY_N3;
          runColor = this.modules[y][x];
          runY = 1;
        }
      }
      result += this.finderPenaltyTerminateAndCount(runColor, runY, runHistory) * PENALTY_N3;
    }
    for (let y = 0; y < this.size - 1; y++) {
      for (let x = 0; x < this.size - 1; x++) {
        const color = this.modules[y][x];
        if (color === this.modules[y][x + 1] && color === this.modules[y + 1][x] && color === this.modules[y + 1][x + 1]) {
          result += PENALTY_N2;
        }
      }
    }
    let dark = 0;
    for (const row of this.modules)
      dark = row.reduce((sum, color) => sum + (color ? 1 : 0), dark);
    const total = this.size * this.size;
    const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    result += k * PENALTY_N4;
    return result;
  }
  /* -- Private helper functions -- */
  // Returns an ascending list of positions of alignment patterns for this version number.
  // Each position is in the range [0,177), and are used on both the x and y axes.
  // This could be implemented as lookup table of 40 variable-length lists of integers.
  getAlignmentPatternPositions() {
    if (this.version === 1) {
      return [];
    } else {
      const numAlign = Math.floor(this.version / 7) + 2;
      const step = this.version === 32 ? 26 : Math.ceil((this.version * 4 + 4) / (numAlign * 2 - 2)) * 2;
      const result = [6];
      for (let pos = this.size - 7; result.length < numAlign; pos -= step)
        result.splice(1, 0, pos);
      return result;
    }
  }
  // Can only be called immediately after a light run is added, and
  // returns either 0, 1, or 2. A helper function for getPenaltyScore().
  finderPenaltyCountPatterns(runHistory) {
    const n = runHistory[1];
    const core = n > 0 && runHistory[2] === n && runHistory[3] === n * 3 && runHistory[4] === n && runHistory[5] === n;
    return (core && runHistory[0] >= n * 4 && runHistory[6] >= n ? 1 : 0) + (core && runHistory[6] >= n * 4 && runHistory[0] >= n ? 1 : 0);
  }
  // Must be called at the end of a line (row or column) of modules. A helper function for getPenaltyScore().
  finderPenaltyTerminateAndCount(currentRunColor, currentRunLength, runHistory) {
    if (currentRunColor) {
      this.finderPenaltyAddHistory(currentRunLength, runHistory);
      currentRunLength = 0;
    }
    currentRunLength += this.size;
    this.finderPenaltyAddHistory(currentRunLength, runHistory);
    return this.finderPenaltyCountPatterns(runHistory);
  }
  // Pushes the given value to the front and drops the last value. A helper function for getPenaltyScore().
  finderPenaltyAddHistory(currentRunLength, runHistory) {
    if (runHistory[0] === 0)
      currentRunLength += this.size;
    runHistory.pop();
    runHistory.unshift(currentRunLength);
  }
};
function appendBits(val, len, bb) {
  if (len < 0 || len > 31 || val >>> len !== 0)
    throw new RangeError("Value out of range");
  for (let i = len - 1; i >= 0; i--)
    bb.push(val >>> i & 1);
}
function getBit(x, i) {
  return (x >>> i & 1) !== 0;
}
var QrSegment = class {
  // Creates a new QR Code segment with the given attributes and data.
  // The character count (numChars) must agree with the mode and the bit buffer length,
  // but the constraint isn't checked. The given bit buffer is cloned and stored.
  constructor(mode, numChars, bitData) {
    this.mode = mode;
    this.numChars = numChars;
    this.bitData = bitData;
    if (numChars < 0)
      throw new RangeError("Invalid argument");
    this.bitData = bitData.slice();
  }
  /* -- Methods -- */
  // Returns a new copy of the data bits of this segment.
  getData() {
    return this.bitData.slice();
  }
};
var MODE_NUMERIC = [1, 10, 12, 14];
var MODE_ALPHANUMERIC = [2, 9, 11, 13];
var MODE_BYTE = [4, 8, 16, 16];
function numCharCountBits(mode, ver) {
  return mode[Math.floor((ver + 7) / 17) + 1];
}
function makeBytes(data) {
  const bb = [];
  for (const b of data)
    appendBits(b, 8, bb);
  return new QrSegment(MODE_BYTE, data.length, bb);
}
function makeNumeric(digits) {
  if (!isNumeric(digits))
    throw new RangeError("String contains non-numeric characters");
  const bb = [];
  for (let i = 0; i < digits.length; ) {
    const n = Math.min(digits.length - i, 3);
    appendBits(Number.parseInt(digits.substring(i, i + n), 10), n * 3 + 1, bb);
    i += n;
  }
  return new QrSegment(MODE_NUMERIC, digits.length, bb);
}
function makeAlphanumeric(text3) {
  if (!isAlphanumeric(text3))
    throw new RangeError("String contains unencodable characters in alphanumeric mode");
  const bb = [];
  let i;
  for (i = 0; i + 2 <= text3.length; i += 2) {
    let temp = ALPHANUMERIC_CHARSET.indexOf(text3.charAt(i)) * 45;
    temp += ALPHANUMERIC_CHARSET.indexOf(text3.charAt(i + 1));
    appendBits(temp, 11, bb);
  }
  if (i < text3.length)
    appendBits(ALPHANUMERIC_CHARSET.indexOf(text3.charAt(i)), 6, bb);
  return new QrSegment(MODE_ALPHANUMERIC, text3.length, bb);
}
function makeSegments(text3) {
  if (text3 === "")
    return [];
  else if (isNumeric(text3))
    return [makeNumeric(text3)];
  else if (isAlphanumeric(text3))
    return [makeAlphanumeric(text3)];
  else
    return [makeBytes(toUtf8ByteArray(text3))];
}
function isNumeric(text3) {
  return NUMERIC_REGEX.test(text3);
}
function isAlphanumeric(text3) {
  return ALPHANUMERIC_REGEX.test(text3);
}
function getTotalBits(segs, version) {
  let result = 0;
  for (const seg of segs) {
    const ccbits = numCharCountBits(seg.mode, version);
    if (seg.numChars >= 1 << ccbits)
      return Number.POSITIVE_INFINITY;
    result += 4 + ccbits + seg.bitData.length;
  }
  return result;
}
function toUtf8ByteArray(str) {
  str = encodeURI(str);
  const result = [];
  for (let i = 0; i < str.length; i++) {
    if (str.charAt(i) !== "%") {
      result.push(str.charCodeAt(i));
    } else {
      result.push(Number.parseInt(str.substring(i + 1, i + 3), 16));
      i += 2;
    }
  }
  return result;
}
function getNumRawDataModules(ver) {
  if (ver < MIN_VERSION || ver > MAX_VERSION)
    throw new RangeError("Version number out of range");
  let result = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const numAlign = Math.floor(ver / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (ver >= 7)
      result -= 36;
  }
  return result;
}
function getNumDataCodewords(ver, ecl) {
  return Math.floor(getNumRawDataModules(ver) / 8) - ECC_CODEWORDS_PER_BLOCK[ecl[0]][ver] * NUM_ERROR_CORRECTION_BLOCKS[ecl[0]][ver];
}
function reedSolomonComputeDivisor(degree) {
  if (degree < 1 || degree > 255)
    throw new RangeError("Degree out of range");
  const result = [];
  for (let i = 0; i < degree - 1; i++)
    result.push(0);
  result.push(1);
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = reedSolomonMultiply(result[j], root);
      if (j + 1 < result.length)
        result[j] ^= result[j + 1];
    }
    root = reedSolomonMultiply(root, 2);
  }
  return result;
}
function reedSolomonComputeRemainder(data, divisor) {
  const result = divisor.map((_) => 0);
  for (const b of data) {
    const factor = b ^ result.shift();
    result.push(0);
    divisor.forEach((coef, i) => result[i] ^= reedSolomonMultiply(coef, factor));
  }
  return result;
}
function reedSolomonMultiply(x, y) {
  if (x >>> 8 !== 0 || y >>> 8 !== 0)
    throw new RangeError("Byte out of range");
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = z << 1 ^ (z >>> 7) * 285;
    z ^= (y >>> i & 1) * x;
  }
  return z;
}
function encodeSegments(segs, ecl, minVersion = 1, maxVersion = 40, mask = -1, boostEcl = true) {
  if (!(MIN_VERSION <= minVersion && minVersion <= maxVersion && maxVersion <= MAX_VERSION) || mask < -1 || mask > 7) {
    throw new RangeError("Invalid value");
  }
  let version;
  let dataUsedBits;
  for (version = minVersion; ; version++) {
    const dataCapacityBits2 = getNumDataCodewords(version, ecl) * 8;
    const usedBits = getTotalBits(segs, version);
    if (usedBits <= dataCapacityBits2) {
      dataUsedBits = usedBits;
      break;
    }
    if (version >= maxVersion)
      throw new RangeError("Data too long");
  }
  for (const newEcl of [MEDIUM, QUARTILE, HIGH]) {
    if (boostEcl && dataUsedBits <= getNumDataCodewords(version, newEcl) * 8)
      ecl = newEcl;
  }
  const bb = [];
  for (const seg of segs) {
    appendBits(seg.mode[0], 4, bb);
    appendBits(seg.numChars, numCharCountBits(seg.mode, version), bb);
    for (const b of seg.getData())
      bb.push(b);
  }
  const dataCapacityBits = getNumDataCodewords(version, ecl) * 8;
  appendBits(0, Math.min(4, dataCapacityBits - bb.length), bb);
  appendBits(0, (8 - bb.length % 8) % 8, bb);
  for (let padByte = 236; bb.length < dataCapacityBits; padByte ^= 236 ^ 17)
    appendBits(padByte, 8, bb);
  const dataCodewords = Array.from({ length: Math.ceil(bb.length / 8) }, () => 0);
  bb.forEach((b, i) => dataCodewords[i >>> 3] |= b << 7 - (i & 7));
  return new QrCode(version, ecl, dataCodewords, mask);
}
function encode(data, options) {
  const {
    ecc = "L",
    boostEcc = false,
    minVersion = 1,
    maxVersion = 40,
    maskPattern = -1,
    border = 1
  } = options || {};
  const segment = typeof data === "string" ? makeSegments(data) : Array.isArray(data) ? [makeBytes(data)] : void 0;
  if (!segment)
    throw new Error(`uqr only supports encoding string and binary data, but got: ${typeof data}`);
  const qr = encodeSegments(
    segment,
    EccMap[ecc],
    minVersion,
    maxVersion,
    maskPattern,
    boostEcc
  );
  const result = addBorder({
    version: qr.version,
    maskPattern: qr.mask,
    size: qr.size,
    data: qr.modules,
    types: qr.types
  }, border);
  if (options?.invert)
    result.data = result.data.map((row) => row.map((mod) => !mod));
  options?.onEncoded?.(result);
  return result;
}
function addBorder(input, border = 1) {
  if (!border)
    return input;
  const { size } = input;
  const newSize = size + border * 2;
  input.size = newSize;
  input.data.forEach((row) => {
    for (let i = 0; i < border; i++) {
      row.unshift(false);
      row.push(false);
    }
  });
  for (let i = 0; i < border; i++) {
    input.data.unshift(Array.from({ length: newSize }, (_) => false));
    input.data.push(Array.from({ length: newSize }, (_) => false));
  }
  const b = QrCodeDataType.Border;
  input.types.forEach((row) => {
    for (let i = 0; i < border; i++) {
      row.unshift(b);
      row.push(b);
    }
  });
  for (let i = 0; i < border; i++) {
    input.types.unshift(Array.from({ length: newSize }, (_) => b));
    input.types.push(Array.from({ length: newSize }, (_) => b));
  }
  return input;
}
function escapeAttr(value) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function renderSVG(data, options = {}) {
  const result = encode(data, options);
  const {
    pixelSize = 10,
    whiteColor = "white",
    blackColor = "black"
  } = options;
  const height = result.size * pixelSize;
  const width = result.size * pixelSize;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">`;
  const paths = [];
  for (let row = 0; row < result.size; row++) {
    for (let col = 0; col < result.size; col++) {
      const x = col * pixelSize;
      const y = row * pixelSize;
      if (result.data[row][col])
        paths.push(`M${x},${y}h${pixelSize}v${pixelSize}h-${pixelSize}z`);
    }
  }
  svg += `<rect fill="${escapeAttr(whiteColor)}" width="${width}" height="${height}"/>`;
  svg += `<path fill="${escapeAttr(blackColor)}" d="${paths.join("")}"/>`;
  svg += "</svg>";
  return svg;
}

// deploy/worker/src/subscription/links.ts
function q(value) {
  return encodeURIComponent(value);
}
function buildNamedProtocolLinks(config, host) {
  const cleanHost = host.trim().toLowerCase();
  const links = {};
  if (config.vless.enabled) {
    const params = `encryption=none&security=tls&sni=${q(cleanHost)}&fp=chrome&type=ws&host=${q(cleanHost)}&path=${q(config.vless.path)}`;
    links.vlessWs = `vless://${config.vless.uuid}@${cleanHost}:443?${params}#Tehran-Network-VLESS-WS`;
  }
  if (config.trojan.enabled) {
    const params = `security=tls&sni=${q(cleanHost)}&fp=chrome&type=ws&host=${q(cleanHost)}&path=${q(config.trojan.path)}`;
    links.trojanWs = `trojan://${q(config.trojan.password)}@${cleanHost}:443?${params}#Tehran-Network-Trojan-WS`;
  }
  if (config.xhttp.enabled) {
    const extra = JSON.stringify({ noGRPCHeader: true });
    const params = `encryption=none&security=tls&sni=${q(cleanHost)}&fp=chrome&type=xhttp&host=${q(cleanHost)}&path=${q(config.xhttp.path)}&mode=stream-one&extra=${q(extra)}`;
    links.vlessXhttp = `vless://${config.vless.uuid}@${cleanHost}:443?${params}#Tehran-Network-VLESS-XHTTP`;
  }
  return links;
}
function buildProtocolLinks(config, host) {
  return Object.values(buildNamedProtocolLinks(config, host)).filter(
    (value) => Boolean(value)
  );
}
function buildSubscriptionUrl(config, host) {
  return `https://${host}${config.subscription.path}/${config.subscription.token}`;
}
function buildUserProtocolConfig(globalConfig, user, secrets) {
  return {
    ...globalConfig,
    vless: {
      ...globalConfig.vless,
      enabled: globalConfig.vless.enabled && user.allowVless,
      uuid: secrets.vlessUuid
    },
    trojan: {
      ...globalConfig.trojan,
      enabled: globalConfig.trojan.enabled && user.allowTrojan,
      password: secrets.trojanPassword,
      passwordHash: sha224Hex(secrets.trojanPassword)
    },
    xhttp: {
      ...globalConfig.xhttp,
      enabled: globalConfig.xhttp.enabled && user.allowVless && user.allowXhttp
    },
    subscription: {
      ...globalConfig.subscription,
      token: secrets.subscriptionToken
    }
  };
}

// deploy/worker/src/panel.ts
function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
function page(body, title = "Tehran Network Edge Panel") {
  return `<!doctype html><html lang="fa" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark"><title>${escapeHtml(title)}</title>
<link rel="icon" href="data:,"><link rel="preload" href="/panel.js" as="script">
<style>
:root{font-family:Inter,system-ui,Tahoma,sans-serif;color:#eef2ff;background:#050816}*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:radial-gradient(circle at 10% 10%,#7c3aed55,transparent 35%),radial-gradient(circle at 90% 10%,#06b6d455,transparent 30%),#050816}
main{max-width:1160px;margin:auto;padding:30px 18px 70px}.top{display:flex;justify-content:space-between;gap:12px;align-items:center}.brand{font-weight:900;letter-spacing:.04em}.pill{border:1px solid #22c55e66;background:#22c55e18;color:#86efac;padding:8px 13px;border-radius:999px}
.hero{margin-top:34px;padding:clamp(22px,5vw,46px);border:1px solid #ffffff1f;border-radius:30px;background:#0b1026dd;box-shadow:0 35px 100px #0009}h1{font-size:clamp(32px,6vw,68px);margin:0;background:linear-gradient(90deg,#67e8f9,#a78bfa,#f472b6);-webkit-background-clip:text;color:transparent}p{line-height:1.9;color:#cbd5e1}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:15px}.card{padding:20px;border-radius:20px;background:#111936;border:1px solid #ffffff18;overflow:hidden}.card b{display:block;margin-bottom:9px}.field{display:flex;gap:9px;margin-top:12px}.field input{min-width:0;flex:1;background:#050816;border:1px solid #ffffff24;color:#dbeafe;border-radius:12px;padding:12px;direction:ltr}.field button,.primary{cursor:pointer;border:0;border-radius:12px;padding:12px 16px;font-weight:800;background:linear-gradient(90deg,#22d3ee,#8b5cf6);color:#fff}.login{display:grid;grid-template-columns:1fr auto;gap:10px;max-width:680px}.login input{background:#070b1c;border:1px solid #ffffff28;border-radius:14px;padding:14px;color:#fff}.qr{background:#fff;padding:10px;border-radius:16px;margin-top:13px;max-width:180px;direction:ltr}.qr svg{display:block;width:100%;height:auto}.notice{padding:15px;border-radius:14px;background:#f59e0b18;border:1px solid #f59e0b55;color:#fde68a}.error{background:#ef44441c;border-color:#ef444466;color:#fecaca}.muted{font-size:13px;color:#94a3b8;direction:ltr;text-align:left}@media(max-width:800px){.grid{grid-template-columns:1fr}.login{grid-template-columns:1fr}.top{align-items:flex-start;flex-direction:column}}
</style><script src="/panel.js" defer><\/script></head><body><main>${body}</main></body></html>`;
}
function top(status) {
  return `<div class="top"><div class="brand">TEHRAN NETWORK · EDGE PANEL</div><span class="pill">● ${escapeHtml(status)}</span></div>`;
}
function renderPublicPanel(config, error = "") {
  const state = config ? "Protocols Ready" : "Setup Required";
  const message = config ? "هسته اتصال فعال است. برای مشاهده کانفیگ‌ها و لینک اشتراک، رمز مدیریت ADMIN_PASSWORD را وارد کنید." : "نصب Cloudflare انجام شده. برای ساخت امن UUID، رمز Trojan و Subscription Token، همان ADMIN_PASSWORD زمان Deploy را وارد کنید.";
  return page(`${top(state)}<section class="hero">
<div class="muted">Cloudflare Worker · No VPS</div><h1>Tehran Network</h1>
<p>${message}</p>${error ? `<div class="notice error">${escapeHtml(error)}</div>` : ""}
<form class="login" method="post" action="/setup" autocomplete="off">
<input name="adminPassword" type="password" minlength="1" required autocomplete="current-password" placeholder="ADMIN_PASSWORD">
<button class="primary" type="submit">باز کردن پنل / Open Panel</button></form>
<div class="grid" style="margin-top:24px">
<div class="card"><b>VLESS · WebSocket</b><span>${config?.vless.enabled ? "فعال / Active" : "پس از Setup فعال می‌شود"}</span></div>
<div class="card"><b>Trojan · WebSocket</b><span>${config?.trojan.enabled ? "فعال / Active" : "پس از Setup فعال می‌شود"}</span></div>
<div class="card"><b>VLESS · XHTTP</b><span>${config?.xhttp.enabled ? "stream-one Active" : "پس از Setup فعال می‌شود"}</span></div>
</div></section>`);
}
function configCard(title, link, id) {
  const safe = escapeHtml(link);
  const qr = renderSVG(link, { ecc: "M", border: 2 });
  return `<div class="card"><b>${escapeHtml(title)}</b><div class="field">
<input id="${id}" readonly value="${safe}"><button type="button" data-copy-target="${id}">Copy</button></div>
<div class="qr">${qr}</div></div>`;
}
function renderOwnerPanel(config, host) {
  const links = buildNamedProtocolLinks(config, host);
  const subscriptionUrl = buildSubscriptionUrl(config, host);
  const cards = [
    links.vlessWs ? configCard("VLESS · WebSocket · TLS", links.vlessWs, "vless-ws") : "",
    links.trojanWs ? configCard("Trojan · WebSocket · TLS", links.trojanWs, "trojan-ws") : "",
    links.vlessXhttp ? configCard("VLESS · XHTTP · stream-one", links.vlessXhttp, "vless-xhttp") : ""
  ].join("");
  return page(`${top("Ready to Connect")}<section class="hero">
<div class="muted">Owner view · credentials are never shown on the public page</div>
<h1>اتصال آماده است.</h1><p>یکی از کانفیگ‌ها را Copy یا QR را Scan کنید. برای کلاینت‌های سازگار می‌توانید لینک Subscription را وارد کنید.</p>
<div class="grid">${cards}</div>
<div class="card" style="margin-top:15px"><b>Subscription · Universal</b><div class="field">
<input id="subscription-url" readonly value="${escapeHtml(subscriptionUrl)}"><button type="button" data-copy-target="subscription-url">Copy</button></div>
<div class="qr">${renderSVG(subscriptionUrl, { ecc: "M", border: 2 })}</div>
<p class="muted">Formats: base64 · links · singbox · mihomo</p></div>
<div class="notice" style="margin-top:15px">رمز مدیریت، UUID، رمز Trojan و Subscription Token مستقل هستند. این صفحه فقط بعد از احراز ADMIN_PASSWORD نمایش داده می‌شود.</div>
</section>`);
}
function htmlResponse(html, status = 200) {
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      "referrer-policy": "no-referrer",
      "x-content-type-options": "nosniff"
    }
  });
}
async function handleSetupForm(request, env) {
  let candidate;
  try {
    const form = await request.formData();
    candidate = String(form.get("adminPassword") ?? "");
  } catch {
    return htmlResponse(renderPublicPanel(null, "فرم نامعتبر است / Invalid form"), 400);
  }
  await ensureControlPlaneSchema(env.DB);
  await ensureAdminCredential(env.DB, env.ADMIN_PASSWORD, env.INSTALL_GENERATION, Date.now());
  if (!await verifyAdminCredential(env.DB, candidate)) {
    return htmlResponse(
      renderPublicPanel(null, "رمز مدیریت صحیح نیست / Invalid admin password"),
      401
    );
  }
  const config = await ensureProtocolConfig(env);
  return htmlResponse(renderOwnerPanel(config, new URL(request.url).hostname));
}
function bearer(request) {
  const value = request.headers.get("authorization") ?? "";
  return value.startsWith("Bearer ") ? value.slice(7) : "";
}
async function handleAdminApiSetup(request, env) {
  await ensureControlPlaneSchema(env.DB);
  await ensureAdminCredential(env.DB, env.ADMIN_PASSWORD, env.INSTALL_GENERATION, Date.now());
  if (!await verifyAdminCredential(env.DB, bearer(request))) {
    return new Response(JSON.stringify({ ok: false, error: "unauthorized" }), {
      status: 401,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
    });
  }
  const config = await ensureProtocolConfig(env);
  const host = new URL(request.url).hostname;
  return new Response(
    JSON.stringify({
      ok: true,
      links: buildProtocolLinks(config, host),
      subscriptionUrl: buildSubscriptionUrl(config, host),
      protocols: {
        vless: { enabled: config.vless.enabled, path: config.vless.path },
        trojan: { enabled: config.trojan.enabled, path: config.trojan.path },
        xhttp: { enabled: config.xhttp.enabled, path: config.xhttp.path, mode: config.xhttp.mode }
      }
    }),
    { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } }
  );
}
function panelScript() {
  return `document.addEventListener('click',async(e)=>{const b=e.target.closest('[data-copy-target]');if(!b)return;const el=document.getElementById(b.dataset.copyTarget);if(!el)return;try{await navigator.clipboard.writeText(el.value);const old=b.textContent;b.textContent='Copied';setTimeout(()=>b.textContent=old,1200)}catch{el.select();document.execCommand('copy')}});`;
}
function javascriptResponse() {
  return new Response(panelScript(), {
    headers: {
      "content-type": "text/javascript; charset=utf-8",
      "cache-control": "public, max-age=3600",
      "x-content-type-options": "nosniff"
    }
  });
}
function renderNeutralStatusPage() {
  return `<!doctype html><html lang="en" dir="ltr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark"><title>Tehran Network</title>
<style>:root{font-family:system-ui,sans-serif;color:#eef2ff;background:#050816}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 50% 20%,#4338ca44,transparent 28rem),#050816}.status{width:min(680px,calc(100% - 32px));padding:36px;border:1px solid #ffffff1a;border-radius:28px;background:#0b1026cc;box-shadow:0 30px 90px #0008}.mark{color:#67e8f9;font-size:12px;letter-spacing:.13em;text-transform:uppercase}h1{margin:12px 0 10px;font-size:clamp(36px,8vw,70px);letter-spacing:-.05em}p{margin:0;color:#94a3b8;line-height:1.8}.ok{display:inline-flex;margin-top:22px;padding:8px 12px;border-radius:999px;border:1px solid #22c55e55;background:#22c55e14;color:#86efac;font-size:12px}</style>
</head><body><main class="status"><div class="mark">Edge service</div><h1>Tehran Network</h1><p>Cloudflare edge service is running.</p><span class="ok">● Operational</span></main></body></html>`;
}
function publicPanelResponse(config) {
  void config;
  return htmlResponse(renderNeutralStatusPage());
}

// deploy/worker/src/db/audit.ts
var LOGIN_WINDOW_MS = 15 * 60 * 1e3;
var MAX_FAILURES = 8;
function decodeSeed(value) {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const decoded = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
  if (decoded.byteLength !== 32) throw new Error("invalid-installation-seed");
  return decoded;
}
async function sha256Hex2(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function throttleKey(seed, request) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const key = await crypto.subtle.importKey(
    "raw",
    decodeSeed(seed),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`login-ip:${ip}`)
  );
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );
}
async function checkLoginThrottle(db, seed, request, now) {
  const keyHash = await throttleKey(seed, request);
  const row = await db.prepare("SELECT key_hash, window_start, failures FROM login_throttle WHERE key_hash = ?").bind(keyHash).first();
  if (!row || now - row.window_start >= LOGIN_WINDOW_MS || row.failures < MAX_FAILURES) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  return {
    allowed: false,
    retryAfterSeconds: Math.max(1, Math.ceil((row.window_start + LOGIN_WINDOW_MS - now) / 1e3))
  };
}
async function recordFailedLogin(db, seed, request, now) {
  const keyHash = await throttleKey(seed, request);
  const row = await db.prepare("SELECT key_hash, window_start, failures FROM login_throttle WHERE key_hash = ?").bind(keyHash).first();
  if (!row || now - row.window_start >= LOGIN_WINDOW_MS) {
    await db.prepare("INSERT INTO login_throttle(key_hash, window_start, failures) VALUES (?, ?, ?)").bind(keyHash, now, 1).run();
    return;
  }
  await db.prepare("UPDATE login_throttle SET window_start = ?, failures = ? WHERE key_hash = ?").bind(row.window_start, row.failures + 1, keyHash).run();
}
async function clearLoginThrottle(db, seed, request) {
  const keyHash = await throttleKey(seed, request);
  await db.prepare("DELETE FROM login_throttle WHERE key_hash = ?").bind(keyHash).run();
}
async function recordLoginEvent(db, request, success, now) {
  const userAgentHash = await sha256Hex2(request.headers.get("user-agent") ?? "");
  const country = request.headers.get("cf-ipcountry");
  const colo = request.cf?.colo ?? null;
  await db.batch([
    db.prepare(
      "INSERT INTO login_events(ts, success, country, colo, user_agent_hash) VALUES (?, ?, ?, ?, ?)"
    ).bind(now, success ? 1 : 0, country, colo, userAgentHash),
    db.prepare(
      "DELETE FROM login_events WHERE id NOT IN (SELECT id FROM login_events ORDER BY id DESC LIMIT 1000)"
    )
  ]);
}
async function writeAudit(db, entry) {
  const detail = JSON.stringify(entry.detail);
  await db.batch([
    db.prepare(
      `INSERT INTO audit_log(ts, actor, action, target_type, target_id, detail_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(entry.ts, entry.actor, entry.action, entry.targetType, entry.targetId, detail),
    db.prepare(
      "DELETE FROM audit_log WHERE id NOT IN (SELECT id FROM audit_log ORDER BY id DESC LIMIT 5000)"
    )
  ]);
}
function clampLimit(limit) {
  if (!Number.isFinite(limit)) return 50;
  return Math.max(1, Math.min(100, Math.trunc(limit)));
}
async function listAudit(db, limit = 50) {
  const result = await db.prepare(
    `SELECT id, ts, actor, action, target_type, target_id, detail_json
     FROM audit_log ORDER BY id DESC LIMIT ?`
  ).bind(clampLimit(limit)).all();
  return (result.results ?? []).map((row) => ({
    id: row.id,
    ts: row.ts,
    actor: row.actor,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    detail: JSON.parse(row.detail_json || "{}")
  }));
}
async function listLoginEvents(db, limit = 50) {
  const result = await db.prepare(
    `SELECT id, ts, success, country, colo, user_agent_hash
     FROM login_events ORDER BY id DESC LIMIT ?`
  ).bind(clampLimit(limit)).all();
  return (result.results ?? []).map((row) => ({
    id: row.id,
    ts: row.ts,
    success: row.success === 1,
    country: row.country,
    colo: row.colo,
    userAgentHash: row.user_agent_hash
  }));
}

// deploy/worker/src/security/derivedSecrets.ts
function base64url2(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}
function decodeSeed2(value) {
  try {
    const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
    if (bytes.byteLength !== 32) throw new Error("invalid");
    return bytes;
  } catch {
    throw new Error("invalid-installation-seed");
  }
}
async function deriveBytes(seed, purpose, userId, version) {
  if (!Number.isSafeInteger(version) || version < 1) throw new Error("invalid-secret-version");
  const key = await crypto.subtle.importKey(
    "raw",
    decodeSeed2(seed),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const message = new TextEncoder().encode(`tn:v1:${purpose}:${userId}:${version}`);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
}
async function sha256Hex3(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function deriveSubscriptionToken(seed, userId, version) {
  return base64url2((await deriveBytes(seed, "subscription", userId, version)).slice(0, 24));
}
async function deriveTrojanPassword(seed, userId, version) {
  return base64url2((await deriveBytes(seed, "trojan", userId, version)).slice(0, 24));
}
async function deriveVlessUuid(seed, userId, version) {
  const bytes = (await deriveBytes(seed, "vless", userId, version)).slice(0, 16);
  bytes[6] = bytes[6] & 15 | 64;
  bytes[8] = bytes[8] & 63 | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
function normalizePresentedCredential(protocol, value) {
  if (protocol === "vless") return value.trim().toLowerCase();
  const normalized = value.trim().toLowerCase();
  return /^[0-9a-f]{56}$/u.test(normalized) ? normalized : sha224Hex(value);
}
async function subscriptionLookupHash(token) {
  return sha256Hex3(token);
}
async function credentialLookupHash(protocol, presented) {
  return sha256Hex3(`${protocol}:${normalizePresentedCredential(protocol, presented)}`);
}

// deploy/worker/src/db/users.ts
var UserRepositoryError = class extends Error {
  constructor(code) {
    super(code);
    this.code = code;
    this.name = "UserRepositoryError";
  }
  code;
};
var USER_SELECT = `SELECT id, name, enabled, quota_bytes, daily_quota_bytes, expires_at,
 total_used_bytes, allow_vless, allow_trojan, allow_xhttp, notes,
 last_subscription_at, last_tunnel_at, version, created_at, updated_at FROM users`;
var MAX_QUOTA = Number.MAX_SAFE_INTEGER;
var CREATE_KEYS = /* @__PURE__ */ new Set([
  "name",
  "enabled",
  "quotaBytes",
  "dailyQuotaBytes",
  "expiresAt",
  "allowVless",
  "allowTrojan",
  "allowXhttp",
  "notes"
]);
function unicodeLength(value) {
  return Array.from(value).length;
}
function boundedQuota(value) {
  if (value === null || value === void 0) return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > MAX_QUOTA) {
    throw new UserRepositoryError("invalid-quota");
  }
  return value;
}
function boundedExpiry(value) {
  if (value === null || value === void 0) return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) {
    throw new UserRepositoryError("invalid-expiry");
  }
  return value;
}
function boundedName(value) {
  if (typeof value !== "string") throw new UserRepositoryError("invalid-name");
  const name = value.trim();
  if (unicodeLength(name) < 1 || unicodeLength(name) > 80)
    throw new UserRepositoryError("invalid-name");
  return name;
}
function boundedNotes(value) {
  if (value === void 0) return "";
  if (typeof value !== "string" || unicodeLength(value) > 500)
    throw new UserRepositoryError("invalid-notes");
  return value;
}
function boundedBool(value, fallback) {
  if (value === void 0) return fallback;
  if (typeof value !== "boolean") throw new UserRepositoryError("invalid-boolean");
  return value;
}
function rowToUser(row) {
  return {
    id: row.id,
    name: row.name,
    enabled: row.enabled === 1,
    quotaBytes: row.quota_bytes,
    dailyQuotaBytes: row.daily_quota_bytes,
    expiresAt: row.expires_at,
    totalUsedBytes: row.total_used_bytes,
    allowVless: row.allow_vless === 1,
    allowTrojan: row.allow_trojan === 1,
    allowXhttp: row.allow_xhttp === 1,
    notes: row.notes,
    lastSubscriptionAt: row.last_subscription_at,
    lastTunnelAt: row.last_tunnel_at,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}
function assertKnown(input) {
  for (const key of Object.keys(input)) {
    if (!CREATE_KEYS.has(key)) throw new UserRepositoryError("unknown-field");
  }
}
function normalizeCreate(input) {
  assertKnown(input);
  return {
    name: boundedName(input.name),
    enabled: boundedBool(input.enabled, true),
    quotaBytes: boundedQuota(input.quotaBytes),
    dailyQuotaBytes: boundedQuota(input.dailyQuotaBytes),
    expiresAt: boundedExpiry(input.expiresAt),
    allowVless: boundedBool(input.allowVless, true),
    allowTrojan: boundedBool(input.allowTrojan, true),
    allowXhttp: boundedBool(input.allowXhttp, true),
    notes: boundedNotes(input.notes)
  };
}
function normalizeUpdate(input, current) {
  assertKnown(input);
  return {
    name: input.name === void 0 ? current.name : boundedName(input.name),
    enabled: boundedBool(input.enabled, current.enabled),
    quotaBytes: input.quotaBytes === void 0 ? current.quotaBytes : boundedQuota(input.quotaBytes),
    dailyQuotaBytes: input.dailyQuotaBytes === void 0 ? current.dailyQuotaBytes : boundedQuota(input.dailyQuotaBytes),
    expiresAt: input.expiresAt === void 0 ? current.expiresAt : boundedExpiry(input.expiresAt),
    allowVless: boundedBool(input.allowVless, current.allowVless),
    allowTrojan: boundedBool(input.allowTrojan, current.allowTrojan),
    allowXhttp: boundedBool(input.allowXhttp, current.allowXhttp),
    notes: input.notes === void 0 ? current.notes : boundedNotes(input.notes)
  };
}
async function getUser(db, id) {
  const row = await db.prepare(`${USER_SELECT} WHERE id = ?`).bind(id).first();
  return row ? rowToUser(row) : null;
}
async function listUsers(db) {
  const result = await db.prepare(`${USER_SELECT} ORDER BY created_at DESC`).all();
  return (result.results ?? []).map(rowToUser);
}
async function initialSecretStatements(db, seed, userId, now) {
  const [subscriptionToken, vlessUuid, trojanPassword] = await Promise.all([
    deriveSubscriptionToken(seed, userId, 1),
    deriveVlessUuid(seed, userId, 1),
    deriveTrojanPassword(seed, userId, 1)
  ]);
  const [subHash, vlessHash, trojanHash] = await Promise.all([
    subscriptionLookupHash(subscriptionToken),
    credentialLookupHash("vless", vlessUuid),
    credentialLookupHash("trojan", trojanPassword)
  ]);
  return [
    db.prepare(`INSERT INTO subscription_tokens(user_id, token_version, lookup_hash, created_at, rotated_at)
      VALUES (?, 1, ?, ?, ?)`),
    db.prepare(`INSERT INTO user_credentials(user_id, protocol, secret_version, lookup_hash, enabled)
      VALUES (?, 'vless', 1, ?, 1)`),
    db.prepare(`INSERT INTO user_credentials(user_id, protocol, secret_version, lookup_hash, enabled)
      VALUES (?, 'trojan', 1, ?, 1)`)
  ].map(
    (statement, index) => index === 0 ? statement.bind(userId, subHash, now, now) : statement.bind(userId, index === 1 ? vlessHash : trojanHash)
  );
}
async function createUser(db, input, now, installationSeed) {
  const value = normalizeCreate(input);
  const id = crypto.randomUUID();
  const insert = db.prepare(
    `INSERT INTO users(
    id, name, enabled, quota_bytes, daily_quota_bytes, expires_at, total_used_bytes,
    allow_vless, allow_trojan, allow_xhttp, notes, last_subscription_at, last_tunnel_at,
    version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, NULL, NULL, 1, ?, ?)`
  ).bind(
    id,
    value.name,
    value.enabled ? 1 : 0,
    value.quotaBytes,
    value.dailyQuotaBytes,
    value.expiresAt,
    value.allowVless ? 1 : 0,
    value.allowTrojan ? 1 : 0,
    value.allowXhttp ? 1 : 0,
    value.notes,
    now,
    now
  );
  if (installationSeed) {
    const secrets = await initialSecretStatements(db, installationSeed, id, now);
    await db.batch([insert, ...secrets]);
  } else {
    await insert.run();
  }
  return await getUser(db, id);
}
async function updateUser(db, id, input, expectedVersion, now) {
  const current = await getUser(db, id);
  if (!current) throw new UserRepositoryError("not-found");
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
    throw new UserRepositoryError("invalid-version");
  }
  const value = normalizeUpdate(input, current);
  const result = await db.prepare(
    `UPDATE users SET
    name = ?, enabled = ?, quota_bytes = ?, daily_quota_bytes = ?, expires_at = ?,
    allow_vless = ?, allow_trojan = ?, allow_xhttp = ?, notes = ?,
    version = version + 1, updated_at = ? WHERE id = ? AND version = ?`
  ).bind(
    value.name,
    value.enabled ? 1 : 0,
    value.quotaBytes,
    value.dailyQuotaBytes,
    value.expiresAt,
    value.allowVless ? 1 : 0,
    value.allowTrojan ? 1 : 0,
    value.allowXhttp ? 1 : 0,
    value.notes,
    now,
    id,
    expectedVersion
  ).run();
  const changes = Number(result.meta?.changes ?? 0);
  if (changes < 1) {
    if (!await getUser(db, id)) throw new UserRepositoryError("not-found");
    throw new UserRepositoryError("version-conflict");
  }
  const updated = await getUser(db, id);
  if (!updated) throw new UserRepositoryError("not-found");
  return updated;
}
async function deleteUser(db, id) {
  if (!await getUser(db, id)) return false;
  const result = await db.prepare("DELETE FROM users WHERE id = ?").bind(id).run();
  return Number(result.meta?.changes ?? 0) > 0;
}
async function getUserSecretVersions(db, userId) {
  const subscription = await db.prepare(
    "SELECT user_id, token_version, lookup_hash FROM subscription_tokens WHERE user_id = ?"
  ).bind(userId).first();
  if (!subscription) return null;
  const result = await db.prepare(
    "SELECT user_id, protocol, secret_version, lookup_hash, enabled FROM user_credentials WHERE user_id = ?"
  ).bind(userId).all();
  const credentials = new Map((result.results ?? []).map((row) => [row.protocol, row]));
  const vless = credentials.get("vless");
  const trojan = credentials.get("trojan");
  if (!vless || !trojan) return null;
  return {
    subscription: subscription.token_version,
    vless: vless.secret_version,
    trojan: trojan.secret_version
  };
}
async function deriveUserAccessSecrets(db, seed, userId) {
  const versions = await getUserSecretVersions(db, userId);
  if (!versions) return null;
  const [subscriptionToken, vlessUuid, trojanPassword] = await Promise.all([
    deriveSubscriptionToken(seed, userId, versions.subscription),
    deriveVlessUuid(seed, userId, versions.vless),
    deriveTrojanPassword(seed, userId, versions.trojan)
  ]);
  return { ...versions, subscriptionToken, vlessUuid, trojanPassword };
}
async function rotateSubscriptionSecret(db, seed, userId, now) {
  const row = await db.prepare(
    "SELECT user_id, token_version, lookup_hash FROM subscription_tokens WHERE user_id = ?"
  ).bind(userId).first();
  if (!row) throw new UserRepositoryError("not-found");
  const next = row.token_version + 1;
  const token = await deriveSubscriptionToken(seed, userId, next);
  const lookup = await subscriptionLookupHash(token);
  await db.prepare(
    "UPDATE subscription_tokens SET token_version = ?, lookup_hash = ?, rotated_at = ? WHERE user_id = ?"
  ).bind(next, lookup, now, userId).run();
  return next;
}
async function rotateCredentialSecret(db, seed, userId, protocol) {
  const row = await db.prepare(
    "SELECT user_id, protocol, secret_version, lookup_hash, enabled FROM user_credentials WHERE user_id = ? AND protocol = ?"
  ).bind(userId, protocol).first();
  if (!row) throw new UserRepositoryError("not-found");
  const next = row.secret_version + 1;
  const presented = protocol === "vless" ? await deriveVlessUuid(seed, userId, next) : await deriveTrojanPassword(seed, userId, next);
  const lookup = await credentialLookupHash(protocol, presented);
  await db.prepare(
    "UPDATE user_credentials SET secret_version = ?, lookup_hash = ? WHERE user_id = ? AND protocol = ?"
  ).bind(next, lookup, userId, protocol).run();
  return next;
}
async function rotateCredentialSecrets(db, seed, userId, protocol) {
  if (protocol === "all" || protocol === "vless")
    await rotateCredentialSecret(db, seed, userId, "vless");
  if (protocol === "all" || protocol === "trojan")
    await rotateCredentialSecret(db, seed, userId, "trojan");
}
function utcDay(now) {
  return new Date(now).toISOString().slice(0, 10);
}
async function dailyUsageBytes(db, userId, now) {
  const row = await db.prepare("SELECT total_bytes FROM usage_daily WHERE user_id = ? AND day_utc = ?").bind(userId, utcDay(now)).first();
  return row?.total_bytes ?? 0;
}
async function isUserAllowed(db, user, now) {
  if (!user.enabled) return false;
  if (user.expiresAt !== null && user.expiresAt <= now) return false;
  if (user.quotaBytes !== null && user.totalUsedBytes >= user.quotaBytes) return false;
  if (user.dailyQuotaBytes !== null && await dailyUsageBytes(db, user.id, now) >= user.dailyQuotaBytes) {
    return false;
  }
  return true;
}
async function resolveSubscriptionPrincipal(db, token, now) {
  const lookup = await subscriptionLookupHash(token);
  const row = await db.prepare(
    "SELECT user_id, token_version, lookup_hash FROM subscription_tokens WHERE lookup_hash = ?"
  ).bind(lookup).first();
  if (!row) return null;
  const user = await getUser(db, row.user_id);
  if (!user || !await isUserAllowed(db, user, now)) return null;
  return user;
}
async function touchLastSubscription(db, user, now) {
  if (user.lastSubscriptionAt !== null && now - user.lastSubscriptionAt < 60 * 60 * 1e3) return;
  await db.prepare("UPDATE users SET last_subscription_at = ?, updated_at = updated_at WHERE id = ?").bind(now, user.id).run();
}

// deploy/worker/src/db/usage.ts
function dayUtc(now) {
  return new Date(now).toISOString().slice(0, 10);
}
function validateDelta(delta) {
  for (const value of [delta.uploadBytes, delta.downloadBytes, delta.connections]) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error("invalid-usage-delta");
  }
  if (!Number.isSafeInteger(delta.uploadBytes + delta.downloadBytes)) {
    throw new Error("invalid-usage-delta");
  }
}
function view2(row) {
  return {
    userId: row.user_id,
    dayUtc: row.day_utc,
    uploadBytes: row.upload_bytes,
    downloadBytes: row.download_bytes,
    totalBytes: row.total_bytes,
    connections: row.connections,
    updatedAt: row.updated_at
  };
}
async function readUsage(db, userId, day) {
  const row = await db.prepare(
    `SELECT user_id, day_utc, upload_bytes, download_bytes, total_bytes, connections, updated_at
     FROM usage_daily WHERE user_id = ? AND day_utc = ?`
  ).bind(userId, day).first();
  return row ? view2(row) : {
    userId,
    dayUtc: day,
    uploadBytes: 0,
    downloadBytes: 0,
    totalBytes: 0,
    connections: 0,
    updatedAt: 0
  };
}
async function readAccessState(db, userId, now) {
  const user = await getUser(db, userId);
  if (!user) return { allowed: false, reason: "not-found", totalUsedBytes: 0, todayUsedBytes: 0 };
  const todayUsedBytes = (await readUsage(db, userId, dayUtc(now))).totalBytes;
  const base = { totalUsedBytes: user.totalUsedBytes, todayUsedBytes };
  if (!user.enabled) return { ...base, allowed: false, reason: "disabled" };
  if (user.expiresAt !== null && user.expiresAt <= now) {
    return { ...base, allowed: false, reason: "expired" };
  }
  if (user.quotaBytes !== null && user.totalUsedBytes >= user.quotaBytes) {
    return { ...base, allowed: false, reason: "total-quota" };
  }
  if (user.dailyQuotaBytes !== null && todayUsedBytes >= user.dailyQuotaBytes) {
    return { ...base, allowed: false, reason: "daily-quota" };
  }
  return { ...base, allowed: true };
}
async function recordUsageDelta(db, userId, delta, now) {
  validateDelta(delta);
  const total = delta.uploadBytes + delta.downloadBytes;
  const day = dayUtc(now);
  await db.batch([
    db.prepare(
      `UPDATE users SET total_used_bytes = total_used_bytes + ?, last_tunnel_at = ?, updated_at = ?
       WHERE id = ?`
    ).bind(total, now, now, userId),
    db.prepare(
      `INSERT INTO usage_daily(user_id, day_utc, upload_bytes, download_bytes, total_bytes, connections, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, day_utc) DO UPDATE SET
         upload_bytes = upload_bytes + excluded.upload_bytes,
         download_bytes = download_bytes + excluded.download_bytes,
         total_bytes = total_bytes + excluded.total_bytes,
         connections = connections + excluded.connections,
         updated_at = excluded.updated_at`
    ).bind(userId, day, delta.uploadBytes, delta.downloadBytes, total, delta.connections, now)
  ]);
  return readAccessState(db, userId, now);
}
function clampDays(days) {
  if (!Number.isFinite(days)) return 14;
  return Math.max(1, Math.min(90, Math.trunc(days)));
}
function startDay(days, now) {
  const span = (clampDays(days) - 1) * 864e5;
  return dayUtc(now - span);
}
async function listUserUsage(db, userId, days, now) {
  const result = await db.prepare(
    `SELECT user_id, day_utc, upload_bytes, download_bytes, total_bytes, connections, updated_at
     FROM usage_daily WHERE user_id = ? AND day_utc >= ? ORDER BY day_utc ASC`
  ).bind(userId, startDay(days, now)).all();
  return (result.results ?? []).map(view2);
}
async function listAggregateUsage(db, days, now) {
  const result = await db.prepare(
    `SELECT day_utc,
       SUM(upload_bytes) AS upload_bytes,
       SUM(download_bytes) AS download_bytes,
       SUM(total_bytes) AS total_bytes,
       SUM(connections) AS connections
     FROM usage_daily WHERE day_utc >= ? GROUP BY day_utc ORDER BY day_utc ASC`
  ).bind(startDay(days, now)).all();
  return (result.results ?? []).map((row) => ({
    dayUtc: row.day_utc,
    uploadBytes: row.upload_bytes,
    downloadBytes: row.download_bytes,
    totalBytes: row.total_bytes,
    connections: row.connections
  }));
}
async function readOverviewMetrics(db, now) {
  const users = await listUsers(db);
  const recentCutoff = now - 24 * 60 * 60 * 1e3;
  const warningCutoff = now + 7 * 24 * 60 * 60 * 1e3;
  const aggregate = await listAggregateUsage(db, 1, now);
  return {
    enabledUsers: users.filter((user) => user.enabled).length,
    recentUsers: users.filter(
      (user) => Math.max(user.lastTunnelAt ?? 0, user.lastSubscriptionAt ?? 0) >= recentCutoff
    ).length,
    todayBytes: aggregate.find((row) => row.dayUtc === dayUtc(now))?.totalBytes ?? 0,
    totalBytes: users.reduce((sum, user) => sum + user.totalUsedBytes, 0),
    expiryWarnings: users.filter(
      (user) => user.enabled && user.expiresAt !== null && user.expiresAt > now && user.expiresAt <= warningCutoff
    ).length
  };
}

// deploy/worker/src/security/session.ts
var SESSION_COOKIE = "tn_session";
var CSRF_COOKIE = "tn_csrf";
var SESSION_TTL_MS = 12 * 60 * 60 * 1e3;
function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}
async function sha256Hex4(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function parseCookies(request) {
  const out = /* @__PURE__ */ new Map();
  const raw = request.headers.get("cookie") ?? "";
  for (const part of raw.split(";")) {
    const index = part.indexOf("=");
    if (index <= 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key && value) out.set(key, value);
  }
  return out;
}
async function createSession(db, passwordVersion, now) {
  const sessionToken = randomToken();
  const csrfToken = randomToken();
  const expiresAt = now + SESSION_TTL_MS;
  const [idHash, csrfHash] = await Promise.all([sha256Hex4(sessionToken), sha256Hex4(csrfToken)]);
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(now),
    db.prepare(
      `INSERT INTO sessions(
          id_hash, csrf_hash, password_version, created_at, expires_at, last_seen_at
        ) VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(idHash, csrfHash, passwordVersion, now, expiresAt, now)
  ]);
  return { sessionToken, csrfToken, expiresAt };
}
async function authenticateAdminRequest(request, db, now) {
  const token = parseCookies(request).get(SESSION_COOKIE);
  if (!token || token.length > 256) return null;
  const idHash = await sha256Hex4(token);
  const row = await db.prepare(
    `SELECT s.id_hash, s.csrf_hash, s.password_version, s.created_at, s.expires_at, s.last_seen_at
       FROM sessions s JOIN admin_credentials a ON a.id = 1
       WHERE s.id_hash = ? AND s.expires_at > ? AND s.password_version = a.password_version`
  ).bind(idHash, now).first();
  if (!row) return null;
  return {
    idHash: row.id_hash,
    csrfHash: row.csrf_hash,
    passwordVersion: row.password_version,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    lastSeenAt: row.last_seen_at
  };
}
async function requireCsrf(request, session) {
  const cookie = parseCookies(request).get(CSRF_COOKIE) ?? "";
  const header = request.headers.get("x-csrf-token") ?? "";
  if (!cookie || !header || cookie.length > 256 || header.length > 256) return false;
  const encoder = new TextEncoder();
  if (!constantTimeEqual(encoder.encode(cookie), encoder.encode(header))) return false;
  return constantTimeEqual(
    encoder.encode(await sha256Hex4(cookie)),
    encoder.encode(session.csrfHash)
  );
}
async function deleteSession(db, session) {
  await db.prepare("DELETE FROM sessions WHERE id_hash = ?").bind(session.idHash).run();
}

// deploy/worker/src/routes/adminApi.ts
var json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer"
  }
});
var USER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
function isAdminApiPath(pathname) {
  return pathname === "/api/overview" || pathname === "/api/users" || pathname.startsWith("/api/users/") || pathname === "/api/usage" || pathname === "/api/audit" || pathname === "/api/security/logins";
}
async function parseJsonObject(request) {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().includes("application/json"))
    throw new UserRepositoryError("invalid-json");
  try {
    const value = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("not-object");
    return value;
  } catch {
    throw new UserRepositoryError("invalid-json");
  }
}
function auditDetail(before, after) {
  const fields = [];
  for (const key of [
    "name",
    "enabled",
    "quotaBytes",
    "dailyQuotaBytes",
    "expiresAt",
    "allowVless",
    "allowTrojan",
    "allowXhttp",
    "notes"
  ]) {
    if (before[key] !== after[key]) fields.push(key);
  }
  const detail = { changedFields: fields };
  if (before.quotaBytes !== after.quotaBytes) {
    detail.quotaBytes = { before: before.quotaBytes, after: after.quotaBytes };
  }
  if (before.dailyQuotaBytes !== after.dailyQuotaBytes) {
    detail.dailyQuotaBytes = { before: before.dailyQuotaBytes, after: after.dailyQuotaBytes };
  }
  if (before.expiresAt !== after.expiresAt) {
    detail.expiresAt = { before: before.expiresAt, after: after.expiresAt };
  }
  if (before.enabled !== after.enabled) {
    detail.enabled = { before: before.enabled, after: after.enabled };
  }
  return detail;
}
function updateAction(before, after, detail) {
  if (detail.changedFields?.length === 1 && detail.changedFields[0] === "enabled") {
    return after.enabled ? "user.resume" : "user.pause";
  }
  return "user.update";
}
function errorResponse(error) {
  if (error instanceof UserRepositoryError) {
    if (error.code === "not-found") return json({ ok: false, error: "not-found" }, 404);
    if (error.code === "version-conflict") return json({ ok: false, error: error.code }, 409);
    return json({ ok: false, error: error.code }, 400);
  }
  return json({ ok: false, error: "internal-error" }, 500);
}
async function handleAdminApi(request, env, now = Date.now()) {
  const url = new URL(request.url);
  if (!isAdminApiPath(url.pathname)) return null;
  const session = await authenticateAdminRequest(request, env.DB, now);
  if (!session) return json({ ok: false, error: "unauthorized" }, 401);
  if (request.method !== "GET" && !await requireCsrf(request, session)) {
    return json({ ok: false, error: "forbidden" }, 403);
  }
  try {
    if (url.pathname === "/api/overview") {
      if (request.method !== "GET") return json({ ok: false, error: "method-not-allowed" }, 405);
      const [metrics, users] = await Promise.all([
        readOverviewMetrics(env.DB, now),
        listUsers(env.DB)
      ]);
      return json({
        ok: true,
        ...metrics,
        users: { total: users.length, enabled: metrics.enabledUsers }
      });
    }
    if (url.pathname === "/api/usage") {
      if (request.method !== "GET") return json({ ok: false, error: "method-not-allowed" }, 405);
      const days = Number(url.searchParams.get("days") ?? 14);
      return json({ ok: true, usage: await listAggregateUsage(env.DB, days, now) });
    }
    if (url.pathname === "/api/audit") {
      if (request.method !== "GET") return json({ ok: false, error: "method-not-allowed" }, 405);
      const limit = Number(url.searchParams.get("limit") ?? 50);
      return json({ ok: true, entries: await listAudit(env.DB, limit) });
    }
    if (url.pathname === "/api/security/logins") {
      if (request.method !== "GET") return json({ ok: false, error: "method-not-allowed" }, 405);
      const limit = Number(url.searchParams.get("limit") ?? 50);
      return json({ ok: true, events: await listLoginEvents(env.DB, limit) });
    }
    if (url.pathname === "/api/users") {
      if (request.method === "GET") return json({ ok: true, users: await listUsers(env.DB) });
      if (request.method === "POST") {
        const body = await parseJsonObject(request);
        const installation = await ensureInstallationState(env.DB);
        const user = await createUser(env.DB, body, now, installation.secretSeed);
        await writeAudit(env.DB, {
          ts: now,
          actor: "admin",
          action: "user.create",
          targetType: "user",
          targetId: user.id,
          detail: {
            changedFields: [
              "name",
              "enabled",
              "quotaBytes",
              "dailyQuotaBytes",
              "expiresAt",
              "allowVless",
              "allowTrojan",
              "allowXhttp",
              "notes"
            ]
          }
        });
        return json({ ok: true, user }, 201);
      }
      return json({ ok: false, error: "method-not-allowed" }, 405);
    }
    const prefix = "/api/users/";
    if (url.pathname.startsWith(prefix)) {
      const parts = url.pathname.slice(prefix.length).split("/");
      const id = parts[0] ?? "";
      const action = parts[1] ?? "";
      if (!USER_ID.test(id) || parts.length > 2)
        return json({ ok: false, error: "not-found" }, 404);
      if (action === "usage") {
        if (request.method !== "GET") return json({ ok: false, error: "method-not-allowed" }, 405);
        if (!await getUser(env.DB, id)) throw new UserRepositoryError("not-found");
        const days = Number(url.searchParams.get("days") ?? 14);
        return json({ ok: true, usage: await listUserUsage(env.DB, id, days, now) });
      }
      if (action === "access") {
        if (request.method !== "GET") return json({ ok: false, error: "method-not-allowed" }, 405);
        const user = await getUser(env.DB, id);
        if (!user) throw new UserRepositoryError("not-found");
        const installation = await ensureInstallationState(env.DB);
        const secrets = await deriveUserAccessSecrets(env.DB, installation.secretSeed, id);
        if (!secrets) throw new UserRepositoryError("not-found");
        const config = await loadProtocolConfig(env);
        const subscriptionPath = config?.subscription.path ?? "/sub";
        const subscriptionUrl = `${url.origin}${subscriptionPath}/${secrets.subscriptionToken}`;
        return json({
          ok: true,
          access: {
            subscriptionUrl,
            subscriptionToken: secrets.subscriptionToken,
            qr: { kind: "subscription-url", payload: subscriptionUrl },
            vless: { uuid: secrets.vlessUuid, version: secrets.vless },
            trojan: { password: secrets.trojanPassword, version: secrets.trojan },
            subscriptionVersion: secrets.subscription
          }
        });
      }
      if (action === "rotate-subscription") {
        if (request.method !== "POST") return json({ ok: false, error: "method-not-allowed" }, 405);
        if (!await getUser(env.DB, id)) throw new UserRepositoryError("not-found");
        const installation = await ensureInstallationState(env.DB);
        await rotateSubscriptionSecret(env.DB, installation.secretSeed, id, now);
        await writeAudit(env.DB, {
          ts: now,
          actor: "admin",
          action: "user.rotate-subscription",
          targetType: "user",
          targetId: id,
          detail: { changedFields: ["subscriptionVersion"] }
        });
        return json({ ok: true });
      }
      if (action === "rotate-credentials") {
        if (request.method !== "POST") return json({ ok: false, error: "method-not-allowed" }, 405);
        if (!await getUser(env.DB, id)) throw new UserRepositoryError("not-found");
        const body = await parseJsonObject(request);
        const protocol = body.protocol;
        if (protocol !== "vless" && protocol !== "trojan" && protocol !== "all") {
          throw new UserRepositoryError("invalid-protocol");
        }
        if (Object.keys(body).some((key) => key !== "protocol"))
          throw new UserRepositoryError("unknown-field");
        const installation = await ensureInstallationState(env.DB);
        await rotateCredentialSecrets(env.DB, installation.secretSeed, id, protocol);
        await writeAudit(env.DB, {
          ts: now,
          actor: "admin",
          action: "user.rotate-credentials",
          targetType: "user",
          targetId: id,
          detail: { changedFields: [`credential:${protocol}`] }
        });
        return json({ ok: true });
      }
      if (action) return json({ ok: false, error: "not-found" }, 404);
      if (request.method === "GET") {
        const user = await getUser(env.DB, id);
        return user ? json({ ok: true, user }) : json({ ok: false, error: "not-found" }, 404);
      }
      if (request.method === "PATCH") {
        const body = await parseJsonObject(request);
        const version = body.version;
        if (!Number.isSafeInteger(version) || Number(version) < 1)
          throw new UserRepositoryError("invalid-version");
        const before = await getUser(env.DB, id);
        if (!before) throw new UserRepositoryError("not-found");
        const patch = { ...body };
        delete patch.version;
        const after = await updateUser(env.DB, id, patch, Number(version), now);
        const detail = auditDetail(before, after);
        await writeAudit(env.DB, {
          ts: now,
          actor: "admin",
          action: updateAction(before, after, detail),
          targetType: "user",
          targetId: id,
          detail
        });
        return json({ ok: true, user: after });
      }
      if (request.method === "DELETE") {
        const before = await getUser(env.DB, id);
        if (!before) throw new UserRepositoryError("not-found");
        if (!await deleteUser(env.DB, id)) throw new UserRepositoryError("not-found");
        await writeAudit(env.DB, {
          ts: now,
          actor: "admin",
          action: "user.delete",
          targetType: "user",
          targetId: id,
          detail: { changedFields: [] }
        });
        return json({ ok: true });
      }
      return json({ ok: false, error: "method-not-allowed" }, 405);
    }
    return null;
  } catch (error) {
    return errorResponse(error);
  }
}

// deploy/worker/src/routes/auth.ts
var json2 = (body, status = 200, initHeaders = {}) => {
  const headers = new Headers(initHeaders);
  if (!headers.has("content-type")) headers.set("content-type", "application/json; charset=utf-8");
  if (!headers.has("cache-control")) headers.set("cache-control", "no-store");
  if (!headers.has("x-content-type-options")) headers.set("x-content-type-options", "nosniff");
  if (!headers.has("referrer-policy")) headers.set("referrer-policy", "no-referrer");
  return new Response(JSON.stringify(body), { status, headers });
};
function sessionCookie(value, maxAgeSeconds, httpOnly) {
  const parts = [
    `${httpOnly ? "tn_session" : "tn_csrf"}=${value}`,
    "Path=/",
    "Secure",
    "SameSite=Strict"
  ];
  if (httpOnly) parts.push("HttpOnly");
  parts.push(`Max-Age=${maxAgeSeconds}`);
  return parts.join("; ");
}
async function readJsonObject(request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
    return null;
  const length = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(length) && length > 4096) return null;
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
function clearCookies(headers) {
  headers.append("set-cookie", sessionCookie("", 0, true));
  headers.append("set-cookie", sessionCookie("", 0, false));
}
function unauthorized() {
  return json2({ ok: false, error: "unauthorized" }, 401);
}
function forbidden() {
  return json2({ ok: false, error: "forbidden" }, 403);
}
async function handleAuthRoute(request, env, now = Date.now()) {
  const path = new URL(request.url).pathname;
  if (!path.startsWith("/api/auth/")) return null;
  await ensureControlPlaneSchema(env.DB);
  if (path === "/api/auth/login") {
    if (request.method !== "POST") return json2({ ok: false, error: "method-not-allowed" }, 405);
    const body = await readJsonObject(request);
    const password = typeof body?.password === "string" ? body.password : "";
    if (!password || password.length > 1024)
      return json2({ ok: false, error: "invalid-credentials" }, 401);
    const install = await ensureInstallationState(env.DB);
    const throttle = await checkLoginThrottle(env.DB, install.secretSeed, request, now);
    if (!throttle.allowed) {
      return json2({ ok: false, error: "too-many-attempts" }, 429, {
        "retry-after": String(throttle.retryAfterSeconds)
      });
    }
    await ensureAdminCredential(env.DB, env.ADMIN_PASSWORD, env.INSTALL_GENERATION, now);
    const credential = await verifyAdminCredential(env.DB, password);
    if (!credential) {
      await recordFailedLogin(env.DB, install.secretSeed, request, now);
      await recordLoginEvent(env.DB, request, false, now);
      return json2({ ok: false, error: "invalid-credentials" }, 401);
    }
    await clearLoginThrottle(env.DB, install.secretSeed, request);
    await recordLoginEvent(env.DB, request, true, now);
    const session = await createSession(env.DB, credential.passwordVersion, now);
    const headers = new Headers();
    const maxAge = Math.floor((session.expiresAt - now) / 1e3);
    headers.append("set-cookie", sessionCookie(session.sessionToken, maxAge, true));
    headers.append("set-cookie", sessionCookie(session.csrfToken, maxAge, false));
    return json2({ ok: true, expiresAt: session.expiresAt }, 200, headers);
  }
  if (path === "/api/auth/session") {
    if (request.method !== "GET") return json2({ ok: false, error: "method-not-allowed" }, 405);
    const session = await authenticateAdminRequest(request, env.DB, now);
    return session ? json2({ authenticated: true, expiresAt: session.expiresAt }) : json2({ authenticated: false });
  }
  if (path === "/api/auth/logout") {
    if (request.method !== "POST") return json2({ ok: false, error: "method-not-allowed" }, 405);
    const session = await authenticateAdminRequest(request, env.DB, now);
    if (!session) return unauthorized();
    if (!await requireCsrf(request, session)) return forbidden();
    await deleteSession(env.DB, session);
    const headers = new Headers();
    clearCookies(headers);
    return json2({ ok: true }, 200, headers);
  }
  if (path === "/api/auth/password") {
    if (request.method !== "POST") return json2({ ok: false, error: "method-not-allowed" }, 405);
    const session = await authenticateAdminRequest(request, env.DB, now);
    if (!session) return unauthorized();
    if (!await requireCsrf(request, session)) return forbidden();
    const body = await readJsonObject(request);
    const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
    if (!currentPassword || !newPassword || newPassword.length > 1024) {
      return json2({ ok: false, error: "invalid-request" }, 400);
    }
    const changed = await changeAdminPassword(env.DB, currentPassword, newPassword, now);
    if (!changed) return json2({ ok: false, error: "invalid-credentials" }, 401);
    const headers = new Headers();
    clearCookies(headers);
    return json2({ ok: true }, 200, headers);
  }
  return json2({ ok: false, error: "not-found" }, 404);
}

// deploy/worker/src/generated/panelAssets.ts
var PANEL_INDEX_GZIP_BASE64 = "H4sIAAAAAAACCn2RwU7DMAyG73sKE6507RCgISU9IMEBIbTDOKOQeItZmlSO6djbo9IhQEKcbMu/P1v+9YnPTg49QpAutjM9Bog2bY3aWAWe2CiWqNoZgA5o/ZgA6A7FgguWC4pRT+u7aqmg/tlMtkOjBsJ9n1kUuJwEkxi1Jy/BeBzIYfVZnAElErKxKs5GNIt58ydMAnZYuRwz/+CdNpfNcnH1PSEkEds1BrYJHlH2mXdw67cIK5sw6noSTOLimHqB8QdGddm/RVTgOJeSmbaUoLAzqu7HycqWglLqY6Dk8b26cWt/fcHN/LWoVtcT7wiPlHbAGI0qcohYAqL8pgfGzb/49LBenVfP93NXyuRC/WWDfsn+cNzkaQDyRnHOMp7haZjEk0bXk78fwcn7H/ABAAA=";
var PANEL_GZIP_ASSETS = {
  "/panel-assets/assets/index-BcTd94r0.js": {
    contentType: "text/javascript; charset=utf-8",
    base64: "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"
  },
  "/panel-assets/assets/index-nLTP2-_J.css": {
    contentType: "text/css; charset=utf-8",
    base64: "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"
  }
};

// deploy/worker/src/routes/panelAssets.ts
var SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
};
function response(body, status, contentType, cacheControl) {
  return new Response(body, {
    status,
    headers: {
      ...SECURITY_HEADERS,
      "content-type": contentType,
      "cache-control": cacheControl
    }
  });
}
function unpack(base64) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
}
function handlePanelAssetRoute(request) {
  const { pathname } = new URL(request.url);
  const isAdmin = pathname === "/admin" || pathname === "/admin/";
  const isAsset = pathname.startsWith("/panel-assets/");
  if (!isAdmin && !isAsset) return null;
  if (request.method !== "GET" && request.method !== "HEAD") {
    return response("Method not allowed", 405, "text/plain; charset=utf-8", "no-store");
  }
  const bodyAllowed = request.method === "GET";
  if (isAdmin) {
    return response(
      bodyAllowed ? unpack(PANEL_INDEX_GZIP_BASE64) : null,
      200,
      "text/html; charset=utf-8",
      "no-store"
    );
  }
  const asset = PANEL_GZIP_ASSETS[pathname];
  if (!asset) {
    return response("Not found", 404, "text/plain; charset=utf-8", "no-store");
  }
  return response(
    bodyAllowed ? unpack(asset.base64) : null,
    200,
    asset.contentType,
    "public, max-age=31536000, immutable"
  );
}

// deploy/worker/src/subscription/formats.ts
function singbox(config, host) {
  const outbounds = [];
  if (config.vless.enabled) {
    outbounds.push({
      type: "vless",
      tag: "Tehran-Network-VLESS-WS",
      server: host,
      server_port: 443,
      uuid: config.vless.uuid,
      tls: { enabled: true, server_name: host, utls: { enabled: true, fingerprint: "chrome" } },
      transport: { type: "ws", path: config.vless.path, headers: { Host: host } }
    });
  }
  if (config.trojan.enabled) {
    outbounds.push({
      type: "trojan",
      tag: "Tehran-Network-Trojan-WS",
      server: host,
      server_port: 443,
      password: config.trojan.password,
      tls: { enabled: true, server_name: host, utls: { enabled: true, fingerprint: "chrome" } },
      transport: { type: "ws", path: config.trojan.path, headers: { Host: host } }
    });
  }
  return JSON.stringify({ outbounds }, null, 2);
}
function yamlQuote(value) {
  return JSON.stringify(value);
}
function mihomo(config, host) {
  const rows = ["proxies:"];
  if (config.vless.enabled) {
    rows.push(
      "  - name: Tehran-Network-VLESS-WS",
      "    type: vless",
      `    server: ${yamlQuote(host)}`,
      "    port: 443",
      `    uuid: ${yamlQuote(config.vless.uuid)}`,
      "    tls: true",
      `    servername: ${yamlQuote(host)}`,
      "    network: ws",
      "    ws-opts:",
      `      path: ${yamlQuote(config.vless.path)}`,
      "      headers:",
      `        Host: ${yamlQuote(host)}`
    );
  }
  if (config.trojan.enabled) {
    rows.push(
      "  - name: Tehran-Network-Trojan-WS",
      "    type: trojan",
      `    server: ${yamlQuote(host)}`,
      "    port: 443",
      `    password: ${yamlQuote(config.trojan.password)}`,
      "    tls: true",
      `    sni: ${yamlQuote(host)}`,
      "    network: ws",
      "    ws-opts:",
      `      path: ${yamlQuote(config.trojan.path)}`,
      "      headers:",
      `        Host: ${yamlQuote(host)}`
    );
  }
  return `${rows.join("\n")}
`;
}
function renderSubscription(format, config, host) {
  const links = buildProtocolLinks(config, host);
  if (format === "links") {
    return { body: `${links.join("\n")}
`, contentType: "text/plain; charset=utf-8" };
  }
  if (format === "base64") {
    return { body: btoa(links.join("\n")), contentType: "text/plain; charset=utf-8" };
  }
  if (format === "singbox") {
    return { body: singbox(config, host), contentType: "application/json; charset=utf-8" };
  }
  return { body: mihomo(config, host), contentType: "text/yaml; charset=utf-8" };
}
function chooseFormat(request) {
  const requested = new URL(request.url).searchParams.get("format")?.toLowerCase();
  if (requested === "links" || requested === "base64" || requested === "singbox" || requested === "mihomo") {
    return requested;
  }
  const ua = request.headers.get("user-agent")?.toLowerCase() ?? "";
  if (ua.includes("sing-box") || ua.includes("singbox")) return "singbox";
  if (ua.includes("clash") || ua.includes("mihomo")) return "mihomo";
  return "base64";
}

// deploy/worker/src/routes/subscription.ts
function secureEqual(left, right) {
  const encoder = new TextEncoder();
  return constantTimeEqual(encoder.encode(left), encoder.encode(right));
}
function notFound() {
  return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
}
function parseToken(pathname, prefix) {
  const encoded = pathname.slice(prefix.length);
  if (!encoded || encoded.length > 384) return null;
  try {
    const token = decodeURIComponent(encoded);
    if (!token || token.length > 128 || token.includes("/")) return null;
    return token;
  } catch {
    return null;
  }
}
function subscriptionResponse(request, config) {
  const url = new URL(request.url);
  const output = renderSubscription(chooseFormat(request), config, url.hostname);
  return new Response(output.body, {
    status: 200,
    headers: {
      "content-type": output.contentType,
      "cache-control": "no-store",
      "content-disposition": "inline",
      "x-content-type-options": "nosniff"
    }
  });
}
async function handleSubscriptionRoute(request, config, env, now = Date.now()) {
  const url = new URL(request.url);
  const prefix = config ? `${config.subscription.path}/` : "/sub/";
  if (!url.pathname.startsWith(prefix)) return null;
  if (request.method !== "GET" || !config) return notFound();
  const token = parseToken(url.pathname, prefix);
  if (!token) return notFound();
  if (secureEqual(token, config.subscription.token)) {
    return subscriptionResponse(request, config);
  }
  if (!env) return notFound();
  await ensureControlPlaneSchema(env.DB);
  const user = await resolveSubscriptionPrincipal(env.DB, token, now);
  if (!user) return notFound();
  const installation = await ensureInstallationState(env.DB);
  const secrets = await deriveUserAccessSecrets(env.DB, installation.secretSeed, user.id);
  if (!secrets) return notFound();
  const userConfig = buildUserProtocolConfig(config, user, secrets);
  await touchLastSubscription(env.DB, user, now);
  return subscriptionResponse(request, userConfig);
}

// deploy/worker/src/network/destination.ts
function normalizeHost(host) {
  return host.trim().toLowerCase().replace(/\.$/, "");
}
function canonicalHost(host) {
  if (!/^[a-z0-9.:-]+$/iu.test(host)) return null;
  try {
    return new URL(`http://${host.includes(":") ? `[${host}]` : host}/`).hostname.replace(
      /^\[|\]$/gu,
      ""
    );
  } catch {
    return null;
  }
}
function parseIpv4(host) {
  const parts = host.split(".");
  if (parts.length !== 4) return null;
  const nums = parts.map((part) => /^\d{1,3}$/.test(part) ? Number(part) : Number.NaN);
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return nums;
}
function isBlockedIpv4(ip) {
  const [a, b] = ip;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true;
  return false;
}
function firstIpv6Hextet(host) {
  if (!host.includes(":")) return null;
  const first = host.split(":", 1)[0];
  if (host === "::" || host === "::1") return 0;
  if (!first || !/^[0-9a-f]{1,4}$/i.test(first)) return null;
  return Number.parseInt(first, 16);
}
function isBlockedIpv6(host) {
  const normalized = host.toLowerCase();
  if (normalized === "::" || normalized === "::1") return true;
  const mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/u.exec(normalized);
  if (mapped) {
    const high = Number.parseInt(mapped[1], 16);
    const low = Number.parseInt(mapped[2], 16);
    return isBlockedIpv4([high >> 8, high & 255, low >> 8, low & 255]);
  }
  if (normalized.startsWith("::")) return true;
  const first = firstIpv6Hextet(normalized);
  if (first === null) return false;
  if ((first & 65024) === 64512) return true;
  if ((first & 65472) === 65152) return true;
  if ((first & 65280) === 65280) return true;
  return false;
}
function validateDestination(destination, selfHost) {
  const rawHost = normalizeHost(destination.host);
  const host = canonicalHost(rawHost);
  const self = canonicalHost(normalizeHost(selfHost));
  if (!host || host.length > 253) return { ok: false, reason: "invalid-host" };
  if (!Number.isInteger(destination.port) || destination.port < 1 || destination.port > 65535) {
    return { ok: false, reason: "invalid-port" };
  }
  if (host === self) return { ok: false, reason: "self-destination" };
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    return { ok: false, reason: "local-domain" };
  }
  const ipv4 = parseIpv4(host);
  if (ipv4 && isBlockedIpv4(ipv4)) return { ok: false, reason: "private-ipv4" };
  if (host.includes(":") && isBlockedIpv6(host)) return { ok: false, reason: "private-ipv6" };
  return { ok: true };
}

// deploy/worker/src/network/tcp.ts
var openTcp = async (destination, selfHost) => {
  const validation = validateDestination(destination, selfHost);
  if (!validation.ok) throw new Error(`destination-blocked:${validation.reason}`);
  const { connect } = await import("cloudflare:sockets");
  const socket = connect(
    { hostname: destination.host, port: destination.port },
    { allowHalfOpen: true }
  );
  if (socket.opened) await socket.opened;
  return socket;
};

// deploy/worker/src/core/uuid.ts
var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function uuidToBytes(uuid) {
  if (!UUID_RE.test(uuid)) throw new Error("invalid-uuid");
  const compact = uuid.replaceAll("-", "");
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i += 1) out[i] = Number.parseInt(compact.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function formatIpv6(bytes) {
  if (bytes.length !== 16) throw new Error("invalid-ipv6-length");
  const groups = [];
  for (let i = 0; i < 16; i += 2) groups.push((bytes[i] << 8 | bytes[i + 1]).toString(16));
  return groups.join(":");
}
function bytesToUuid(bytes) {
  if (bytes.length !== 16) throw new Error("invalid-uuid-bytes");
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// deploy/worker/src/protocols/trojan.ts
var MAX_HEADER_BYTES = 512;
var HASH_LENGTH = 56;
var CONNECT = 1;
var fail = (code) => ({ kind: "error", code });
var needMore = () => ({ kind: "need-more" });
function asciiBytes(text3) {
  return new TextEncoder().encode(text3.toLowerCase());
}
function parseTrojanCandidate(input) {
  if (input.length < HASH_LENGTH + 2) return needMore();
  const rawCredential = input.subarray(0, HASH_LENGTH);
  const credentialText = new TextDecoder().decode(rawCredential).toLowerCase();
  if (!/^[0-9a-f]{56}$/u.test(credentialText)) return fail("auth");
  const presentedCredential = new TextEncoder().encode(credentialText);
  if (input[56] !== 13 || input[57] !== 10) return fail("malformed");
  let offset = 58;
  if (input.length < offset + 2) return needMore();
  const command = input[offset];
  if (command !== CONNECT) return fail("unsupported-command");
  const addressType = input[offset + 1];
  offset += 2;
  let destination;
  if (addressType === 1) {
    if (offset + 4 > MAX_HEADER_BYTES) return fail("header-too-large");
    if (input.length < offset + 4) return needMore();
    destination = {
      host: [...input.subarray(offset, offset + 4)].join("."),
      port: 0,
      addressType: "ipv4"
    };
    offset += 4;
  } else if (addressType === 3) {
    if (input.length < offset + 1) return needMore();
    const length = input[offset];
    if (length === 0) return fail("invalid-address");
    offset += 1;
    if (offset + length > MAX_HEADER_BYTES) return fail("header-too-large");
    if (input.length < offset + length) return needMore();
    try {
      const host = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(
        input.subarray(offset, offset + length)
      );
      if (!host) return fail("invalid-address");
      destination = { host, port: 0, addressType: "domain" };
    } catch {
      return fail("invalid-address");
    }
    offset += length;
  } else if (addressType === 4) {
    if (offset + 16 > MAX_HEADER_BYTES) return fail("header-too-large");
    if (input.length < offset + 16) return needMore();
    destination = {
      host: formatIpv6(input.subarray(offset, offset + 16)),
      port: 0,
      addressType: "ipv6"
    };
    offset += 16;
  } else {
    return fail("invalid-address-type");
  }
  if (offset + 4 > MAX_HEADER_BYTES) return fail("header-too-large");
  if (input.length < offset + 4) return needMore();
  const port = input[offset] << 8 | input[offset + 1];
  if (port === 0) return fail("invalid-port");
  destination.port = port;
  if (input[offset + 2] !== 13 || input[offset + 3] !== 10) return fail("malformed");
  offset += 4;
  return { kind: "ok", value: { presentedCredential, destination, payload: input.slice(offset) } };
}
function parseTrojanRequest(input, expectedHash) {
  if (!/^[0-9a-f]{56}$/i.test(expectedHash)) return fail("config");
  if (input.length < HASH_LENGTH + 2) return needMore();
  if (!constantTimeEqual(input.subarray(0, HASH_LENGTH), asciiBytes(expectedHash)))
    return fail("auth");
  const candidate = parseTrojanCandidate(input);
  if (candidate.kind !== "ok") return candidate;
  return {
    kind: "ok",
    value: {
      destination: candidate.value.destination,
      payload: candidate.value.payload
    }
  };
}

// deploy/worker/src/protocols/vless.ts
var MAX_HEADER_BYTES2 = 512;
var VERSION = 0;
var COMMAND_TCP = 1;
var needMore2 = () => ({ kind: "need-more" });
var fail2 = (code) => ({ kind: "error", code });
function parseVlessCandidate(input) {
  if (input.length < 18) return needMore2();
  if (input[0] !== VERSION) return fail2("unsupported-version");
  const presentedCredential = input.slice(1, 17);
  const addonsLength = input[17];
  let offset = 18 + addonsLength;
  if (offset + 4 > MAX_HEADER_BYTES2) return fail2("header-too-large");
  if (input.length < offset + 4) return needMore2();
  const command = input[offset];
  if (command !== COMMAND_TCP) return fail2("unsupported-command");
  const port = input[offset + 1] << 8 | input[offset + 2];
  const addressType = input[offset + 3];
  offset += 4;
  if (port === 0) return fail2("invalid-port");
  let destination;
  if (addressType === 1) {
    if (offset + 4 > MAX_HEADER_BYTES2) return fail2("header-too-large");
    if (input.length < offset + 4) return needMore2();
    destination = {
      host: [...input.subarray(offset, offset + 4)].join("."),
      port,
      addressType: "ipv4"
    };
    offset += 4;
  } else if (addressType === 2) {
    if (input.length < offset + 1) return needMore2();
    const length = input[offset];
    if (length === 0) return fail2("invalid-address");
    offset += 1;
    if (offset + length > MAX_HEADER_BYTES2) return fail2("header-too-large");
    if (input.length < offset + length) return needMore2();
    try {
      const host = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(
        input.subarray(offset, offset + length)
      );
      if (!host) return fail2("invalid-address");
      destination = { host, port, addressType: "domain" };
    } catch {
      return fail2("invalid-address");
    }
    offset += length;
  } else if (addressType === 3) {
    if (offset + 16 > MAX_HEADER_BYTES2) return fail2("header-too-large");
    if (input.length < offset + 16) return needMore2();
    destination = {
      host: formatIpv6(input.subarray(offset, offset + 16)),
      port,
      addressType: "ipv6"
    };
    offset += 16;
  } else {
    return fail2("invalid-address-type");
  }
  if (offset > MAX_HEADER_BYTES2) return fail2("header-too-large");
  return {
    kind: "ok",
    value: {
      presentedCredential,
      destination,
      payload: input.slice(offset),
      responseHeader: new Uint8Array([VERSION, 0])
    }
  };
}
function parseVlessRequest(input, expectedUuid) {
  if (input.length < 18) return needMore2();
  if (input[0] !== VERSION) return fail2("unsupported-version");
  let expected;
  try {
    expected = uuidToBytes(expectedUuid);
  } catch {
    return fail2("config");
  }
  if (!constantTimeEqual(input.subarray(1, 17), expected)) return fail2("auth");
  const candidate = parseVlessCandidate(input);
  if (candidate.kind !== "ok") return candidate;
  return {
    kind: "ok",
    value: {
      destination: candidate.value.destination,
      payload: candidate.value.payload,
      responseHeader: candidate.value.responseHeader
    }
  };
}

// deploy/worker/src/security/tunnelAuth.ts
function protocolFor(channel) {
  return channel === "trojan-ws" ? "trojan" : "vless";
}
function presentedString(protocol, bytes) {
  if (protocol === "vless") {
    try {
      return bytesToUuid(bytes);
    } catch {
      return null;
    }
  }
  if (bytes.byteLength !== 56) return null;
  const text3 = new TextDecoder().decode(bytes).toLowerCase();
  return /^[0-9a-f]{56}$/u.test(text3) ? text3 : null;
}
function channelAllowed(channel, user) {
  if (!user) return false;
  if (channel === "vless-ws") return user.allowVless;
  if (channel === "trojan-ws") return user.allowTrojan;
  return user.allowVless && user.allowXhttp;
}
async function resolveTunnelPrincipal(db, channel, presentedCredential, now) {
  const protocol = protocolFor(channel);
  const presented = presentedString(protocol, presentedCredential);
  if (!presented) return { kind: "not-found" };
  const lookup = await credentialLookupHash(protocol, presented);
  const row = await db.prepare(
    "SELECT user_id, protocol, secret_version, lookup_hash, enabled FROM user_credentials WHERE protocol = ? AND lookup_hash = ?"
  ).bind(protocol, lookup).first();
  if (!row) return { kind: "not-found" };
  if (row.enabled !== 1) return { kind: "denied-user" };
  const user = await getUser(db, row.user_id);
  if (!user) return { kind: "denied-user" };
  if (!channelAllowed(channel, user)) return { kind: "denied-user" };
  if (!await isUserAllowed(db, user, now)) return { kind: "denied-user" };
  return { kind: "authorized", principal: { kind: "user", userId: user.id, channel } };
}

// deploy/worker/src/transport/usageMeter.ts
var DEFAULT_BYTE_THRESHOLD = 4 * 1024 * 1024;
var DEFAULT_AGE_MS = 6e4;
var MAX_FORWARD_SLICE_BYTES = 64 * 1024;
function* forwardSlices(bytes) {
  for (let offset = 0; offset < bytes.byteLength; offset += MAX_FORWARD_SLICE_BYTES) {
    yield bytes.subarray(offset, offset + MAX_FORWARD_SLICE_BYTES);
  }
}
function checkedBytes(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("invalid-usage-bytes");
  return value;
}
function createUsageMeter(options) {
  const now = options.now ?? (() => Date.now());
  const byteThreshold = options.byteThreshold ?? DEFAULT_BYTE_THRESHOLD;
  const ageMs = options.ageMs ?? DEFAULT_AGE_MS;
  let uploadPending = 0;
  let downloadPending = 0;
  let connectionsPending = 1;
  let lastFlushAt = now();
  let isExhausted = false;
  let isClosed = false;
  let chain = Promise.resolve();
  function add(kind, bytes) {
    if (isClosed || isExhausted) return;
    const value = checkedBytes(bytes);
    if (kind === "upload") uploadPending = checkedBytes(uploadPending + value);
    else downloadPending = checkedBytes(downloadPending + value);
  }
  function flush(force = false) {
    let result = null;
    const operation = chain.then(async () => {
      if (isExhausted) return;
      const current = now();
      const pendingBytes = uploadPending + downloadPending;
      const due = force || pendingBytes >= byteThreshold || current - lastFlushAt >= ageMs;
      if (!due || pendingBytes === 0 && connectionsPending === 0) return;
      const delta = {
        uploadBytes: uploadPending,
        downloadBytes: downloadPending,
        connections: connectionsPending
      };
      uploadPending = 0;
      downloadPending = 0;
      connectionsPending = 0;
      try {
        result = await options.write(delta);
        lastFlushAt = current;
        if (!result.allowed) isExhausted = true;
      } catch (error) {
        uploadPending = checkedBytes(uploadPending + delta.uploadBytes);
        downloadPending = checkedBytes(downloadPending + delta.downloadBytes);
        connectionsPending += delta.connections;
        throw error;
      }
    });
    chain = operation.then(
      () => void 0,
      () => void 0
    );
    return operation.then(() => result);
  }
  async function close() {
    if (isClosed) return null;
    isClosed = true;
    return flush(true);
  }
  return {
    addUpload: (bytes) => add("upload", bytes),
    addDownload: (bytes) => add("download", bytes),
    flush,
    close,
    exhausted: () => isExhausted
  };
}

// deploy/worker/src/transport/websocket.ts
async function eventBytes(data) {
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data))
    return toBytes(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
  if (data instanceof Blob) return new Uint8Array(await data.arrayBuffer());
  return null;
}
function runWebSocketTunnel(options) {
  const { webSocket, parseFirstPacket, connectTcp, selfHost } = options;
  const maxFirstPacketBytes = options.maxFirstPacketBytes ?? 64 * 1024;
  let firstPacket = new Uint8Array();
  let socket = null;
  let writer = null;
  let usageMeter = null;
  let stopped = false;
  let queue = Promise.resolve();
  let queuedBytes = 0;
  const maxQueuedBytes = 1024 * 1024;
  const stop = (code = 1e3, reason = "closed") => {
    if (stopped) return;
    stopped = true;
    void usageMeter?.close().catch(() => void 0);
    try {
      socket?.close();
    } catch {
    }
    try {
      webSocket.close(code, reason);
    } catch {
    }
  };
  const pumpDownstream = async (remote) => {
    const reader = remote.readable.getReader();
    try {
      while (!stopped) {
        const { done, value } = await reader.read();
        if (done || stopped) break;
        if (value?.byteLength) {
          for (const slice of forwardSlices(value)) {
            if (stopped) break;
            webSocket.send(slice);
            usageMeter?.addDownload(slice.byteLength);
            if (usageMeter) {
              await usageMeter.flush();
              if (usageMeter.exhausted()) {
                stop(1008, "quota");
                break;
              }
            }
          }
        }
      }
      if (!stopped) {
        await usageMeter?.close();
        stop(1e3, "remote-eof");
      }
    } catch {
      stop(1011, "remote-error");
    } finally {
      reader.releaseLock();
    }
  };
  const writeUpload = async (bytes) => {
    for (const slice of forwardSlices(bytes)) {
      if (stopped || !writer) return;
      await writer.write(slice);
      usageMeter?.addUpload(slice.byteLength);
      if (usageMeter) {
        await usageMeter.flush();
        if (usageMeter.exhausted()) {
          stop(1008, "quota");
          return;
        }
      }
    }
  };
  const handleMessage = async (data) => {
    if (stopped) return;
    const bytes = await eventBytes(data);
    if (stopped) return;
    if (!bytes) {
      stop(1003, "binary-required");
      return;
    }
    if (writer) {
      await writeUpload(bytes);
      return;
    }
    firstPacket = concatBytes(firstPacket, bytes);
    if (firstPacket.byteLength > maxFirstPacketBytes) {
      stop(1009, "first-packet-too-large");
      return;
    }
    const parsed = await parseFirstPacket(firstPacket);
    if (stopped) return;
    if (parsed.kind === "need-more") return;
    if (parsed.kind === "error") {
      stop(1008, "invalid-handshake");
      return;
    }
    try {
      socket = await connectTcp(parsed.value.destination, selfHost);
      if (stopped) {
        socket.close();
        return;
      }
      writer = socket.writable.getWriter();
      usageMeter = parsed.value.principal && options.createUsageMeter ? options.createUsageMeter(parsed.value.principal) : null;
      if (parsed.value.responseHeader?.byteLength) webSocket.send(parsed.value.responseHeader);
      if (parsed.value.payload.byteLength) {
        await writeUpload(parsed.value.payload);
        if (stopped) return;
      }
      firstPacket = new Uint8Array();
      void pumpDownstream(socket);
    } catch {
      stop(1011, "connect-failed");
    }
  };
  webSocket.addEventListener("message", (event) => {
    if (stopped) return;
    const data = typeof event === "object" && event !== null && "data" in event ? event.data : void 0;
    const size = data instanceof Blob ? data.size : data instanceof ArrayBuffer || ArrayBuffer.isView(data) ? data.byteLength : 0;
    if (queuedBytes + size > maxQueuedBytes) {
      stop(1009, "queue-too-large");
      return;
    }
    queuedBytes += size;
    queue = queue.then(() => handleMessage(data)).catch(() => stop(1011, "tunnel-error")).finally(() => {
      queuedBytes -= size;
    });
  });
  webSocket.addEventListener("close", () => {
    if (!stopped) {
      stopped = true;
      void usageMeter?.close().catch(() => void 0);
      try {
        socket?.close();
      } catch {
      }
    }
  });
  webSocket.addEventListener("error", () => stop(1011, "websocket-error"));
}

// deploy/worker/src/routes/ws.ts
function text(status, message) {
  return new Response(message, { status, headers: { "cache-control": "no-store" } });
}
function authError() {
  return { kind: "error", code: "auth" };
}
async function authorizeVless(input, config, db, channel, now) {
  const candidate = parseVlessCandidate(input);
  if (candidate.kind !== "ok") return candidate;
  if (db) {
    const auth = await resolveTunnelPrincipal(
      db,
      channel,
      candidate.value.presentedCredential,
      now
    );
    if (auth.kind === "denied-user") return authError();
    if (auth.kind === "authorized") {
      return { kind: "ok", value: { ...candidate.value, principal: auth.principal } };
    }
  }
  const legacy = parseVlessRequest(input, config.vless.uuid);
  if (legacy.kind !== "ok") return legacy;
  return { kind: "ok", value: { ...legacy.value, principal: { kind: "legacy", channel } } };
}
async function authorizeTrojan(input, config, db, channel, now) {
  const candidate = parseTrojanCandidate(input);
  if (candidate.kind !== "ok") return candidate;
  if (db) {
    const auth = await resolveTunnelPrincipal(
      db,
      channel,
      candidate.value.presentedCredential,
      now
    );
    if (auth.kind === "denied-user") return authError();
    if (auth.kind === "authorized") {
      return { kind: "ok", value: { ...candidate.value, principal: auth.principal } };
    }
  }
  const legacy = parseTrojanRequest(input, config.trojan.passwordHash);
  if (legacy.kind !== "ok") return legacy;
  return { kind: "ok", value: { ...legacy.value, principal: { kind: "legacy", channel } } };
}
function cloudflareUpgrade(input) {
  const pair = new WebSocketPair();
  const client = pair[0];
  const server = pair[1];
  server.accept();
  const tunnelSocket = {
    send: (data) => server.send(data),
    close: (code, reason) => server.close(code, reason),
    addEventListener: (type, listener) => {
      if (type === "message") server.addEventListener("message", (event) => listener(event));
      else if (type === "close") server.addEventListener("close", (event) => listener(event));
      else if (type === "error") server.addEventListener("error", (event) => listener(event));
    }
  };
  runWebSocketTunnel({
    webSocket: tunnelSocket,
    parseFirstPacket: input.parseFirstPacket,
    connectTcp: input.connectTcp,
    selfHost: input.selfHost,
    createUsageMeter: input.createUsageMeter
  });
  return new Response(null, { status: 101, webSocket: client });
}
async function handleWebSocketRoute(request, config, deps = {}) {
  const url = new URL(request.url);
  if (!config) {
    if (url.pathname === "/vless" || url.pathname === "/trojan")
      return text(503, "Owner setup required");
    return null;
  }
  let kind;
  let parseFirstPacket;
  let enabled;
  if (url.pathname === config.vless.path) {
    kind = "vless";
    enabled = config.vless.enabled;
    parseFirstPacket = (input2) => authorizeVless(input2, config, deps.db, "vless-ws", deps.now?.() ?? Date.now());
  } else if (url.pathname === config.trojan.path) {
    kind = "trojan";
    enabled = config.trojan.enabled;
    parseFirstPacket = (input2) => authorizeTrojan(input2, config, deps.db, "trojan-ws", deps.now?.() ?? Date.now());
  } else {
    return null;
  }
  if (!enabled) return text(404, "Not found");
  if (request.method !== "GET") return text(405, "Method not allowed");
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket")
    return text(426, "WebSocket upgrade required");
  if (deps.db) await ensureControlPlaneSchema(deps.db);
  const usageFactory = deps.db ? (principal) => principal.kind === "user" ? createUsageMeter({
    now: deps.now,
    write: (delta) => recordUsageDelta(deps.db, principal.userId, delta, deps.now?.() ?? Date.now())
  }) : null : void 0;
  const input = {
    kind,
    parseFirstPacket,
    connectTcp: deps.connectTcp ?? openTcp,
    selfHost: url.hostname,
    createUsageMeter: usageFactory
  };
  return (deps.createUpgradeResponse ?? cloudflareUpgrade)(input);
}

// deploy/worker/src/transport/xhttp.ts
var response2 = (status, message) => new Response(message, {
  status,
  headers: { "cache-control": "no-store", "content-type": "text/plain; charset=utf-8" }
});
async function createXhttpStream(input) {
  const maxHandshakeBytes = input.maxHandshakeBytes ?? 64 * 1024;
  const bodyReader = input.body.getReader();
  let handshake = new Uint8Array();
  let parsed;
  const reject = async (status, message) => {
    await bodyReader.cancel().catch(() => void 0);
    bodyReader.releaseLock();
    return response2(status, message);
  };
  while (true) {
    const next = await bodyReader.read();
    if (next.done) return reject(400, "Incomplete XHTTP handshake");
    if (handshake.byteLength + next.value.byteLength > maxHandshakeBytes)
      return reject(413, "XHTTP handshake too large");
    handshake = concatBytes(handshake, next.value);
    parsed = await input.parseFirstPacket(handshake);
    if (parsed.kind === "need-more") continue;
    if (parsed.kind === "error")
      return reject(parsed.code === "auth" ? 403 : 400, "Invalid XHTTP handshake");
    break;
  }
  let socket;
  try {
    socket = await input.connectTcp(parsed.value.destination, input.selfHost);
  } catch {
    return reject(502, "TCP destination unavailable");
  }
  const writer = socket.writable.getWriter();
  const usageMeter = parsed.value.principal && input.createUsageMeter ? input.createUsageMeter(parsed.value.principal) : null;
  const remoteReader = socket.readable.getReader();
  let stopped = false;
  const cleanup = async () => {
    if (stopped) return;
    stopped = true;
    try {
      socket.close();
    } catch {
    }
    await Promise.allSettled([bodyReader.cancel(), remoteReader.cancel(), usageMeter?.close()]);
  };
  const writeUpload = async (bytes) => {
    for (const slice of forwardSlices(bytes)) {
      if (stopped) return;
      await writer.write(slice);
      usageMeter?.addUpload(slice.byteLength);
      if (usageMeter) {
        await usageMeter.flush();
        if (usageMeter.exhausted()) {
          await cleanup();
          return;
        }
      }
    }
  };
  try {
    await writeUpload(parsed.value.payload);
  } catch {
    await cleanup();
    bodyReader.releaseLock();
    writer.releaseLock();
    return response2(502, "TCP destination unavailable");
  }
  if (stopped) {
    bodyReader.releaseLock();
    writer.releaseLock();
    return response2(403, "Access unavailable");
  }
  const pumpUpload = async () => {
    try {
      while (!stopped) {
        const next = await bodyReader.read();
        if (next.done) break;
        if (next.value.byteLength) {
          await writeUpload(next.value);
        }
      }
    } catch {
      await cleanup();
    } finally {
      bodyReader.releaseLock();
      try {
        writer.releaseLock();
      } catch {
      }
    }
  };
  void pumpUpload();
  const responseHeader = parsed.value.responseHeader ?? new Uint8Array();
  let pending = new Uint8Array();
  let pendingOffset = 0;
  const downstream = new ReadableStream({
    start(controller) {
      if (responseHeader.byteLength) controller.enqueue(responseHeader);
    },
    async pull(controller) {
      if (stopped) {
        controller.close();
        return;
      }
      try {
        while (pendingOffset >= pending.byteLength) {
          const next = await remoteReader.read();
          if (stopped) return;
          if (next.done) {
            await cleanup();
            controller.close();
            return;
          }
          pending = next.value;
          pendingOffset = 0;
        }
        const slice = pending.subarray(pendingOffset, pendingOffset + MAX_FORWARD_SLICE_BYTES);
        pendingOffset += slice.byteLength;
        controller.enqueue(slice);
        usageMeter?.addDownload(slice.byteLength);
        if (usageMeter) {
          await usageMeter.flush();
          if (usageMeter.exhausted()) {
            await cleanup();
            controller.close();
          }
        }
      } catch {
        await cleanup();
        controller.error(new Error("transport-failed"));
      }
    },
    cancel() {
      return cleanup();
    }
  });
  return new Response(downstream, {
    status: 200,
    headers: {
      "cache-control": "no-store",
      // Production semantics (P0 field fix): the Xray stream-one client sends
      // Content-Type: application/grpc, and Cloudflare's edge treats SSE-typed
      // responses to gRPC requests specially (buffering/mangling risk). Real
      // Xray servers answer SSE, which the official XHTTP discussion flags as
      // problematic through CDNs; field-proven Workers deployments answer with
      // application/octet-stream and disable edge buffering explicitly. The
      // Xray client never inspects this content-type, so this is safe.
      "content-type": "application/octet-stream",
      "x-accel-buffering": "no",
      "x-content-type-options": "nosniff"
    }
  });
}

// deploy/worker/src/routes/xhttp.ts
var text2 = (status, message) => new Response(message, { status, headers: { "cache-control": "no-store" } });
function normalizedBase(path) {
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path;
}
function isXhttpPath(pathname, configured) {
  const base = normalizedBase(configured);
  return pathname === base || pathname === `${base}/`;
}
async function authorizeXhttp(input, config, db, now) {
  const candidate = parseVlessCandidate(input);
  if (candidate.kind !== "ok") return candidate;
  if (db) {
    const auth = await resolveTunnelPrincipal(
      db,
      "vless-xhttp",
      candidate.value.presentedCredential,
      now
    );
    if (auth.kind === "denied-user") return { kind: "error", code: "auth" };
    if (auth.kind === "authorized") {
      return { kind: "ok", value: { ...candidate.value, principal: auth.principal } };
    }
  }
  const legacy = parseVlessRequest(input, config.vless.uuid);
  if (legacy.kind !== "ok") return legacy;
  return {
    kind: "ok",
    value: { ...legacy.value, principal: { kind: "legacy", channel: "vless-xhttp" } }
  };
}
async function handleXhttpRoute(request, config, deps = {}) {
  const url = new URL(request.url);
  if (!config) {
    if (isXhttpPath(url.pathname, "/xhttp")) return text2(503, "Owner setup required");
    return null;
  }
  if (!isXhttpPath(url.pathname, config.xhttp.path)) return null;
  if (!config.xhttp.enabled) {
    if (request.method === "POST") deps.onAttempt?.(404);
    return text2(404, "Not found");
  }
  if (request.method !== "POST") return text2(405, "Method not allowed");
  if (!request.body) {
    deps.onAttempt?.(400);
    return text2(400, "Request body required");
  }
  if (deps.db) await ensureControlPlaneSchema(deps.db);
  const usageFactory = deps.db ? (principal) => principal.kind === "user" ? createUsageMeter({
    now: deps.now,
    write: (delta) => recordUsageDelta(deps.db, principal.userId, delta, deps.now?.() ?? Date.now())
  }) : null : void 0;
  const response3 = await (deps.createStreamResponse ?? createXhttpStream)({
    body: request.body,
    parseFirstPacket: (bytes) => authorizeXhttp(bytes, config, deps.db, deps.now?.() ?? Date.now()),
    connectTcp: deps.connectTcp ?? openTcp,
    selfHost: url.hostname,
    createUsageMeter: usageFactory
  });
  deps.onAttempt?.(response3.status);
  return response3;
}

// deploy/worker/src/index.ts
var VERSION2 = "0.3.1";
var diagnosticsByKv = /* @__PURE__ */ new WeakMap();
function diagnosticsFor(env) {
  const existing = diagnosticsByKv.get(env.C);
  if (existing) return existing;
  const created = createXhttpDiagnostics(env.C);
  diagnosticsByKv.set(env.C, created);
  return created;
}
var json3 = (data, status = 200) => new Response(JSON.stringify(data, null, 2), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer"
  }
});
var methodNotAllowed = () => json3({ ok: false, error: "method-not-allowed" }, 405);
var index_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    let protocolConfig;
    try {
      protocolConfig = await loadProtocolConfig(env);
    } catch {
      return json3({ ok: false, error: "invalid-server-config" }, 500);
    }
    const wsResponse = await handleWebSocketRoute(request, protocolConfig, { db: env.DB });
    if (wsResponse) return wsResponse;
    const diagnostics = diagnosticsFor(env);
    const xhttpResponse = await handleXhttpRoute(request, protocolConfig, {
      db: env.DB,
      onAttempt: (status) => {
        diagnostics.record(status);
        const flush = diagnostics.flushIfNeeded();
        if (ctx?.waitUntil) ctx.waitUntil(flush);
      }
    });
    if (xhttpResponse) return xhttpResponse;
    const subscriptionResponse2 = await handleSubscriptionRoute(request, protocolConfig, env);
    if (subscriptionResponse2) return subscriptionResponse2;
    const panelAssetResponse = handlePanelAssetRoute(request);
    if (panelAssetResponse) return panelAssetResponse;
    const authResponse = await handleAuthRoute(request, env);
    if (authResponse) return authResponse;
    const adminResponse = await handleAdminApi(request, env);
    if (adminResponse) return adminResponse;
    if (url.pathname === "/panel.js") {
      return request.method === "GET" ? javascriptResponse() : methodNotAllowed();
    }
    if (url.pathname === "/setup") {
      return request.method === "POST" ? handleSetupForm(request, env) : methodNotAllowed();
    }
    if (url.pathname === "/api/setup") {
      return request.method === "POST" ? handleAdminApiSetup(request, env) : methodNotAllowed();
    }
    if (url.pathname === "/health") {
      if (request.method !== "GET") return methodNotAllowed();
      try {
        const schemaVersion = await ensureControlPlaneSchema(env.DB);
        await ensureAdminCredential(env.DB, env.ADMIN_PASSWORD, env.INSTALL_GENERATION, Date.now());
        return json3({ ok: true, version: VERSION2, d1: true, schemaVersion });
      } catch {
        return json3({ ok: false, error: "d1-unavailable" }, 500);
      }
    }
    if (url.pathname === "/api/status") {
      if (request.method !== "GET") return methodNotAllowed();
      return json3({
        ok: true,
        version: VERSION2,
        kv: true,
        protocols: protocolConfig ? publicProtocolStatus(protocolConfig) : "setup-required",
        xhttpDiag: await diagnostics.snapshot()
      });
    }
    if (url.pathname === "/") {
      return request.method === "GET" ? publicPanelResponse(protocolConfig) : methodNotAllowed();
    }
    return json3({ ok: false, error: "not-found" }, 404);
  }
};
export {
  index_default as default
};
