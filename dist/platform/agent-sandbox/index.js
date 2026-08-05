// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/src/initiator-auth.ts
var SESSION_CAPABILITY_ATTRIBUTE = "zoSessionCapability";
function readSessionCapability(current, initiator) {
  return capabilityFromAuth(current) ?? capabilityFromAuth(initiator);
}
function capabilityFromAuth(value) {
  const capability = value?.attributes?.[SESSION_CAPABILITY_ATTRIBUTE];
  return typeof capability === "string" && capability.trim().length > 0 ? capability : undefined;
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/zo-sandbox.ts
import { defineSandbox } from "eve/sandbox";

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/ambient.ts
var EVE_CONTEXT_STORAGE_KEY = Symbol.for("eve.context-storage");
var PARENT_SESSION_KEY_NAME = "eve.parentSession";
var SESSION_ID_KEY_NAME = "eve.sessionId";
var SESSION_KEY_NAME = "eve.session";
var SESSION_CAPABILITY_ATTRIBUTE2 = "zoSessionCapability";
function hasMethod(value, name) {
  return typeof value === "object" && value !== null && typeof value[name] === "function";
}
function nonBlankString(value) {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}
function parseSessionParent(value) {
  if (typeof value !== "object" || value === null)
    return null;
  const v = value;
  const callId = nonBlankString(v.callId);
  const rootSessionId = nonBlankString(v.rootSessionId);
  const sessionId = nonBlankString(v.sessionId);
  if (callId === null || rootSessionId === null || sessionId === null)
    return null;
  return { callId, rootSessionId, sessionId };
}
function ambientSessionParent() {
  try {
    const storage = Reflect.get(globalThis, EVE_CONTEXT_STORAGE_KEY);
    if (!hasMethod(storage, "getStore"))
      return null;
    const store = storage.getStore();
    if (!hasMethod(store, "get"))
      return null;
    return parseSessionParent(store.get({ name: PARENT_SESSION_KEY_NAME }));
  } catch {
    return null;
  }
}
function ambientEveSessionId() {
  try {
    const storage = Reflect.get(globalThis, EVE_CONTEXT_STORAGE_KEY);
    if (!hasMethod(storage, "getStore"))
      return null;
    const store = storage.getStore();
    if (!hasMethod(store, "get"))
      return null;
    return nonBlankString(store.get({ name: SESSION_ID_KEY_NAME }));
  } catch {
    return null;
  }
}
function ambientSessionCapability() {
  try {
    const storage = Reflect.get(globalThis, EVE_CONTEXT_STORAGE_KEY);
    if (!hasMethod(storage, "getStore"))
      return;
    const store = storage.getStore();
    if (!hasMethod(store, "get"))
      return;
    const session = store.get({ name: SESSION_KEY_NAME });
    if (typeof session !== "object" || session === null)
      return;
    const auth = session.auth;
    if (typeof auth !== "object" || auth === null)
      return;
    for (const key of ["current", "initiator"]) {
      const context = auth[key];
      if (typeof context !== "object" || context === null)
        continue;
      const attributes = context.attributes;
      if (typeof attributes !== "object" || attributes === null)
        continue;
      const capability = attributes[SESSION_CAPABILITY_ATTRIBUTE2];
      if (typeof capability === "string" && capability.trim().length > 0) {
        return capability;
      }
    }
    return;
  } catch {
    return;
  }
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/runtime-auth/index.ts
import { SignJWT, errors as joseErrors, jwtVerify } from "jose";

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/runtime-auth/runtime-credential.ts
var VERCEL_OIDC_HEADER = "x-zo-vercel-oidc";
var VERCEL_DEPLOYMENT_HINT_HEADER = "x-zo-vercel-deployment-id";
var LOCAL_AGENT_HEADER = "x-zo-local-agent";
var LOCAL_AGENT_ENV = "ZO_LOCAL_AGENT_ID";
var AGENT_TOKEN_HEADER = "x-zo-agent-token";
function resolveRuntimeCredential(env) {
  if (env.readOidcEnabled()) {
    const invocation = env.readInvocationOidcToken()?.trim();
    if (invocation) {
      return oidcCredential(invocation, env, "request-context");
    }
    const sandbox = env.readSandboxOidcToken()?.trim();
    if (sandbox) {
      return oidcCredential(sandbox, env, "sandbox-env");
    }
  }
  const legacy = env.readLegacyAgentToken()?.trim();
  if (legacy) {
    return { kind: "legacy-agent-token", token: legacy };
  }
  const local = env.readLocalAgentId()?.trim();
  if (local) {
    return { kind: "local-agent", agentProjectId: local };
  }
  return {
    kind: "unavailable",
    reason: "no runtime credential: no OIDC token, HMAC token, or local agent id"
  };
}
function oidcCredential(token, env, source) {
  const hint = env.readDeploymentId()?.trim();
  return {
    kind: "vercel-oidc",
    token,
    source,
    ...hint ? { deploymentHint: hint } : {}
  };
}
function credentialHeaders(credential) {
  switch (credential.kind) {
    case "vercel-oidc":
      return {
        [VERCEL_OIDC_HEADER]: credential.token,
        ...credential.deploymentHint ? { [VERCEL_DEPLOYMENT_HINT_HEADER]: credential.deploymentHint } : {}
      };
    case "legacy-agent-token":
      return { [AGENT_TOKEN_HEADER]: credential.token };
    case "local-agent":
      return { [LOCAL_AGENT_HEADER]: credential.agentProjectId };
    case "unavailable":
      return {};
  }
}
function invocationContextHeaders() {
  const holder = globalThis[Symbol.for("@vercel/request-context")];
  if (typeof holder !== "object" || holder === null)
    return null;
  const get = holder.get;
  if (typeof get !== "function")
    return null;
  let ctx;
  try {
    ctx = get.call(holder);
  } catch {
    return null;
  }
  if (typeof ctx !== "object" || ctx === null)
    return null;
  const headers = ctx.headers;
  if (typeof headers !== "object" || headers === null)
    return null;
  return headers;
}
function readInvocationOidcTokenFromContext() {
  const headers = invocationContextHeaders();
  if (headers === null)
    return;
  const token = headers["x-vercel-oidc-token"];
  if (typeof token !== "string")
    return;
  const trimmed = token.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
function defaultCredentialEnv() {
  return {
    readInvocationOidcToken: readInvocationOidcTokenFromContext,
    readSandboxOidcToken() {
      if (invocationContextHeaders() !== null)
        return;
      return trimmedEnv("VERCEL_OIDC_TOKEN");
    },
    readDeploymentId() {
      return trimmedEnv("VERCEL_DEPLOYMENT_ID");
    },
    readLocalAgentId() {
      return trimmedEnv(LOCAL_AGENT_ENV);
    },
    readOidcEnabled() {
      return trimmedEnv("ZO_RUNTIME_OIDC") !== undefined;
    },
    readLegacyAgentToken() {
      return trimmedEnv("ZO_AGENT_TOKEN");
    }
  };
}
function trimmedEnv(name) {
  const v = process.env[name];
  if (typeof v !== "string")
    return;
  const trimmed = v.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
function currentRuntimeCredential() {
  return resolveRuntimeCredential(defaultCredentialEnv());
}
// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/runtime-auth/index.ts
var EVE_SESSION_HEADER = "x-zo-eve-session";
var SESSION_CAPABILITY_HEADER = "x-zo-session-capability";
var AGENT_TOKEN_ENV = "ZO_AGENT_TOKEN";
var ZO_PLATFORM_ORG = {
  id: "org_zo",
  name: "Zo",
  slug: "zo"
};
var BUILDER_AGENT_IDENTITY = {
  agentProjectId: "agt_builder",
  ownerOrgId: ZO_PLATFORM_ORG.id
};
var LOCAL_AGENT_IDENTITY = {
  agentProjectId: "agt_local",
  ownerOrgId: ZO_PLATFORM_ORG.id
};
var RESERVED_AGENT_PROJECT_IDS = [
  BUILDER_AGENT_IDENTITY.agentProjectId,
  LOCAL_AGENT_IDENTITY.agentProjectId
];

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/api-client.ts
var SCRATCH_DECLARATION = "scratch";
var STATE_HANDLE_PATH = "/state/handles";
var SANDBOX_PREWARM_PATH = "/sandbox/prewarm";

class SandboxBrokerError extends Error {
  status;
  code;
  constructor(message, options) {
    super(message);
    this.name = "SandboxBrokerError";
    this.status = options.status;
    this.code = options.code ?? null;
  }
}

class SandboxConsentRequiredError extends SandboxBrokerError {
  consent;
  constructor(consent, options) {
    super(`sandbox access needs the user's consent for "${consent.resourceName}" (consent_required); the binding is awaiting approval.`, { status: options.status, code: "consent_required" });
    this.name = "SandboxConsentRequiredError";
    this.consent = consent;
  }
}
function parseSandboxConsentEnvelope(value) {
  if (typeof value !== "object" || value === null)
    return null;
  const v = value;
  const { bindingId, declarationName, resourceName, party } = v;
  if (typeof bindingId !== "string" || bindingId.length === 0 || typeof declarationName !== "string" || declarationName.length === 0 || typeof resourceName !== "string" || resourceName.length === 0 || typeof party !== "object" || party === null) {
    return null;
  }
  const p = party;
  if (typeof p.handle !== "string" || p.handle.length === 0 || typeof p.external !== "boolean")
    return null;
  const note = p.intentDivergenceNote;
  if (note !== undefined && (typeof note !== "string" || note.length === 0))
    return null;
  return {
    bindingId,
    declarationName,
    resourceName,
    party: {
      handle: p.handle,
      external: p.external,
      ...note === undefined ? {} : { intentDivergenceNote: note }
    }
  };
}
function parseSandboxAccess(value) {
  if (typeof value !== "object" || value === null)
    return null;
  const v = value;
  const { sandboxId, sshHost, sshUser, expiresAt } = v;
  if (typeof sandboxId === "string" && typeof sshHost === "string" && typeof sshUser === "string" && typeof expiresAt === "string") {
    return { sandboxId, sshHost, sshUser, expiresAt };
  }
  return null;
}
function parseSandboxHandleAccess(value) {
  if (typeof value !== "object" || value === null)
    return null;
  const v = value;
  if (v.engine !== "sandbox-daytona")
    return null;
  return parseSandboxAccess(v.sandbox);
}
async function requestScratchSandboxAccess(input) {
  const doFetch = input.fetch ?? fetch;
  const eveSessionKey = input.eveSessionKey.trim() || undefined;
  const headers = {
    "content-type": "application/json",
    ...credentialHeaders(input.credential ?? currentRuntimeCredential())
  };
  if (eveSessionKey)
    headers[EVE_SESSION_HEADER] = eveSessionKey;
  const sessionCapability = input.sessionCapability?.trim() || undefined;
  if (sessionCapability) {
    headers[SESSION_CAPABILITY_HEADER] = sessionCapability;
  }
  const res = await doFetch(`${input.apiBaseUrl}${STATE_HANDLE_PATH}`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      declarationName: SCRATCH_DECLARATION,
      interface: "exec",
      access: "rw",
      suggestedDefaults: { engine: "sandbox-daytona", partition: "session" }
    })
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const { code, message } = parseBrokerError(json);
    if (code === "consent_required") {
      const consent = parseSandboxConsentEnvelope(json);
      if (consent !== null)
        throw new SandboxConsentRequiredError(consent, { status: res.status });
    }
    throw new SandboxBrokerError(describeBrokerError(res.status, code, message), {
      status: res.status,
      code
    });
  }
  const access = parseSandboxHandleAccess(json);
  if (access === null) {
    throw new SandboxBrokerError("sandbox broker returned a non-sandbox or malformed state handle", { status: res.status, code: "malformed_handle" });
  }
  return access;
}
function parsePrewarmResult(value) {
  if (typeof value !== "object" || value === null)
    return null;
  const reused = value.reused;
  return typeof reused === "boolean" ? { reused } : null;
}
async function requestSnapshotPrewarm(input) {
  const doFetch = input.fetch ?? fetch;
  const headers = {
    "content-type": "application/json",
    ...credentialHeaders(input.credential ?? currentRuntimeCredential())
  };
  const res = await doFetch(`${input.apiBaseUrl}${SANDBOX_PREWARM_PATH}`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      seedFiles: input.seedFiles.map((file) => ({ path: file.path, contentBase64: file.contentBase64 }))
    })
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const { code, message } = parseBrokerError(json);
    throw new SandboxBrokerError(describeBrokerError(res.status, code, message), {
      status: res.status,
      code
    });
  }
  const result = parsePrewarmResult(json);
  if (result === null) {
    throw new SandboxBrokerError("sandbox prewarm returned a malformed result", {
      status: res.status,
      code: "malformed_prewarm_result"
    });
  }
  return result;
}
function parseBrokerError(value) {
  if (typeof value !== "object" || value === null)
    return { code: null, message: null };
  const v = value;
  return {
    code: typeof v.error === "string" ? v.error : null,
    message: typeof v.message === "string" ? v.message : null
  };
}
function describeBrokerError(status, code, message) {
  if (code === "unsupported_actor") {
    return "sandbox broker rejected the caller: POST /state/handles requires an agent token, not a human session (unsupported_actor). Ensure ZO_AGENT_TOKEN is set.";
  }
  if (code === "eve_session_required") {
    return "sandbox broker requires an eve session: send the x-zo-eve-session header (eve_session_required).";
  }
  const detail = [code, message].filter((s) => s !== null && s.length > 0).join(" — ");
  return `sandbox provisioning failed: ${status}${detail ? ` ${detail}` : ""}`.trim();
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/ssh-session.ts
import { Client } from "ssh2";
import { extractLines } from "@ai-sdk/provider-utils";

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/lease-renewal.ts
var DEFAULT_LEASE_RENEW_INTERVAL_MS = 8 * 60000;
var DEFAULT_LEASE_RETRY_DELAY_MS = 30000;
function createLeaseRenewer(options) {
  const intervalMs = options.intervalMs ?? DEFAULT_LEASE_RENEW_INTERVAL_MS;
  const retryDelayMs = Math.min(options.retryDelayMs ?? DEFAULT_LEASE_RETRY_DELAY_MS, intervalMs);
  const now = options.now ?? Date.now;
  let liveWork = 0;
  let timer = null;
  let lastMintMs = now();
  let notBeforeMs = 0;
  let disposed = false;
  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }
  function schedule() {
    if (disposed || timer !== null || liveWork === 0)
      return;
    const nowMs = now();
    const delay = Math.max(lastMintMs + intervalMs - nowMs, notBeforeMs - nowMs, 0);
    timer = setTimeout(() => {
      timer = null;
      renew();
    }, delay);
    timer.unref?.();
  }
  async function renew() {
    if (disposed || liveWork === 0)
      return;
    try {
      await options.renew();
      lastMintMs = now();
    } catch {
      notBeforeMs = now() + retryDelayMs;
    }
    schedule();
  }
  return {
    workStarted() {
      liveWork += 1;
      if (liveWork === 1)
        schedule();
    },
    workEnded() {
      liveWork -= 1;
      if (liveWork <= 0) {
        liveWork = 0;
        clearTimer();
      }
    },
    noteMint() {
      lastMintMs = now();
    },
    dispose() {
      disposed = true;
      liveWork = 0;
      clearTimer();
    }
  };
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/pure.ts
import { Buffer as Buffer2 } from "node:buffer";
import path from "node:path";
var NOMINAL_WORKSPACE_ROOT = "/workspace";
function withinWorkDir(workDir, resolved) {
  const prefix = workDir.endsWith("/") ? workDir : `${workDir}/`;
  return resolved === workDir || resolved.startsWith(prefix);
}
function mapNominalWorkspacePath(workDir, p) {
  if (p === NOMINAL_WORKSPACE_ROOT)
    return workDir;
  const prefix = `${NOMINAL_WORKSPACE_ROOT}/`;
  if (!p.startsWith(prefix))
    return p;
  const rest = p.slice(prefix.length);
  const mapped = rest === "" ? workDir : path.posix.join(workDir, rest);
  if (!withinWorkDir(workDir, mapped)) {
    throw new Error(`sandbox path escapes the work dir: ${p}`);
  }
  return mapped;
}
function resolveSandboxPath(workDir, p) {
  if (path.posix.isAbsolute(p))
    return mapNominalWorkspacePath(workDir, p);
  const resolved = path.posix.join(workDir, p);
  if (!withinWorkDir(workDir, resolved)) {
    throw new Error(`sandbox path escapes the work dir: ${p}`);
  }
  return resolved;
}
function shellSingleQuote(s) {
  return `'${s.replaceAll("'", "'\\''")}'`;
}
function readSandboxId(metadata) {
  const id = metadata?.daytonaSandboxId;
  return typeof id === "string" && id !== "" ? id : null;
}
function resolveEncoding(encoding) {
  if (encoding === undefined || /^utf-?8$/i.test(encoding))
    return "utf8";
  if (Buffer2.isEncoding(encoding))
    return encoding;
  throw new Error(`zo sandbox: unsupported text encoding ${JSON.stringify(encoding)}`);
}
function decodeText(bytes, encoding) {
  const enc = resolveEncoding(encoding);
  if (enc === "utf8")
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  return Buffer2.from(bytes).toString(enc);
}
function encodeText(text, encoding) {
  const enc = resolveEncoding(encoding);
  if (enc === "utf8")
    return new TextEncoder().encode(text);
  return new Uint8Array(Buffer2.from(text, enc));
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/ssh-connection.ts
function isExpired(access, skewMs, now) {
  const expiry = Date.parse(access.expiresAt);
  if (Number.isNaN(expiry))
    return true;
  return expiry - skewMs <= now;
}

class SshConnectionManager {
  conn = null;
  access = null;
  connecting = null;
  disposed = false;
  sandboxId = null;
  opts;
  now;
  constructor(opts) {
    this.opts = opts;
    this.now = opts.now ?? Date.now;
  }
  currentSandboxId() {
    return this.sandboxId;
  }
  expired(access) {
    return isExpired(access, this.opts.expirySkewMs, this.now());
  }
  async ensure() {
    if (this.disposed)
      throw new Error("zo sandbox: session is disposed");
    if (this.conn !== null && this.access !== null && !this.expired(this.access)) {
      return this.conn;
    }
    if (this.connecting !== null)
      return await this.connecting;
    const held = this.access;
    this.conn?.end();
    this.conn = null;
    this.connecting = this.openConnection(held);
    try {
      return await this.connecting;
    } finally {
      this.connecting = null;
    }
  }
  async openConnection(held) {
    const abortIfDisposed = () => {
      if (this.disposed)
        throw new Error("zo sandbox: session disposed during connect");
    };
    let used;
    if (held !== null && !this.expired(held)) {
      used = held;
    } else {
      abortIfDisposed();
      used = await this.opts.acquireAccess();
    }
    abortIfDisposed();
    let c;
    try {
      c = await this.opts.connect(used);
    } catch (error) {
      if (used === held) {
        abortIfDisposed();
        used = await this.opts.acquireAccess();
        abortIfDisposed();
        c = await this.opts.connect(used);
      } else {
        throw error;
      }
    }
    if (this.disposed) {
      c.end();
      throw new Error("zo sandbox: session disposed during connect");
    }
    c.onClose(() => {
      if (this.conn === c)
        this.conn = null;
    });
    this.conn = c;
    this.access = used;
    this.sandboxId = used.sandboxId;
    return c;
  }
  dispose() {
    this.disposed = true;
    this.conn?.end();
    this.conn = null;
    this.access = null;
  }
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/ssh-exec.ts
var SIGNAL_EXIT_CODE = 137;
function abortError(signal) {
  return signal.reason instanceof Error ? signal.reason : new Error(typeof signal.reason === "string" ? signal.reason : "aborted");
}
function awaitCommand(stream, abortSignal) {
  return new Promise((resolve, reject) => {
    let code = null;
    let signal = null;
    let sawExit = false;
    let settled = false;
    const onAbort = () => {
      try {
        stream.close();
      } catch {}
      settle();
    };
    const settle = (channelError) => {
      if (settled)
        return;
      settled = true;
      abortSignal?.removeEventListener("abort", onAbort);
      if (abortSignal?.aborted) {
        reject(abortError(abortSignal));
        return;
      }
      if (channelError !== undefined) {
        reject(channelError);
        return;
      }
      const sig = signal;
      const reconciled = sig != null ? SIGNAL_EXIT_CODE : code ?? 0;
      resolve({ exitCode: reconciled, signal: sig });
    };
    if (abortSignal?.aborted) {
      onAbort();
      return;
    }
    abortSignal?.addEventListener("abort", onAbort, { once: true });
    stream.on("exit", (c, s) => {
      sawExit = true;
      code = c;
      signal = s ?? null;
    }).on("close", (closeCode, closeSignal) => {
      if (!sawExit) {
        code = closeCode ?? null;
        signal = closeSignal ?? null;
      }
      settle();
    }).on("error", (e) => settle(e));
  });
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/sftp.ts
import path2 from "node:path";
var SFTP_NO_SUCH_FILE = 2;
function isNoSuchFile(error) {
  return typeof error === "object" && error !== null && error.code === SFTP_NO_SUCH_FILE;
}
var sftpByClient = new WeakMap;
function getSftp(client) {
  const existing = sftpByClient.get(client);
  if (existing !== undefined)
    return existing;
  const opening = new Promise((resolve, reject) => {
    client.sftp((err, sftp) => {
      if (err) {
        reject(err);
        return;
      }
      const evict = () => {
        if (sftpByClient.get(client) === opening)
          sftpByClient.delete(client);
      };
      sftp.on("close", evict).on("error", evict);
      resolve(sftp);
    });
  });
  opening.catch(() => {
    if (sftpByClient.get(client) === opening)
      sftpByClient.delete(client);
  });
  sftpByClient.set(client, opening);
  return opening;
}
function exec(client, command) {
  return new Promise((resolve, reject) => {
    client.exec(command, (err, stream) => {
      if (err) {
        reject(err);
        return;
      }
      let stderr = "";
      stream.on("data", () => {}).stderr.on("data", (d) => stderr += d.toString());
      awaitCommand(stream).then(({ exitCode }) => resolve({ exitCode, stderr }), reject);
    });
  });
}
async function ensureParentDir(client, filePath) {
  const dir = path2.posix.dirname(filePath);
  if (dir === "" || dir === "." || dir === "/")
    return;
  const r = await exec(client, `mkdir -p ${shellSingleQuote(dir)}`);
  if (r.exitCode !== 0) {
    throw new Error(`sandbox: mkdir -p ${dir} failed (exit ${r.exitCode}): ${r.stderr.trim()}`);
  }
}
async function sftpReadBytes(client, remotePath) {
  const sftp = await getSftp(client);
  return await new Promise((resolve, reject) => {
    sftp.readFile(remotePath, (err, buf) => {
      if (err) {
        if (isNoSuchFile(err))
          resolve(null);
        else
          reject(err);
        return;
      }
      resolve(new Uint8Array(buf));
    });
  });
}
async function sftpWriteBytes(client, remotePath, bytes) {
  await ensureParentDir(client, remotePath);
  const sftp = await getSftp(client);
  await new Promise((resolve, reject) => {
    sftp.writeFile(remotePath, Buffer.from(bytes), (err) => err ? reject(err) : resolve());
  });
}
async function removePath(client, remotePath, opts = {}) {
  const flags = `${opts.recursive ? "r" : ""}${opts.force ? "f" : ""}`;
  const rm = flags === "" ? "rm" : `rm -${flags}`;
  const r = await exec(client, `${rm} ${shellSingleQuote(remotePath)}`);
  if (r.exitCode !== 0) {
    throw new Error(`sandbox: ${rm} ${remotePath} failed (exit ${r.exitCode}): ${r.stderr.trim()}`);
  }
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/ssh-session.ts
var WORK_DIR = "/home/daytona";
var EXPIRY_SKEW_MS = 30000;
var SSH_PORT = 22;
function connectSsh(access) {
  const conn = new Client;
  return new Promise((resolve, reject) => {
    conn.on("ready", () => resolve(conn)).on("error", reject).connect({
      host: access.sshHost,
      port: SSH_PORT,
      username: access.sshUser,
      tryKeyboard: false
    });
  });
}
function runOverSsh(conn, command, options = {}) {
  return new Promise((resolve, reject) => {
    conn.exec(command, (err, stream) => {
      if (err) {
        reject(err);
        return;
      }
      let stdout = "";
      let stderr = "";
      stream.on("data", (d) => stdout += d.toString()).stderr.on("data", (d) => stderr += d.toString());
      awaitCommand(stream, options.abortSignal).then(({ exitCode, signal }) => resolve({
        exitCode,
        stdout,
        stderr: signal != null ? `${stderr}
[killed by signal ${signal}]` : stderr
      }), reject);
    });
  });
}
function anchored(command, workingDirectory, env) {
  const dir = shellSingleQuote(resolveSandboxPath(WORK_DIR, workingDirectory ?? "."));
  const envPrefix = env === undefined || Object.keys(env).length === 0 ? "" : `${Object.entries(env).map(([k, v]) => {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) {
      throw new Error(`zo sandbox: invalid environment variable name ${JSON.stringify(k)}`);
    }
    return `${k}=${shellSingleQuote(v)}`;
  }).join(" ")} `;
  return `mkdir -p ${dir} && cd ${dir} && ${envPrefix}${command}`;
}
function throwIfAborted(signal) {
  if (signal?.aborted)
    throw signal.reason ?? new Error("operation aborted");
}
function bytesToStream(bytes) {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    }
  });
}
async function streamToBytes(stream, abortSignal) {
  const chunks = [];
  let total = 0;
  const reader = stream.getReader();
  const abortReason = () => (abortSignal?.reason instanceof Error ? abortSignal.reason : null) ?? new Error("write aborted");
  let onAbort;
  const aborted = new Promise((_, reject) => {
    if (abortSignal === undefined)
      return;
    if (abortSignal.aborted) {
      reject(abortReason());
      return;
    }
    onAbort = () => reject(abortReason());
    abortSignal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    for (;; ) {
      const { done, value } = abortSignal === undefined ? await reader.read() : await Promise.race([reader.read(), aborted]);
      if (done)
        break;
      chunks.push(value);
      total += value.length;
    }
  } catch (e) {
    await reader.cancel(e);
    throw e;
  } finally {
    if (onAbort !== undefined)
      abortSignal?.removeEventListener("abort", onAbort);
    aborted.catch(() => {});
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}
function nodeToWebStream(node) {
  let done = false;
  return new ReadableStream({
    start(controller) {
      node.on("data", (d) => {
        if (done)
          return;
        try {
          controller.enqueue(new Uint8Array(d));
        } catch {
          done = true;
          node.destroy();
          return;
        }
        if ((controller.desiredSize ?? 1) <= 0)
          node.pause();
      });
      node.on("end", () => {
        if (done)
          return;
        done = true;
        controller.close();
      });
      node.on("error", (e) => {
        if (done)
          return;
        done = true;
        controller.error(e);
      });
    },
    pull() {
      node.resume();
    },
    cancel() {
      done = true;
      node.destroy();
    }
  });
}
function spawnOverSsh(conn, command, options = {}) {
  return new Promise((resolve, reject) => {
    conn.exec(command, (err, stream) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(buildSpawnedProcess(stream, options));
    });
  });
}
function buildSpawnedProcess(stream, options = {}) {
  let killed = false;
  const kill = () => {
    if (!killed) {
      killed = true;
      try {
        stream.signal("KILL");
        stream.close();
      } catch {}
    }
    return Promise.resolve();
  };
  const exit = awaitCommand(stream, options.abortSignal);
  exit.catch(() => {});
  const wait = () => exit.then(({ exitCode }) => ({ exitCode }));
  return {
    stdout: nodeToWebStream(stream),
    stderr: nodeToWebStream(stream.stderr),
    wait,
    kill
  };
}
function sshSandboxSession(id, acquireAccess, connect = async (access) => {
  const client = await connectSsh(access);
  return {
    client,
    end: () => client.end(),
    onClose: (cb) => void client.on("close", cb)
  };
}, leaseOptions = {}) {
  const resolvePath = (p) => resolveSandboxPath(WORK_DIR, p);
  const renewer = createLeaseRenewer({
    renew: async () => {
      await acquireAccess();
    },
    ...leaseOptions
  });
  const mintTracked = async () => {
    const access = await acquireAccess();
    renewer.noteMint();
    return access;
  };
  const manager = new SshConnectionManager({
    acquireAccess: mintTracked,
    expirySkewMs: EXPIRY_SKEW_MS,
    connect
  });
  const withLease = async (fn) => {
    renewer.workStarted();
    try {
      return await fn();
    } finally {
      renewer.workEnded();
    }
  };
  const trackSpawnedLease = (process2) => {
    renewer.workStarted();
    let settled = false;
    const settle = () => {
      if (settled)
        return;
      settled = true;
      renewer.workEnded();
    };
    const exit = process2.wait();
    exit.then(settle, settle);
    return {
      stdout: process2.stdout,
      stderr: process2.stderr,
      wait: () => exit.then(({ exitCode }) => ({ exitCode })),
      kill: async () => {
        try {
          await process2.kill();
        } finally {
          settle();
        }
      }
    };
  };
  const session = {
    id,
    resolvePath,
    async run({ command, workingDirectory, env, abortSignal }) {
      return await withLease(async () => {
        const c = (await manager.ensure()).client;
        return await runOverSsh(c, anchored(command, workingDirectory, env), { abortSignal });
      });
    },
    async spawn({ command, workingDirectory, env, abortSignal }) {
      renewer.workStarted();
      try {
        const c = (await manager.ensure()).client;
        const process2 = await spawnOverSsh(c, anchored(command, workingDirectory, env), { abortSignal });
        return trackSpawnedLease(process2);
      } finally {
        renewer.workEnded();
      }
    },
    async readBinaryFile({ path: p, abortSignal }) {
      throwIfAborted(abortSignal);
      return await withLease(async () => {
        const c = (await manager.ensure()).client;
        return await sftpReadBytes(c, resolvePath(p));
      });
    },
    async readFile({ path: p, abortSignal }) {
      const bytes = await this.readBinaryFile({
        path: p,
        ...abortSignal !== undefined ? { abortSignal } : {}
      });
      return bytes === null ? null : bytesToStream(bytes);
    },
    async readTextFile({ path: p, encoding, startLine, endLine, abortSignal }) {
      const bytes = await this.readBinaryFile({
        path: p,
        ...abortSignal !== undefined ? { abortSignal } : {}
      });
      if (bytes === null)
        return null;
      const text = decodeText(bytes, encoding);
      return startLine === undefined && endLine === undefined ? text : extractLines({
        text,
        ...startLine !== undefined ? { startLine } : {},
        ...endLine !== undefined ? { endLine } : {}
      });
    },
    async writeBinaryFile({ path: p, content, abortSignal }) {
      throwIfAborted(abortSignal);
      await withLease(async () => {
        const c = (await manager.ensure()).client;
        await sftpWriteBytes(c, resolvePath(p), content);
      });
    },
    async writeFile({ path: p, content, abortSignal }) {
      throwIfAborted(abortSignal);
      const bytes = await streamToBytes(content, abortSignal);
      await this.writeBinaryFile({
        path: p,
        content: bytes,
        ...abortSignal !== undefined ? { abortSignal } : {}
      });
    },
    async writeTextFile({ path: p, content, encoding, abortSignal }) {
      await this.writeBinaryFile({
        path: p,
        content: encodeText(content, encoding),
        ...abortSignal !== undefined ? { abortSignal } : {}
      });
    },
    async removePath({ path: p, recursive, force, abortSignal }) {
      throwIfAborted(abortSignal);
      await withLease(async () => {
        const c = (await manager.ensure()).client;
        await removePath(c, resolvePath(p), { recursive, force });
      });
    },
    setNetworkPolicy: () => {
      throw new Error("zo sandbox: setNetworkPolicy() is not supported from the runtime — network policy is set when the control plane provisions the sandbox.");
    }
  };
  return {
    session,
    currentSandboxId: () => manager.currentSandboxId(),
    dispose: () => {
      renewer.dispose();
      manager.dispose();
    }
  };
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/zo-backend.ts
var BACKEND_NAME = "zo";
function isFatalPrewarmError(error) {
  if (!(error instanceof SandboxBrokerError))
    return false;
  return error.status === 400 || error.status === 422;
}
function zoBackend(options) {
  return {
    name: BACKEND_NAME,
    create(input) {
      const rememberedId = readSandboxId(input.existingMetadata);
      const eveSessionKey = input.tags?.sessionId?.trim();
      if (eveSessionKey === undefined || eveSessionKey.length === 0) {
        throw new Error("zoBackend.create: eve did not supply a non-blank tags.sessionId (the raw session id the state broker partitions on)");
      }
      const readAmbientParent = options.ambientParent ?? ambientSessionParent;
      const readAmbientCapability = options.ambientCapability ?? ambientSessionCapability;
      let lineageRootId = readAmbientParent()?.rootSessionId ?? null;
      let brokeredKey = null;
      const brokerSessionKey = () => {
        if (brokeredKey === null) {
          lineageRootId ??= readAmbientParent()?.rootSessionId ?? null;
          brokeredKey = lineageRootId ?? eveSessionKey;
        }
        return brokeredKey;
      };
      let latchedCapability = readAmbientCapability();
      const brokerSessionCapability = () => {
        latchedCapability ??= readAmbientCapability();
        return latchedCapability;
      };
      const acquireAccess = async () => {
        const sessionCapability = brokerSessionCapability();
        return await requestScratchSandboxAccess({
          apiBaseUrl: options.apiBaseUrl,
          eveSessionKey: brokerSessionKey(),
          ...sessionCapability === undefined ? {} : { sessionCapability }
        });
      };
      const ssh = sshSandboxSession(lineageRootId ?? eveSessionKey, acquireAccess);
      const useSessionFn = (sessionOptions) => {
        const directCapability = sessionOptions?.sessionCapability?.trim();
        if (directCapability !== undefined && directCapability.length > 0) {
          latchedCapability ??= directCapability;
        }
        return Promise.resolve(ssh.session);
      };
      return Promise.resolve({
        session: ssh.session,
        useSessionFn,
        captureState: () => Promise.resolve({
          backendName: BACKEND_NAME,
          sessionKey: input.sessionKey,
          metadata: {
            daytonaSandboxId: ssh.currentSandboxId() ?? rememberedId ?? "",
            ...lineageRootId === null ? {} : { brokeredSessionKey: lineageRootId }
          }
        }),
        shutdown: () => {
          ssh.dispose();
          return Promise.resolve();
        }
      });
    },
    async prewarm(input) {
      try {
        return await requestSnapshotPrewarm({
          apiBaseUrl: options.apiBaseUrl,
          seedFiles: input.seedFiles.map((file) => ({
            path: file.path,
            contentBase64: (typeof file.content === "string" ? Buffer.from(file.content, "utf8") : file.content).toString("base64")
          }))
        });
      } catch (error) {
        if (isFatalPrewarmError(error))
          throw error;
        console.warn("[zoBackend.prewarm] skill snapshot prewarm failed (infrastructure); the sandbox will boot from the base snapshot without baked skills until a later prewarm succeeds:", error instanceof Error ? error.message : error);
        return { reused: false };
      }
    }
  };
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/zo-sandbox.ts
var DEFAULT_API_URL = "http://api.zo.localhost:4000";
function zoSandbox(options = {}) {
  return defineSandbox({
    backend: () => zoBackend({
      apiBaseUrl: options.apiBaseUrl ?? process.env.ZO_API_URL ?? DEFAULT_API_URL
    }),
    onSession: async ({ ctx, use }) => {
      const sessionCapability = readSessionCapability(ctx.session.auth.current, ctx.session.auth.initiator);
      await use(sessionCapability === undefined ? undefined : { sessionCapability });
    }
  });
}
// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/src/state-consent-envelope.ts
import { z } from "zod";
var consentPartySchema = z.object({
  handle: z.string().min(1),
  external: z.boolean(),
  intentDivergenceNote: z.string().min(1).optional()
});
var requestStateConsentInputSchema = z.object({
  bindingId: z.string().min(1),
  declarationName: z.string().min(1),
  resourceName: z.string().min(1),
  party: consentPartySchema
});
function parseConsentEnvelope(value) {
  const result = requestStateConsentInputSchema.safeParse(value);
  return result.success ? result.data : null;
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/src/runtime-credential.ts
var VERCEL_OIDC_HEADER2 = "x-zo-vercel-oidc";
var VERCEL_DEPLOYMENT_HINT_HEADER2 = "x-zo-vercel-deployment-id";
var LOCAL_AGENT_HEADER2 = "x-zo-local-agent";
var AGENT_TOKEN_HEADER3 = "x-zo-agent-token";
var ALL_CREDENTIAL_HEADERS = [
  VERCEL_OIDC_HEADER2,
  VERCEL_DEPLOYMENT_HINT_HEADER2,
  LOCAL_AGENT_HEADER2,
  AGENT_TOKEN_HEADER3
];
function invocationContextHeaders2() {
  const holder = globalThis[Symbol.for("@vercel/request-context")];
  if (typeof holder !== "object" || holder === null)
    return null;
  const get = holder.get;
  if (typeof get !== "function")
    return null;
  let ctx;
  try {
    ctx = get.call(holder);
  } catch {
    return null;
  }
  if (typeof ctx !== "object" || ctx === null)
    return null;
  const headers = ctx.headers;
  if (typeof headers !== "object" || headers === null)
    return null;
  return headers;
}
function oidcTokenFromHeaders(headers) {
  const token = headers["x-vercel-oidc-token"];
  if (typeof token !== "string")
    return;
  const trimmed = token.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
function trimmedEnv2(name) {
  const v = process.env[name];
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : undefined;
}
function oidcHeaders(token) {
  const hint = trimmedEnv2("VERCEL_DEPLOYMENT_ID");
  return {
    [VERCEL_OIDC_HEADER2]: token,
    ...hint ? { [VERCEL_DEPLOYMENT_HINT_HEADER2]: hint } : {}
  };
}
function runtimeCredentialHeaders() {
  if (trimmedEnv2("ZO_RUNTIME_OIDC") !== undefined) {
    const contextHeaders = invocationContextHeaders2();
    if (contextHeaders) {
      const invocation = oidcTokenFromHeaders(contextHeaders);
      if (invocation)
        return oidcHeaders(invocation);
    } else {
      const sandbox = trimmedEnv2("VERCEL_OIDC_TOKEN");
      if (sandbox)
        return oidcHeaders(sandbox);
    }
  }
  const legacy = trimmedEnv2("ZO_AGENT_TOKEN");
  if (legacy)
    return { [AGENT_TOKEN_HEADER3]: legacy };
  const local = trimmedEnv2("ZO_LOCAL_AGENT_ID");
  if (local)
    return { [LOCAL_AGENT_HEADER2]: local };
  return {};
}
function applyRuntimeCredentialHeaders(headers, explicitAgentToken) {
  for (const name of ALL_CREDENTIAL_HEADERS)
    headers.delete(name);
  const ambient = runtimeCredentialHeaders();
  if (Object.keys(ambient).length > 0) {
    for (const [name, value] of Object.entries(ambient))
      headers.set(name, value);
    return;
  }
  const legacy = typeof explicitAgentToken === "string" ? explicitAgentToken.trim() : "";
  if (legacy.length > 0)
    headers.set(AGENT_TOKEN_HEADER3, legacy);
}
// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/src/state-files.ts
function normalizeStateFilePath(path3) {
  if (path3.length === 0) {
    throw new Error("state file path must not be empty");
  }
  if (path3.startsWith("/")) {
    throw new Error(`state file path "${path3}" must be relative`);
  }
  const segments = path3.split("/");
  if (segments.some((segment) => segment.length === 0 || segment === "." || segment === "..")) {
    throw new Error(`state file path "${path3}" must not contain empty, . or .. segments`);
  }
  return path3;
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/src/state-sandbox.ts
var STATE_SANDBOX_HANDLE_PATH = "/state/handles";
var ZO_EVE_SESSION_HEADER = "x-zo-eve-session";
var ZO_SESSION_CAPABILITY_HEADER = "x-zo-session-capability";
var STATE_SANDBOX_HANDLE_ERROR_BRAND = Symbol.for("@zocomputer/agent-sdk/StateSandboxHandleError");

class StateSandboxHandleError extends Error {
  status;
  code;
  consent;
  static [Symbol.hasInstance](value) {
    if (this !== StateSandboxHandleError) {
      return Function.prototype[Symbol.hasInstance].call(this, value);
    }
    return typeof value === "object" && value !== null && Reflect.get(value, STATE_SANDBOX_HANDLE_ERROR_BRAND) === true;
  }
  constructor(message, options) {
    super(message);
    Object.defineProperty(this, STATE_SANDBOX_HANDLE_ERROR_BRAND, {
      value: true
    });
    this.name = "StateSandboxHandleError";
    this.status = options.status;
    this.code = options.code ?? null;
    this.consent = options.consent ?? null;
  }
}
async function requestStateSandboxHandle(options) {
  const response = await options.fetch(buildStateSandboxHandleUrl(options.apiBaseUrl), {
    method: "POST",
    headers: buildStateSandboxHandleHeaders(options),
    body: JSON.stringify(buildStateSandboxHandleRequest(options))
  });
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    const error = parseStateSandboxBrokerError(json);
    throw new StateSandboxHandleError(error.message, {
      status: response.status,
      code: error.code,
      consent: error.code === "consent_required" ? parseConsentEnvelope(json) : null
    });
  }
  const handle = parseStateSandboxHandle(json);
  if (handle === null) {
    throw new StateSandboxHandleError("state sandbox broker returned a malformed handle", {
      status: response.status,
      code: "malformed_handle"
    });
  }
  return handle;
}
function parseStateSandboxHandle(value) {
  if (!isRecord(value)) {
    return null;
  }
  const access = parseStateSandboxAccess(value.access);
  const iface = parseStateSandboxInterface(value.interface);
  const partition = parseStateSandboxPartition(value.partition);
  const lifecycle = parseStateSandboxLifecycle(value.lifecycle ?? value.status);
  const sandbox = parseStateSandboxSshAccess(value.sandbox ?? value.ssh ?? value.accessHandle ?? value.sshAccess);
  if (access === null || iface === null || partition === null || lifecycle === null || sandbox === null || value.engine !== "sandbox-daytona") {
    return null;
  }
  const handleId = readString(value, "handleId");
  const declarationName = readString(value, "declarationName");
  const storeId = readString(value, "storeId");
  const stateInstanceId = readString(value, "stateInstanceId");
  const sandboxResourceId = readString(value, "sandboxResourceId");
  const rootPath = readString(value, "rootPath");
  if (handleId === null || declarationName === null || storeId === null || stateInstanceId === null || sandboxResourceId === null || rootPath === null || !rootPath.startsWith("/")) {
    return null;
  }
  return Object.freeze({
    handleId,
    declarationName,
    interface: iface,
    access,
    engine: "sandbox-daytona",
    storeId,
    stateInstanceId,
    partition,
    sandboxResourceId,
    rootPath,
    lifecycle,
    sandbox
  });
}
function createStateSandboxClient(options) {
  const now = options.now ?? (() => new Date);
  const refreshWindowMs = options.refreshWindowMs ?? 60000;
  const renewIntervalMs = options.renewIntervalMs ?? 8 * 60000;
  let cached = null;
  let pending = null;
  let pendingLeaseWaiters = 0;
  let status = { status: "idle" };
  let liveWork = 0;
  let renewTimer = null;
  let lastMintMs = 0;
  let renewNotBeforeMs = 0;
  const renewRetryDelayMs = Math.min(30000, renewIntervalMs);
  const liveProcesses = new Set;
  function scheduleRenewal() {
    if (renewTimer !== null || liveWork === 0)
      return;
    const nowMs = now().getTime();
    const delay = Math.max(lastMintMs + renewIntervalMs - nowMs, renewNotBeforeMs - nowMs, 0);
    renewTimer = setTimeout(() => {
      renewTimer = null;
      renewLease();
    }, delay);
    renewTimer.unref?.();
  }
  function stopRenewal() {
    if (renewTimer !== null) {
      clearTimeout(renewTimer);
      renewTimer = null;
    }
  }
  function workStarted() {
    liveWork += 1;
    if (liveWork === 1)
      scheduleRenewal();
  }
  function workEnded() {
    liveWork -= 1;
    if (liveWork <= 0) {
      liveWork = 0;
      stopRenewal();
    }
  }
  function isLeaseDenial(error) {
    if (typeof error !== "object" || error === null)
      return false;
    const statusCode = error.status;
    if (statusCode === 401 || statusCode === 403)
      return true;
    if (statusCode !== 409)
      return false;
    const code = error.code;
    return code === "binding_revoked" || code === "consent_required";
  }
  async function renewLease() {
    if (liveWork === 0) {
      stopRenewal();
      return;
    }
    try {
      await options.loadHandle();
      lastMintMs = now().getTime();
    } catch (error) {
      if (isLeaseDenial(error)) {
        await terminateOnDenial();
        return;
      }
      renewNotBeforeMs = now().getTime() + renewRetryDelayMs;
    }
    scheduleRenewal();
  }
  async function terminateOnDenial() {
    stopRenewal();
    liveWork = 0;
    for (const process2 of liveProcesses) {
      try {
        await process2.kill();
      } catch {}
    }
    liveProcesses.clear();
    const record = cached;
    cached = null;
    status = { status: "idle" };
    if (record !== null) {
      await record.session.dispose?.();
    }
  }
  function trackSpawned(process2) {
    let live = true;
    const settle = () => {
      if (!live)
        return;
      live = false;
      liveProcesses.delete(wrapped);
      workEnded();
    };
    const wrapped = {
      stdout: process2.stdout,
      stderr: process2.stderr,
      exitCode: process2.exitCode.then((code) => {
        settle();
        return code;
      }, (error) => {
        settle();
        throw error;
      }),
      kill: (signal) => {
        const result = process2.kill(signal);
        settle();
        return result;
      }
    };
    workStarted();
    liveProcesses.add(wrapped);
    wrapped.exitCode.catch(() => {});
    return wrapped;
  }
  async function disposeCachedSession(record, options2 = {}) {
    if (record.activeUses > 0 || options2.waitForPendingLeases === true && pendingLeaseWaiters > 0) {
      record.disposeWhenIdle = true;
      return;
    }
    if (cached === record) {
      cached = null;
    }
    await record.session.dispose?.();
  }
  async function releaseCachedSession(record) {
    record.activeUses -= 1;
    if (record.activeUses === 0 && record.disposeWhenIdle) {
      await disposeCachedSession(record);
    }
  }
  function ensureSession() {
    const current = cached;
    if (current !== null && !shouldRefreshStateSandboxHandle(current.handle, now(), refreshWindowMs)) {
      return Promise.resolve(current);
    }
    if (pending !== null)
      return pending;
    const previous = cached;
    pending = (async () => {
      try {
        const handle = await options.loadHandle();
        lastMintMs = now().getTime();
        if (handle.lifecycle === "resuming") {
          status = { status: "resuming", handleId: handle.handleId };
        }
        const session = await options.createSession(handle);
        const next = {
          handle,
          session,
          activeUses: 0,
          disposeWhenIdle: false
        };
        cached = next;
        status = { status: "ready", handleId: handle.handleId };
        if (previous !== null) {
          await disposeCachedSession(previous, { waitForPendingLeases: false });
        }
        return next;
      } finally {
        pending = null;
      }
    })();
    return pending;
  }
  async function leaseSession() {
    const sessionPromise = ensureSession();
    pendingLeaseWaiters += 1;
    let record;
    try {
      record = await sessionPromise;
    } finally {
      pendingLeaseWaiters -= 1;
    }
    record.activeUses += 1;
    return {
      handle: record.handle,
      session: record.session,
      release: () => releaseCachedSession(record)
    };
  }
  function buildRemotePath(handle, path3) {
    return `${handle.rootPath}/${normalizeStateFilePath(path3)}`;
  }
  function workingDirectoryFor(handle, explicit) {
    return explicit === undefined ? handle.rootPath : buildRemotePath(handle, explicit);
  }
  function commandEnv(handle, explicit) {
    const base = options.passAmbientEnvToSessionPartition === true && handle.partition === "session" ? options.ambientEnv : undefined;
    if (base === undefined) {
      return explicit;
    }
    if (explicit === undefined) {
      return base;
    }
    return { ...base, ...explicit };
  }
  function maybeEnv(handle, explicit) {
    const env = commandEnv(handle, explicit);
    return env === undefined ? {} : { env };
  }
  async function withSession(use) {
    const resolved = await leaseSession();
    workStarted();
    try {
      return await use(resolved);
    } finally {
      workEnded();
      await resolved.release();
    }
  }
  async function withWriteSession(use) {
    return await withSession(async (resolved) => {
      if (resolved.handle.access !== "rw") {
        throw new Error(`state sandbox handle "${resolved.handle.handleId}" is read-only`);
      }
      return await use(resolved);
    });
  }
  return {
    files: {
      async read(path3) {
        return await withSession(async ({ handle, session }) => await session.readBinaryFile({
          path: buildRemotePath(handle, path3)
        }));
      },
      async write(path3, content) {
        await withWriteSession(async ({ handle, session }) => {
          const bytes = typeof content === "string" ? new TextEncoder().encode(content) : content;
          await session.writeBinaryFile({
            path: buildRemotePath(handle, path3),
            content: bytes
          });
        });
      },
      async delete(path3, deleteOptions) {
        await withWriteSession(async ({ handle, session }) => {
          await session.removePath({
            path: buildRemotePath(handle, path3),
            ...deleteOptions?.recursive === undefined ? {} : { recursive: deleteOptions.recursive },
            ...deleteOptions?.force === undefined ? {} : { force: deleteOptions.force }
          });
        });
      }
    },
    status: () => status,
    async exec(command, runOptions) {
      return await withWriteSession(async ({ handle, session }) => await session.run({
        command,
        workingDirectory: workingDirectoryFor(handle, runOptions?.workingDirectory),
        ...maybeEnv(handle, runOptions?.env),
        ...runOptions?.abortSignal === undefined ? {} : { abortSignal: runOptions.abortSignal }
      }));
    },
    async spawn(command, runOptions) {
      return await withWriteSession(async ({ handle, session }) => trackSpawned(await session.spawn({
        command,
        workingDirectory: workingDirectoryFor(handle, runOptions?.workingDirectory),
        ...maybeEnv(handle, runOptions?.env),
        ...runOptions?.abortSignal === undefined ? {} : { abortSignal: runOptions.abortSignal }
      })));
    },
    async dispose() {
      stopRenewal();
      const resolved = pending === null ? cached : await pending;
      if (resolved !== null) {
        await disposeCachedSession(resolved, { waitForPendingLeases: true });
      }
      status = { status: "idle" };
    }
  };
}
function shouldRefreshStateSandboxHandle(handle, now, refreshWindowMs = 60000) {
  const expiresAtMs = Date.parse(handle.sandbox.expiresAt);
  if (!Number.isFinite(expiresAtMs)) {
    return true;
  }
  return expiresAtMs - now.getTime() <= refreshWindowMs;
}
function buildStateSandboxHandleRequest(options) {
  return {
    declarationName: options.declarationName,
    interface: options.interface,
    access: options.access,
    suggestedDefaults: {
      ...options.suggestedDefaults,
      engine: options.suggestedDefaults?.engine ?? "sandbox-daytona"
    }
  };
}
function buildStateSandboxHandleUrl(apiBaseUrl) {
  const url = new URL(String(apiBaseUrl));
  url.pathname = joinUrlPath(url.pathname, STATE_SANDBOX_HANDLE_PATH);
  url.search = "";
  url.hash = "";
  return url.toString();
}
function joinUrlPath(basePath, childPath) {
  const base = basePath.replace(/\/+$/, "");
  const child = childPath.replace(/^\/+/, "");
  return `${base}/${child}`;
}
function buildStateSandboxHandleHeaders(options) {
  const headers = createHeaders(options.headers);
  headers.set("content-type", "application/json");
  applyRuntimeCredentialHeaders(headers, options.agentToken);
  if (options.eveSessionKey !== undefined) {
    headers.set(ZO_EVE_SESSION_HEADER, options.eveSessionKey);
  }
  if (options.sessionCapability !== undefined) {
    headers.set(ZO_SESSION_CAPABILITY_HEADER, options.sessionCapability);
  }
  return headers;
}
function createHeaders(init) {
  const headers = new Headers;
  if (init === undefined) {
    return headers;
  }
  if (init instanceof Headers) {
    init.forEach((value, key) => headers.set(key, value));
    return headers;
  }
  if (Array.isArray(init)) {
    for (const [key, value] of init) {
      headers.set(key, value);
    }
    return headers;
  }
  for (const [key, value] of Object.entries(init)) {
    headers.set(key, value);
  }
  return headers;
}
function parseStateSandboxBrokerError(value) {
  if (!isRecord(value)) {
    return { message: "state sandbox broker request failed", code: null };
  }
  const routeError = readString(value, "error");
  if (routeError !== null) {
    return {
      message: readString(value, "message") ?? "state sandbox broker request failed",
      code: routeError
    };
  }
  const error = isRecord(value.error) ? value.error : value;
  const message = readString(error, "message") ?? "state sandbox broker request failed";
  const code = readString(error, "code") ?? readString(error, "error");
  return { message, code };
}
function parseStateSandboxSshAccess(value) {
  if (!isRecord(value)) {
    return null;
  }
  const sandboxId = readString(value, "sandboxId");
  const sshHost = readString(value, "sshHost");
  const sshUser = readString(value, "sshUser");
  const expiresAt = readString(value, "expiresAt");
  if (sandboxId === null || sshHost === null || sshUser === null || expiresAt === null || !Number.isFinite(Date.parse(expiresAt))) {
    return null;
  }
  return Object.freeze({ sandboxId, sshHost, sshUser, expiresAt });
}
function parseStateSandboxPartition(value) {
  if (value === "none" || value === "team" || value === "user" || value === "session") {
    return value;
  }
  return null;
}
function parseStateSandboxAccess(value) {
  if (value === "r" || value === "rw") {
    return value;
  }
  return null;
}
function parseStateSandboxInterface(value) {
  if (value === "exec" || value === "files") {
    return value;
  }
  return null;
}
function parseStateSandboxLifecycle(value) {
  if (value === "ready" || value === undefined || value === null) {
    return "ready";
  }
  if (value === "resuming") {
    return "resuming";
  }
  return null;
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readString(record, key) {
  const value = record[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/state-client.ts
var DEFAULT_API_URL2 = "http://api.zo.localhost:4000";
var SCRATCH_DECLARATION_NAME = "scratch";
function zoStateSandbox(declaration, options = {}) {
  if (declaration.interface !== "exec" && declaration.interface !== "files") {
    throw new Error(`zoStateSandbox: declaration "${declaration.name}" has interface "${declaration.interface}" — only "exec" and "files" declarations are sandbox-backed`);
  }
  const iface = declaration.interface;
  const readAmbientParent = options.ambientParent ?? ambientSessionParent;
  const readAmbientSessionId = options.ambientSessionId ?? ambientEveSessionId;
  const readAmbientCapability = options.ambientCapability ?? ambientSessionCapability;
  let latchedSessionKey = readAmbientParent()?.rootSessionId ?? readAmbientSessionId();
  const brokerSessionKey = () => {
    latchedSessionKey ??= readAmbientParent()?.rootSessionId ?? readAmbientSessionId();
    return latchedSessionKey;
  };
  let latchedCapability = readAmbientCapability();
  const brokerSessionCapability = () => {
    latchedCapability ??= readAmbientCapability();
    return latchedCapability;
  };
  const loadHandle = async () => {
    const sessionKey = brokerSessionKey();
    const sessionCapability = brokerSessionCapability();
    const agentToken = (options.agentToken ?? process.env[AGENT_TOKEN_ENV])?.trim() || undefined;
    return await requestStateSandboxHandle({
      fetch: options.fetch ?? fetch,
      apiBaseUrl: options.apiBaseUrl ?? process.env.ZO_API_URL ?? DEFAULT_API_URL2,
      declarationName: declaration.name,
      interface: iface,
      access: declaration.access,
      ...agentToken === undefined ? {} : { agentToken },
      ...sessionKey === null ? {} : { eveSessionKey: sessionKey },
      ...sessionCapability === undefined ? {} : { sessionCapability },
      suggestedDefaults: {
        engine: "sandbox-daytona",
        ...declaration.suggestedDefaults?.partition === undefined ? {} : { partition: declaration.suggestedDefaults.partition },
        ...declaration.suggestedDefaults?.lifecycle === undefined ? {} : { lifecycle: declaration.suggestedDefaults.lifecycle }
      }
    });
  };
  return createStateSandboxClient({
    loadHandle,
    createSession: options.createSession ?? ((handle) => sshStateSession(handle, loadHandle)),
    ...options.now === undefined ? {} : { now: options.now },
    ...options.refreshWindowMs === undefined ? {} : { refreshWindowMs: options.refreshWindowMs },
    ...options.ambientEnv === undefined ? {} : { ambientEnv: options.ambientEnv },
    passAmbientEnvToSessionPartition: declaration.name === SCRATCH_DECLARATION_NAME && options.ambientEnv !== undefined
  });
}
function sshStateSession(handle, remint) {
  const initialAccess = {
    sandboxId: handle.sandbox.sandboxId,
    sshHost: handle.sandbox.sshHost,
    sshUser: handle.sandbox.sshUser,
    expiresAt: handle.sandbox.expiresAt
  };
  let mintedInitial = false;
  const acquireAccess = async () => {
    if (!mintedInitial) {
      mintedInitial = true;
      return initialAccess;
    }
    if (remint === undefined)
      return initialAccess;
    const fresh = await remint();
    return {
      sandboxId: fresh.sandbox.sandboxId,
      sshHost: fresh.sandbox.sshHost,
      sshUser: fresh.sandbox.sshUser,
      expiresAt: fresh.sandbox.expiresAt
    };
  };
  const ssh = sshSandboxSession(handle.stateInstanceId, acquireAccess);
  const session = {
    async run(runOptions) {
      return await ssh.session.run(runOptions);
    },
    async spawn(spawnOptions) {
      const process2 = await ssh.session.spawn(spawnOptions);
      const exitCode = Promise.resolve(process2.wait()).then(({ exitCode: code }) => code);
      exitCode.catch(() => {});
      const spawned = {
        stdout: process2.stdout,
        stderr: process2.stderr,
        exitCode,
        kill: () => Promise.resolve(process2.kill())
      };
      return spawned;
    },
    async readBinaryFile(readOptions) {
      return await ssh.session.readBinaryFile(readOptions);
    },
    async writeBinaryFile(writeOptions) {
      await ssh.session.writeBinaryFile(writeOptions);
    },
    async removePath(removeOptions) {
      await ssh.session.removePath(removeOptions);
    },
    dispose() {
      ssh.dispose();
    }
  };
  return Promise.resolve(session);
}
// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/src/state-sql.ts
import { Session as TursoSession } from "@tursodatabase/serverless";
class StateSqlError extends Error {
  code;
  retryable;
  constructor(code, message, retryable = false) {
    super(message);
    this.name = "StateSqlError";
    this.code = code;
    this.retryable = retryable;
  }
}
async function requestStateSqlHandle(options) {
  const headers = new Headers({ "content-type": "application/json" });
  applyRuntimeCredentialHeaders(headers, options.agentToken);
  setTrimmedHeader(headers, "x-zo-eve-session", options.eveSessionKey);
  setTrimmedHeader(headers, "x-zo-session-capability", options.sessionCapability);
  const response = await fetchWithTimeout(options.fetch, new URL("state/handles", ensureTrailingSlash(options.apiBaseUrl)), {
    method: "POST",
    headers,
    body: JSON.stringify({
      declarationName: options.declarationName,
      interface: "sql",
      access: options.access,
      ...options.suggestedDefaults === undefined ? {} : { suggestedDefaults: options.suggestedDefaults }
    })
  }, options.requestTimeoutMs ?? 15000);
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    throw new StateSqlError(response.status === 401 ? "expired_handle" : "unavailable", readSafeErrorMessage(json) ?? "SQL handle request failed", response.status >= 500);
  }
  const parsed = parseStateSqlHandle(json);
  if (parsed === null) {
    throw new StateSqlError("unavailable", "SQL broker returned a malformed handle");
  }
  return parsed;
}
function parseStateSqlHandle(value) {
  if (!isRecord2(value))
    return null;
  const common = parseHandleBase(value);
  if (common === null)
    return null;
  if (value.engine === "turso-cloud") {
    if (typeof value.url !== "string" || !isAllowedTursoDatabaseUrl(value.url))
      return null;
    if (typeof value.authToken !== "string" || value.authToken.length === 0)
      return null;
    return Object.freeze({
      ...common,
      engine: "turso-cloud",
      url: value.url,
      authToken: value.authToken
    });
  }
  if (value.engine === "sandbox-daytona") {
    if (common.partition !== "none" || typeof value.capability !== "string" || value.capability.length === 0 || typeof value.endpoint !== "string" || !isHttpUrl(value.endpoint) || "sandbox" in value || "rootPath" in value || "sandboxResourceId" in value) {
      return null;
    }
    return Object.freeze({
      ...common,
      engine: "sandbox-daytona",
      partition: "none",
      capability: value.capability,
      endpoint: value.endpoint
    });
  }
  return null;
}
var MAX_STATEMENTS = 32;
var MAX_SQL_BYTES = 128 * 1024;
var MAX_PARAMETERS = 1000;
var STATE_SQL_MAX_REQUEST_BYTES = 256 * 1024;
var STATE_SQL_MAX_RESULT_ROWS = 1e4;
var STATE_SQL_MAX_RESULT_BYTES = 3 * 1024 * 1024;
var STATE_SQL_CLOUD_REQUEST_TIMEOUT_MS = 15000;
var STATE_SQL_LOCAL_REQUEST_TIMEOUT_MS = 75000;
function createStateSqlClient(options) {
  const now = options.now ?? (() => new Date);
  const refreshWindowMs = options.refreshWindowMs ?? 60000;
  const cloudRequestTimeoutMs = options.requestTimeoutMs ?? STATE_SQL_CLOUD_REQUEST_TIMEOUT_MS;
  const localRequestTimeoutMs = options.requestTimeoutMs ?? STATE_SQL_LOCAL_REQUEST_TIMEOUT_MS;
  const createCloudClient = options.createCloudClient ?? ((handle) => defaultCloudClient(handle, Math.min(cloudRequestTimeoutMs, 1e4)));
  let cachedHandle = null;
  let pendingHandle = null;
  let cloudGeneration = null;
  let disposed = false;
  const closeCloudGeneration = (generation) => {
    if (generation.closed || !generation.retired || generation.inFlight !== 0)
      return;
    generation.closed = true;
    generation.client.close();
  };
  const retireCloudGeneration = (generation) => {
    if (generation === null || generation.retired)
      return;
    generation.retired = true;
    if (cloudGeneration === generation)
      cloudGeneration = null;
    closeCloudGeneration(generation);
  };
  const acquireCloudGeneration = (handle) => {
    if (cloudGeneration === null || cloudGeneration.handleId !== handle.handleId) {
      retireCloudGeneration(cloudGeneration);
      cloudGeneration = {
        handleId: handle.handleId,
        client: createCloudClient(handle),
        inFlight: 0,
        retired: false,
        closed: false
      };
    }
    cloudGeneration.inFlight += 1;
    return cloudGeneration;
  };
  const releaseCloudGeneration = (generation) => {
    generation.inFlight -= 1;
    closeCloudGeneration(generation);
  };
  const invalidateHandle = (handle, generation) => {
    if (cachedHandle?.handleId === handle.handleId)
      cachedHandle = null;
    if (generation !== null)
      retireCloudGeneration(generation);
  };
  const loadHandle = async () => {
    if (disposed)
      throw new StateSqlError("unavailable", "SQL client is disposed");
    if (cachedHandle === null || shouldRefreshHandle(cachedHandle, now(), refreshWindowMs)) {
      pendingHandle ??= options.loadHandle().then((handle) => {
        if (disposed)
          throw new StateSqlError("unavailable", "SQL client is disposed");
        if (cachedHandle?.handleId !== handle.handleId) {
          retireCloudGeneration(cloudGeneration);
        }
        cachedHandle = handle;
        return handle;
      }).finally(() => {
        pendingHandle = null;
      });
      return await pendingHandle;
    }
    return cachedHandle;
  };
  const executeMany = async (statements, atomic) => {
    const encodedStatements = validateStatements(statements);
    const handle = await loadHandle();
    if (handle.engine === "sandbox-daytona") {
      try {
        return await executeLocal(handle, encodedStatements, atomic, options.fetch, options.localRequestAuth?.(), localRequestTimeoutMs);
      } catch (error) {
        if (error instanceof StateSqlError && error.code === "expired_handle") {
          invalidateHandle(handle, null);
        }
        throw error;
      }
    }
    validateEncodedRequest(encodedStatements, atomic);
    const generation = acquireCloudGeneration(handle);
    try {
      const budget = { rows: 0, bytes: 0 };
      if (!atomic) {
        const statement = statements[0];
        if (statement === undefined) {
          throw new StateSqlError("invalid_sql", "SQL execute requires one statement");
        }
        const result = await generation.client.execute(toCloudStatement(statement));
        return [normalizeCloudResult(result, statement.sql, budget)];
      }
      const results = await generation.client.batch(statements.map(toCloudStatement), { mode: handle.access === "r" ? "read" : "write", raw: true });
      if (results.length !== statements.length) {
        throw new StateSqlError("unavailable", "Turso Cloud returned an unexpected result");
      }
      return results.map((result, index) => {
        const statement = statements[index];
        if (statement === undefined) {
          throw new StateSqlError("unavailable", "Turso Cloud returned an unexpected result");
        }
        return normalizeCloudResult(result, statement.sql, budget);
      });
    } catch (error) {
      const mapped = mapCloudError(error, handle.access === "r");
      if (mapped.code === "expired_handle")
        invalidateHandle(handle, generation);
      else if (atomic && (mapped.code === "timeout" || mapped.code === "unavailable")) {
        retireCloudGeneration(generation);
      }
      throw mapped;
    } finally {
      releaseCloudGeneration(generation);
    }
  };
  return {
    async execute(statement) {
      const results = await executeMany([statement], false);
      const result = results[0];
      if (result === undefined) {
        throw new StateSqlError("unavailable", "SQL provider returned no result");
      }
      return result;
    },
    async batch(statements) {
      return await executeMany(statements, true);
    },
    dispose() {
      disposed = true;
      retireCloudGeneration(cloudGeneration);
      cachedHandle = null;
    }
  };
}
function encodeStateSqlValue(value) {
  if (value === null || typeof value === "string")
    return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value))
      throw new TypeError("SQL numbers must be finite");
    if (Number.isInteger(value) && !Number.isSafeInteger(value)) {
      throw new TypeError("unsafe SQL integers must be passed as bigint");
    }
    return value;
  }
  if (typeof value === "bigint")
    return { type: "integer", value: value.toString() };
  return { type: "blob", base64: bytesToBase64(value) };
}
function decodeStateSqlValue(value) {
  if (value === null || typeof value === "string")
    return value;
  if (typeof value === "number" && Number.isFinite(value))
    return value;
  if (!isRecord2(value))
    throw new StateSqlError("unavailable", "SQL value is malformed");
  if (value.type === "null" && hasExactKeys(value, ["type"]))
    return null;
  if (value.type === "text" && hasExactKeys(value, ["type", "value"]) && typeof value.value === "string") {
    return value.value;
  }
  if (value.type === "float" && hasExactKeys(value, ["type", "value"]) && typeof value.value === "number" && Number.isFinite(value.value)) {
    return value.value;
  }
  if (value.type === "integer" && hasExactKeys(value, ["type", "value"]) && typeof value.value === "string" && /^-?(0|[1-9][0-9]*)$/.test(value.value)) {
    return BigInt(value.value);
  }
  if (value.type === "blob" && hasExactKeys(value, ["type", "base64"]) && typeof value.base64 === "string") {
    const bytes = base64ToBytes(value.base64);
    if (bytesToBase64(bytes) === value.base64)
      return bytes;
  }
  throw new StateSqlError("unavailable", "SQL tagged value is malformed");
}
function parseHandleBase(value) {
  if (value.interface !== "sql" || value.partition !== "none" && value.partition !== "user")
    return null;
  if (value.access !== "r" && value.access !== "rw")
    return null;
  const strings = [
    value.handleId,
    value.declarationName,
    value.storeId,
    value.stateInstanceId,
    value.expiresAt
  ];
  if (strings.some((item) => typeof item !== "string" || item.length === 0))
    return null;
  if (!Number.isFinite(Date.parse(String(value.expiresAt))))
    return null;
  return {
    handleId: String(value.handleId),
    declarationName: String(value.declarationName),
    interface: "sql",
    access: value.access,
    storeId: String(value.storeId),
    stateInstanceId: String(value.stateInstanceId),
    partition: value.partition,
    expiresAt: String(value.expiresAt)
  };
}
function validateStatements(statements) {
  if (statements.length === 0 || statements.length > MAX_STATEMENTS) {
    throw new StateSqlError("invalid_sql", `SQL batches require 1-${MAX_STATEMENTS} statements`);
  }
  const encodedStatements = [];
  for (const statement of statements) {
    if (statement.sql.length === 0 || new TextEncoder().encode(statement.sql).length > MAX_SQL_BYTES) {
      throw new StateSqlError("invalid_sql", "SQL statement is empty or exceeds the byte limit");
    }
    const confinedStatement = parseConfinedStatement(statement.sql);
    if (isTransactionControlStatement(confinedStatement)) {
      throw new StateSqlError("invalid_sql", "Transaction-control SQL is unavailable");
    }
    const count = Array.isArray(statement.parameters) ? statement.parameters.length : Object.keys(statement.parameters ?? {}).length;
    if (count > MAX_PARAMETERS) {
      throw new StateSqlError("invalid_sql", "SQL statement has too many parameters");
    }
    encodedStatements.push({
      sql: statement.sql,
      parameters: encodeParameters(statement.parameters)
    });
  }
  return encodedStatements;
}
function parseConfinedStatement(sql) {
  const statements = splitSqlStatements(sql);
  if (statements.length !== 1) {
    throw new StateSqlError("invalid_sql", "Exactly one SQL statement is required");
  }
  const statement = statements[0];
  if (statement === undefined || !statement.some((token) => token.kind === "word")) {
    throw new StateSqlError("invalid_sql", "SQL statement is empty or unsupported");
  }
  return statement;
}
function isTransactionControlStatement(tokens) {
  const keyword = tokens.find((token) => token.kind === "word")?.value;
  return keyword !== undefined && [
    "BEGIN",
    "COMMIT",
    "END",
    "ROLLBACK",
    "SAVEPOINT",
    "RELEASE"
  ].includes(keyword);
}
function scanSqlConfinementTokens(sql) {
  const tokens = [];
  let index = 0;
  while (index < sql.length) {
    const character = sql[index];
    const next = sql[index + 1];
    if (character === "-" && next === "-") {
      index += 2;
      while (index < sql.length && sql[index] !== `
`)
        index += 1;
      continue;
    }
    if (character === "/" && next === "*") {
      index += 2;
      while (index < sql.length && !(sql[index] === "*" && sql[index + 1] === "/")) {
        index += 1;
      }
      index = Math.min(sql.length, index + 2);
      continue;
    }
    if (character === "'" || character === '"' || character === "`" || character === "[") {
      const closing = character === "[" ? "]" : character;
      index += 1;
      while (index < sql.length) {
        if (sql[index] !== closing) {
          index += 1;
          continue;
        }
        if (sql[index + 1] === closing) {
          index += 2;
          continue;
        }
        index += 1;
        break;
      }
      continue;
    }
    if (character === "(") {
      tokens.push({ kind: "leftParen", value: character });
      index += 1;
      continue;
    }
    if (character === ")") {
      tokens.push({ kind: "rightParen", value: character });
      index += 1;
      continue;
    }
    if (character === ";") {
      tokens.push({ kind: "semicolon", value: character });
      index += 1;
      continue;
    }
    if (character !== undefined && /[a-zA-Z_]/.test(character)) {
      const start = index;
      index += 1;
      while (index < sql.length && /[a-zA-Z0-9_]/.test(sql[index] ?? ""))
        index += 1;
      tokens.push({ kind: "word", value: sql.slice(start, index).toUpperCase() });
      continue;
    }
    index += 1;
  }
  return tokens;
}
function splitSqlStatements(sql) {
  const tokens = scanSqlConfinementTokens(sql);
  const statements = [];
  let current = [];
  let isTrigger = false;
  let triggerPrefix = [];
  let triggerPrefixRejected = false;
  let triggerBodyStarted = false;
  let triggerBodyEnded = false;
  let triggerBodyAtStatementBoundary = false;
  const finishStatement = () => {
    if (current.some((token) => token.kind === "word"))
      statements.push(current);
    current = [];
    isTrigger = false;
    triggerPrefix = [];
    triggerPrefixRejected = false;
    triggerBodyStarted = false;
    triggerBodyEnded = false;
    triggerBodyAtStatementBoundary = false;
  };
  for (const [index, token] of tokens.entries()) {
    current.push(token);
    if (token.kind === "word") {
      if (!isTrigger && !triggerPrefixRejected) {
        triggerPrefix.push(token.value);
        const prefixState = classifyCreateTriggerPrefix(triggerPrefix);
        isTrigger = prefixState === "matched";
        triggerPrefixRejected = prefixState === "rejected";
      }
      if (isTrigger && !triggerBodyStarted && token.value === "BEGIN") {
        triggerBodyStarted = true;
        triggerBodyAtStatementBoundary = true;
      } else if (triggerBodyStarted && triggerBodyAtStatementBoundary && token.value === "END") {
        const nextToken = tokens[index + 1];
        if (nextToken === undefined || nextToken.kind === "semicolon")
          triggerBodyEnded = true;
      } else if (triggerBodyStarted) {
        triggerBodyAtStatementBoundary = false;
      }
      continue;
    }
    if (token.kind !== "semicolon") {
      if (triggerBodyStarted)
        triggerBodyAtStatementBoundary = false;
      continue;
    }
    if (isTrigger && triggerBodyStarted && !triggerBodyEnded) {
      triggerBodyAtStatementBoundary = true;
      continue;
    }
    finishStatement();
  }
  finishStatement();
  return statements;
}
function classifyCreateTriggerPrefix(words) {
  let index = 0;
  if (words[index] === "EXPLAIN") {
    index += 1;
    if (words[index] === "QUERY") {
      if (words[index + 1] === undefined)
        return "pending";
      if (words[index + 1] !== "PLAN")
        return "rejected";
      index += 2;
    }
  }
  if (words[index] === undefined)
    return "pending";
  if (words[index] !== "CREATE")
    return "rejected";
  index += 1;
  if (words[index] === undefined)
    return "pending";
  if (words[index] === "TEMP" || words[index] === "TEMPORARY")
    index += 1;
  if (words[index] === undefined)
    return "pending";
  return words[index] === "TRIGGER" ? "matched" : "rejected";
}
function encodeParameters(parameters) {
  if (parameters === undefined)
    return [];
  if (Array.isArray(parameters))
    return parameters.map(encodeStateSqlValue);
  return Object.fromEntries(Object.entries(parameters).map(([key, value]) => [key, encodeStateSqlValue(value)]));
}
function validateEncodedRequest(statements, atomic) {
  validateEncodedRequestBytes(JSON.stringify({ atomic, statements }));
}
function validateEncodedRequestBytes(body) {
  if (new TextEncoder().encode(body).byteLength > STATE_SQL_MAX_REQUEST_BYTES) {
    throw new StateSqlError("result_too_large", "SQL request exceeded the size limit");
  }
}
async function executeLocal(handle, statements, atomic, fetcher, auth, requestTimeoutMs) {
  const headers = new Headers({ "content-type": "application/json" });
  applyRuntimeCredentialHeaders(headers, auth?.agentToken);
  setTrimmedHeader(headers, "x-zo-eve-session", auth?.eveSessionKey);
  setTrimmedHeader(headers, "x-zo-session-capability", auth?.sessionCapability);
  const body = JSON.stringify({
    capability: handle.capability,
    atomic,
    statements
  });
  validateEncodedRequestBytes(body);
  const response = await fetchWithTimeout(fetcher, handle.endpoint, {
    method: "POST",
    headers,
    body
  }, requestTimeoutMs);
  const json = await response.json().catch(() => null);
  if (!response.ok || isRecord2(json) && json.ok === false) {
    throw parseLocalError(json, response.status);
  }
  const parsed = parseLocalResults(json);
  if (parsed === null) {
    throw new StateSqlError("unavailable", "Local SQL broker returned a malformed result");
  }
  return parsed;
}
function setTrimmedHeader(headers, name, value) {
  const normalized = value?.trim();
  if (normalized !== undefined && normalized.length > 0)
    headers.set(name, normalized);
}
function parseLocalResults(value) {
  if (!isRecord2(value) || value.ok !== true || value.operation !== "execute" || !Array.isArray(value.results)) {
    return null;
  }
  const results = [];
  try {
    for (const item of value.results) {
      if (!isRecord2(item) || !Array.isArray(item.columns) || !Array.isArray(item.rows))
        return null;
      const columns = item.columns.map((column) => {
        if (!isRecord2(column) || typeof column.name !== "string") {
          throw new StateSqlError("unavailable", "SQL column is malformed");
        }
        if (column.declaredType !== null && typeof column.declaredType !== "string") {
          throw new StateSqlError("unavailable", "SQL column type is malformed");
        }
        return { name: column.name, declaredType: column.declaredType };
      });
      const rows = item.rows.map((row) => {
        if (!Array.isArray(row) || row.length !== columns.length) {
          throw new StateSqlError("unavailable", "SQL row is malformed");
        }
        return row.map(decodeStateSqlValue);
      });
      if (typeof item.rowsAffected !== "number" || !Number.isSafeInteger(item.rowsAffected))
        return null;
      if (item.lastInsertRowid !== null && typeof item.lastInsertRowid !== "string")
        return null;
      results.push({
        columns,
        rows,
        rowsAffected: item.rowsAffected,
        lastInsertRowid: item.lastInsertRowid === null ? null : BigInt(item.lastInsertRowid)
      });
    }
    return results;
  } catch {
    return null;
  }
}
function parseLocalError(value, status) {
  if (status === 401) {
    return new StateSqlError("expired_handle", safeMessageForCode("expired_handle"));
  }
  if (isRecord2(value) && value.ok === false && isRecord2(value.error)) {
    const code = typeof value.error.code === "string" ? value.error.code : "";
    const retryable = value.error.retryable === true;
    return new StateSqlError(mapRunnerCode(code), safeMessageForCode(mapRunnerCode(code)), retryable);
  }
  return new StateSqlError(status === 401 ? "expired_handle" : "unavailable", status === 401 ? "SQL handle expired" : "Local SQL provider is unavailable", false);
}
function mapRunnerCode(code) {
  if (code === "constraint")
    return "constraint";
  if (code === "read_only")
    return "read_only";
  if (code === "busy" || code === "queue_timeout" || code === "fence_mismatch")
    return "contention";
  if (code === "query_timeout")
    return "timeout";
  if (code === "result_too_large" || code === "request_too_large")
    return "result_too_large";
  if (code === "syntax" || code === "unsupported_sql" || code === "invalid_request")
    return "invalid_sql";
  return "unavailable";
}
function safeMessageForCode(code) {
  switch (code) {
    case "invalid_sql":
      return "SQL statement is invalid or unsupported";
    case "constraint":
      return "SQL constraint failed";
    case "read_only":
      return "SQL handle is read-only";
    case "contention":
      return "Database is busy";
    case "timeout":
      return "SQL query timed out";
    case "result_too_large":
      return "SQL result exceeded the size limit";
    case "expired_handle":
      return "SQL handle expired";
    case "unavailable":
      return "SQL provider is unavailable";
  }
}
function toCloudStatement(statement) {
  if (statement.parameters === undefined)
    return { sql: statement.sql };
  if (Array.isArray(statement.parameters))
    return { sql: statement.sql, args: [...statement.parameters] };
  return { sql: statement.sql, args: { ...statement.parameters } };
}
function normalizeCloudResult(result, sql, budget) {
  const columns = result.columns.map((name, index) => ({
    name,
    declaredType: result.columnTypes[index] ?? null
  }));
  const rows = result.rows.map((row) => {
    if (row.length !== columns.length) {
      throw new StateSqlError("unavailable", "Turso Cloud returned a malformed row");
    }
    const normalized = Array.isArray(row) && row.every(isNormalizedCloudValue) ? row : Array.from(row, normalizeCloudValue);
    consumeCloudResultRowBudget(normalized, budget);
    return normalized;
  });
  return {
    columns,
    rows,
    rowsAffected: result.rowsAffected,
    lastInsertRowid: result.rowsAffected > 0 && isInsertOrReplaceStatement(sql) ? result.lastInsertRowid ?? null : null
  };
}
function isInsertOrReplaceStatement(sql) {
  const topLevelWords = [];
  let depth = 0;
  for (const token of scanSqlConfinementTokens(sql)) {
    if (token.kind === "leftParen") {
      depth += 1;
      continue;
    }
    if (token.kind === "rightParen") {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth === 0 && token.kind === "word")
      topLevelWords.push(token.value);
  }
  if (topLevelWords[0] === "INSERT" || topLevelWords[0] === "REPLACE")
    return true;
  if (topLevelWords[0] !== "WITH")
    return false;
  const withWords = topLevelWords.slice(1);
  const operation = withWords.find((word, index) => ["DELETE", "INSERT", "REPLACE", "SELECT", "UPDATE"].includes(word) && withWords[index + 1] !== "AS");
  return operation === "INSERT" || operation === "REPLACE";
}
function consumeCloudResultRowBudget(row, budget) {
  budget.rows += 1;
  if (budget.rows > STATE_SQL_MAX_RESULT_ROWS) {
    throw new StateSqlError("result_too_large", safeMessageForCode("result_too_large"));
  }
  let rowBytes = 2;
  for (let index = 0;index < row.length; index += 1) {
    const value = row[index];
    if (value === undefined) {
      throw new StateSqlError("unavailable", "Turso Cloud returned a malformed row");
    }
    rowBytes += encodedCloudResultValueBytes(value) + (index === 0 ? 0 : 1);
  }
  budget.bytes += rowBytes;
  if (budget.bytes > STATE_SQL_MAX_RESULT_BYTES) {
    throw new StateSqlError("result_too_large", safeMessageForCode("result_too_large"));
  }
}
function isNormalizedCloudValue(value) {
  return value === null || typeof value === "string" || typeof value === "bigint" || typeof value === "number" && Number.isFinite(value) || value instanceof Uint8Array;
}
function encodedCloudResultValueBytes(value) {
  let encoded;
  if (value === null)
    encoded = { type: "null" };
  else if (typeof value === "string")
    encoded = { type: "text", value };
  else if (typeof value === "bigint")
    encoded = { type: "integer", value: value.toString() };
  else if (typeof value === "number")
    encoded = { type: "float", value };
  else
    encoded = { type: "blob", base64: bytesToBase64(value) };
  return new TextEncoder().encode(JSON.stringify(encoded)).byteLength;
}
function normalizeCloudValue(value) {
  if (value === null || typeof value === "string" || typeof value === "bigint")
    return value;
  if (typeof value === "number" && Number.isFinite(value))
    return value;
  if (value instanceof Uint8Array)
    return value;
  if (value instanceof ArrayBuffer)
    return new Uint8Array(value);
  throw new StateSqlError("unavailable", "Turso Cloud returned an unsupported value");
}
function mapCloudError(error, retrySafe) {
  if (error instanceof StateSqlError) {
    const transient = error.code === "contention" || error.code === "timeout" || error.code === "unavailable";
    return new StateSqlError(error.code, error.message, retrySafe && (error.retryable || transient));
  }
  const record = isRecord2(error) ? error : {};
  const code = typeof record.code === "string" ? record.code.toUpperCase() : "";
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (code.includes("CONSTRAINT") || message.includes("constraint")) {
    return new StateSqlError("constraint", safeMessageForCode("constraint"));
  }
  if (code.includes("READONLY") || message.includes("read-only") || message.includes("readonly")) {
    return new StateSqlError("read_only", safeMessageForCode("read_only"));
  }
  if (code.includes("BUSY") || message.includes("busy") || message.includes("locked")) {
    return new StateSqlError("contention", safeMessageForCode("contention"), retrySafe);
  }
  if (message.includes("timeout") || message.includes("timed out")) {
    return new StateSqlError("timeout", safeMessageForCode("timeout"), retrySafe);
  }
  if (code.includes("PARSE") || code.includes("SYNTAX") || message.includes("syntax")) {
    return new StateSqlError("invalid_sql", safeMessageForCode("invalid_sql"));
  }
  if (isCloudAuthenticationError(code, message)) {
    return new StateSqlError("expired_handle", safeMessageForCode("expired_handle"));
  }
  return new StateSqlError("unavailable", safeMessageForCode("unavailable"), retrySafe);
}
function isCloudAuthenticationError(code, message) {
  const providerAuthCode = code === "AUTH_FAILED" || code === "UNAUTHORIZED" || code === "UNAUTHENTICATED" || code === "TOKEN_EXPIRED" || code === "JWT_EXPIRED" || code.startsWith("AUTH_");
  if (providerAuthCode)
    return true;
  return /\b(?:unauthorized|unauthenticated)\b/.test(message) || /\b(?:authentication|authorization)\s+(?:failed|expired|required)\b/.test(message) || /\b(?:token|jwt)\s+(?:is\s+|has\s+)?expired\b/.test(message) || /\bexpired\s+(?:authentication\s+|authorization\s+|database\s+)?(?:token|jwt)\b/.test(message) || /\binvalid\s+(?:authentication\s+|authorization\s+|database\s+)?(?:token|jwt)\b/.test(message);
}
function defaultCloudClient(handle, operationTimeoutMs) {
  const session = createCloudSession(handle);
  let operationTail = Promise.resolve();
  const runExclusive = async (operation) => {
    const previous = operationTail;
    let release;
    operationTail = new Promise((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release?.();
    }
  };
  return {
    async execute(statement) {
      return await runExclusive(async () => {
        const budget = { rows: 0, bytes: 0 };
        const result = await executeCloudStatement(session, statement, operationTimeoutMs, budget);
        return parseCloudDriverResult(result);
      });
    },
    async batch(statements, options) {
      const deadline = Date.now() + operationTimeoutMs;
      return await runExclusive(async () => {
        const budget = { rows: 0, bytes: 0 };
        const queryOptions = () => ({ queryTimeout: remainingDeadlineMs(deadline) });
        await session.sequence(options.mode === "read" ? "BEGIN DEFERRED" : "BEGIN IMMEDIATE", queryOptions());
        try {
          const results = [];
          for (const statement of statements) {
            results.push(parseCloudDriverResult(await executeCloudStatement(session, statement, remainingDeadlineMs(deadline), budget)));
          }
          await session.sequence("COMMIT", queryOptions());
          return results;
        } catch (error) {
          const remaining = deadline - Date.now();
          if (remaining <= 0) {
            if (isCloudTimeoutFailure(error))
              throw error;
            throw new StateSqlError("unavailable", safeMessageForCode("unavailable"));
          }
          try {
            await session.sequence("ROLLBACK", { queryTimeout: remaining });
          } catch {
            throw new StateSqlError("unavailable", safeMessageForCode("unavailable"));
          }
          throw error;
        }
      });
    },
    close() {
      session.close().catch(() => {
        return;
      });
    }
  };
}
function createCloudSession(handle) {
  return new TursoSession({
    url: handle.url,
    authToken: handle.authToken,
    defaultQueryTimeout: 1e4
  });
}
async function executeCloudStatement(session, statement, timeoutMs, budget) {
  const { entries } = await session.executeRaw(statement.sql, statement.args ?? [], { queryTimeout: timeoutMs });
  return await processCloudCursorEntries(entries, budget);
}
async function processCloudCursorEntries(entries, budget) {
  let columns = [];
  let columnTypes = [];
  const rows = [];
  let rowsAffected = 0;
  let lastInsertRowid;
  for await (const entry of entries) {
    if (entry.type === "step_begin" && entry.cols !== undefined) {
      columns = entry.cols.map((column) => column.name);
      columnTypes = entry.cols.map((column) => column.decltype || "");
    } else if (entry.type === "row" && entry.row !== undefined) {
      const row = entry.row.map(decodeRawCloudValue);
      consumeCloudResultRowBudget(row, budget);
      rows.push(row);
    } else if (entry.type === "step_end") {
      if (entry.affected_row_count !== undefined)
        rowsAffected = entry.affected_row_count;
      if (entry.last_insert_rowid !== undefined) {
        lastInsertRowid = parseRawCloudRowid(entry.last_insert_rowid);
      }
    } else if (entry.type === "step_error" || entry.type === "error") {
      const error = new Error(entry.error?.message ?? "SQL execution failed");
      Object.assign(error, { code: entry.error?.code });
      throw error;
    }
  }
  return { columns, columnTypes, rows, rowsAffected, lastInsertRowid };
}
function decodeRawCloudValue(value) {
  if (!isRecord2(value) || typeof value.type !== "string") {
    throw new StateSqlError("unavailable", "Turso Cloud returned a malformed value");
  }
  if (value.type === "null")
    return null;
  if (value.type === "text" && typeof value.value === "string")
    return value.value;
  if (value.type === "float" && typeof value.value === "number" && Number.isFinite(value.value)) {
    return value.value;
  }
  if (value.type === "integer") {
    if (typeof value.value === "string" && /^-?(0|[1-9][0-9]*)$/.test(value.value)) {
      return BigInt(value.value);
    }
    if (typeof value.value === "number" && Number.isSafeInteger(value.value)) {
      return BigInt(value.value);
    }
  }
  if (value.type === "blob" && typeof value.base64 === "string") {
    const padded = value.base64.padEnd(Math.ceil(value.base64.length / 4) * 4, "=");
    const bytes = base64ToBytes(padded);
    if (bytesToBase64(bytes).replace(/=+$/, "") === value.base64.replace(/=+$/, ""))
      return bytes;
  }
  throw new StateSqlError("unavailable", "Turso Cloud returned a malformed value");
}
function parseRawCloudRowid(value) {
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new StateSqlError("unavailable", "Turso Cloud returned an unsafe numeric row id");
    }
    return BigInt(value);
  }
  if (!/^-?(0|[1-9][0-9]*)$/.test(value)) {
    throw new StateSqlError("unavailable", "Turso Cloud returned a malformed row id");
  }
  return BigInt(value);
}
function remainingDeadlineMs(deadline) {
  const remaining = deadline - Date.now();
  if (remaining <= 0) {
    throw new StateSqlError("timeout", safeMessageForCode("timeout"));
  }
  return remaining;
}
function isCloudTimeoutFailure(error) {
  if (error instanceof StateSqlError)
    return error.code === "timeout";
  if (!(error instanceof Error))
    return false;
  const message = error.message.toLowerCase();
  return error.name === "TimeoutError" || message.includes("timeout") || message.includes("timed out");
}
function parseCloudDriverResult(value) {
  const lastInsertRowid = isRecord2(value) ? parseCloudLastInsertRowid(value.lastInsertRowid) : null;
  if (!isRecord2(value) || !Array.isArray(value.columns) || !value.columns.every((column) => typeof column === "string") || !Array.isArray(value.columnTypes) || !value.columnTypes.every((columnType) => typeof columnType === "string") || !Array.isArray(value.rows) || !value.rows.every((row) => Array.isArray(row)) || typeof value.rowsAffected !== "number" || !Number.isSafeInteger(value.rowsAffected) || lastInsertRowid === null) {
    throw new StateSqlError("unavailable", "Turso Cloud returned a malformed result");
  }
  return {
    columns: value.columns,
    columnTypes: value.columnTypes,
    rows: value.rows,
    rowsAffected: value.rowsAffected,
    ...lastInsertRowid === undefined ? {} : { lastInsertRowid }
  };
}
function parseCloudLastInsertRowid(value) {
  if (value === undefined)
    return;
  if (typeof value === "bigint")
    return value;
  if (typeof value === "number" && Number.isSafeInteger(value))
    return BigInt(value);
  return null;
}
function shouldRefreshHandle(handle, now, windowMs) {
  return Date.parse(handle.expiresAt) - now.getTime() <= windowMs;
}
async function fetchWithTimeout(fetcher, input, init, timeoutMs) {
  try {
    return await fetcher(input, {
      ...init,
      signal: init.signal === undefined || init.signal === null ? AbortSignal.timeout(timeoutMs) : AbortSignal.any([init.signal, AbortSignal.timeout(timeoutMs)])
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw new StateSqlError("timeout", safeMessageForCode("timeout"));
    }
    throw error;
  }
}
function isAbortError(error) {
  return error instanceof DOMException && (error.name === "AbortError" || error.name === "TimeoutError");
}
function ensureTrailingSlash(value) {
  const url = new URL(value);
  if (!url.pathname.endsWith("/"))
    url.pathname += "/";
  return url;
}
function isAllowedTursoDatabaseUrl(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && url.port === "" && url.username === "" && url.password === "" && url.pathname === "/" && url.search === "" && url.hash === "" && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9-]+)*\.turso\.io$/.test(url.hostname);
  } catch {
    return false;
  }
}
function isHttpUrl(raw) {
  try {
    const url = new URL(raw);
    return (url.protocol === "https:" || url.protocol === "http:") && url.username === "" && url.password === "";
  } catch {
    return false;
  }
}
function readSafeErrorMessage(value) {
  if (!isRecord2(value) || typeof value.message !== "string")
    return null;
  return value.message.slice(0, 500);
}
function bytesToBase64(bytes) {
  let binary = "";
  for (const byte of bytes)
    binary += String.fromCharCode(byte);
  return btoa(binary);
}
function base64ToBytes(value) {
  try {
    const binary = atob(value);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    return new Uint8Array;
  }
}
function isRecord2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function hasExactKeys(value, expected) {
  const actual = Object.keys(value);
  return actual.length === expected.length && expected.every((key) => Object.hasOwn(value, key));
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/agent-sandbox/sql-client.ts
var DEFAULT_API_URL3 = "http://api.zo.localhost:4000";
function zoStateSql(declaration, options = {}) {
  if (declaration.interface !== "sql") {
    throw new Error(`zoStateSql: declaration "${declaration.name}" has interface "${declaration.interface}" — only "sql" declarations are supported`);
  }
  const engine = sqlEngine(declaration.suggestedDefaults?.engine);
  const partition = declaration.suggestedDefaults?.partition ?? "none";
  if (partition !== "none" && partition !== "user") {
    throw new Error(`zoStateSql: SQL declarations do not support partition "${partition}"`);
  }
  if (engine === "sandbox-daytona" && partition !== "none") {
    throw new Error(`zoStateSql: Daytona SQL currently requires partition "none"`);
  }
  const fetcher = options.fetch ?? fetch;
  const readAmbientParent = options.ambientParent ?? ambientSessionParent;
  const readAmbientSessionId = options.ambientSessionId ?? ambientEveSessionId;
  const readAmbientCapability = options.ambientCapability ?? ambientSessionCapability;
  let latchedSessionKey = readAmbientParent()?.rootSessionId ?? readAmbientSessionId();
  const brokerSessionKey = () => {
    latchedSessionKey ??= readAmbientParent()?.rootSessionId ?? readAmbientSessionId();
    return latchedSessionKey;
  };
  let latchedCapability = readAmbientCapability();
  const brokerSessionCapability = () => {
    latchedCapability ??= readAmbientCapability();
    return latchedCapability;
  };
  const agentToken = (options.agentToken ?? process.env[AGENT_TOKEN_ENV])?.trim() || undefined;
  let currentRequestAuth = {};
  const resolveRequestAuth = () => {
    const sessionKey = brokerSessionKey();
    const sessionCapability = brokerSessionCapability();
    return {
      ...agentToken === undefined ? {} : { agentToken },
      ...sessionKey === null ? {} : { eveSessionKey: sessionKey },
      ...sessionCapability === undefined ? {} : { sessionCapability }
    };
  };
  const loadHandle = async () => {
    currentRequestAuth = resolveRequestAuth();
    return await requestStateSqlHandle({
      fetch: fetcher,
      apiBaseUrl: options.apiBaseUrl ?? process.env.ZO_API_URL ?? DEFAULT_API_URL3,
      declarationName: declaration.name,
      access: declaration.access,
      ...currentRequestAuth,
      suggestedDefaults: { engine, partition }
    });
  };
  return createStateSqlClient({
    loadHandle,
    fetch: fetcher,
    localRequestAuth: () => currentRequestAuth,
    ...options.createCloudClient === undefined ? {} : { createCloudClient: options.createCloudClient },
    ...options.now === undefined ? {} : { now: options.now },
    ...options.refreshWindowMs === undefined ? {} : { refreshWindowMs: options.refreshWindowMs }
  });
}
function sqlEngine(value) {
  if (value === undefined)
    return "turso-cloud";
  if (value === "turso-cloud" || value === "sandbox-daytona")
    return value;
  throw new Error(`zoStateSql: unsupported SQL engine "${value}"`);
}
export {
  zoStateSql,
  zoStateSandbox,
  zoSandbox,
  zoBackend,
  sshSandboxSession,
  requestScratchSandboxAccess,
  SandboxConsentRequiredError,
  SandboxBrokerError
};
