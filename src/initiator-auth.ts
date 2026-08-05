import type { AuthFn } from "eve/channels/auth";

// The Zo channel auth for agents that live behind a Zo identity-injecting
// proxy (apps/api's builder eve-proxy and the tenant runtime router). The
// proxy verifies the browser's signed identity bearer and injects the resolved
// `{ userId, agentId }` as the trusted plaintext `x-zo-initiator` header; this
// AuthFn turns it into the session's durable `initiator` SessionAuthContext.
//
// The agent holds no secret and does NOT verify a signature — it trusts the
// header because only the edge-authenticated proxy can reach it (Vercel
// Deployment Protection; the proxy always strips a client-supplied value). An
// absent/malformed header returns null so a `none()` entry after this one in
// the channel's auth array degrades to anonymous (local dev, where there is no
// proxy to inject it) rather than 401ing.
//
// The header name + JSON shape MIRROR `@zocomputer/runtime-auth`'s
// `INITIATOR_HEADER`/`formatInitiator`/`parseInitiator` (the proxy side of the
// contract) — mirrored, not imported, so this package keeps zero
// `@zocomputer/*` deps (the same stance as `state.ts`'s vocabulary; rib's
// standalone `file:` install can't resolve workspace packages).

/** The proxy → agent initiator header (`@zocomputer/runtime-auth`'s INITIATOR_HEADER). */
export const INITIATOR_HEADER = "x-zo-initiator";
/** The trusted channel's opaque per-session user capability header. */
export const SESSION_CAPABILITY_HEADER = "x-zo-session-capability";
/** Eve auth attribute used to retain the opaque session capability. */
export const SESSION_CAPABILITY_ATTRIBUTE = "zoSessionCapability";
/** API → hosted-channel identified-subject header. */
export const TRUSTED_SUBJECT_HEADER = "x-zo-trusted-subject";
/** Eve auth attribute discriminating Zo users from external principals. */
export const TRUSTED_SUBJECT_KIND_ATTRIBUTE = "zoSubjectKind";
/** Eve auth attribute carrying the opaque external-principal id. */
export const EXTERNAL_PRINCIPAL_ATTRIBUTE = "zoExternalPrincipalId";
/** Purpose-bound API ↔ generic-channel capability header. */
export const CUSTOM_CHANNEL_CAPABILITY_HEADER = "x-zo-custom-channel-capability";
/** Eve auth attribute retaining the opaque custom-channel capability. */
export const CUSTOM_CHANNEL_CAPABILITY_ATTRIBUTE = "zoCustomChannelCapability";

/** The initiator identity carried on `INITIATOR_HEADER`. */
export interface InitiatorIdentity {
  readonly userId: string;
  readonly agentId: string;
}

/** Mirror of runtime-auth's API-injected turn subject. */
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

/** Project a trusted subject into Eve without classifying an external sender as a Zo user. */
export function trustedSubjectSessionAuth(
  identity: TrustedSubjectIdentity,
  sessionCapability: string | null,
  customChannelCapability: string | null = null,
) {
  const capabilityAttributes = sessionCapability === null
    ? {}
    : { [SESSION_CAPABILITY_ATTRIBUTE]: sessionCapability };
  const customChannelAttributes = customChannelCapability === null
    ? {}
    : { [CUSTOM_CHANNEL_CAPABILITY_ATTRIBUTE]: customChannelCapability };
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
        ...customChannelAttributes,
      },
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
      ...customChannelAttributes,
    },
  };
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

/** AuthFn that reads `x-zo-initiator` into the session's initiator identity. */
export const initiatorAuth: AuthFn = (request) => {
  const identity = parseInitiator(request.headers.get(INITIATOR_HEADER));
  if (!identity) return null;
  const sessionCapability =
    request.headers.get(SESSION_CAPABILITY_HEADER)?.trim() || null;
  return {
    principalId: identity.userId,
    principalType: "user",
    authenticator: "zo-initiator",
    subject: identity.userId,
    attributes: {
      agentId: identity.agentId,
      ...(sessionCapability === null
        ? {}
        : { [SESSION_CAPABILITY_ATTRIBUTE]: sessionCapability }),
    },
  };
};

/** What a tool/hook reads off `session.auth.initiator` to authorize its work. */
export interface InitiatorReadable {
  readonly attributes?: Readonly<Record<string, string | readonly string[]>>;
  readonly subject?: string;
}

/**
 * Pull `{ userId, agentId }` off a session's `initiator` SessionAuthContext, or
 * `null` when it's absent (local dev, unscoped session) or malformed —
 * `agentId` from `attributes.agentId`, `userId` from `subject` (matching
 * `initiatorAuth` above).
 */
export function readInitiator(
  initiator: InitiatorReadable | null | undefined,
): InitiatorIdentity | null {
  if (!initiator) return null;
  const agentId = initiator.attributes?.agentId;
  const userId = initiator.subject;
  if (typeof agentId !== "string" || !agentId) return null;
  if (typeof userId !== "string" || !userId) return null;
  return { userId, agentId };
}

/** Read the trusted channel capability, preferring fresh auth over the initiator. */
export function readSessionCapability(
  current: InitiatorReadable | null | undefined,
  initiator: InitiatorReadable | null | undefined,
): string | undefined {
  return capabilityFromAuth(current) ?? capabilityFromAuth(initiator);
}

function capabilityFromAuth(
  value: InitiatorReadable | null | undefined,
): string | undefined {
  const capability = value?.attributes?.[SESSION_CAPABILITY_ATTRIBUTE];
  return typeof capability === "string" && capability.trim().length > 0
    ? capability
    : undefined;
}

// ── Vercel OIDC caller-subject gate (shared by the channel owners) ────────────
//
// A hosted channel trusts `x-zo-initiator` ONLY when the (already
// signature-verified) caller is Zo's API — its OIDC token's `sub` matches a
// configured API subject. eve's `verifyVercelOidc` ALSO accepts the agent's OWN
// project token (the always-on current-project bypass) for internal/subagent
// calls; those must NOT be able to assert a user initiator, or a tenant could
// forge one with its own project's token. This gate is the security-critical
// decision, factored here so the tenant seed and Builder channel share ONE
// tested implementation instead of diverging copies. Pure (no `eve` import).

/** Parse the comma-separated `ZO_API_OIDC_SUBJECTS` env into trimmed matchers. */
export function parseApiSubjects(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** IAM-style `*`-wildcard match of a Vercel `sub` against a subject pattern. */
function subjectMatches(sub: string, pattern: string): boolean {
  const escaped = pattern
    .split("*")
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${escaped}$`).test(sub);
}

/** The `sub` claim of an already-signature-verified JWT; `null` on malformed. */
function verifiedTokenSubject(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const payload: unknown = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8"),
    );
    if (typeof payload !== "object" || payload === null) return null;
    const sub = (payload as Record<string, unknown>).sub;
    return typeof sub === "string" ? sub : null;
  } catch {
    return null;
  }
}

/**
 * Whether an already-verified `token`'s `sub` matches one of the configured API
 * `subjects` — i.e. the caller is Zo's API, not the agent's own current-project
 * bypass token. The channel owner calls this AFTER `verifyVercelOidc` succeeds,
 * and only trusts `x-zo-initiator` when it returns `true`.
 */
export function isVerifiedApiCaller(
  token: string,
  subjects: readonly string[],
): boolean {
  const sub = verifiedTokenSubject(token);
  return sub !== null && subjects.some((s) => subjectMatches(sub, s));
}
