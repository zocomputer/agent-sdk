import { SignJWT, errors as joseErrors, jwtVerify, type JWTPayload } from "jose";

// @zocomputer/runtime-auth — the agent-token contract shared by the minter and the verifier.
//
// `apps/api` mints the agent token (and verifies it), the launcher that starts an
// agent process mints one too (dev), and `@zocomputer/agent-sandbox` carries it on the
// header. Putting the format in one package keeps those in lockstep — the claims,
// the header names, and the reserved Builder identity all have a single source of
// truth, rather than `apps/api` owning the format and everyone else re-deriving it.
//
// The crypto is pure and injectable (secret + clock passed in) so it unit-tests
// without env. `apps/api` is the sole verifier; a runtime carries the token but
// never holds the signing secret. See plans/rc2/runtime-auth-context.md.

// ── headers ──────────────────────────────────────────────────────────────────

/** The agent token, kept off `Authorization` so it never shadows a WorkOS session. */
export const AGENT_TOKEN_HEADER = "x-zo-agent-token";

/**
 * The eve session the agent's call is for — carried onto the context as `eveSessionId`.
 * Semantically the session the call BILLS TO: a subagent child session (runtime-internal,
 * no conversation row) stamps its ROOT session's id here, so the session-owner join
 * lands on the root's conversation; the child's own id rides
 * {@link EVE_SUBAGENT_SESSION_HEADER} as descriptive detail.
 */
export const EVE_SESSION_HEADER = "x-zo-eve-session";

/** Remaining server budget for Builder checkpoint-and-save recovery requests. */
export const BUILDER_SAVE_TIMEOUT_HEADER = "x-zo-builder-save-timeout-ms";

/** API save budget inside the wider Builder recovery request. */
export const BUILDER_SAVE_API_TIMEOUT_MS = 45_000;

/** Builder checkpoint-and-save budget inside the browser transport deadline. */
export const BUILDER_FLUSH_TIMEOUT_MS = 50_000;

/** Browser transport deadline, leaving response headroom above Builder recovery. */
export const BUILDER_SAVE_TRANSPORT_TIMEOUT_MS = 60_000;

/** Short-lived proof that a trusted channel bound this agent call to one user session. */
export const SESSION_CAPABILITY_HEADER = "x-zo-session-capability";

/** Eve auth attribute carrying the opaque session capability inside the runtime. */
export const SESSION_CAPABILITY_ATTRIBUTE = "zoSessionCapability";

/** API → hosted-channel header carrying one verified turn subject. */
export const TRUSTED_SUBJECT_HEADER = "x-zo-trusted-subject";

/** Eve auth attribute discriminating Zo users from external principals. */
export const TRUSTED_SUBJECT_KIND_ATTRIBUTE = "zoSubjectKind";

/** Eve auth attribute carrying the opaque external-principal id. */
export const EXTERNAL_PRINCIPAL_ATTRIBUTE = "zoExternalPrincipalId";

/** Purpose-bound API ↔ generic-channel capability header. */
export const CUSTOM_CHANNEL_CAPABILITY_HEADER = "x-zo-custom-channel-capability";

/** Eve auth attribute retaining the opaque custom-channel capability. */
export const CUSTOM_CHANNEL_CAPABILITY_ATTRIBUTE = "zoCustomChannelCapability";

/**
 * The eve turn the agent's call belongs to. Descriptive metering detail (it lands
 * in `UsageEvent.metadata.turnId`, never attribution/ownership): a model step's
 * usage row is turn-linkable via its generation id against eve's stored steps,
 * but a Zo-paid tool's own gateway call is invisible to eve's step machinery —
 * this header is what pins a `tool_use` row to its exact turn.
 */
export const EVE_TURN_HEADER = "x-zo-eve-turn";

/**
 * The subagent child session a call actually ran in, when the billing session
 * (`EVE_SESSION_HEADER`) is the root of a dispatch chain. Descriptive metering detail
 * exactly like the turn header (it lands in `UsageEvent.metadata.subagentSessionId`,
 * never attribution/ownership, never joined) — it keeps per-child spend queryable
 * while the row's `eveSessionId` column carries the root.
 */
export const EVE_SUBAGENT_SESSION_HEADER = "x-zo-eve-subagent-session";

/**
 * The eval suite item a call belongs to, sent by the eval DRIVER on its judge calls.
 * Descriptive metering detail like the turn and subagent headers — it lands in
 * `UsageEvent.metadata.evalItemId` and is never attribution or ownership. The RUN it
 * belongs to is a verified claim on the eval token, so this header can only ever narrow
 * a call within a run the credential already proves, never move it to another one.
 *
 * Absent on the candidate agent's own calls: one eval deployment serves every item in a
 * run and its baked token is per-run, so the candidate has no item to report. Those rows
 * carry the run only.
 */
