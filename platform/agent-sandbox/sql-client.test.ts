import { describe, expect, test } from "bun:test";
import type { ExternalStateDeclaration } from "../../src/state.ts";
import { zoStateSql } from "./sql-client";

const DATABASE: ExternalStateDeclaration = {
  name: "database",
  interface: "sql",
  access: "rw",
  intent: "private",
};

describe("zoStateSql", () => {
  test("defaults to Turso Cloud and latches the root session identity", async () => {
    const requests: Array<{ url: string; headers: Headers; body: unknown }> = [];
    const fetcher = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : null;
      requests.push({ url, headers: new Headers(init?.headers), body });
      return Response.json({
        handleId: "h_1",
        declarationName: "database",
        interface: "sql",
        access: "rw",
        engine: "turso-cloud",
        storeId: "sto_1",
        stateInstanceId: "sti_1",
        partition: "none",
        url: "https://database-test.turso.io",
        authToken: "db-token",
        expiresAt: "2999-01-01T00:00:00.000Z",
      });
    };
    const client = zoStateSql(DATABASE, {
      apiBaseUrl: "https://api.test",
      fetch: fetcher,
      agentToken: "agent-token",
      ambientParent: () => ({ callId: "call_1", rootSessionId: "root_1", sessionId: "child_1" }),
      ambientSessionId: () => "child_1",
      ambientCapability: () => "session-capability",
      createCloudClient: () => ({
        execute: () => Promise.resolve({ columns: [], columnTypes: [], rows: [], rowsAffected: 0 }),
        batch: () => Promise.resolve([]),
        close() {},
      }),
    });

    await client.execute({ sql: "select 1" });
    expect(requests).toHaveLength(1);
    const request = requests[0];
    if (request === undefined || typeof request.body !== "object" || request.body === null) {
      throw new Error("expected broker request");
    }
    expect(request.url).toBe("https://api.test/state/handles");
    expect(request.body).toEqual({
      declarationName: "database",
      interface: "sql",
      access: "rw",
      suggestedDefaults: { engine: "turso-cloud", partition: "none" },
    });
    expect(request.headers.get("x-zo-agent-token")).toBe("agent-token");
    expect(request.headers.get("x-zo-eve-session")).toBe("root_1");
    expect(request.headers.get("x-zo-session-capability")).toBe("session-capability");
  });

  test("preserves an explicit Daytona engine while keeping the SQL partition fixed", async () => {
    const bodies: unknown[] = [];
    const client = zoStateSql(
      { ...DATABASE, suggestedDefaults: { engine: "sandbox-daytona", partition: "none" } },
      {
        fetch: async (_input, init) => {
          bodies.push(typeof init?.body === "string" ? JSON.parse(init.body) : null);
          return Response.json({ error: "provider_unconfigured" }, { status: 503 });
        },
        ambientParent: () => null,
        ambientSessionId: () => null,
        ambientCapability: () => undefined,
      },
    );
    await expect(client.execute({ sql: "select 1" })).rejects.toThrow();
    expect(bodies[0]).toMatchObject({ suggestedDefaults: { engine: "sandbox-daytona", partition: "none" } });
  });

  test("authenticates local execution with the identity latched for handle refreshes", async () => {
    let now = new Date("2026-07-21T20:00:00.000Z");
    let rootSessionId = "root_1";
    let childSessionId = "child_1";
    let sessionCapability = "session-capability-1";
    let handleRequests = 0;
    const requests: Array<{ url: string; headers: Headers }> = [];
    const client = zoStateSql(
      { ...DATABASE, suggestedDefaults: { engine: "sandbox-daytona", partition: "none" } },
      {
        apiBaseUrl: "https://api.test",
        agentToken: "agent-token",
        ambientParent: () => ({ callId: "call_1", rootSessionId, sessionId: childSessionId }),
        ambientSessionId: () => childSessionId,
        ambientCapability: () => sessionCapability,
        now: () => now,
        refreshWindowMs: 0,
        fetch: async (input, init) => {
          const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
          requests.push({ url, headers: new Headers(init?.headers) });
          if (url.endsWith("/state/handles")) {
            handleRequests += 1;
            return Response.json({
              handleId: `h_${handleRequests}`,
              declarationName: "database",
              interface: "sql",
              access: "rw",
              engine: "sandbox-daytona",
              storeId: "sto_1",
              stateInstanceId: "sti_1",
              partition: "none",
              capability: `sql-capability-${handleRequests}`,
              endpoint: "https://api.test/state/sql/execute",
              expiresAt: handleRequests === 1
                ? "2026-07-21T20:05:00.000Z"
                : "2026-07-21T20:20:00.000Z",
            });
          }
          return Response.json({
            ok: true,
            operation: "execute",
            results: [{ columns: [], rows: [], rowsAffected: 0, lastInsertRowid: null }],
          });
        },
      },
    );

    await client.execute({ sql: "select 1" });
    rootSessionId = "root_other";
    childSessionId = "child_other";
    sessionCapability = "session-capability-other";
    now = new Date("2026-07-21T20:06:00.000Z");
    await client.execute({ sql: "select 2" });

    expect(requests).toHaveLength(4);
    for (const request of requests) {
      expect(request.headers.get("x-zo-agent-token")).toBe("agent-token");
      expect(request.headers.get("x-zo-eve-session")).toBe("root_1");
      expect(request.headers.get("x-zo-session-capability")).toBe("session-capability-1");
    }
  });

  test("preserves a per-user Turso partition in the broker request", async () => {
    const bodies: unknown[] = [];
    const client = zoStateSql(
      {
        ...DATABASE,
        name: "user-database",
        suggestedDefaults: { engine: "turso-cloud", partition: "user" },
      },
      {
        fetch: async (_input, init) => {
          bodies.push(typeof init?.body === "string" ? JSON.parse(init.body) : null);
          return Response.json({ error: "provider_unconfigured" }, { status: 503 });
        },
        ambientParent: () => null,
        ambientSessionId: () => null,
        ambientCapability: () => undefined,
      },
    );

    await expect(client.execute({ sql: "select 1" })).rejects.toThrow();
    expect(bodies[0]).toMatchObject({
      declarationName: "user-database",
      suggestedDefaults: { engine: "turso-cloud", partition: "user" },
    });
  });

  test("rejects non-SQL declarations and user-partitioned Daytona SQL", () => {
    expect(() => zoStateSql({ ...DATABASE, interface: "files" })).toThrow(/only "sql"/);
    expect(() =>
      zoStateSql({
        ...DATABASE,
        suggestedDefaults: { engine: "sandbox-daytona", partition: "user" },
      })
    ).toThrow(/Daytona SQL.*partition "none"/);
  });
});
