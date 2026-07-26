import { describe, expect, test } from "bun:test";
import type { RuntimeCredential } from "../runtime-auth/index.ts";
import consentEnvelopeFixture from "../../fixtures/consent-envelope.fixture.json" with { type: "json" };
import {
  AGENT_TOKEN_HEADER,
  EVE_SESSION_HEADER,
  SESSION_CAPABILITY_HEADER,
  type FetchLike,
  parseSandboxAccess,
  parseSandboxConsentEnvelope,
  parseSandboxHandleAccess,
  parsePrewarmResult,
  requestScratchSandboxAccess,
  requestSnapshotPrewarm,
  SandboxBrokerError,
  SandboxConsentRequiredError,
} from "./api-client";

/** The runtime credential a caller injects; the client attaches it via the shared
 * credentialHeaders (OIDC-first). Trim/blank/absent handling lives in the resolver
 * (runtime-credential.test.ts), so client tests inject already-resolved credentials. */
const legacy = (token: string): RuntimeCredential => ({ kind: "legacy-agent-token", token });
const OIDC: RuntimeCredential = { kind: "vercel-oidc", token: "oidc.jwt", source: "request-context" };
const NO_CREDENTIAL: RuntimeCredential = { kind: "unavailable", reason: "test" };

/** Read a header off a fetch init in a way that works whether init.headers is a
 * plain object or a Headers — the client builds a plain object, but be robust. */
function header(init: RequestInit | undefined, name: string): string | undefined {
  const h = init?.headers;
  if (!h) return undefined;
  if (h instanceof Headers) return h.get(name) ?? undefined;
  return (h as Record<string, string>)[name];
}

/** The client always sends a JSON string body; narrow rather than blind `String()`
 * (RequestInit.body's real type covers Blob/ReadableStream/etc, which don't stringify meaningfully). */
function bodyText(init: RequestInit | undefined): string {
  return typeof init?.body === "string" ? init.body : "";
}

const SSH_ACCESS = {
  sandboxId: "sbx-1",
  sshHost: "ssh.app.daytona.io",
  sshUser: "tok",
  expiresAt: "2026-01-01T00:00:00.000Z",
};