export const EVAL_ITEM_HEADER = "x-zo-eval-item";

/** Bound on the descriptive eval-item header before it reaches a jsonb column. */
export const MAX_EVAL_ITEM_ID_LENGTH = 128;

/** The accepted hosted turn allowed to settle its Conversation row. */
export const HOSTED_TURN_LEASE_HEADER = "x-zo-turn-lease";
/** HTTP/database bound shared by the proxy, settle route, and clients. */
export const MAX_HOSTED_TURN_LEASE_ID_LENGTH = 128;

export function isHostedTurnLeaseId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_HOSTED_TURN_LEASE_ID_LENGTH &&
    /^\S+$/u.test(value)
  );
}

/** Env var a runtime reads its agent token from (injected by its launcher). */
export const AGENT_TOKEN_ENV = "ZO_AGENT_TOKEN";

// ── actor + context ──────────────────────────────────────────────────────────

/** A running eve agent acting as itself. */
export interface AgentActor {
  readonly kind: "agent";
  /** Which agent (the durable product object). */
  readonly agentProjectId: string;
  /** The org that owns the agent — always present. */
  readonly ownerOrgId: string;
  /** The running deployment, once hosted deploys mint one. */
  readonly deploymentId?: string;
}

/** A human calling the API directly (browser/native), no agent in between. */
export interface UserActor {
  readonly kind: "user";
  readonly userId: string;
  readonly orgId: string;
}

/** The resolved identity for a request. */
export interface RuntimeAuthContext {
  readonly actor: AgentActor | UserActor;
  /**
   * The eve session this call is acting for, when an agent actor reports one — the
   * join key from which a route resolves the `Conversation` (and through it the
   * user, org, installation). Carried per request on `EVE_SESSION_HEADER`, not a
   * token claim and not verified (self-asserted, scoped by the actor's org, the same
   * trust the sandbox route gives its eve session key). Absent on a direct user call.
   */
  readonly eveSessionId?: string;
  /**
   * Verified channel-issued subject binding. Absent means user-partitioned state
   * must fail closed. Discriminated on `binding` so an UNVERIFIED bootstrap
   * session id cannot be read as if it were signed: the exact arm's
   * `eveSessionId` was in the channel's signed claims; the bootstrap arm's
   * `unverifiedEveSessionId` is the runtime-asserted request session, which
   * grants nothing until the control-plane `Conversation` ownership join vouches
   * for it — a consumer must branch on `binding` to reach either field.
   */
  readonly trustedSession?: TrustedSession;
}

/** A verified channel-issued session binding (see {@link RuntimeAuthContext}). */
type TrustedSessionBinding =
  | {
      readonly binding: "exact";
      readonly eveSessionId: string;
    }
  | {
      readonly binding: "bootstrap";
      readonly unverifiedEveSessionId: string;
    };

/** Identity vouched for by a trusted channel capability. */
export type TrustedSubject =
  | { readonly kind: "zo_user"; readonly userId: string }
  | {
      readonly kind: "external_principal";
      readonly externalPrincipalId: string;
    };

/** A verified session binding and its identified principal. */
export type TrustedSession = TrustedSessionBinding & (
  | {
      /** Present on newly bound contexts; absent on legacy in-memory fixtures. */
      readonly subject?: Extract<TrustedSubject, { readonly kind: "zo_user" }>;
      /** Compatibility projection for existing per-user state consumers. */
      readonly userId: string;
    }
  | {
      readonly subject: Extract<TrustedSubject, { readonly kind: "external_principal" }>;
    }
);

// ── reserved identities ──────────────────────────────────────────────────────

/**
 * The reserved Zo platform org. Zo's own first-party usage (the Builder, internal
 * jobs) is scoped to it. A real `Org` row, seeded at DB setup, so anything written
 * against it (a `SandboxResource`, later usage rows) satisfies the foreign key. Its
 * id is a fixed, well-known string (not a minted TypeID) so it can be referenced as
 * a constant from both the minter and the seed.
 */
export const ZO_PLATFORM_ORG = {
  id: "org_zo",
  name: "Zo",
  slug: "zo",
} as const;

/**
 * The Builder's hardcoded agent identity. The Builder is Zo's own first-party agent
 * (it edits other agents) — not a customer-built one — so it has no `AgentProject`
 * row and a fixed identity instead: a well-known project id and the platform org as
 * owner. `agentProjectId` is never persisted by the sandbox path (only `ownerOrgId`
 * is, against the FK), so it needs no seeded row of its own.
 */
export const BUILDER_AGENT_IDENTITY: AgentTokenClaims = {
  agentProjectId: "agt_builder",
  ownerOrgId: ZO_PLATFORM_ORG.id,
};

