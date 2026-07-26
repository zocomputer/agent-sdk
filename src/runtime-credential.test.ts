import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  AGENT_TOKEN_HEADER,
  ALL_CREDENTIAL_HEADERS,
  LOCAL_AGENT_HEADER,
  VERCEL_OIDC_HEADER,
  applyRuntimeCredentialHeaders,
  runtimeCredentialHeaders,
} from "./runtime-credential";

const ENV_KEYS = [
  "ZO_RUNTIME_OIDC",
  "VERCEL_OIDC_TOKEN",
  "ZO_AGENT_TOKEN",
  "ZO_LOCAL_AGENT_ID",
  "VERCEL_DEPLOYMENT_ID",
] as const;

const CONTEXT_SYMBOL = Symbol.for("@vercel/request-context");

describe("runtime-credential (agent-sdk mirror)", () => {
  const saved: Record<string, string | undefined> = {};
  let savedContext: unknown;

  beforeEach(() => {
    for (const k of ENV_KEYS) {
      saved[k] = process.env[k];
      delete process.env[k];
    }
    // A clean process has no invocation context (the sandbox case), so the
    // sandbox `VERCEL_OIDC_TOKEN` branch is exercised deterministically.
    savedContext = (globalThis as Record<symbol, unknown>)[CONTEXT_SYMBOL];
    delete (globalThis as Record<symbol, unknown>)[CONTEXT_SYMBOL];
  });

  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    if (savedContext === undefined) {
      delete (globalThis as Record<symbol, unknown>)[CONTEXT_SYMBOL];
    } else {
      (globalThis as Record<symbol, unknown>)[CONTEXT_SYMBOL] = savedContext;
    }
  });

  test("sandbox OIDC token wins when ZO_RUNTIME_OIDC is set and there is no context", () => {
    process.env.ZO_RUNTIME_OIDC = "1";
    process.env.VERCEL_OIDC_TOKEN = "oidc-tok";
    expect(runtimeCredentialHeaders()).toEqual({ [VERCEL_OIDC_HEADER]: "oidc-tok" });
  });

  test("legacy ZO_AGENT_TOKEN is used when OIDC is not enabled", () => {
    process.env.ZO_AGENT_TOKEN = "hmac-tok";
    expect(runtimeCredentialHeaders()).toEqual({ [AGENT_TOKEN_HEADER]: "hmac-tok" });
  });

  test("reserved local agent id is the lowest-precedence credential", () => {
    process.env.ZO_LOCAL_AGENT_ID = "agt_local";
    expect(runtimeCredentialHeaders()).toEqual({ [LOCAL_AGENT_HEADER]: "agt_local" });
  });

  test("nothing present → empty", () => {
    expect(runtimeCredentialHeaders()).toEqual({});
  });

  test("apply sets the ambient OIDC credential and clears any stale credential header", () => {
    process.env.ZO_RUNTIME_OIDC = "1";
    process.env.VERCEL_OIDC_TOKEN = "oidc-tok";
    const headers = new Headers();
    headers.set(AGENT_TOKEN_HEADER, "stale"); // must be cleared
    applyRuntimeCredentialHeaders(headers, "explicit"); // explicit ignored when ambient present
    expect(headers.get(VERCEL_OIDC_HEADER)).toBe("oidc-tok");
    expect(headers.get(AGENT_TOKEN_HEADER)).toBeNull();
  });

  test("apply falls back to an explicit (trimmed) token only when ambient is empty", () => {
    const headers = new Headers();
    applyRuntimeCredentialHeaders(headers, "  explicit-tok  ");
    expect(headers.get(AGENT_TOKEN_HEADER)).toBe("explicit-tok");
  });

  test("apply with no ambient and no explicit token sets no credential header", () => {
    const headers = new Headers();
    applyRuntimeCredentialHeaders(headers, undefined);
    for (const h of ALL_CREDENTIAL_HEADERS) expect(headers.get(h)).toBeNull();
  });
});
