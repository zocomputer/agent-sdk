import { createHash, createPublicKey, verify } from "node:crypto";
import type { AuthFn } from "eve/channels/auth";
import { routeAuth } from "eve/channels/auth";
import { defineChannel, GET, POST } from "eve/channels";
import {
  CUSTOM_CHANNEL_CAPABILITY_ATTRIBUTE,
  EXTERNAL_PRINCIPAL_ATTRIBUTE,
  SESSION_CAPABILITY_ATTRIBUTE,
  TRUSTED_SUBJECT_KIND_ATTRIBUTE,
} from "./initiator-auth";
import { verifiedInitiatorAuth } from "./channel-auth";
import {
  ALL_CREDENTIAL_HEADERS,
  applyRuntimeCredentialHeaders,
} from "./runtime-credential";

const MAX_BRIDGE_BODY_BYTES = 256 * 1_024;
const MAX_TOKEN_LENGTH = 256;
const MAX_TITLE_LENGTH = 256;
const MAX_MESSAGE_LENGTH = 32 * 1_024;
const BRIDGE_CAPABILITY_HEADER = "x-zo-custom-channel-bridge-capability";
const BRIDGE_VERIFY_KEY_ENV = "ZO_CUSTOM_CHANNEL_BRIDGE_VERIFY_KEY";
const BRIDGE_CAPABILITY_TYP = "zo-custom-channel-bridge-capability";
const BRIDGE_CAPABILITY_AUDIENCE = "zo-custom-channel-bridge";
const BRIDGE_CAPABILITY_ISSUER = "zo-api";

/** Minimal fetch seam used to test bridge-capability redemption. */
export type BridgeFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

/** Verified API authority retained by the platform-owned custom-channel bridge. */
export interface BridgeCapabilityClaims {
  readonly agentProjectId: string;
  readonly deploymentId: string;
  readonly customChannelId: string;
  readonly inboxEventId: string;
  readonly externalChannelSessionId: string;
  readonly externalPrincipalId: string;
  readonly lifecycleGeneration: number;
  readonly nonce: string;
  readonly operations: readonly ("session.lifecycle" | "session.output")[];
  readonly eveSessionId?: string;
  readonly bodySha256?: string;
  readonly sessionCapabilitySha256?: string;
  readonly customCapabilitySha256?: string;
}

interface LifecycleBridgeCapabilityClaims extends BridgeCapabilityClaims {
  readonly operations: readonly ["session.lifecycle"];
  readonly bodySha256: string;
  readonly sessionCapabilitySha256: string;
  readonly customCapabilitySha256: string;
}

/** The normalized API → generic-channel request. */
export interface CustomChannelInputResponse {
  readonly requestId: string;
  readonly optionId?: string;
  readonly text?: string;
}

/** One normalized external turn sent by Zo's control plane. */
export interface CustomChannelTurn {
  readonly version: 1;
  readonly continuationToken: string;
  readonly message: string;
  readonly title?: string;
  readonly inputResponses?: readonly CustomChannelInputResponse[];
}