/**
 * The dev BUILT agent's hardcoded identity (the `apps/local-agent` working copy
 * on :2000, launched by `packages/fixtures`). Like the Builder it's a first-party
 * dev process with no `AgentProject` row — a fixed identity scoped to the platform
 * org, so its gateway calls are attributed (and metered) instead of anonymous.
 * Which USER's session a call belongs to still comes from the session join, never
 * this token.
 */
export const LOCAL_AGENT_IDENTITY: AgentTokenClaims = {
  agentProjectId: "agt_local",
  ownerOrgId: ZO_PLATFORM_ORG.id,
};

/**
 * Reserved first-party project ids that deliberately have NO `AgentProject` row
 * (#81: no fake product rows) — consumers must never write them into an
 * AgentProject foreign key. One list so a new reserved identity can't be missed
 * at one of the call sites.
 */
export const RESERVED_AGENT_PROJECT_IDS: readonly string[] = [
  BUILDER_AGENT_IDENTITY.agentProjectId,
  LOCAL_AGENT_IDENTITY.agentProjectId,
];

// ── token wire shapes ────────────────────────────────────────────────────────

const ISSUER = "zo-api";
const AGENT_TOKEN_TYP = "zo-agent";
const EVAL_AGENT_TOKEN_TYP = "zo-eval-agent";
const SESSION_CAPABILITY_TYP = "zo-session-capability";
const CUSTOM_CHANNEL_CAPABILITY_TYP = "zo-custom-channel-capability";
export const CUSTOM_CHANNEL_CAPABILITY_AUDIENCE = "zo-custom-channel-bridge";
const STATE_SQL_CAPABILITY_TYP = "zo-state-sql";
const STATE_SQL_CAPABILITY_AUDIENCE = "zo-state-sql-broker";

/** What the agent token asserts about the actor. */
export interface AgentTokenClaims {
  readonly agentProjectId: string;
  readonly ownerOrgId: string;
  readonly deploymentId?: string;
}

/**
 * Purpose-bound credential for an ephemeral eval candidate.
 *
 * It deliberately has a different JWT `typ` from {@link AgentTokenClaims}:
 * normal runtime routes verify only `zo-agent`, so an eval candidate cannot
 * reach live state, sandboxes, or connections with this bearer. The AI gateway
 * and eval-mock broker opt into this narrower credential explicitly.
 */
export interface EvalAgentTokenClaims {
  readonly agentProjectId: string;
  readonly ownerOrgId: string;
  readonly evalRunId: string;
  readonly agentVersionId: string;
}

interface SessionCapabilityBaseClaims {
  readonly agentProjectId: string;
  readonly deploymentId: string;
  /** Present when the trusted channel already knows the Eve session id. */
  readonly eveSessionId?: string;
}

/**
 * Session subject claims. The `userId` arm is the deployed v1 wire shape and
 * remains readable; new callers use the explicit discriminated `subject` arm.
 */
export type SessionCapabilityClaims = SessionCapabilityBaseClaims & (
  | { readonly userId: string; readonly subject?: never }
  | { readonly userId?: never; readonly subject: TrustedSubject }
);

export type CustomChannelCapabilityOperation =
  | "session.lifecycle"
  | "session.output";

/** One API-owned dispatch and the callbacks that exact turn may perform. */
export interface CustomChannelCapabilityClaims {
  readonly agentProjectId: string;
  readonly deploymentId: string;
  readonly customChannelId: string;
  readonly inboxEventId: string;
  readonly externalChannelSessionId: string;
  readonly externalPrincipalId: string;
  readonly lifecycleGeneration: number;
  readonly nonce: string;
  readonly operations: readonly CustomChannelCapabilityOperation[];
}

/** Broker-derived identity for one embedded SQL handle. No paths or provider credentials. */
export interface StateSqlCapabilityClaims {
  readonly agentProjectId: string;
  readonly ownerOrgId: string;
  readonly deploymentId?: string;
  readonly declarationName: string;
  readonly storeId: string;
  readonly stateInstanceId: string;
  readonly sandboxResourceId: string;
  readonly access: "rw";
  readonly partition: "none";
  readonly expectedFence: number;
  readonly eveSessionId?: string;
}

/** Seconds-since-epoch clock, injected so tests are deterministic. */
export type Clock = () => number;

const defaultClock: Clock = () => Math.floor(Date.now() / 1000);

/** Encode the HMAC secret for jose's Web Crypto key input. A string is
 * UTF-8-encoded; raw bytes (an HKDF-derived key) pass through unchanged. */
function key(secret: string | Uint8Array): Uint8Array {
  return typeof secret === "string" ? new TextEncoder().encode(secret) : secret;
}

