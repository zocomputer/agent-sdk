// ../../../../../tmp/agent-sdk-mirror-l0eyGI/repo/src/state-sql.ts
import { Session as TursoSession } from "@tursodatabase/serverless";

// ../../../../../tmp/agent-sdk-mirror-l0eyGI/repo/src/runtime-credential.ts
var VERCEL_OIDC_HEADER = "x-zo-vercel-oidc";
var VERCEL_DEPLOYMENT_HINT_HEADER = "x-zo-vercel-deployment-id";
var LOCAL_AGENT_HEADER = "x-zo-local-agent";
var AGENT_TOKEN_HEADER = "x-zo-agent-token";
var ALL_CREDENTIAL_HEADERS = [
  VERCEL_OIDC_HEADER,
  VERCEL_DEPLOYMENT_HINT_HEADER,
  LOCAL_AGENT_HEADER,
  AGENT_TOKEN_HEADER
];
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
function oidcTokenFromHeaders(headers) {
  const token = headers["x-vercel-oidc-token"];
  if (typeof token !== "string")
    return;
  const trimmed = token.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
function trimmedEnv(name) {
  const v = process.env[name];
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : undefined;
}
function oidcHeaders(token) {
  const hint = trimmedEnv("VERCEL_DEPLOYMENT_ID");
  return {
    [VERCEL_OIDC_HEADER]: token,
    ...hint ? { [VERCEL_DEPLOYMENT_HINT_HEADER]: hint } : {}
  };
}
function runtimeCredentialHeaders() {
  if (trimmedEnv("ZO_RUNTIME_OIDC") !== undefined) {
    const contextHeaders = invocationContextHeaders();
    if (contextHeaders) {
      const invocation = oidcTokenFromHeaders(contextHeaders);
      if (invocation)
        return oidcHeaders(invocation);
    } else {
      const sandbox = trimmedEnv("VERCEL_OIDC_TOKEN");
      if (sandbox)
        return oidcHeaders(sandbox);
    }
  }
  const legacy = trimmedEnv("ZO_AGENT_TOKEN");
  if (legacy)
    return { [AGENT_TOKEN_HEADER]: legacy };
  const local = trimmedEnv("ZO_LOCAL_AGENT_ID");
  if (local)
    return { [LOCAL_AGENT_HEADER]: local };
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
    headers.set(AGENT_TOKEN_HEADER, legacy);
}

// ../../../../../tmp/agent-sdk-mirror-l0eyGI/repo/src/state-sql.ts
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
  if (!isRecord(value))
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
  if (!isRecord(value))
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
  if (!response.ok || isRecord(json) && json.ok === false) {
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
  if (!isRecord(value) || value.ok !== true || value.operation !== "execute" || !Array.isArray(value.results)) {
    return null;
  }
  const results = [];
  try {
    for (const item of value.results) {
      if (!isRecord(item) || !Array.isArray(item.columns) || !Array.isArray(item.rows))
        return null;
      const columns = item.columns.map((column) => {
        if (!isRecord(column) || typeof column.name !== "string") {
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
  if (isRecord(value) && value.ok === false && isRecord(value.error)) {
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
  const record = isRecord(error) ? error : {};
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
  if (!isRecord(value) || typeof value.type !== "string") {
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
  const lastInsertRowid = isRecord(value) ? parseCloudLastInsertRowid(value.lastInsertRowid) : null;
  if (!isRecord(value) || !Array.isArray(value.columns) || !value.columns.every((column) => typeof column === "string") || !Array.isArray(value.columnTypes) || !value.columnTypes.every((columnType) => typeof columnType === "string") || !Array.isArray(value.rows) || !value.rows.every((row) => Array.isArray(row)) || typeof value.rowsAffected !== "number" || !Number.isSafeInteger(value.rowsAffected) || lastInsertRowid === null) {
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
  if (!isRecord(value) || typeof value.message !== "string")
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
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function hasExactKeys(value, expected) {
  const actual = Object.keys(value);
  return actual.length === expected.length && expected.every((key) => Object.hasOwn(value, key));
}
export {
  requestStateSqlHandle,
  parseStateSqlHandle,
  encodeStateSqlValue,
  decodeStateSqlValue,
  createStateSqlClient,
  StateSqlError,
  STATE_SQL_MAX_RESULT_ROWS,
  STATE_SQL_MAX_RESULT_BYTES,
  STATE_SQL_MAX_REQUEST_BYTES,
  STATE_SQL_LOCAL_REQUEST_TIMEOUT_MS,
  STATE_SQL_CLOUD_REQUEST_TIMEOUT_MS
};
