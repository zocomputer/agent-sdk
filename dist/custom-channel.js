// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/src/custom-channel.ts
import { createHash, createPublicKey, verify } from "node:crypto";
import { routeAuth } from "eve/channels/auth";
import { defineChannel, GET, POST } from "eve/channels";

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/src/initiator-auth.ts
var INITIATOR_HEADER = "x-zo-initiator";
var SESSION_CAPABILITY_HEADER = "x-zo-session-capability";
var SESSION_CAPABILITY_ATTRIBUTE = "zoSessionCapability";
var TRUSTED_SUBJECT_HEADER = "x-zo-trusted-subject";
var TRUSTED_SUBJECT_KIND_ATTRIBUTE = "zoSubjectKind";
var EXTERNAL_PRINCIPAL_ATTRIBUTE = "zoExternalPrincipalId";
var CUSTOM_CHANNEL_CAPABILITY_HEADER = "x-zo-custom-channel-capability";
var CUSTOM_CHANNEL_CAPABILITY_ATTRIBUTE = "zoCustomChannelCapability";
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
function trustedSubjectSessionAuth(identity, sessionCapability, customChannelCapability = null) {
  const capabilityAttributes = sessionCapability === null ? {} : { [SESSION_CAPABILITY_ATTRIBUTE]: sessionCapability };
  const customChannelAttributes = customChannelCapability === null ? {} : { [CUSTOM_CHANNEL_CAPABILITY_ATTRIBUTE]: customChannelCapability };
  if (identity.kind === "zo_user") {
    return {
      principalId: identity.userId,
      principalType: "user",
      authenticator: "zo-subject",
      subject: identity.userId,
      attributes: {
        agentId: identity.agentId,
        [TRUSTED_SUBJECT_KIND_ATTRIBUTE]: identity.kind,
        ...capabilityAttributes,
        ...customChannelAttributes
      }
    };
  }
  return {
    principalId: identity.externalPrincipalId,
    principalType: "service",
    authenticator: "zo-external-principal",
    subject: identity.externalPrincipalId,
    attributes: {
      agentId: identity.agentId,
      [TRUSTED_SUBJECT_KIND_ATTRIBUTE]: identity.kind,
      [EXTERNAL_PRINCIPAL_ATTRIBUTE]: identity.externalPrincipalId,
      ...capabilityAttributes,
      ...customChannelAttributes
    }
  };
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
function subjectMatches(sub, pattern) {
  const escaped = pattern.split("*").map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*");
  return new RegExp(`^${escaped}$`).test(sub);
}
function verifiedTokenSubject(token) {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1])
    return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (typeof payload !== "object" || payload === null)
      return null;
    const sub = payload.sub;
    return typeof sub === "string" ? sub : null;
  } catch {
    return null;
  }
}
function isVerifiedApiCaller(token, subjects) {
  const sub = verifiedTokenSubject(token);
  return sub !== null && subjects.some((s) => subjectMatches(sub, s));
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/src/channel-auth.ts
import {
  extractBearerToken,
  localDev,
  none,
  verifyVercelOidc
} from "eve/channels/auth";
function verifiedInitiatorAuth(subjects) {
  return async (request) => {
    const token = extractBearerToken(request.headers.get("authorization"));
    const result = await verifyVercelOidc(token, { subjects: [...subjects] });
    if (!result.ok)
      return null;
    const sessionCapability = request.headers.get(SESSION_CAPABILITY_HEADER)?.trim() || null;
    const customChannelCapability = request.headers.get(CUSTOM_CHANNEL_CAPABILITY_HEADER)?.trim() || null;
    const trustedSubject = token && isVerifiedApiCaller(token, subjects) ? parseTrustedSubject(request.headers.get(TRUSTED_SUBJECT_HEADER)) : null;
    if (trustedSubject !== null) {
      return trustedSubjectSessionAuth(trustedSubject, sessionCapability, customChannelCapability);
    }
    const identity = token && isVerifiedApiCaller(token, subjects) ? parseInitiator(request.headers.get(INITIATOR_HEADER)) : null;
    if (!identity)
      return result.sessionAuth;
    return {
      principalId: identity.userId,
      principalType: "user",
      authenticator: "zo-initiator",
      subject: identity.userId,
      attributes: {
        agentId: identity.agentId,
        ...sessionCapability === null ? {} : { [SESSION_CAPABILITY_ATTRIBUTE]: sessionCapability }
      }
    };
  };
}

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/src/runtime-credential.ts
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

// ../../../../../tmp/agent-sdk-mirror-yaCUXV/repo/src/custom-channel.ts
var MAX_BRIDGE_BODY_BYTES = 256 * 1024;
var MAX_TOKEN_LENGTH = 256;
var MAX_TITLE_LENGTH = 256;
var MAX_MESSAGE_LENGTH = 32 * 1024;
var BRIDGE_CAPABILITY_HEADER = "x-zo-custom-channel-bridge-capability";
var BRIDGE_VERIFY_KEY_ENV = "ZO_CUSTOM_CHANNEL_BRIDGE_VERIFY_KEY";
var BRIDGE_CAPABILITY_TYP = "zo-custom-channel-bridge-capability";
var BRIDGE_CAPABILITY_AUDIENCE = "zo-custom-channel-bridge";
var BRIDGE_CAPABILITY_ISSUER = "zo-api";
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function decodedRecord(value) {
  try {
    const decoded = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    return isRecord(decoded) ? decoded : null;
  } catch {
    return null;
  }
}
function nonEmptyString(value) {
  return typeof value === "string" && value.length > 0;
}
function sha256(value) {
  return typeof value === "string" && /^[0-9a-f]{64}$/u.test(value);
}
function customChannelBridgeDigest(label, value) {
  return createHash("sha256").update(`zo-custom-channel-bridge-${label}-v1\x00`, "utf8").update(value).digest("hex");
}
async function verifyBridgeCapability(token, encodedPublicKey = (process.env[BRIDGE_VERIFY_KEY_ENV] ?? "").trim(), now = new Date) {
  const parts = token.split(".");
  if (parts.length !== 3)
    return null;
  const protectedHeader = parts[0];
  const encodedPayload = parts[1];
  const encodedSignature = parts[2];
  if (!protectedHeader || !encodedPayload || !encodedSignature || !encodedPublicKey)
    return null;
  const header = decodedRecord(protectedHeader);
  const payload = decodedRecord(encodedPayload);
  if (header?.alg !== "EdDSA" || header.typ !== BRIDGE_CAPABILITY_TYP || payload?.typ !== BRIDGE_CAPABILITY_TYP || payload.iss !== BRIDGE_CAPABILITY_ISSUER || payload.aud !== BRIDGE_CAPABILITY_AUDIENCE || typeof payload.exp !== "number" || !Number.isInteger(payload.exp) || payload.exp <= Math.floor(now.getTime() / 1000) || !nonEmptyString(payload.agentProjectId) || !nonEmptyString(payload.deploymentId) || !nonEmptyString(payload.customChannelId) || !nonEmptyString(payload.inboxEventId) || !nonEmptyString(payload.externalChannelSessionId) || !nonEmptyString(payload.externalPrincipalId) || typeof payload.lifecycleGeneration !== "number" || !Number.isSafeInteger(payload.lifecycleGeneration) || payload.lifecycleGeneration < 0 || !nonEmptyString(payload.nonce) || !Array.isArray(payload.operations) || payload.operations.length === 0 || !payload.operations.every((operation) => operation === "session.lifecycle" || operation === "session.output") || payload.eveSessionId !== undefined && !nonEmptyString(payload.eveSessionId) || payload.bodySha256 !== undefined && !sha256(payload.bodySha256) || payload.sessionCapabilitySha256 !== undefined && !sha256(payload.sessionCapabilitySha256) || payload.customCapabilitySha256 !== undefined && !sha256(payload.customCapabilitySha256))
    return null;
  try {
    const publicKey = createPublicKey({
      key: Buffer.from(encodedPublicKey, "base64url"),
      format: "der",
      type: "spki"
    });
    if (!verify(null, Buffer.from(`${protectedHeader}.${encodedPayload}`, "ascii"), publicKey, Buffer.from(encodedSignature, "base64url")))
      return null;
  } catch {
    return null;
  }
  return {
    agentProjectId: payload.agentProjectId,
    deploymentId: payload.deploymentId,
    customChannelId: payload.customChannelId,
    inboxEventId: payload.inboxEventId,
    externalChannelSessionId: payload.externalChannelSessionId,
    externalPrincipalId: payload.externalPrincipalId,
    lifecycleGeneration: payload.lifecycleGeneration,
    nonce: payload.nonce,
    operations: payload.operations,
    ...typeof payload.eveSessionId === "string" ? { eveSessionId: payload.eveSessionId } : {},
    ...payload.bodySha256 === undefined ? {} : { bodySha256: payload.bodySha256 },
    ...payload.sessionCapabilitySha256 === undefined ? {} : { sessionCapabilitySha256: payload.sessionCapabilitySha256 },
    ...payload.customCapabilitySha256 === undefined ? {} : { customCapabilitySha256: payload.customCapabilitySha256 }
  };
}
function lifecycleBridgeCapability(claims) {
  return claims.operations.length === 1 && claims.operations[0] === "session.lifecycle" && claims.bodySha256 !== undefined && claims.sessionCapabilitySha256 !== undefined && claims.customCapabilitySha256 !== undefined ? {
    ...claims,
    operations: ["session.lifecycle"],
    bodySha256: claims.bodySha256,
    sessionCapabilitySha256: claims.sessionCapabilitySha256,
    customCapabilitySha256: claims.customCapabilitySha256
  } : null;
}
function bridgeCapabilityAuthorized(claims, auth) {
  return claims.agentProjectId === auth.attributes.agentId && claims.externalPrincipalId === auth.attributes[EXTERNAL_PRINCIPAL_ATTRIBUTE];
}
function encodedEventStream(stream) {
  const encoder = new TextEncoder;
  const reader = stream.getReader();
  return new ReadableStream({
    async pull(controller) {
      try {
        const next = await reader.read();
        if (next.done) {
          reader.releaseLock();
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode(`${JSON.stringify(next.value)}
`));
      } catch (error) {
        reader.releaseLock();
        controller.error(error);
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    }
  });
}
function hasOnlyKeys(value, keys) {
  return Object.keys(value).every((key) => keys.includes(key));
}
function inputResponse(value) {
  if (!isRecord(value) || !hasOnlyKeys(value, ["requestId", "optionId", "text"])) {
    return false;
  }
  return typeof value.requestId === "string" && value.requestId.length > 0 && (value.optionId === undefined || typeof value.optionId === "string" && value.optionId.length > 0) && (value.text === undefined || typeof value.text === "string") && (value.optionId !== undefined || value.text !== undefined);
}
function parseCustomChannelTurn(value) {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    "version",
    "continuationToken",
    "message",
    "title",
    "inputResponses"
  ]) || value.version !== 1 || typeof value.continuationToken !== "string" || value.continuationToken.length === 0 || value.continuationToken.length > MAX_TOKEN_LENGTH || typeof value.message !== "string" || value.message.length === 0 || new TextEncoder().encode(value.message).byteLength > MAX_MESSAGE_LENGTH || value.title !== undefined && (typeof value.title !== "string" || value.title.length > MAX_TITLE_LENGTH) || value.inputResponses !== undefined && (!Array.isArray(value.inputResponses) || value.inputResponses.length > 100 || !value.inputResponses.every(inputResponse))) {
    return null;
  }
  return {
    version: 1,
    continuationToken: value.continuationToken,
    message: value.message,
    ...typeof value.title === "string" ? { title: value.title } : {},
    ...Array.isArray(value.inputResponses) ? { inputResponses: value.inputResponses } : {}
  };
}
async function readJsonBody(request) {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null && (!/^(?:0|[1-9][0-9]*)$/u.test(contentLength) || Number(contentLength) > MAX_BRIDGE_BODY_BYTES)) {
    return null;
  }
  let bytes;
  try {
    bytes = await request.arrayBuffer();
  } catch {
    return null;
  }
  if (bytes.byteLength > MAX_BRIDGE_BODY_BYTES)
    return null;
  try {
    const raw = new Uint8Array(bytes);
    return {
      bytes: raw,
      value: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw))
    };
  } catch {
    return null;
  }
}
function stringAttribute(auth, key) {
  const value = auth.attributes?.[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}
function readCustomChannelCapability(auth) {
  const value = auth?.attributes?.[CUSTOM_CHANNEL_CAPABILITY_ATTRIBUTE];
  return typeof value === "string" && value.length > 0 ? value : null;
}
async function redeemCustomChannelBridgeCapability(token, options = {}) {
  const rawApiUrl = (options.apiUrl ?? process.env.ZO_API_URL ?? "").trim();
  if (rawApiUrl.length === 0)
    return false;
  let url;
  try {
    url = new URL("/runtime/custom-channel-bridge/redeem", rawApiUrl);
  } catch {
    return false;
  }
  const headers = new Headers({ [BRIDGE_CAPABILITY_HEADER]: token });
  (options.applyCredentialHeaders ?? applyRuntimeCredentialHeaders)(headers);
  if (!ALL_CREDENTIAL_HEADERS.some((name) => headers.has(name)))
    return false;
  try {
    const response = await (options.fetch ?? globalThis.fetch)(url, {
      method: "POST",
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(5000)
    });
    return response.status === 200;
  } catch {
    return false;
  }
}
function zoCustomChannel(options = {}) {
  const subjects = (process.env.ZO_API_OIDC_SUBJECTS ?? "").split(",").map((value) => value.trim()).filter((value) => value.length > 0);
  const auth = options.auth ?? [verifiedInitiatorAuth(subjects)];
  const verifyCapability = options.verifyBridgeCapability ?? verifyBridgeCapability;
  const redeemCapability = options.redeemBridgeCapability ?? redeemCustomChannelBridgeCapability;
  return defineChannel({
    routes: [
      POST("/", async (request, { send }) => {
        const authenticated = await routeAuth(request, auth);
        if (authenticated instanceof Response)
          return authenticated;
        if (authenticated.attributes[TRUSTED_SUBJECT_KIND_ATTRIBUTE] !== "external_principal" || readCustomChannelCapability(authenticated) === null) {
          return Response.json({ error: "forbidden" }, { status: 403 });
        }
        const bridgeToken = request.headers.get(BRIDGE_CAPABILITY_HEADER)?.trim() ?? "";
        const bridgeCapability = await verifyCapability(bridgeToken);
        const lifecycleCapability = bridgeCapability === null ? null : lifecycleBridgeCapability(bridgeCapability);
        const sessionCapability = stringAttribute(authenticated, SESSION_CAPABILITY_ATTRIBUTE);
        const customCapability = readCustomChannelCapability(authenticated);
        if (lifecycleCapability === null || sessionCapability === null || customCapability === null || !bridgeCapabilityAuthorized(lifecycleCapability, authenticated))
          return Response.json({ error: "forbidden" }, { status: 403 });
        const rawBody = await readJsonBody(request);
        if (rawBody === null || lifecycleCapability.bodySha256 !== customChannelBridgeDigest("body", rawBody.bytes) || lifecycleCapability.sessionCapabilitySha256 !== customChannelBridgeDigest("session-capability", sessionCapability) || lifecycleCapability.customCapabilitySha256 !== customChannelBridgeDigest("custom-capability", customCapability))
          return Response.json({ error: "forbidden" }, { status: 403 });
        const body = parseCustomChannelTurn(rawBody.value);
        if (body === null) {
          return Response.json({ error: "invalid_request" }, { status: 400 });
        }
        if (!await redeemCapability(bridgeToken)) {
          return Response.json({ error: "forbidden" }, { status: 403 });
        }
        try {
          const session = await send({
            message: body.message,
            ...body.inputResponses === undefined ? {} : { inputResponses: body.inputResponses }
          }, {
            auth: authenticated,
            initiatorAuth: authenticated,
            continuationToken: body.continuationToken,
            ...body.title === undefined ? {} : { title: body.title }
          });
          return Response.json({
            version: 1,
            sessionId: session.id,
            continuationToken: session.continuationToken
          }, { status: 202 });
        } catch {
          return Response.json({ error: "send_failed" }, { status: 503 });
        }
      }),
      GET("/:sessionId/stream", async (request, { getSession, params }) => {
        const authenticated = await routeAuth(request, auth);
        if (authenticated instanceof Response)
          return authenticated;
        const bridgeCapability = await verifyCapability(request.headers.get(BRIDGE_CAPABILITY_HEADER)?.trim() ?? "");
        const startIndex = new URL(request.url).searchParams.get("startIndex") ?? "0";
        if (authenticated.attributes[TRUSTED_SUBJECT_KIND_ATTRIBUTE] !== "external_principal" || bridgeCapability === null || !bridgeCapabilityAuthorized(bridgeCapability, authenticated) || bridgeCapability.eveSessionId !== (params.sessionId ?? "") || bridgeCapability.operations.length !== 1 || bridgeCapability.operations[0] !== "session.output" || !/^(?:0|[1-9][0-9]*)$/u.test(startIndex) || Number(startIndex) > Number.MAX_SAFE_INTEGER || params.sessionId === undefined) {
          return Response.json({ error: "forbidden" }, { status: 403 });
        }
        try {
          const stream = await getSession(params.sessionId ?? "").getEventStream({
            startIndex: Number(startIndex)
          });
          return new Response(encodedEventStream(stream), {
            headers: { "content-type": "application/x-ndjson" }
          });
        } catch {
          return Response.json({ error: "session_not_found" }, { status: 404 });
        }
      })
    ]
  });
}
export {
  zoCustomChannel,
  verifyBridgeCapability,
  redeemCustomChannelBridgeCapability,
  readCustomChannelCapability,
  parseCustomChannelTurn,
  customChannelBridgeDigest
};