function asString(v: unknown): string | undefined {
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

// ── mint ─────────────────────────────────────────────────────────────────────

export interface MintAgentTokenInput {
  readonly claims: AgentTokenClaims;
  readonly secret: string;
  /** Token lifetime in seconds. */
  readonly ttlSeconds: number;
  readonly clock?: Clock;
}

/** Mint the agent token (the actor credential injected into a runtime's env). */
export async function mintAgentToken(input: MintAgentTokenInput): Promise<string> {
  const now = (input.clock ?? defaultClock)();
  const payload: JWTPayload = {
    typ: AGENT_TOKEN_TYP,
    agentProjectId: input.claims.agentProjectId,
    ownerOrgId: input.claims.ownerOrgId,
    ...(input.claims.deploymentId ? { deploymentId: input.claims.deploymentId } : {}),
  };
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setIssuedAt(now)
    .setExpirationTime(now + input.ttlSeconds)
    .sign(key(input.secret));
}

/** Mint the short-lived, purpose-bound credential injected into an eval build. */
export async function mintEvalAgentToken(input: {
  readonly claims: EvalAgentTokenClaims;
  readonly secret: string;
  readonly ttlSeconds: number;
  readonly clock?: Clock;
}): Promise<string> {
  const now = (input.clock ?? defaultClock)();
  return new SignJWT({
    typ: EVAL_AGENT_TOKEN_TYP,
    agentProjectId: input.claims.agentProjectId,
    ownerOrgId: input.claims.ownerOrgId,
    evalRunId: input.claims.evalRunId,
    agentVersionId: input.claims.agentVersionId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setIssuedAt(now)
    .setExpirationTime(now + input.ttlSeconds)
    .sign(key(input.secret));
}

export async function mintSessionCapability(input: {
  readonly claims: SessionCapabilityClaims;
  readonly secret: string;
  readonly ttlSeconds: number;
  readonly clock?: Clock;
}): Promise<string> {
  const now = (input.clock ?? defaultClock)();
  const subjectClaims = "subject" in input.claims
    ? input.claims.subject.kind === "zo_user"
      ? { subjectKind: "zo_user", subjectId: input.claims.subject.userId }
      : {
          subjectKind: "external_principal",
          subjectId: input.claims.subject.externalPrincipalId,
        }
    : { userId: input.claims.userId };
  return new SignJWT({
    typ: SESSION_CAPABILITY_TYP,
    ...subjectClaims,
    agentProjectId: input.claims.agentProjectId,
    deploymentId: input.claims.deploymentId,
    ...(input.claims.eveSessionId === undefined
      ? {}
      : { eveSessionId: input.claims.eveSessionId }),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setIssuedAt(now)
    .setExpirationTime(now + input.ttlSeconds)
    .sign(key(input.secret));
}

/** Mint a purpose-bound capability for one normalized custom-channel turn. */
export async function mintCustomChannelCapability(input: {
  readonly claims: CustomChannelCapabilityClaims;
  readonly secret: string;
  readonly ttlSeconds: number;
  readonly clock?: Clock;
}): Promise<string> {
  const now = (input.clock ?? defaultClock)();
  return new SignJWT({
    typ: CUSTOM_CHANNEL_CAPABILITY_TYP,
    ...input.claims,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setAudience(CUSTOM_CHANNEL_CAPABILITY_AUDIENCE)
    .setIssuedAt(now)
    .setExpirationTime(now + input.ttlSeconds)
    .sign(key(input.secret));
}

/** Mint a purpose-bound capability accepted only by the local SQL broker route. */
export async function mintStateSqlCapability(input: {
  readonly claims: StateSqlCapabilityClaims;
  readonly secret: string;
  readonly ttlSeconds: number;
  readonly clock?: Clock;
}): Promise<string> {
  const now = (input.clock ?? defaultClock)();
  return new SignJWT({
    typ: STATE_SQL_CAPABILITY_TYP,
    ...input.claims,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setAudience(STATE_SQL_CAPABILITY_AUDIENCE)
    .setIssuedAt(now)
    .setExpirationTime(now + input.ttlSeconds)
    .sign(key(input.secret));
}

// ── verify ───────────────────────────────────────────────────────────────────

/** Verify the agent token's signature, issuer, expiry, and `typ`. Returns the claims,
 * or `null` when the token is invalid/expired/wrong-typ. */
export async function verifyAgentToken(
  token: string,
  secret: string,
  clock: Clock = defaultClock,
): Promise<AgentTokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      currentDate: new Date(clock() * 1000),
    });
    if (payload.typ !== AGENT_TOKEN_TYP) return null;
    const agentProjectId = asString(payload.agentProjectId);
    const ownerOrgId = asString(payload.ownerOrgId);
    if (!agentProjectId || !ownerOrgId) return null;
    const deploymentId = asString(payload.deploymentId);
    return { agentProjectId, ownerOrgId, ...(deploymentId ? { deploymentId } : {}) };
  } catch {
    return null;
  }
}

/**
 * Verify an eval candidate credential. A normal `zo-agent` token is rejected,
 * keeping the mock broker's trust boundary separate from the live runtime.
 */
export async function verifyEvalAgentToken(
  token: string,
  secret: string,
  clock: Clock = defaultClock,
): Promise<EvalAgentTokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      currentDate: new Date(clock() * 1000),
    });
    if (payload.typ !== EVAL_AGENT_TOKEN_TYP) return null;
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

/**
 * The three-way capability verdict. `expired` is deliberately distinct from
 * `invalid`: jose verifies the signature BEFORE claim validation, so an expired
 * capability is authentic-but-stale — eve latches the bootstrap proof in durable
 * session auth, and a scheduled or late turn legitimately replays it past its TTL.
 * A stale proof grants nothing (same as absent); only a forged/malformed one is
 * evidence of a bad caller.
 */
export type SessionCapabilityVerification =
  | { readonly outcome: "verified"; readonly claims: SessionCapabilityClaims }
  /**
   * Signature VALID, freshness window past. Carries the claims: jose verifies
   * the signature before enforcing `exp`, so an expired token is still an
   * authentic statement this service once made — M6 actor capture attributes
   * from it (a hook may deliver late), while request-path callers keep
   * treating it as null via `verifySessionCapability`.
   */
  | { readonly outcome: "expired"; readonly claims: SessionCapabilityClaims }
  | { readonly outcome: "invalid" };

export async function inspectSessionCapability(
  token: string,
  secret: string,
  clock: Clock = defaultClock,
): Promise<SessionCapabilityVerification> {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      currentDate: new Date(clock() * 1000),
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

/** The shared field validation over a (signature-checked) payload. */
function sessionCapabilityClaimsOf(
  payload: Record<string, unknown>,
): SessionCapabilityClaims | null {
  if (payload.typ !== SESSION_CAPABILITY_TYP) return null;
  const legacyUserId = asString(payload.userId);
  const subjectKind = asString(payload.subjectKind);
  const subjectId = asString(payload.subjectId);
  const agentProjectId = asString(payload.agentProjectId);
  const deploymentId = asString(payload.deploymentId);
  const eveSessionId =
    payload.eveSessionId === undefined ? undefined : asString(payload.eveSessionId);
  if (
    !agentProjectId ||
    !deploymentId ||
    (payload.eveSessionId !== undefined && eveSessionId === undefined)
  ) {
    return null;
  }
  const hasLegacySubject = legacyUserId !== undefined;
  const hasExplicitSubject = subjectKind !== undefined || subjectId !== undefined;
  if (hasLegacySubject === hasExplicitSubject) return null;
  let subjectClaims:
    | { readonly userId: string }
    | { readonly subject: TrustedSubject };
  if (legacyUserId !== undefined) {
    subjectClaims = { userId: legacyUserId };
  } else if (subjectKind === "zo_user" && subjectId !== undefined) {
    subjectClaims = { subject: { kind: "zo_user", userId: subjectId } };
  } else if (subjectKind === "external_principal" && subjectId !== undefined) {
    subjectClaims = {
      subject: { kind: "external_principal", externalPrincipalId: subjectId },
    };
  } else {
    return null;
  }
  return {
    ...subjectClaims,
    agentProjectId,
    deploymentId,
    ...(eveSessionId === undefined ? {} : { eveSessionId }),
  };
}

export async function verifySessionCapability(
  token: string,
  secret: string,
  clock: Clock = defaultClock,
): Promise<SessionCapabilityClaims | null> {
  const verification = await inspectSessionCapability(token, secret, clock);
  return verification.outcome === "verified" ? verification.claims : null;
}

function isCustomChannelOperation(
  value: unknown,
): value is CustomChannelCapabilityOperation {
  return value === "session.lifecycle" || value === "session.output";
}

/** Verify the signature, purpose, audience, expiry, and complete dispatch binding. */
export async function verifyCustomChannelCapability(
  token: string,
  secret: string,
  clock: Clock = defaultClock,
): Promise<CustomChannelCapabilityClaims | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      audience: CUSTOM_CHANNEL_CAPABILITY_AUDIENCE,
      currentDate: new Date(clock() * 1000),
    });
    if (payload.typ !== CUSTOM_CHANNEL_CAPABILITY_TYP) return null;
    const agentProjectId = asString(payload.agentProjectId);
    const deploymentId = asString(payload.deploymentId);
    const customChannelId = asString(payload.customChannelId);
    const inboxEventId = asString(payload.inboxEventId);
    const externalChannelSessionId = asString(payload.externalChannelSessionId);
    const externalPrincipalId = asString(payload.externalPrincipalId);
    const nonce = asString(payload.nonce);
    const operations = payload.operations;
    if (
      agentProjectId === undefined ||
      deploymentId === undefined ||
      customChannelId === undefined ||
      inboxEventId === undefined ||
      externalChannelSessionId === undefined ||
      externalPrincipalId === undefined ||
      nonce === undefined ||
      typeof payload.lifecycleGeneration !== "number" ||
      !Number.isSafeInteger(payload.lifecycleGeneration) ||
      payload.lifecycleGeneration <= 0 ||
      !Array.isArray(operations) ||
      operations.length === 0 ||
      operations.length > 2 ||
      !operations.every(isCustomChannelOperation) ||
      new Set(operations).size !== operations.length
    ) return null;
    return {
      agentProjectId,
      deploymentId,
      customChannelId,
      inboxEventId,
      externalChannelSessionId,
      externalPrincipalId,
      lifecycleGeneration: payload.lifecycleGeneration,
      nonce,
      operations,
    };
  } catch {
    return null;
  }
}

