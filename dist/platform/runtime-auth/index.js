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
function currentInvocationOidcToken() {
  return readInvocationOidcTokenFromContext();
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/platform/runtime-auth/index.ts
var AGENT_TOKEN_HEADER2 = "x-zo-agent-token";
var EVE_SESSION_HEADER = "x-zo-eve-session";
var BUILDER_SAVE_TIMEOUT_HEADER = "x-zo-builder-save-timeout-ms";
var BUILDER_SAVE_API_TIMEOUT_MS = 45000;
var BUILDER_FLUSH_TIMEOUT_MS = 50000;
var BUILDER_SAVE_TRANSPORT_TIMEOUT_MS = 60000;
var SESSION_CAPABILITY_HEADER = "x-zo-session-capability";
var SESSION_CAPABILITY_ATTRIBUTE = "zoSessionCapability";
var TRUSTED_SUBJECT_HEADER = "x-zo-trusted-subject";
var TRUSTED_SUBJECT_KIND_ATTRIBUTE = "zoSubjectKind";
var EXTERNAL_PRINCIPAL_ATTRIBUTE = "zoExternalPrincipalId";
var CUSTOM_CHANNEL_CAPABILITY_HEADER = "x-zo-custom-channel-capability";
var CUSTOM_CHANNEL_CAPABILITY_ATTRIBUTE = "zoCustomChannelCapability";
var EVE_TURN_HEADER = "x-zo-eve-turn";
var EVE_SUBAGENT_SESSION_HEADER = "x-zo-eve-subagent-session";
var EVAL_ITEM_HEADER = "x-zo-eval-item";
var MAX_EVAL_ITEM_ID_LENGTH = 128;
var HOSTED_TURN_LEASE_HEADER = "x-zo-turn-lease";
var MAX_HOSTED_TURN_LEASE_ID_LENGTH = 128;
function isHostedTurnLeaseId(value) {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_HOSTED_TURN_LEASE_ID_LENGTH && /^\S+$/u.test(value);
}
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
var ISSUER = "zo-api";
var AGENT_TOKEN_TYP = "zo-agent";
var EVAL_AGENT_TOKEN_TYP = "zo-eval-agent";
var SESSION_CAPABILITY_TYP = "zo-session-capability";
var CUSTOM_CHANNEL_CAPABILITY_TYP = "zo-custom-channel-capability";
var CUSTOM_CHANNEL_CAPABILITY_AUDIENCE = "zo-custom-channel-bridge";
var STATE_SQL_CAPABILITY_TYP = "zo-state-sql";
var STATE_SQL_CAPABILITY_AUDIENCE = "zo-state-sql-broker";
var defaultClock = () => Math.floor(Date.now() / 1000);
function key(secret) {
  return typeof secret === "string" ? new TextEncoder().encode(secret) : secret;
}
function asString(v) {
  return typeof v === "string" && v.length > 0 ? v : undefined;
}
async function mintAgentToken(input) {
  const now = (input.clock ?? defaultClock)();
  const payload = {
    typ: AGENT_TOKEN_TYP,
    agentProjectId: input.claims.agentProjectId,
    ownerOrgId: input.claims.ownerOrgId,
    ...input.claims.deploymentId ? { deploymentId: input.claims.deploymentId } : {}
  };
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuer(ISSUER).setIssuedAt(now).setExpirationTime(now + input.ttlSeconds).sign(key(input.secret));
}
async function mintEvalAgentToken(input) {
  const now = (input.clock ?? defaultClock)();
  return new SignJWT({
    typ: EVAL_AGENT_TOKEN_TYP,
    agentProjectId: input.claims.agentProjectId,
    ownerOrgId: input.claims.ownerOrgId,
    evalRunId: input.claims.evalRunId,
    agentVersionId: input.claims.agentVersionId
  }).setProtectedHeader({ alg: "HS256" }).setIssuer(ISSUER).setIssuedAt(now).setExpirationTime(now + input.ttlSeconds).sign(key(input.secret));
}
async function mintSessionCapability(input) {
  const now = (input.clock ?? defaultClock)();
  const subjectClaims = "subject" in input.claims ? input.claims.subject.kind === "zo_user" ? { subjectKind: "zo_user", subjectId: input.claims.subject.userId } : {
    subjectKind: "external_principal",
    subjectId: input.claims.subject.externalPrincipalId
  } : { userId: input.claims.userId };
  return new SignJWT({
    typ: SESSION_CAPABILITY_TYP,
    ...subjectClaims,
    agentProjectId: input.claims.agentProjectId,
    deploymentId: input.claims.deploymentId,
    ...input.claims.eveSessionId === undefined ? {} : { eveSessionId: input.claims.eveSessionId }
  }).setProtectedHeader({ alg: "HS256" }).setIssuer(ISSUER).setIssuedAt(now).setExpirationTime(now + input.ttlSeconds).sign(key(input.secret));
}
async function mintCustomChannelCapability(input) {
  const now = (input.clock ?? defaultClock)();
  return new SignJWT({
    typ: CUSTOM_CHANNEL_CAPABILITY_TYP,
    ...input.claims
  }).setProtectedHeader({ alg: "HS256" }).setIssuer(ISSUER).setAudience(CUSTOM_CHANNEL_CAPABILITY_AUDIENCE).setIssuedAt(now).setExpirationTime(now + input.ttlSeconds).sign(key(input.secret));
}
async function mintStateSqlCapability(input) {
  const now = (input.clock ?? defaultClock)();
  return new SignJWT({
    typ: STATE_SQL_CAPABILITY_TYP,
    ...input.claims
  }).setProtectedHeader({ alg: "HS256" }).setIssuer(ISSUER).setAudience(STATE_SQL_CAPABILITY_AUDIENCE).setIssuedAt(now).setExpirationTime(now + input.ttlSeconds).sign(key(input.secret));
}
async function verifyAgentToken(token, secret, clock = defaultClock) {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      currentDate: new Date(clock() * 1000)
    });
    if (payload.typ !== AGENT_TOKEN_TYP)
      return null;
    const agentProjectId = asString(payload.agentProjectId);
    const ownerOrgId = asString(payload.ownerOrgId);
    if (!agentProjectId || !ownerOrgId)
      return null;
    const deploymentId = asString(payload.deploymentId);
    return { agentProjectId, ownerOrgId, ...deploymentId ? { deploymentId } : {} };
  } catch {
    return null;
  }
}
async function verifyEvalAgentToken(token, secret, clock = defaultClock) {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      currentDate: new Date(clock() * 1000)
    });
    if (payload.typ !== EVAL_AGENT_TOKEN_TYP)
      return null;
    const agentProjectId = asString(payload.agentProjectId);
    const ownerOrgId = asString(payload.ownerOrgId);
    const evalRunId = asString(payload.evalRunId);
    const agentVersionId = asString(payload.agentVersionId);
    if (!agentProjectId || !ownerOrgId || !evalRunId || !agentVersionId) {
      return null;
    }
    return { agentProjectId, ownerOrgId, evalRunId, agentVersionId };
  } catch {
    return null;
  }
}
async function inspectSessionCapability(token, secret, clock = defaultClock) {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      currentDate: new Date(clock() * 1000)
    });
    const claims = sessionCapabilityClaimsOf(payload);
    return claims === null ? { outcome: "invalid" } : { outcome: "verified", claims };
  } catch (cause) {
    if (cause instanceof joseErrors.JWTExpired) {
      const claims = sessionCapabilityClaimsOf(cause.payload);
      return claims === null ? { outcome: "invalid" } : { outcome: "expired", claims };
    }
    return { outcome: "invalid" };
  }
}
function sessionCapabilityClaimsOf(payload) {
  if (payload.typ !== SESSION_CAPABILITY_TYP)
    return null;
  const legacyUserId = asString(payload.userId);
  const subjectKind = asString(payload.subjectKind);
  const subjectId = asString(payload.subjectId);
  const agentProjectId = asString(payload.agentProjectId);
  const deploymentId = asString(payload.deploymentId);
  const eveSessionId = payload.eveSessionId === undefined ? undefined : asString(payload.eveSessionId);
  if (!agentProjectId || !deploymentId || payload.eveSessionId !== undefined && eveSessionId === undefined) {
    return null;
  }
  const hasLegacySubject = legacyUserId !== undefined;
  const hasExplicitSubject = subjectKind !== undefined || subjectId !== undefined;
  if (hasLegacySubject === hasExplicitSubject)
    return null;
  let subjectClaims;
  if (legacyUserId !== undefined) {
    subjectClaims = { userId: legacyUserId };
  } else if (subjectKind === "zo_user" && subjectId !== undefined) {
    subjectClaims = { subject: { kind: "zo_user", userId: subjectId } };
  } else if (subjectKind === "external_principal" && subjectId !== undefined) {
    subjectClaims = {
      subject: { kind: "external_principal", externalPrincipalId: subjectId }
    };
  } else {
    return null;
  }
  return {
    ...subjectClaims,
    agentProjectId,
    deploymentId,
    ...eveSessionId === undefined ? {} : { eveSessionId }
  };
}
async function verifySessionCapability(token, secret, clock = defaultClock) {
  const verification = await inspectSessionCapability(token, secret, clock);
  return verification.outcome === "verified" ? verification.claims : null;
}
function isCustomChannelOperation(value) {
  return value === "session.lifecycle" || value === "session.output";
}
async function verifyCustomChannelCapability(token, secret, clock = defaultClock) {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      audience: CUSTOM_CHANNEL_CAPABILITY_AUDIENCE,
      currentDate: new Date(clock() * 1000)
    });
    if (payload.typ !== CUSTOM_CHANNEL_CAPABILITY_TYP)
      return null;
    const agentProjectId = asString(payload.agentProjectId);
    const deploymentId = asString(payload.deploymentId);
    const customChannelId = asString(payload.customChannelId);
    const inboxEventId = asString(payload.inboxEventId);
    const externalChannelSessionId = asString(payload.externalChannelSessionId);
    const externalPrincipalId = asString(payload.externalPrincipalId);
    const nonce = asString(payload.nonce);
    const operations = payload.operations;
    if (agentProjectId === undefined || deploymentId === undefined || customChannelId === undefined || inboxEventId === undefined || externalChannelSessionId === undefined || externalPrincipalId === undefined || nonce === undefined || typeof payload.lifecycleGeneration !== "number" || !Number.isSafeInteger(payload.lifecycleGeneration) || payload.lifecycleGeneration <= 0 || !Array.isArray(operations) || operations.length === 0 || operations.length > 2 || !operations.every(isCustomChannelOperation) || new Set(operations).size !== operations.length)
      return null;
    return {
      agentProjectId,
      deploymentId,
      customChannelId,
      inboxEventId,
      externalChannelSessionId,
      externalPrincipalId,
      lifecycleGeneration: payload.lifecycleGeneration,
      nonce,
      operations
    };
  } catch {
    return null;
  }
}
function customChannelCapabilityAllows(claims, expected, operation) {
  return claims.agentProjectId === expected.agentProjectId && claims.deploymentId === expected.deploymentId && claims.customChannelId === expected.customChannelId && claims.inboxEventId === expected.inboxEventId && claims.externalChannelSessionId === expected.externalChannelSessionId && claims.externalPrincipalId === expected.externalPrincipalId && claims.lifecycleGeneration === expected.lifecycleGeneration && claims.operations.includes(operation);
}
async function verifyStateSqlCapability(token, secret, clock = defaultClock) {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      audience: STATE_SQL_CAPABILITY_AUDIENCE,
      currentDate: new Date(clock() * 1000)
    });
    if (payload.typ !== STATE_SQL_CAPABILITY_TYP)
      return null;
    const agentProjectId = asString(payload.agentProjectId);
    const ownerOrgId = asString(payload.ownerOrgId);
    const declarationName = asString(payload.declarationName);
    const storeId = asString(payload.storeId);
    const stateInstanceId = asString(payload.stateInstanceId);
    const sandboxResourceId = asString(payload.sandboxResourceId);
    const deploymentId = payload.deploymentId === undefined ? undefined : asString(payload.deploymentId);
    const eveSessionId = payload.eveSessionId === undefined ? undefined : asString(payload.eveSessionId);
    if (agentProjectId === undefined || ownerOrgId === undefined || declarationName === undefined || storeId === undefined || stateInstanceId === undefined || sandboxResourceId === undefined || payload.deploymentId !== undefined && deploymentId === undefined || payload.eveSessionId !== undefined && eveSessionId === undefined || payload.access !== "rw" || payload.partition !== "none" || typeof payload.expectedFence !== "number" || !Number.isSafeInteger(payload.expectedFence) || payload.expectedFence < 0) {
      return null;
    }
    return {
      agentProjectId,
      ownerOrgId,
      ...deploymentId === undefined ? {} : { deploymentId },
      declarationName,
      storeId,
      stateInstanceId,
      sandboxResourceId,
      access: "rw",
      partition: "none",
      expectedFence: payload.expectedFence,
      ...eveSessionId === undefined ? {} : { eveSessionId }
    };
  } catch {
    return null;
  }
}
function bindTrustedSession(claims, actor, eveSessionId) {
  if (claims.agentProjectId !== actor.agentProjectId || claims.deploymentId !== actor.deploymentId || eveSessionId === undefined || claims.eveSessionId !== undefined && claims.eveSessionId !== eveSessionId) {
    return null;
  }
  const subject = "subject" in claims ? claims.subject : { kind: "zo_user", userId: claims.userId };
  const binding = claims.eveSessionId === undefined ? { binding: "bootstrap", unverifiedEveSessionId: eveSessionId } : { binding: "exact", eveSessionId };
  return subject.kind === "zo_user" ? { ...binding, subject, userId: subject.userId } : { ...binding, subject };
}
async function resolveAgentContext(agentToken, secret, eveSessionId, sessionCapability, clock = defaultClock) {
  const claims = await verifyAgentToken(agentToken, secret, clock);
  if (!claims)
    return null;
  let trustedSession;
  if (sessionCapability !== undefined) {
    const verification = await inspectSessionCapability(sessionCapability, secret, clock);
    if (verification.outcome === "invalid")
      return null;
    if (verification.outcome === "verified") {
      const bound = bindTrustedSession(verification.claims, claims, eveSessionId);
      if (bound === null)
        return null;
      trustedSession = bound;
    }
  }
  return {
    actor: {
      kind: "agent",
      agentProjectId: claims.agentProjectId,
      ownerOrgId: claims.ownerOrgId,
      ...claims.deploymentId ? { deploymentId: claims.deploymentId } : {}
    },
    ...eveSessionId ? { eveSessionId } : {},
    ...trustedSession === undefined ? {} : { trustedSession }
  };
}
var IDENTITY_BEARER_TYP = "zo-identity";
async function mintIdentityBearer(input) {
  const now = (input.clock ?? defaultClock)();
  const payload = {
    typ: IDENTITY_BEARER_TYP,
    userId: input.claims.userId,
    agentId: input.claims.agentId
  };
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuer(ISSUER).setIssuedAt(now).setExpirationTime(now + input.ttlSeconds).sign(key(input.secret));
}
async function verifyIdentityBearer(bearer, secret, clock = defaultClock) {
  try {
    const { payload } = await jwtVerify(bearer, key(secret), {
      issuer: ISSUER,
      currentDate: new Date(clock() * 1000)
    });
    if (payload.typ !== IDENTITY_BEARER_TYP)
      return null;
    const userId = asString(payload.userId);
    const agentId = asString(payload.agentId);
    if (!userId || !agentId)
      return null;
    return { userId, agentId };
  } catch {
    return null;
  }
}
var INITIATOR_HEADER = "x-zo-initiator";
function formatTrustedSubject(identity) {
  return JSON.stringify(identity);
}
function parseTrustedSubject(value) {
  if (!value)
    return null;
  let parsed;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null)
    return null;
  const record = parsed;
  if (typeof record.agentId !== "string" || record.agentId.length === 0)
    return null;
  if (record.kind === "zo_user" && typeof record.userId === "string" && record.userId.length > 0) {
    return { kind: "zo_user", userId: record.userId, agentId: record.agentId };
  }
  if (record.kind === "external_principal" && typeof record.externalPrincipalId === "string" && record.externalPrincipalId.length > 0) {
    return {
      kind: "external_principal",
      externalPrincipalId: record.externalPrincipalId,
      agentId: record.agentId
    };
  }
  return null;
}
function formatInitiator(identity) {
  return JSON.stringify({ userId: identity.userId, agentId: identity.agentId });
}
function parseInitiator(value) {
  if (!value)
    return null;
  let parsed;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null)
    return null;
  const { userId, agentId } = parsed;
  if (typeof userId !== "string" || !userId)
    return null;
  if (typeof agentId !== "string" || !agentId)
    return null;
  return { userId, agentId };
}
export {
  verifyStateSqlCapability,
  verifySessionCapability,
  verifyIdentityBearer,
  verifyEvalAgentToken,
  verifyCustomChannelCapability,
  verifyAgentToken,
  resolveRuntimeCredential,
  resolveAgentContext,
  parseTrustedSubject,
  parseInitiator,
  mintStateSqlCapability,
  mintSessionCapability,
  mintIdentityBearer,
  mintEvalAgentToken,
  mintCustomChannelCapability,
  mintAgentToken,
  isHostedTurnLeaseId,
  inspectSessionCapability,
  formatTrustedSubject,
  formatInitiator,
  defaultCredentialEnv,
  customChannelCapabilityAllows,
  currentRuntimeCredential,
  currentInvocationOidcToken,
  credentialHeaders,
  bindTrustedSession,
  ZO_PLATFORM_ORG,
  VERCEL_OIDC_HEADER,
  VERCEL_DEPLOYMENT_HINT_HEADER,
  TRUSTED_SUBJECT_KIND_ATTRIBUTE,
  TRUSTED_SUBJECT_HEADER,
  SESSION_CAPABILITY_HEADER,
  SESSION_CAPABILITY_ATTRIBUTE,
  RESERVED_AGENT_PROJECT_IDS,
  MAX_HOSTED_TURN_LEASE_ID_LENGTH,
  MAX_EVAL_ITEM_ID_LENGTH,
  LOCAL_AGENT_IDENTITY,
  LOCAL_AGENT_HEADER,
  LOCAL_AGENT_ENV,
  INITIATOR_HEADER,
  HOSTED_TURN_LEASE_HEADER,
  EXTERNAL_PRINCIPAL_ATTRIBUTE,
  EVE_TURN_HEADER,
  EVE_SUBAGENT_SESSION_HEADER,
  EVE_SESSION_HEADER,
  EVAL_ITEM_HEADER,
  CUSTOM_CHANNEL_CAPABILITY_HEADER,
  CUSTOM_CHANNEL_CAPABILITY_AUDIENCE,
  CUSTOM_CHANNEL_CAPABILITY_ATTRIBUTE,
  BUILDER_SAVE_TRANSPORT_TIMEOUT_MS,
  BUILDER_SAVE_TIMEOUT_HEADER,
  BUILDER_SAVE_API_TIMEOUT_MS,
  BUILDER_FLUSH_TIMEOUT_MS,
  BUILDER_AGENT_IDENTITY,
  AGENT_TOKEN_HEADER2 as AGENT_TOKEN_HEADER,
  AGENT_TOKEN_ENV
};