/** The accepted session identity returned to the control plane. */
export interface CustomChannelAccepted {
  readonly version: 1;
  readonly sessionId: string;
  readonly continuationToken: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decodedRecord(value: string): Record<string, unknown> | null {
  try {
    const decoded: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    return isRecord(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function sha256(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/u.test(value);
}

/** Hash one exact bridge input with the API's domain-separated contract. */
export function customChannelBridgeDigest(
  label: "body" | "session-capability" | "custom-capability",
  value: string | Uint8Array,
): string {
  return createHash("sha256")
    .update(`zo-custom-channel-bridge-${label}-v1\0`, "utf8")
    .update(value)
    .digest("hex");
}

/** Verify a short-lived API-signed capability with the deployment public key. */
export async function verifyBridgeCapability(
  token: string,
  encodedPublicKey = (process.env[BRIDGE_VERIFY_KEY_ENV] ?? "").trim(),
  now = new Date(),
): Promise<BridgeCapabilityClaims | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const protectedHeader = parts[0];
  const encodedPayload = parts[1];
  const encodedSignature = parts[2];
  if (!protectedHeader || !encodedPayload || !encodedSignature || !encodedPublicKey) return null;
  const header = decodedRecord(protectedHeader);
  const payload = decodedRecord(encodedPayload);
  if (
    header?.alg !== "EdDSA" ||
    header.typ !== BRIDGE_CAPABILITY_TYP ||
    payload?.typ !== BRIDGE_CAPABILITY_TYP ||
    payload.iss !== BRIDGE_CAPABILITY_ISSUER ||
    payload.aud !== BRIDGE_CAPABILITY_AUDIENCE ||
    typeof payload.exp !== "number" ||
    !Number.isInteger(payload.exp) ||
    payload.exp <= Math.floor(now.getTime() / 1_000) ||
    !nonEmptyString(payload.agentProjectId) ||
    !nonEmptyString(payload.deploymentId) ||
    !nonEmptyString(payload.customChannelId) ||
    !nonEmptyString(payload.inboxEventId) ||
    !nonEmptyString(payload.externalChannelSessionId) ||
    !nonEmptyString(payload.externalPrincipalId) ||
    typeof payload.lifecycleGeneration !== "number" ||
    !Number.isSafeInteger(payload.lifecycleGeneration) ||
    payload.lifecycleGeneration < 0 ||
    !nonEmptyString(payload.nonce) ||
    !Array.isArray(payload.operations) ||
    payload.operations.length === 0 ||
    !payload.operations.every((operation) =>
      operation === "session.lifecycle" || operation === "session.output"
    ) ||
    (payload.eveSessionId !== undefined && !nonEmptyString(payload.eveSessionId)) ||
    (payload.bodySha256 !== undefined && !sha256(payload.bodySha256)) ||
    (payload.sessionCapabilitySha256 !== undefined && !sha256(payload.sessionCapabilitySha256)) ||
    (payload.customCapabilitySha256 !== undefined && !sha256(payload.customCapabilitySha256))
  ) return null;
  try {
    const publicKey = createPublicKey({
      key: Buffer.from(encodedPublicKey, "base64url"),
      format: "der",
      type: "spki",
    });
    if (!verify(
      null,
      Buffer.from(`${protectedHeader}.${encodedPayload}`, "ascii"),
      publicKey,
      Buffer.from(encodedSignature, "base64url"),
    )) return null;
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
    ...(typeof payload.eveSessionId === "string"
      ? { eveSessionId: payload.eveSessionId }
      : {}),
    ...(payload.bodySha256 === undefined ? {} : { bodySha256: payload.bodySha256 }),
    ...(payload.sessionCapabilitySha256 === undefined
      ? {}
      : { sessionCapabilitySha256: payload.sessionCapabilitySha256 }),
    ...(payload.customCapabilitySha256 === undefined
      ? {}
      : { customCapabilitySha256: payload.customCapabilitySha256 }),
  };
}

function lifecycleBridgeCapability(
  claims: BridgeCapabilityClaims,
): LifecycleBridgeCapabilityClaims | null {
  return claims.operations.length === 1 &&
      claims.operations[0] === "session.lifecycle" &&
      claims.bodySha256 !== undefined &&
      claims.sessionCapabilitySha256 !== undefined &&
      claims.customCapabilitySha256 !== undefined
    ? {
        ...claims,
        operations: ["session.lifecycle"],
        bodySha256: claims.bodySha256,
        sessionCapabilitySha256: claims.sessionCapabilitySha256,
        customCapabilitySha256: claims.customCapabilitySha256,
      }
    : null;
}

function bridgeCapabilityAuthorized(
  claims: BridgeCapabilityClaims,
  auth: { readonly attributes: Readonly<Record<string, string | readonly string[]>> },
): boolean {
  return claims.agentProjectId === auth.attributes.agentId &&
    claims.externalPrincipalId === auth.attributes[EXTERNAL_PRINCIPAL_ATTRIBUTE];
}

function encodedEventStream(stream: ReadableStream<unknown>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const reader = stream.getReader();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = await reader.read();
        if (next.done) {
          reader.releaseLock();
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode(`${JSON.stringify(next.value)}\n`));
      } catch (error) {
        reader.releaseLock();
        controller.error(error);
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
}

function hasOnlyKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function inputResponse(value: unknown): value is CustomChannelInputResponse {
  if (!isRecord(value) || !hasOnlyKeys(value, ["requestId", "optionId", "text"])) {
    return false;
  }
  return typeof value.requestId === "string" && value.requestId.length > 0 &&
    (value.optionId === undefined ||
      typeof value.optionId === "string" && value.optionId.length > 0) &&
    (value.text === undefined || typeof value.text === "string") &&
    (value.optionId !== undefined || value.text !== undefined);
}

/** Parse the fixed bridge request without trusting tenant-editable channel code. */
export function parseCustomChannelTurn(value: unknown): CustomChannelTurn | null {
  if (
    !isRecord(value) ||
    !hasOnlyKeys(value, [
      "version",
      "continuationToken",
      "message",
      "title",
      "inputResponses",
    ]) ||
    value.version !== 1 ||
    typeof value.continuationToken !== "string" ||
    value.continuationToken.length === 0 ||
    value.continuationToken.length > MAX_TOKEN_LENGTH ||
    typeof value.message !== "string" ||
    value.message.length === 0 ||
    new TextEncoder().encode(value.message).byteLength > MAX_MESSAGE_LENGTH ||
    (value.title !== undefined &&
      (typeof value.title !== "string" || value.title.length > MAX_TITLE_LENGTH)) ||
    (value.inputResponses !== undefined &&
      (!Array.isArray(value.inputResponses) ||
        value.inputResponses.length > 100 ||
        !value.inputResponses.every(inputResponse)))
  ) {
    return null;
  }
  return {
    version: 1,
    continuationToken: value.continuationToken,
    message: value.message,
    ...(typeof value.title === "string" ? { title: value.title } : {}),
    ...(Array.isArray(value.inputResponses)
      ? { inputResponses: value.inputResponses }
      : {}),
  };
}

async function readJsonBody(request: Request): Promise<{
  readonly bytes: Uint8Array;
  readonly value: unknown;
} | null> {
  const contentLength = request.headers.get("content-length");
  if (
    contentLength !== null &&
    (!/^(?:0|[1-9][0-9]*)$/u.test(contentLength) ||
      Number(contentLength) > MAX_BRIDGE_BODY_BYTES)
  ) {
    return null;
  }
  let bytes: ArrayBuffer;
  try {
    bytes = await request.arrayBuffer();
  } catch {
    return null;
  }
  if (bytes.byteLength > MAX_BRIDGE_BODY_BYTES) return null;
  try {
    const raw = new Uint8Array(bytes);
    return {
      bytes: raw,
      value: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw)),
    };
  } catch {
    return null;
  }
}

function stringAttribute(
  auth: { readonly attributes?: Readonly<Record<string, string | readonly string[]>> },
  key: string,
): string | null {
  const value = auth.attributes?.[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Read the API-issued custom-channel capability retained in Eve auth. */
export function readCustomChannelCapability(auth: {
  readonly attributes?: Readonly<Record<string, string | readonly string[]>>;
} | null | undefined): string | null {
  const value = auth?.attributes?.[CUSTOM_CHANNEL_CAPABILITY_ATTRIBUTE];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Redeem one lifecycle capability through the deployment-authenticated API. */
export async function redeemCustomChannelBridgeCapability(
  token: string,
  options: {
    readonly apiUrl?: string;
    readonly fetch?: BridgeFetch;
    readonly applyCredentialHeaders?: typeof applyRuntimeCredentialHeaders;
  } = {},
): Promise<boolean> {
  const rawApiUrl = (options.apiUrl ?? process.env.ZO_API_URL ?? "").trim();
  if (rawApiUrl.length === 0) return false;
  let url: URL;
  try {
    url = new URL("/runtime/custom-channel-bridge/redeem", rawApiUrl);
  } catch {
    return false;
  }
  const headers = new Headers({ [BRIDGE_CAPABILITY_HEADER]: token });
  (options.applyCredentialHeaders ?? applyRuntimeCredentialHeaders)(headers);
  if (!ALL_CREDENTIAL_HEADERS.some((name) => headers.has(name))) return false;
  try {
    const response = await (options.fetch ?? globalThis.fetch)(url, {
      method: "POST",
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(5_000),
    });
    return response.status === 200;
  } catch {
    return false;
  }
}

/** Test-only authentication override for the platform channel. */
export interface ZoCustomChannelOptions {
  /** Injected only by tests; production always verifies Zo API OIDC subjects. */
  readonly auth?: readonly AuthFn[];
  /** Injected only by tests; production verifies the API-signed Ed25519 token. */
  readonly verifyBridgeCapability?: (token: string) => Promise<BridgeCapabilityClaims | null>;
  /** Injected only by tests; production redeems through Zo's authenticated API. */
  readonly redeemBridgeCapability?: (token: string) => Promise<boolean>;
}

/**
 * The platform-owned, deployment-overlaid Eve channel used by every Custom
 * webhook. It accepts only an API-authenticated external subject and returns
 * Eve's stable session identity after `send` accepts the turn.
 */
export function zoCustomChannel(options: ZoCustomChannelOptions = {}) {
  const subjects = (process.env.ZO_API_OIDC_SUBJECTS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
  const auth = options.auth ?? [verifiedInitiatorAuth(subjects)];
  const verifyCapability = options.verifyBridgeCapability ?? verifyBridgeCapability;
  const redeemCapability = options.redeemBridgeCapability ??
    redeemCustomChannelBridgeCapability;
  return defineChannel({
    routes: [
      POST("/", async (request, { send }) => {
        const authenticated = await routeAuth(request, auth);
        if (authenticated instanceof Response) return authenticated;
        if (
          authenticated.attributes[TRUSTED_SUBJECT_KIND_ATTRIBUTE] !==
            "external_principal" ||
          readCustomChannelCapability(authenticated) === null
        ) {
          return Response.json({ error: "forbidden" }, { status: 403 });
        }
        const bridgeToken = request.headers.get(BRIDGE_CAPABILITY_HEADER)?.trim() ?? "";
        const bridgeCapability = await verifyCapability(bridgeToken);
        const lifecycleCapability = bridgeCapability === null
          ? null
          : lifecycleBridgeCapability(bridgeCapability);
        const sessionCapability = stringAttribute(
          authenticated,
          SESSION_CAPABILITY_ATTRIBUTE,
        );
        const customCapability = readCustomChannelCapability(authenticated);
        if (
          lifecycleCapability === null ||
          sessionCapability === null ||
          customCapability === null ||
          !bridgeCapabilityAuthorized(lifecycleCapability, authenticated)
        ) return Response.json({ error: "forbidden" }, { status: 403 });
        const rawBody = await readJsonBody(request);
        if (
          rawBody === null ||
          lifecycleCapability.bodySha256 !== customChannelBridgeDigest("body", rawBody.bytes) ||
          lifecycleCapability.sessionCapabilitySha256 !== customChannelBridgeDigest(
            "session-capability",
            sessionCapability,
          ) ||
          lifecycleCapability.customCapabilitySha256 !== customChannelBridgeDigest(
            "custom-capability",
            customCapability,
          )
        ) return Response.json({ error: "forbidden" }, { status: 403 });
        const body = parseCustomChannelTurn(rawBody.value);
        if (body === null) {
          return Response.json({ error: "invalid_request" }, { status: 400 });
        }
        if (!await redeemCapability(bridgeToken)) {
          return Response.json({ error: "forbidden" }, { status: 403 });
        }
        try {
          const session = await send(
            {
              message: body.message,
              ...(body.inputResponses === undefined
                ? {}
                : { inputResponses: body.inputResponses }),
            },
            {
              auth: authenticated,
              initiatorAuth: authenticated,
              continuationToken: body.continuationToken,
              ...(body.title === undefined ? {} : { title: body.title }),
            },
          );
          return Response.json({
            version: 1,
            sessionId: session.id,
            continuationToken: session.continuationToken,
          } satisfies CustomChannelAccepted, { status: 202 });
        } catch {
          return Response.json({ error: "send_failed" }, { status: 503 });
        }
      }),
      GET("/:sessionId/stream", async (request, { getSession, params }) => {
        const authenticated = await routeAuth(request, auth);
        if (authenticated instanceof Response) return authenticated;
        const bridgeCapability = await verifyCapability(
          request.headers.get(BRIDGE_CAPABILITY_HEADER)?.trim() ?? "",
        );
        const startIndex = new URL(request.url).searchParams.get("startIndex") ?? "0";
        if (
          authenticated.attributes[TRUSTED_SUBJECT_KIND_ATTRIBUTE] !==
            "external_principal" ||
          bridgeCapability === null ||
          !bridgeCapabilityAuthorized(bridgeCapability, authenticated) ||
          bridgeCapability.eveSessionId !== (params.sessionId ?? "") ||
          bridgeCapability.operations.length !== 1 ||
          bridgeCapability.operations[0] !== "session.output" ||
          !/^(?:0|[1-9][0-9]*)$/u.test(startIndex) ||
          Number(startIndex) > Number.MAX_SAFE_INTEGER ||
          params.sessionId === undefined
        ) {
          return Response.json({ error: "forbidden" }, { status: 403 });
        }
        try {
          const stream = await getSession(params.sessionId ?? "").getEventStream({
            startIndex: Number(startIndex),
          });
          return new Response(encodedEventStream(stream), {
            headers: { "content-type": "application/x-ndjson" },
          });
        } catch {
          return Response.json({ error: "session_not_found" }, { status: 404 });
        }
      }),
    ],
  });
}