export interface CustomChannelCapabilityBinding {
  readonly agentProjectId: string;
  readonly deploymentId: string;
  readonly customChannelId: string;
  readonly inboxEventId: string;
  readonly externalChannelSessionId: string;
  readonly externalPrincipalId: string;
  readonly lifecycleGeneration: number;
}

/** Bind verified claims to live database ownership and one allowed callback operation. */
export function customChannelCapabilityAllows(
  claims: CustomChannelCapabilityClaims,
  expected: CustomChannelCapabilityBinding,
  operation: CustomChannelCapabilityOperation,
): boolean {
  return claims.agentProjectId === expected.agentProjectId &&
    claims.deploymentId === expected.deploymentId &&
    claims.customChannelId === expected.customChannelId &&
    claims.inboxEventId === expected.inboxEventId &&
    claims.externalChannelSessionId === expected.externalChannelSessionId &&
    claims.externalPrincipalId === expected.externalPrincipalId &&
    claims.lifecycleGeneration === expected.lifecycleGeneration &&
    claims.operations.includes(operation);
}

/** Verify and parse an opaque local SQL capability. */
export async function verifyStateSqlCapability(
  token: string,
  secret: string,
  clock: Clock = defaultClock,
): Promise<StateSqlCapabilityClaims | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      audience: STATE_SQL_CAPABILITY_AUDIENCE,
      currentDate: new Date(clock() * 1000),
    });
    if (payload.typ !== STATE_SQL_CAPABILITY_TYP) return null;
    const agentProjectId = asString(payload.agentProjectId);
    const ownerOrgId = asString(payload.ownerOrgId);
    const declarationName = asString(payload.declarationName);
    const storeId = asString(payload.storeId);
    const stateInstanceId = asString(payload.stateInstanceId);
    const sandboxResourceId = asString(payload.sandboxResourceId);
    const deploymentId = payload.deploymentId === undefined
      ? undefined
      : asString(payload.deploymentId);
    const eveSessionId = payload.eveSessionId === undefined
      ? undefined
      : asString(payload.eveSessionId);
    if (
      agentProjectId === undefined || ownerOrgId === undefined ||
      declarationName === undefined || storeId === undefined ||
      stateInstanceId === undefined || sandboxResourceId === undefined ||
      (payload.deploymentId !== undefined && deploymentId === undefined) ||
      (payload.eveSessionId !== undefined && eveSessionId === undefined) ||
      payload.access !== "rw" || payload.partition !== "none" ||
      typeof payload.expectedFence !== "number" ||
      !Number.isSafeInteger(payload.expectedFence) || payload.expectedFence < 0
    ) {
      return null;
    }
    return {
      agentProjectId,
      ownerOrgId,
      ...(deploymentId === undefined ? {} : { deploymentId }),
      declarationName,
      storeId,
      stateInstanceId,
      sandboxResourceId,
      access: "rw",
      partition: "none",
      expectedFence: payload.expectedFence,
      ...(eveSessionId === undefined ? {} : { eveSessionId }),
    };
  } catch {
    return null;
  }
}

