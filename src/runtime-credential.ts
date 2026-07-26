// The runtime credential the external-state clients present to the Zo API's
// state broker (`POST /state/handles`), resolved PER REQUEST.
//
// Self-contained by the same rule as `@zocomputer/runtime-ai`'s
// `credential-fetch.ts`: agent-sdk is vendored source-only into the deployed
// agent's working copy and carries no `@zocomputer/*` dependency, so it MIRRORS
// `@zocomputer/runtime-auth`'s credential contract (header names + the
// context/env readers) rather than importing it. The canonical, unit-tested
// source of this logic is `@zocomputer/runtime-auth`'s `runtime-credential.ts`
// (and its byte-twin `@zocomputer/runtime-ai`'s `credential-fetch.ts`); keep the
// three in lockstep.

/** Mirrors `@zocomputer/runtime-auth`'s `VERCEL_OIDC_HEADER`. */
export const VERCEL_OIDC_HEADER = "x-zo-vercel-oidc";
/** Mirrors `@zocomputer/runtime-auth`'s `VERCEL_DEPLOYMENT_HINT_HEADER`. */
export const VERCEL_DEPLOYMENT_HINT_HEADER = "x-zo-vercel-deployment-id";
/** Mirrors `@zocomputer/runtime-auth`'s `LOCAL_AGENT_HEADER`. */
export const LOCAL_AGENT_HEADER = "x-zo-local-agent";
/** Mirrors `@zocomputer/runtime-auth`'s legacy `AGENT_TOKEN_HEADER` (migration only). */
export const AGENT_TOKEN_HEADER = "x-zo-agent-token";

/** Every credential header — cleared before the one chosen credential is set. */
export const ALL_CREDENTIAL_HEADERS = [
  VERCEL_OIDC_HEADER,
  VERCEL_DEPLOYMENT_HINT_HEADER,
  LOCAL_AGENT_HEADER,
  AGENT_TOKEN_HEADER,
];

/**
 * The headers of the live Vercel invocation context, or `null` when there is no
 * context. Read structurally off the request-context symbol so no `@vercel/*`
 * dependency is needed; never throws (a shape change degrades to `null`).
 * PRESENCE (not the token) is the hosted-vs-sandbox discriminator.
 */
function invocationContextHeaders(): Record<string, unknown> | null {
  const holder = (globalThis as Record<symbol, unknown>)[
    Symbol.for("@vercel/request-context")
  ];
  if (typeof holder !== "object" || holder === null) return null;
  const get = (holder as { get?: unknown }).get;
  if (typeof get !== "function") return null;
  let ctx: unknown;
  try {
    ctx = get.call(holder);
  } catch {
    return null;
  }
  if (typeof ctx !== "object" || ctx === null) return null;
  const headers = (ctx as { headers?: unknown }).headers;
  if (typeof headers !== "object" || headers === null) return null;
  return headers as Record<string, unknown>;
}

/** The trimmed OIDC token from context headers; blank/absent → `undefined`. */
function oidcTokenFromHeaders(
  headers: Record<string, unknown>,
): string | undefined {
  const token = headers["x-vercel-oidc-token"];
  if (typeof token !== "string") return undefined;
  const trimmed = token.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function trimmedEnv(name: string): string | undefined {
  const v = process.env[name];
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : undefined;
}

function oidcHeaders(token: string): Record<string, string> {
  const hint = trimmedEnv("VERCEL_DEPLOYMENT_ID");
  return {
    [VERCEL_OIDC_HEADER]: token,
    ...(hint ? { [VERCEL_DEPLOYMENT_HINT_HEADER]: hint } : {}),
  };
}

/**
 * The single credential for the current request. Exactly ONE is chosen (the API
 * rejects a request carrying more than one), by precedence: a live invocation
 * OIDC token (hosted) → a sandbox-injected `VERCEL_OIDC_TOKEN` (used only when
 * there is NO invocation context) → the legacy `ZO_AGENT_TOKEN` HMAC (migration;
 * removed once every runtime is on OIDC) → a reserved local agent id. `{}` when
 * nothing is present. See `credential-fetch.ts` for the full ordering rationale.
 */
export function runtimeCredentialHeaders(): Record<string, string> {
  if (trimmedEnv("ZO_RUNTIME_OIDC") !== undefined) {
    const contextHeaders = invocationContextHeaders();
    if (contextHeaders) {
      const invocation = oidcTokenFromHeaders(contextHeaders);
      if (invocation) return oidcHeaders(invocation);
      // Context present but no token: DON'T read the stale build-time env; fall
      // through to the legacy credential.
    } else {
      const sandbox = trimmedEnv("VERCEL_OIDC_TOKEN");
      if (sandbox) return oidcHeaders(sandbox);
    }
  }

  const legacy = trimmedEnv("ZO_AGENT_TOKEN");
  if (legacy) return { [AGENT_TOKEN_HEADER]: legacy };

  const local = trimmedEnv("ZO_LOCAL_AGENT_ID");
  if (local) return { [LOCAL_AGENT_HEADER]: local };

  return {};
}

/**
 * Apply EXACTLY the current runtime credential to `headers`: clear every
 * credential header, then set the single ambient one. When no ambient credential
 * resolves and an explicit legacy `agentToken` is supplied (a caller that still
 * threads a token — tests, non-OIDC flows), it rides as the legacy header; the
 * ambient OIDC/local credential always wins when present so a mid-migration
 * hosted agent presents OIDC, never a stale threaded token.
 */
export function applyRuntimeCredentialHeaders(
  headers: Headers,
  explicitAgentToken?: string | null,
): void {
  for (const name of ALL_CREDENTIAL_HEADERS) headers.delete(name);
  const ambient = runtimeCredentialHeaders();
  if (Object.keys(ambient).length > 0) {
    for (const [name, value] of Object.entries(ambient)) headers.set(name, value);
    return;
  }
  const legacy =
    typeof explicitAgentToken === "string" ? explicitAgentToken.trim() : "";
  if (legacy.length > 0) headers.set(AGENT_TOKEN_HEADER, legacy);
}