/** A full `sandbox-daytona` state handle, as POST /state/handles returns for `scratch`. */
const HANDLE_BODY = {
  handleId: "hdl_1",
  declarationName: "scratch",
  interface: "exec",
  access: "rw",
  engine: "sandbox-daytona",
  storeId: "sto_1",
  stateInstanceId: "sti_1",
  partition: "session",
  sandboxResourceId: "sbr_1",
  rootPath: "/home/daytona",
  sandbox: SSH_ACCESS,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("parseSandboxConsentEnvelope", () => {
  test("parses the shared golden envelope with and without intentDivergenceNote", () => {
    expect(parseSandboxConsentEnvelope(consentEnvelopeFixture.valid)).toEqual(consentEnvelopeFixture.valid);
    expect(parseSandboxConsentEnvelope(consentEnvelopeFixture.validWithoutNote)).toEqual(consentEnvelopeFixture.validWithoutNote);
  });

  test("parses the envelope off a broker body with extra fields", () => {
    expect(parseSandboxConsentEnvelope(consentEnvelopeFixture.validWithExtraBrokerFields)).toEqual(consentEnvelopeFixture.valid);
  });

  test.each(consentEnvelopeFixture.invalid.map(({ name, input }) => [name, input] as const))(
    "rejects the shared invalid fixture: %s",
    (_name, input) => {
      expect(parseSandboxConsentEnvelope(input)).toBeNull();
    },
  );
});

describe("requestScratchSandboxAccess", () => {
  test("POSTs the scratch declaration to the broker and returns the scoped SSH access", async () => {
    const requests: Array<{ url: string; body: unknown }> = [];
    const fakeFetch = (async (url, init) => {
      requests.push({ url, body: JSON.parse(bodyText(init)) });
      return jsonResponse(HANDLE_BODY);
    }) satisfies FetchLike;

    const access = await requestScratchSandboxAccess({
      apiBaseUrl: "http://api.test",
      eveSessionKey: "ses-abc",
      fetch: fakeFetch,
    });

    expect(access).toEqual(SSH_ACCESS);
    const request = requests[0];
    if (request === undefined) throw new Error("scratch broker request was not captured");
    expect(request.url).toBe("http://api.test/state/handles");
    // scratch declaration + sandbox-engine hints so an unbound declaration
    // zero-configs onto the sandbox engine, not the broker's R2 default.
    expect(request.body).toEqual({
      declarationName: "scratch",
      interface: "exec",
      access: "rw",
      suggestedDefaults: { engine: "sandbox-daytona", partition: "session" },
    });
  });

  test("sends the eve session on its header only, never in the body (the trusted session key)", async () => {
    const requests: Array<{ body: unknown; init: RequestInit | undefined }> = [];
    const fakeFetch = (async (_url, init) => {
      requests.push({ body: JSON.parse(bodyText(init)), init });
      return jsonResponse(HANDLE_BODY);
    }) satisfies FetchLike;

    await requestScratchSandboxAccess({
      apiBaseUrl: "http://api.test",
      eveSessionKey: "ses-abc",
      sessionCapability: "signed-session-capability",
      fetch: fakeFetch,
    });

    const request = requests[0];
    if (request === undefined) throw new Error("scratch broker request was not captured");
    expect(header(request.init, EVE_SESSION_HEADER)).toBe("ses-abc");
    expect(header(request.init, SESSION_CAPABILITY_HEADER)).toBe(
      "signed-session-capability",
    );
    // No body eveSessionKey → never trips the route's header/body mismatch guard.
    expect(request.body).not.toHaveProperty("eveSessionKey");
  });


  test("trims the eve session header and omits it when blank", async () => {
    const seen: Array<RequestInit | undefined> = [];
    const fakeFetch = (async (_url, init) => {
      seen.push(init);
      return jsonResponse(HANDLE_BODY);
    }) satisfies FetchLike;

    await requestScratchSandboxAccess({
      apiBaseUrl: "http://api.test",
      eveSessionKey: "  ses-trimmed  ",
      fetch: fakeFetch,
    });
    await requestScratchSandboxAccess({
      apiBaseUrl: "http://api.test",
      eveSessionKey: "   ",
      fetch: fakeFetch,
    });

    expect(header(seen[0], EVE_SESSION_HEADER)).toBe("ses-trimmed");
    expect(header(seen[1], EVE_SESSION_HEADER)).toBeUndefined();
  });

  test("attaches the agent token as the dedicated header when provided", async () => {
    let init: RequestInit | undefined;
    const fakeFetch = (async (_url, i) => {
      init = i;
      return jsonResponse(HANDLE_BODY);
    }) satisfies FetchLike;

    await requestScratchSandboxAccess({
      apiBaseUrl: "http://api.test",
      eveSessionKey: "ses-abc",
      credential: legacy("agent.jwt.value"),
      fetch: fakeFetch,
    });

    expect(header(init, AGENT_TOKEN_HEADER)).toBe("agent.jwt.value");
    // Never put it on Authorization (reserved for a WorkOS session).
    expect(header(init, "authorization")).toBeUndefined();
  });

  test("a Vercel OIDC credential rides on x-zo-vercel-oidc, not the legacy header", async () => {
    let init: RequestInit | undefined;
    const fakeFetch = (async (_url, i) => {
      init = i;
      return jsonResponse(HANDLE_BODY);
    }) satisfies FetchLike;

    await requestScratchSandboxAccess({
      apiBaseUrl: "http://api.test",
      eveSessionKey: "ses-abc",
      credential: OIDC,
      fetch: fakeFetch,
    });

    expect(header(init, "x-zo-vercel-oidc")).toBe("oidc.jwt");
    expect(header(init, AGENT_TOKEN_HEADER)).toBeUndefined();
  });

  // No credential resolves → no auth header (the broker then rejects with 403).
  // Blank/trim handling now lives in the resolver (runtime-credential.test.ts).
  test("omits the credential header when no credential resolves", async () => {
    let init: RequestInit | undefined;
    const fakeFetch = (async (_url, i) => {
      init = i;
      return jsonResponse(HANDLE_BODY);
    }) satisfies FetchLike;

    await requestScratchSandboxAccess({
      apiBaseUrl: "http://api.test",
      eveSessionKey: "ses-abc",
      credential: NO_CREDENTIAL,
      fetch: fakeFetch,
    });

    expect(header(init, AGENT_TOKEN_HEADER)).toBeUndefined();
    expect(header(init, "x-zo-vercel-oidc")).toBeUndefined();
  });

  // ── error taxonomy the flip introduces ──────────────────────────────────────

  test("maps 403 unsupported_actor to a SandboxBrokerError with the code + status", async () => {
    const fakeFetch = (async () =>
      jsonResponse(
        { error: "unsupported_actor", message: "State handles require an agent actor." },
        403,
      )) satisfies FetchLike;

    const promise = requestScratchSandboxAccess({
      apiBaseUrl: "http://api.test",
      eveSessionKey: "ses-abc",
      fetch: fakeFetch,
    });
    await expect(promise).rejects.toThrow(SandboxBrokerError);
    await expect(promise).rejects.toThrow(/unsupported_actor/);
    const error = await promise.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SandboxBrokerError);
    expect((error as SandboxBrokerError).status).toBe(403);
    expect((error as SandboxBrokerError).code).toBe("unsupported_actor");
  });

  test("maps 400 eve_session_required to a SandboxBrokerError with the code + status", async () => {
    const fakeFetch = (async () =>
      jsonResponse(
        { error: "eve_session_required", message: "This state partition requires an eve session." },
        400,
      )) satisfies FetchLike;

    const error = await requestScratchSandboxAccess({
      apiBaseUrl: "http://api.test",
      eveSessionKey: "ses-abc",
      fetch: fakeFetch,
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SandboxBrokerError);
    expect((error as SandboxBrokerError).status).toBe(400);
    expect((error as SandboxBrokerError).code).toBe("eve_session_required");
    expect((error as SandboxBrokerError).message).toMatch(/x-zo-eve-session/);
  });

  test("maps a consent_required 409 with an envelope to a SandboxConsentRequiredError (defense-in-depth)", async () => {
    // Currently unreachable — scratch is private/session so it never reaches
    // pending_consent — but if scratch is ever rebound to a shared partition, the
    // caller gets a typed consent error (still a SandboxBrokerError) carrying the
    // envelope, not a swallowed generic failure. Bead zo-oxg.27.10.
    const fakeFetch = (async () =>
      jsonResponse(
        {
          error: "consent_required",
          declarationName: "scratch",
          storeId: "sts_xyz",
          bindingId: "stb_abc123",
          resourceName: "Workspace",
          party: { handle: "org_acme", external: false },
        },
        409,
      )) satisfies FetchLike;

    const error = await requestScratchSandboxAccess({
      apiBaseUrl: "http://api.test",
      eveSessionKey: "ses-abc",
      fetch: fakeFetch,
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SandboxConsentRequiredError);
    // Still a SandboxBrokerError so existing catchers keep working.
    expect(error).toBeInstanceOf(SandboxBrokerError);
    expect((error as SandboxBrokerError).status).toBe(409);
    expect((error as SandboxBrokerError).code).toBe("consent_required");
    expect((error as SandboxConsentRequiredError).consent).toEqual({
      bindingId: "stb_abc123",
      declarationName: "scratch",
      resourceName: "Workspace",
      party: { handle: "org_acme", external: false },
    });
  });

  test("a consent_required 409 WITHOUT a parseable envelope falls back to a plain SandboxBrokerError", async () => {
    const fakeFetch = (async () =>
      jsonResponse({ error: "consent_required", declarationName: "scratch", storeId: "sts_xyz" }, 409)) satisfies FetchLike;

    const error = await requestScratchSandboxAccess({
      apiBaseUrl: "http://api.test",
      eveSessionKey: "ses-abc",
      fetch: fakeFetch,
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SandboxBrokerError);
    expect(error).not.toBeInstanceOf(SandboxConsentRequiredError);
    expect((error as SandboxBrokerError).code).toBe("consent_required");
  });

  test("surfaces a generic broker failure code + status", async () => {
    const fakeFetch = (async () =>
      jsonResponse({ error: "provisioning_failed", cause: "mint_sandbox_access" }, 503)) satisfies FetchLike;

    const error = await requestScratchSandboxAccess({
      apiBaseUrl: "http://api.test",
      eveSessionKey: "ses-abc",
      fetch: fakeFetch,
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SandboxBrokerError);
    expect((error as SandboxBrokerError).status).toBe(503);
    expect((error as SandboxBrokerError).code).toBe("provisioning_failed");
  });

  test("throws malformed_handle when the broker returns a non-sandbox (R2) handle", async () => {
    // If `scratch` ever resolved onto the R2 default engine, there is no SSH access.
    const fakeFetch = (async () =>
      jsonResponse({ engine: "zo-blob-r2", bucketName: "b", credentials: {} })) satisfies FetchLike;

    const error = await requestScratchSandboxAccess({
      apiBaseUrl: "http://api.test",
      eveSessionKey: "ses-abc",
      fetch: fakeFetch,
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SandboxBrokerError);
    expect((error as SandboxBrokerError).code).toBe("malformed_handle");
  });

  test("throws malformed_handle when the sandbox handle omits SSH access", async () => {
    const fakeFetch = (async () =>
      jsonResponse({ ...HANDLE_BODY, sandbox: { sandboxId: "s" } })) satisfies FetchLike;

    await expect(
      requestScratchSandboxAccess({
        apiBaseUrl: "http://api.test",
        eveSessionKey: "ses-abc",
        fetch: fakeFetch,
      }),
    ).rejects.toThrow(/malformed/);
  });
});

describe("parseSandboxAccess", () => {
  test("accepts a well-formed access object", () => {
    expect(parseSandboxAccess(SSH_ACCESS)).toEqual(SSH_ACCESS);
  });

  test.each([
    ["null", null],
    ["a non-object", "nope"],
    ["a missing field", { sandboxId: "s", sshHost: "h", sshUser: "u" }],
    ["a non-string field", { ...SSH_ACCESS, expiresAt: 123 }],
  ])("rejects %s", (_label, value) => {
    expect(parseSandboxAccess(value)).toBeNull();
  });
});

describe("parseSandboxHandleAccess", () => {
  test("extracts the nested SSH access from a sandbox-daytona handle", () => {
    expect(parseSandboxHandleAccess(HANDLE_BODY)).toEqual(SSH_ACCESS);
  });

  test.each([
    ["null", null],
    ["a non-object", "nope"],
    ["a non-sandbox engine", { engine: "zo-blob-r2", sandbox: SSH_ACCESS }],
    ["a missing sandbox field", { ...HANDLE_BODY, sandbox: undefined }],
    ["a malformed sandbox field", { ...HANDLE_BODY, sandbox: { sandboxId: "s" } }],
  ])("rejects %s", (_label, value) => {
    expect(parseSandboxHandleAccess(value)).toBeNull();
  });
});

describe("parsePrewarmResult", () => {
  test("extracts a boolean reused flag", () => {
    expect(parsePrewarmResult({ reused: true })).toEqual({ reused: true });
    expect(parsePrewarmResult({ reused: false, snapshotName: "x" })).toEqual({ reused: false });
  });

  test.each([
    ["null", null],
    ["a non-object", "nope"],
    ["a non-boolean reused", { reused: "yes" }],
    ["a missing reused", { snapshotName: "x" }],
  ])("rejects %s", (_label, value) => {
    expect(parsePrewarmResult(value)).toBeNull();
  });
});

describe("requestSnapshotPrewarm", () => {
  const SEED_FILES = [
    { path: "$HOME/.agents/skills/style/SKILL.md", contentBase64: Buffer.from("# style").toString("base64") },
  ];

  test("POSTs the seed files with the agent token and returns the result", async () => {
    let seen: { url: string; init: RequestInit | undefined } | undefined;
    const fetch = (async (url: string, init?: RequestInit) => {
      seen = { url, init };
      return jsonResponse({ reused: true, snapshotName: "zo-sandbox-abc" });
    }) satisfies FetchLike;

    const result = await requestSnapshotPrewarm({
      apiBaseUrl: "http://api.test",
      seedFiles: SEED_FILES,
      credential: legacy("agent.jwt"),
      fetch,
    });

    expect(result).toEqual({ reused: true });
    expect(seen?.url).toBe("http://api.test/sandbox/prewarm");
    expect(seen?.init?.method).toBe("POST");
    expect(header(seen?.init, AGENT_TOKEN_HEADER)).toBe("agent.jwt");
    expect(JSON.parse(bodyText(seen?.init))).toEqual({ seedFiles: SEED_FILES });
  });

  test("a Vercel OIDC credential rides on x-zo-vercel-oidc, not the legacy header", async () => {
    let seen: RequestInit | undefined;
    const fetch = (async (_url: string, init?: RequestInit) => {
      seen = init;
      return jsonResponse({ reused: true });
    }) satisfies FetchLike;

    await requestSnapshotPrewarm({
      apiBaseUrl: "http://api.test",
      seedFiles: SEED_FILES,
      credential: OIDC,
      fetch,
    });
    expect(header(seen, "x-zo-vercel-oidc")).toBe("oidc.jwt");
    expect(header(seen, AGENT_TOKEN_HEADER)).toBeUndefined();
  });

  test("omits the credential header when no credential resolves", async () => {
    let seen: RequestInit | undefined;
    const fetch = (async (_url: string, init?: RequestInit) => {
      seen = init;
      return jsonResponse({ reused: false });
    }) satisfies FetchLike;

    await requestSnapshotPrewarm({
      apiBaseUrl: "http://api.test",
      seedFiles: SEED_FILES,
      credential: NO_CREDENTIAL,
      fetch,
    });
    expect(header(seen, AGENT_TOKEN_HEADER)).toBeUndefined();
  });

  test("throws a typed broker error on a non-2xx", async () => {
    const fetch = (async () =>
      jsonResponse({ error: "unsupported_actor" }, 403)) satisfies FetchLike;

    const error = await requestSnapshotPrewarm({
      apiBaseUrl: "http://api.test",
      seedFiles: SEED_FILES,
      credential: legacy("agent.jwt"),
      fetch,
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SandboxBrokerError);
    expect((error as SandboxBrokerError).status).toBe(403);
    expect((error as SandboxBrokerError).code).toBe("unsupported_actor");
  });

  test("throws on a malformed 2xx result", async () => {
    const fetch = (async () => jsonResponse({ notReused: true })) satisfies FetchLike;
    const error = await requestSnapshotPrewarm({
      apiBaseUrl: "http://api.test",
      seedFiles: SEED_FILES,
      credential: legacy("agent.jwt"),
      fetch,
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SandboxBrokerError);
    expect((error as SandboxBrokerError).code).toBe("malformed_prewarm_result");
  });
});