/** The actor facts a verified session capability must be consistent with. */
export interface TrustedSessionActor {
  readonly agentProjectId: string;
  readonly deploymentId?: string;
}

/**
 * Bind a VERIFIED session capability's claims to the resolved actor + request
 * session, producing the `trustedSession` binding, or `null` when the claims
 * don't match the actor/session (a misdirected or forged-for-another-agent
 * capability the caller must reject). Pure — the caller does the signature
 * grading (`inspectSessionCapability`) and passes only `verified` claims here.
 * Shared by the HMAC (`resolveAgentContext`) and Vercel OIDC runtime-auth paths
 * so both treat channel capabilities identically.
 */
export function bindTrustedSession(
  claims: SessionCapabilityClaims,
  actor: TrustedSessionActor,
  eveSessionId: string | undefined,
): TrustedSession | null {
  if (
    claims.agentProjectId !== actor.agentProjectId ||
    claims.deploymentId !== actor.deploymentId ||
    eveSessionId === undefined ||
    (claims.eveSessionId !== undefined && claims.eveSessionId !== eveSessionId)
  ) {
    return null;
  }
  const subject = "subject" in claims
    ? claims.subject
    : { kind: "zo_user" as const, userId: claims.userId };
  const binding: TrustedSessionBinding = claims.eveSessionId === undefined
    ? { binding: "bootstrap", unverifiedEveSessionId: eveSessionId }
    : { binding: "exact", eveSessionId };
  return subject.kind === "zo_user"
    ? { ...binding, subject, userId: subject.userId }
    : { ...binding, subject };
}

/**
 * Resolve a verified agent token into a `RuntimeAuthContext`, or `null` when the
 * token is invalid. `eveSessionId` is the session the runtime reports for this call
 * (per request — see the field doc); it's carried onto the context so consumers can
 * join to the `Conversation`. It's not part of the token and is not verified here.
 *
 * A presented session capability is graded, not pass/fail: an EXPIRED capability
 * (authentic signature, past its TTL) resolves the context WITHOUT `trustedSession`
 * — the runtime latches the proof in durable session auth, so old conversations
 * replay it on turns that never needed per-user identity, and rejecting the whole
 * request would take session-partitioned state down with it. Per-user state still
 * fails closed (absent `trustedSession` is the deny path). A forged, malformed, or
 * claim-mismatched capability remains a hard `null` reject.
 */
export async function resolveAgentContext(
  agentToken: string,
  secret: string,
  eveSessionId: string | undefined,
  sessionCapability: string | undefined,
  clock: Clock = defaultClock,
): Promise<RuntimeAuthContext | null> {
  const claims = await verifyAgentToken(agentToken, secret, clock);
  if (!claims) return null;
  let trustedSession: RuntimeAuthContext["trustedSession"];
  if (sessionCapability !== undefined) {
    const verification = await inspectSessionCapability(sessionCapability, secret, clock);
    if (verification.outcome === "invalid") return null;
    if (verification.outcome === "verified") {
      // A verified capability whose claims don't match the actor/session is a
      // hard reject (a capability minted for another agent/session).
      const bound = bindTrustedSession(verification.claims, claims, eveSessionId);
      if (bound === null) return null;
      trustedSession = bound;
    }
    // `expired`: authentic but stale — grants nothing, same as no capability.
  }
  return {
    actor: {
      kind: "agent",
      agentProjectId: claims.agentProjectId,
      ownerOrgId: claims.ownerOrgId,
      ...(claims.deploymentId ? { deploymentId: claims.deploymentId } : {}),
    },
    ...(eveSessionId ? { eveSessionId } : {}),
    ...(trustedSession === undefined ? {} : { trustedSession }),
  };
}

// ── identity bearer ──────────────────────────────────────────────────────────
//
// The second first-party token (credential A): a short-lived signed identity the
// browser carries on the Builder's eve traffic (`@zocomputer/auth-core`'s
// IDENTITY_BEARER_HEADER) asserting "this user is building this agent". Needed
// because eve's client fetch sends no credentials, so the builder eve-proxy can't
// see the WorkOS session cookie — the browser trades its cookie for this bearer
// over an authenticated `POST /agents/:id/builder/identity-token`, and the proxy
// verifies it offline, then injects the resolved identity as the plaintext
// `x-zo-initiator` header (credential B, below). apps/api both mints and verifies
// with its HKDF-derived identity-bearer key (`apps/api/src/lib/identity-bearer-key.ts`
// — NOT the legacy agent-token secret, so deleting that secret can't strand this
// token); web only ferries the opaque string. See
// plans/sachin/builder-initiator-binding-implementation.md.

const IDENTITY_BEARER_TYP = "zo-identity";

/** What the identity bearer asserts: which user is building which agent. */
export interface IdentityClaims {
  readonly userId: string;
  readonly agentId: string;
}

export interface MintIdentityBearerInput {
  readonly claims: IdentityClaims;
  /** HS256 key: the API's HKDF-derived builder-identity key (raw bytes). */
  readonly secret: string | Uint8Array;
  /** Bearer lifetime in seconds. */
  readonly ttlSeconds: number;
  readonly clock?: Clock;
}

/** Mint the identity bearer (the browser-side identity credential). */
export async function mintIdentityBearer(
  input: MintIdentityBearerInput,
): Promise<string> {
  const now = (input.clock ?? defaultClock)();
  const payload: JWTPayload = {
    typ: IDENTITY_BEARER_TYP,
    userId: input.claims.userId,
    agentId: input.claims.agentId,
  };
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setIssuedAt(now)
    .setExpirationTime(now + input.ttlSeconds)
    .sign(key(input.secret));
}

/** Verify an identity bearer's signature, issuer, expiry, and `typ`. Returns the
 * claims, or `null` when it's invalid/expired/wrong-typ (incl. an agent token
 * presented where an identity bearer belongs — `typ` keeps them unconfusable). */
export async function verifyIdentityBearer(
  bearer: string,
  secret: string | Uint8Array,
  clock: Clock = defaultClock,
): Promise<IdentityClaims | null> {
  try {
    const { payload } = await jwtVerify(bearer, key(secret), {
      issuer: ISSUER,
      currentDate: new Date(clock() * 1000),
    });
    if (payload.typ !== IDENTITY_BEARER_TYP) return null;
    const userId = asString(payload.userId);
    const agentId = asString(payload.agentId);
    if (!userId || !agentId) return null;
    return { userId, agentId };
  } catch {
    return null;
  }
}

// ── initiator header (proxy → Builder) ─────────────────────────────────────────
//
// Credential B: the plaintext identity the builder eve-proxy injects on the
// forwarded request after verifying the identity bearer (credential A). The
// Builder's channel auth reads it and stamps `session.auth.initiator`. Not signed
// — the Builder holds no secret and trusts it because only the edge-authenticated
// proxy can reach it (Deployment Protection). The proxy always strips any
// client-supplied value before setting its own. One JSON header so the identity
// is atomic: `parseInitiator` returns the whole `{ userId, agentId }` or `null`,
// never a half-present pair.

/** The proxy → Builder initiator header. */
export const INITIATOR_HEADER = "x-zo-initiator";

/** The initiator identity carried on `INITIATOR_HEADER`. */
export interface InitiatorIdentity {
  readonly userId: string;
  readonly agentId: string;
}

/** Turn subject injected only after the API authenticates the external request. */
export type TrustedSubjectIdentity =
  | {
      readonly kind: "zo_user";
      readonly userId: string;
      readonly agentId: string;
    }
  | {
      readonly kind: "external_principal";
      readonly externalPrincipalId: string;
      readonly agentId: string;
    };

/** Serialize one atomic API → channel subject header. */
export function formatTrustedSubject(identity: TrustedSubjectIdentity): string {
  return JSON.stringify(identity);
}

/** Parse the trusted-subject header; malformed or partial identities fail closed. */
export function parseTrustedSubject(
  value: string | null | undefined,
): TrustedSubjectIdentity | null {
  if (!value) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const record = parsed as Record<string, unknown>;
  if (typeof record.agentId !== "string" || record.agentId.length === 0) return null;
  if (
    record.kind === "zo_user" &&
    typeof record.userId === "string" &&
    record.userId.length > 0
  ) {
    return { kind: "zo_user", userId: record.userId, agentId: record.agentId };
  }
  if (
    record.kind === "external_principal" &&
    typeof record.externalPrincipalId === "string" &&
    record.externalPrincipalId.length > 0
  ) {
    return {
      kind: "external_principal",
      externalPrincipalId: record.externalPrincipalId,
      agentId: record.agentId,
    };
  }
  return null;
}

/** Serialize the initiator identity for `INITIATOR_HEADER`. */
export function formatInitiator(identity: InitiatorIdentity): string {
  return JSON.stringify({ userId: identity.userId, agentId: identity.agentId });
}

/** Parse-then-narrow the `INITIATOR_HEADER` value; `null` on absent/malformed. */
export function parseInitiator(value: string | null | undefined): InitiatorIdentity | null {
  if (!value) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const { userId, agentId } = parsed as Record<string, unknown>;
  if (typeof userId !== "string" || !userId) return null;
  if (typeof agentId !== "string" || !agentId) return null;
  return { userId, agentId };
}

// ── request-time runtime credential (Vercel OIDC / local) ─────────────────────

export {
  type CredentialEnv,
  credentialHeaders,
  currentInvocationOidcToken,
  currentRuntimeCredential,
  defaultCredentialEnv,
  LOCAL_AGENT_ENV,
  LOCAL_AGENT_HEADER,
  resolveRuntimeCredential,
  type RuntimeCredential,
  VERCEL_DEPLOYMENT_HINT_HEADER,
  VERCEL_OIDC_HEADER,
} from "./runtime-credential";
