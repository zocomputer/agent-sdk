import { describe, expect, test } from "bun:test";
import {
  STATE_SQL_CLOUD_REQUEST_TIMEOUT_MS,
  STATE_SQL_LOCAL_REQUEST_TIMEOUT_MS,
  STATE_SQL_MAX_REQUEST_BYTES,
  STATE_SQL_MAX_RESULT_BYTES,
  STATE_SQL_MAX_RESULT_ROWS,
  StateSqlError,
  createStateSqlClient,
  decodeStateSqlValue,
  encodeStateSqlValue,
  parseStateSqlHandle,
  requestStateSqlHandle,
  type StateSqlCloudClient,
  type StateSqlHandle,
} from "./state-sql";

const cloudHandle: StateSqlHandle = Object.freeze({
  handleId: "hnd_cloud_1",
  declarationName: "database",
  interface: "sql",
  access: "rw",
  engine: "turso-cloud",
  storeId: "sto_1",
  stateInstanceId: "sti_1",
  partition: "none",
  url: "https://database-org.turso.io",
  authToken: "database-jwt",
  expiresAt: "2026-07-21T20:10:00.000Z",
});

const localHandle: StateSqlHandle = Object.freeze({
  handleId: "hnd_local_1",
  declarationName: "database",
  interface: "sql",
  access: "rw",
  engine: "sandbox-daytona",
  storeId: "sto_2",
  stateInstanceId: "sti_2",
  partition: "none",
  capability: "opaque-sql-capability",
  endpoint: "https://api.example.test/state/sql/execute",
  expiresAt: "2026-07-21T20:10:00.000Z",
});

describe("SQL value transport", () => {
  test("decodes every runner scalar tag and round-trips JSON-lossy inputs", () => {
    expect(decodeStateSqlValue({ type: "null" })).toBeNull();
    expect(decodeStateSqlValue({ type: "text", value: "hello" })).toBe("hello");
    expect(decodeStateSqlValue({ type: "float", value: 1.25 })).toBe(1.25);
    expect(encodeStateSqlValue(9_007_199_254_740_993n)).toEqual({
      type: "integer",
      value: "9007199254740993",
    });
    expect(
      decodeStateSqlValue({ type: "integer", value: "9007199254740993" }),
    ).toBe(9_007_199_254_740_993n);

    const bytes = new Uint8Array([0, 127, 255]);
    expect(decodeStateSqlValue(encodeStateSqlValue(bytes))).toEqual(bytes);
  });

  test("rejects non-finite numbers and malformed tagged values", () => {
    expect(() => encodeStateSqlValue(Number.NaN)).toThrow("finite");
    expect(() =>
      decodeStateSqlValue({ type: "integer", value: "1.5" }),
    ).toThrow("malformed");
    expect(() =>
      decodeStateSqlValue({ type: "blob", base64: "%%%" }),
    ).toThrow("malformed");
    expect(() =>
      decodeStateSqlValue({ type: "float", value: Number.POSITIVE_INFINITY }),
    ).toThrow("malformed");
    expect(() =>
      decodeStateSqlValue({ type: "text", value: "hello", ignored: true }),
    ).toThrow("malformed");
  });
});

describe("requestStateSqlHandle", () => {
  test("requests the declared SQL source with ambient Zo identity", async () => {
    let seenUrl = "";
    let seenInit: RequestInit | undefined;
    const result = await requestStateSqlHandle({
      fetch: async (input, init) => {
        seenUrl = String(input);
        seenInit = init;
        return Response.json(cloudHandle);
      },
      apiBaseUrl: "https://api.example.test/base/",
      declarationName: "database",
      access: "rw",
      agentToken: "  agent-token\t",
      eveSessionKey: "\twrun_1  ",
      sessionCapability: "  session-capability  ",
      suggestedDefaults: { engine: "turso-cloud", partition: "none" },
    });

    expect(result).toEqual(cloudHandle);
    expect(seenUrl).toBe("https://api.example.test/base/state/handles");
    const headers = seenInit?.headers;
    if (!(headers instanceof Headers)) throw new Error("expected Headers");
    expect(headers.get("x-zo-agent-token")).toBe("agent-token");
    expect(headers.get("x-zo-eve-session")).toBe("wrun_1");
    expect(headers.get("x-zo-session-capability")).toBe("session-capability");
    expect(JSON.parse(String(seenInit?.body))).toEqual({
      declarationName: "database",
      interface: "sql",
      access: "rw",
      suggestedDefaults: { engine: "turso-cloud", partition: "none" },
    });
  });

  test("omits blank identity headers without suppressing fallback auth", async () => {
    const seenHeaders: Headers[] = [];
    const fetch = async (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      seenHeaders.push(new Headers(init?.headers));
      return Response.json(cloudHandle);
    };

    await requestStateSqlHandle({
      fetch,
      apiBaseUrl: "https://api.example.test",
      declarationName: "database",
      access: "rw",
      agentToken: " \t ",
      eveSessionKey: "\n",
      sessionCapability: "  session-capability  ",
    });
    await requestStateSqlHandle({
      fetch,
      apiBaseUrl: "https://api.example.test",
      declarationName: "database",
      access: "rw",
      agentToken: "  agent-token  ",
      eveSessionKey: " ",
      sessionCapability: "\t",
    });

    expect(seenHeaders[0]?.get("x-zo-agent-token")).toBeNull();
    expect(seenHeaders[0]?.get("x-zo-eve-session")).toBeNull();
    expect(seenHeaders[0]?.get("x-zo-session-capability")).toBe("session-capability");
    expect(seenHeaders[1]?.get("x-zo-agent-token")).toBe("agent-token");
    expect(seenHeaders[1]?.get("x-zo-eve-session")).toBeNull();
    expect(seenHeaders[1]?.get("x-zo-session-capability")).toBeNull();
  });

  test("bounds a stalled broker request", async () => {
    const request = requestStateSqlHandle({
      fetch: (_input, init) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
      }),
      apiBaseUrl: "https://api.example.test",
      declarationName: "database",
      access: "rw",
      requestTimeoutMs: 1,
    });

    try {
      await request;
      throw new Error("expected request to time out");
    } catch (error) {
      expect(error).toBeInstanceOf(StateSqlError);
      expect((error as StateSqlError).code).toBe("timeout");
    }
  });
});

describe("parseStateSqlHandle", () => {
  test("accepts fixed-origin Cloud and opaque local handles", () => {
    expect(parseStateSqlHandle(cloudHandle)).toEqual(cloudHandle);
    expect(parseStateSqlHandle(localHandle)).toEqual(localHandle);
  });

  test("rejects non-Turso Cloud origins and local handles carrying SSH material", () => {
    expect(
      parseStateSqlHandle({ ...cloudHandle, url: "https://turso.io.attacker.test" }),
    ).toBeNull();
    expect(
      parseStateSqlHandle({
        ...localHandle,
        sandbox: { sshHost: "ssh.example.test", sshUser: "secret" },
      }),
    ).toBeNull();
  });
});

describe("createStateSqlClient", () => {
  test("keeps the local deadline beyond the broker envelope without widening Cloud", () => {
    expect(STATE_SQL_CLOUD_REQUEST_TIMEOUT_MS).toBe(15_000);
    expect(STATE_SQL_LOCAL_REQUEST_TIMEOUT_MS).toBeGreaterThan(
      15_000 + 45_000,
    );
  });

  test("executes local SQL through the brokered capability without retrying", async () => {
    const requests: Array<{ url: string; init: RequestInit | undefined }> = [];
    const client = createStateSqlClient({
      loadHandle: async () => localHandle,
      localRequestAuth: () => ({
        agentToken: "  agent-token\t",
        eveSessionKey: "\troot-session  ",
        sessionCapability: "  session-capability  ",
      }),
      fetch: async (input, init) => {
        requests.push({ url: String(input), init });
        return Response.json({
          ok: true,
          operation: "execute",
          results: [
            {
              columns: [
                { name: "nothing", declaredType: null },
                { name: "label", declaredType: "TEXT" },
                { name: "ratio", declaredType: "REAL" },
                { name: "value", declaredType: "INTEGER" },
                { name: "value", declaredType: "BLOB" },
              ],
              rows: [[
                { type: "null" },
                { type: "text", value: "hello" },
                { type: "float", value: 1.25 },
                { type: "integer", value: "9007199254740993" },
                { type: "blob", base64: "AH//" },
              ]],
              rowsAffected: 0,
              lastInsertRowid: null,
            },
          ],
        });
      },
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    const result = await client.execute({
      sql: "SELECT ?, ?",
      parameters: [9_007_199_254_740_993n, new Uint8Array([0, 127, 255])],
    });

    expect(result.columns.map((column) => column.name)).toEqual([
      "nothing",
      "label",
      "ratio",
      "value",
      "value",
    ]);
    expect(result.rows).toEqual([[
      null,
      "hello",
      1.25,
      9_007_199_254_740_993n,
      new Uint8Array([0, 127, 255]),
    ]]);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.url).toBe(localHandle.endpoint);
    const headers = new Headers(requests[0]?.init?.headers);
    expect(headers.get("x-zo-agent-token")).toBe("agent-token");
    expect(headers.get("x-zo-eve-session")).toBe("root-session");
    expect(headers.get("x-zo-session-capability")).toBe("session-capability");
    expect(JSON.parse(String(requests[0]?.init?.body))).toMatchObject({
      capability: "opaque-sql-capability",
      atomic: false,
      statements: [
        {
          sql: "SELECT ?, ?",
          parameters: [
            { type: "integer", value: "9007199254740993" },
            { type: "blob", base64: "AH//" },
          ],
        },
      ],
    });
  });

  test("omits blank local identity headers while keeping capability auth", async () => {
    const seenHeaders: Headers[] = [];
    const client = createStateSqlClient({
      loadHandle: async () => localHandle,
      localRequestAuth: () => ({
        agentToken: " \t ",
        eveSessionKey: "\n",
        sessionCapability: "  session-capability  ",
      }),
      fetch: async (_input, init) => {
        seenHeaders.push(new Headers(init?.headers));
        return Response.json({
          ok: true,
          operation: "execute",
          results: [{
            columns: [],
            rows: [],
            rowsAffected: 0,
            lastInsertRowid: null,
          }],
        });
      },
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    await client.execute({ sql: "SELECT 1" });

    expect(seenHeaders[0]?.get("x-zo-agent-token")).toBeNull();
    expect(seenHeaders[0]?.get("x-zo-eve-session")).toBeNull();
    expect(seenHeaders[0]?.get("x-zo-session-capability")).toBe("session-capability");
  });

  test("uses one atomic Cloud batch and preserves ordered positional rows", async () => {
    const batches: unknown[] = [];
    const cloud: StateSqlCloudClient = {
      execute: () => Promise.reject(new Error("unexpected execute")),
      batch: (statements, mode) => {
        batches.push({ statements, mode });
        return Promise.resolve([
          {
            columns: ["id", "id"],
            columnTypes: ["INTEGER", "TEXT"],
            rows: [[12n, "twelve"]],
            rowsAffected: 1,
            lastInsertRowid: 12n,
          },
        ]);
      },
      close() {},
    };
    const client = createStateSqlClient({
      loadHandle: async () => cloudHandle,
      fetch,
      localRequestAuth: () => {
        throw new Error("Cloud requests must not read Zo local-request auth");
      },
      createCloudClient: () => cloud,
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    const result = await client.batch([
      { sql: "INSERT INTO t VALUES (?)", parameters: [12n] },
    ]);

    expect(batches).toEqual([
      {
        statements: [
          { sql: "INSERT INTO t VALUES (?)", args: [12n] },
        ],
        mode: { mode: "write", raw: true },
      },
    ]);
    expect(result[0]?.columns.map((column) => column.name)).toEqual(["id", "id"]);
    expect(result[0]?.rows).toEqual([[12n, "twelve"]]);
    expect(result[0]?.lastInsertRowid).toBe(12n);
  });

  test("scopes Cloud row ids to inserts that changed rows on a reused client", async () => {
    let rowid = 40n;
    const cloud: StateSqlCloudClient = {
      execute: ({ sql }) => {
        const normalized = sql.trimStart().toUpperCase();
        const isSuccessfulInsert = normalized.startsWith("INSERT INTO") ||
          normalized.startsWith("REPLACE INTO") ||
          normalized.startsWith("WITH VALUE(NAME)") ||
          normalized.includes(") INSERT INTO");
        if (isSuccessfulInsert) rowid += 1n;
        const isReturning = normalized.includes("RETURNING");
        const isCteUpdate = normalized.includes(") UPDATE ");
        return Promise.resolve({
          columns: isReturning ? ["id"] : [],
          columnTypes: isReturning ? ["INTEGER"] : [],
          rows: isReturning ? [[1n]] : [],
          rowsAffected: isSuccessfulInsert || isCteUpdate || normalized.startsWith("UPDATE") ||
              normalized.startsWith("DELETE")
            ? 1
            : 0,
          // Turso reports the connection's most recent row id for every statement.
          lastInsertRowid: rowid,
        });
      },
      batch: () => Promise.reject(new Error("unexpected batch")),
      close() {},
    };
    const client = createStateSqlClient({
      loadHandle: async () => cloudHandle,
      fetch,
      createCloudClient: () => cloud,
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    const statements = [
      "INSERT INTO items(name) VALUES ('one')",
      "SELECT id FROM items",
      "UPDATE items SET name = 'two' RETURNING id",
      "DELETE FROM items RETURNING id",
      "INSERT OR IGNORE INTO items(id, name) VALUES (1, 'ignored')",
      "REPLACE INTO items(id, name) VALUES (1, 'replaced')",
      "WITH value(name) AS (VALUES ('three')) INSERT INTO items(name) SELECT name FROM value",
      "WITH replace AS (SELECT 1) UPDATE items SET name = 'four' WHERE id = 1",
      "WITH replace(name) AS (VALUES ('five')) INSERT INTO items(name) SELECT name FROM replace",
    ];
    const results = [];
    for (const sql of statements) results.push(await client.execute({ sql }));

    expect(results.map((result) => result.lastInsertRowid)).toEqual([
      41n,
      null,
      null,
      null,
      null,
      42n,
      43n,
      null,
      44n,
    ]);
    expect(results[2]?.rows).toEqual([[1n]]);
    expect(results[3]?.rows).toEqual([[1n]]);
    expect(results[2]?.rowsAffected).toBe(1);
    expect(results[3]?.rowsAffected).toBe(1);
  });

  test("isolates a Cloud transaction and preserves row ids above Number.MAX_SAFE_INTEGER", async () => {
    const originalFetch = globalThis.fetch;
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    let nextRowid = 9_007_199_254_740_992n;
    const driverFetch = Object.assign(async (input: string | URL | Request, init?: RequestInit) => {
      const body: unknown = JSON.parse(String(init?.body));
      if (typeof body !== "object" || body === null || Array.isArray(body)) {
        throw new Error("expected Turso driver request object");
      }
      calls.push({ url: String(input), body: { ...body } });
      const serialized = JSON.stringify(body);
      if (String(input).endsWith("/v3/pipeline")) {
        if (serialized.includes('"type":"close"')) {
          return Response.json({
            baton: null,
            base_url: null,
            results: [{ type: "ok", response: { type: "close" } }],
          });
        }
        const sql = serialized.includes("COMMIT") ? "COMMIT" : "BEGIN";
        return Response.json({
          baton: "transaction-baton",
          base_url: null,
          results: [
            { type: "ok", response: { type: "sequence" } },
            {
              type: "ok",
              response: { type: "get_autocommit", is_autocommit: sql === "COMMIT" },
            },
          ],
        });
      }
      const isInsert = serialized.includes("INSERT INTO t");
      if (isInsert) nextRowid += 1n;
      const entries: unknown[] = [
        { type: "step_begin", step: 0, cols: [] },
        {
          type: "step_end",
          step: 0,
          affected_row_count: isInsert ? 1 : 0,
          ...(isInsert ? { last_insert_rowid: nextRowid.toString() } : {}),
        },
        ...(!isInsert
          ? [
              { type: "step_begin", step: 1, cols: [] },
              { type: "step_end", step: 1, affected_row_count: 0 },
            ]
          : []),
      ];
      return new Response([
        JSON.stringify({ baton: isInsert ? "transaction-baton" : "shared-baton", base_url: null }),
        ...entries.map((entry) => JSON.stringify(entry)),
        "",
      ].join("\n"), { headers: { "content-type": "application/x-ndjson" } });
    }, { preconnect: originalFetch.preconnect });
    globalThis.fetch = driverFetch;

    try {
      const client = createStateSqlClient({
        loadHandle: async () => cloudHandle,
        fetch: originalFetch,
        now: () => new Date("2026-07-21T20:00:00.000Z"),
      });

      await client.execute({ sql: "SELECT 1" });
      const results = await client.batch([
        { sql: "INSERT INTO t(value) VALUES (?)", parameters: ["one"] },
        { sql: "INSERT INTO t(value) VALUES (?)", parameters: ["two"] },
      ]);

      expect(results.map((result) => result.lastInsertRowid)).toEqual([
        9_007_199_254_740_993n,
        9_007_199_254_740_994n,
      ]);
      expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
        "/v3/cursor",
        "/v3/pipeline",
        "/v3/cursor",
        "/v3/cursor",
        "/v3/pipeline",
      ]);
      expect(calls[1]?.body.baton).toBe("shared-baton");
      expect(JSON.stringify(calls[1]?.body)).toContain("BEGIN IMMEDIATE");
      expect(JSON.stringify(calls[4]?.body)).toContain("COMMIT");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("stops streaming default-driver batch rows at the aggregate result boundary", async () => {
    const originalFetch = globalThis.fetch;
    const plannedRows = [6_000, 20_000];
    const emittedRows = [0, 0];
    let cursorIndex = 0;
    const encoder = new TextEncoder();
    const cursorResponse = (index: number): Response => {
      let phase: "header" | "begin" | "rows" | "end" = "header";
      const body = new ReadableStream<Uint8Array>({
        pull(controller) {
          if (phase === "header") {
            controller.enqueue(encoder.encode('{"baton":"transaction-baton","base_url":null}\n'));
            phase = "begin";
            return;
          }
          if (phase === "begin") {
            controller.enqueue(encoder.encode('{"type":"step_begin","step":0,"cols":[]}\n'));
            phase = "rows";
            return;
          }
          const emitted = emittedRows[index];
          const planned = plannedRows[index];
          if (emitted === undefined || planned === undefined) throw new Error("missing stream fixture");
          if (phase === "rows" && emitted < planned) {
            emittedRows[index] = emitted + 1;
            controller.enqueue(encoder.encode('{"type":"row","step":0,"row":[]}\n'));
            return;
          }
          if (phase === "rows") {
            controller.enqueue(encoder.encode('{"type":"step_end","step":0,"affected_row_count":0}\n'));
            phase = "end";
            return;
          }
          controller.close();
        },
      });
      return new Response(body, { headers: { "content-type": "application/x-ndjson" } });
    };
    const driverFetch = Object.assign(async (input: string | URL | Request, init?: RequestInit) => {
      if (String(input).endsWith("/v3/cursor")) {
        const index = cursorIndex;
        cursorIndex += 1;
        return cursorResponse(index);
      }
      const serialized = String(init?.body);
      return Response.json({
        baton: serialized.includes("ROLLBACK") ? null : "transaction-baton",
        base_url: null,
        results: serialized.includes('"type":"get_autocommit"') && !serialized.includes('"type":"sequence"')
          ? [{ type: "ok", response: { type: "get_autocommit", is_autocommit: false } }]
          : [
              { type: "ok", response: { type: "sequence" } },
              {
                type: "ok",
                response: {
                  type: "get_autocommit",
                  is_autocommit: serialized.includes("ROLLBACK"),
                },
              },
            ],
      });
    }, { preconnect: originalFetch.preconnect });
    globalThis.fetch = driverFetch;

    try {
      const client = createStateSqlClient({
        loadHandle: async () => cloudHandle,
        fetch: originalFetch,
        now: () => new Date("2026-07-21T20:00:00.000Z"),
      });

      await expect(client.batch([{ sql: "SELECT 1" }, { sql: "SELECT 2" }]))
        .rejects.toMatchObject({ code: "result_too_large" });
      expect(emittedRows[0]).toBe(6_000);
      expect(emittedRows[1]).toBeLessThan(plannedRows[1] ?? 0);
      expect((emittedRows[0] ?? 0) + (emittedRows[1] ?? 0))
        .toBeLessThanOrEqual(STATE_SQL_MAX_RESULT_ROWS + 2);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("marks an unknown failure after a committed Cloud write as non-retryable", async () => {
    let committedWrites = 0;
    const client = createStateSqlClient({
      loadHandle: async () => cloudHandle,
      fetch,
      createCloudClient: () => ({
        execute: async () => {
          committedWrites += 1;
          throw new Error("connection ended after response was committed");
        },
        batch: () => Promise.reject(new Error("unexpected batch")),
        close() {},
      }),
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    await expect(client.execute({ sql: "INSERT INTO t VALUES (1)" })).rejects.toMatchObject({
      code: "unavailable",
      retryable: false,
    });
    expect(committedWrites).toBe(1);
  });

  test("keeps transient Cloud failures retryable for a read-only handle", async () => {
    const client = createStateSqlClient({
      loadHandle: async () => ({ ...cloudHandle, access: "r" }),
      fetch,
      createCloudClient: () => ({
        execute: () => Promise.reject(new Error("network unavailable")),
        batch: () => Promise.reject(new Error("unexpected batch")),
        close() {},
      }),
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    await expect(client.execute({ sql: "SELECT 1" })).rejects.toMatchObject({
      code: "unavailable",
      retryable: true,
    });
  });

  test("applies one wall-clock deadline to an entire Cloud batch", async () => {
    const originalFetch = globalThis.fetch;
    const sqlRequests: string[] = [];
    const driverFetch = Object.assign(async (input: string | URL | Request, init?: RequestInit) => {
      const body = String(init?.body);
      sqlRequests.push(body);
      if (String(input).endsWith("/v3/cursor")) {
        return await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
        });
      }
      return Response.json({
        baton: "transaction-baton",
        base_url: null,
        results: [
          { type: "ok", response: { type: "sequence" } },
          { type: "ok", response: { type: "get_autocommit", is_autocommit: false } },
        ],
      });
    }, { preconnect: originalFetch.preconnect });
    globalThis.fetch = driverFetch;

    try {
      const client = createStateSqlClient({
        loadHandle: async () => cloudHandle,
        fetch: originalFetch,
        requestTimeoutMs: 5,
        now: () => new Date("2026-07-21T20:00:00.000Z"),
      });

      await expect(client.batch([
        { sql: "INSERT INTO t VALUES (1)" },
        { sql: "INSERT INTO t VALUES (2)" },
      ])).rejects.toMatchObject({ code: "timeout", retryable: false });
      expect(sqlRequests.some((body) => body.includes("COMMIT"))).toBe(false);
      expect(sqlRequests.filter((body) => body.includes("INSERT INTO t"))).toHaveLength(1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("retires a timed-out Cloud batch generation before the next operation", async () => {
    let generations = 0;
    const closed: number[] = [];
    const batchCalls: number[] = [];
    const executeCalls: number[] = [];
    const client = createStateSqlClient({
      loadHandle: async () => cloudHandle,
      fetch,
      createCloudClient: () => {
        const generation = ++generations;
        return {
          execute: () => {
            executeCalls.push(generation);
            return Promise.resolve({ columns: [], columnTypes: [], rows: [], rowsAffected: 0 });
          },
          batch: () => {
            batchCalls.push(generation);
            return Promise.reject(new StateSqlError("timeout", "SQL query timed out"));
          },
          close: () => { closed.push(generation); },
        };
      },
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    await expect(client.batch([{ sql: "INSERT INTO t VALUES (1)" }]))
      .rejects.toMatchObject({ code: "timeout", retryable: false });
    expect(batchCalls).toEqual([1]);
    expect(closed).toEqual([1]);

    await client.execute({ sql: "SELECT 1" });
    expect(generations).toBe(2);
    expect(executeCalls).toEqual([2]);
  });

  test("confines Cloud SQL to one statement before loading a provider", async () => {
    let handleLoads = 0;
    const client = createStateSqlClient({
      loadHandle: async () => {
        handleLoads += 1;
        return cloudHandle;
      },
      fetch,
      createCloudClient: () => ({
        execute: () => Promise.reject(new Error("unexpected execute")),
        batch: () => Promise.reject(new Error("unexpected batch")),
        close() {},
      }),
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    const invalidSql = [
      "INSERT INTO items(name) VALUES ('one'); COMMIT",
      "/* caller SQL */ ROLLBACK",
      `CREATE TRIGGER audit_insert AFTER INSERT ON items
       BEGIN
         INSERT INTO audit(message) VALUES ('created');
       END;
       COMMIT`,
      `CREATE TRIGGER audit_insert AFTER INSERT ON items
       BEGIN END;
       INSERT INTO items(name) VALUES ('one')`,
    ];
    for (const sql of invalidSql) {
      await expect(client.execute({ sql })).rejects.toMatchObject({ code: "invalid_sql" });
    }
    expect(handleLoads).toBe(0);
  });

  test("allows Cloud statements with inert semicolons and trigger bodies", async () => {
    const executed: string[] = [];
    const client = createStateSqlClient({
      loadHandle: async () => cloudHandle,
      fetch,
      createCloudClient: () => ({
        execute: ({ sql }) => {
          executed.push(sql);
          return Promise.resolve({
            columns: [],
            columnTypes: [],
            rows: [],
            rowsAffected: 0,
          });
        },
        batch: () => Promise.reject(new Error("unexpected batch")),
        close() {},
      }),
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    const validSql = [
      "SELECT '; COMMIT' /* ; ROLLBACK */; -- ; BEGIN",
      `CREATE TRIGGER audit_update AFTER UPDATE ON items
       BEGIN
         INSERT INTO audit(message) VALUES ('changed; still one statement');
         UPDATE items
         SET name = CASE WHEN name = ';' THEN 'END;' ELSE name END;
         UPDATE items SET end = end + 1;
       END;`,
    ];
    for (const sql of validSql) await client.execute({ sql });

    expect(executed).toEqual(validSql);
  });

  test("maps provider failures to the stable SQL error taxonomy", async () => {
    const client = createStateSqlClient({
      loadHandle: async () => localHandle,
      fetch: async () =>
        Response.json(
          {
            ok: false,
            error: { code: "constraint", message: "SQL constraint failed", retryable: false },
          },
          { status: 200 },
        ),
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    try {
      await client.execute({ sql: "INSERT INTO t VALUES (1)" });
      throw new Error("expected execute to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(StateSqlError);
      expect((error as StateSqlError).code).toBe("constraint");
      expect((error as StateSqlError).retryable).toBe(false);
    }
  });

  test("does not retry an unparseable local provider failure after a possible write", async () => {
    const client = createStateSqlClient({
      loadHandle: async () => localHandle,
      fetch: async () => new Response("upstream gateway failure", { status: 503 }),
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    await expect(client.execute({ sql: "INSERT INTO t VALUES (1)" }))
      .rejects.toMatchObject({ code: "unavailable", retryable: false });
  });

  test("preserves an explicit retryable local runner failure", async () => {
    const client = createStateSqlClient({
      loadHandle: async () => localHandle,
      fetch: async () => Response.json(
        {
          ok: false,
          error: { code: "busy", message: "Database is busy", retryable: true },
        },
        { status: 503 },
      ),
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    await expect(client.execute({ sql: "SELECT 1" }))
      .rejects.toMatchObject({ code: "contention", retryable: true });
  });

  test("dispose closes the active Cloud client", async () => {
    let closed = 0;
    const cloud: StateSqlCloudClient = {
      execute: () => Promise.resolve({
        columns: [], columnTypes: [], rows: [], rowsAffected: 0,
      }),
      batch: () => Promise.resolve([]),
      close: () => { closed += 1; },
    };
    const client = createStateSqlClient({
      loadHandle: async () => cloudHandle,
      fetch,
      createCloudClient: () => cloud,
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });
    await client.execute({ sql: "SELECT 1" });
    client.dispose();
    expect(closed).toBe(1);
  });

  test("refresh routes new work to a new Cloud generation and drains the old one", async () => {
    let currentTime = new Date("2026-07-21T20:00:00.000Z");
    let loads = 0;
    let releaseOld: (() => void) | undefined;
    const oldStarted = Promise.withResolvers<void>();
    const oldFinished = new Promise<void>((resolve) => {
      releaseOld = resolve;
    });
    const calls: string[] = [];
    const closed: string[] = [];
    const refreshedHandle: StateSqlHandle = Object.freeze({
      ...cloudHandle,
      handleId: "hnd_cloud_2",
      authToken: "database-jwt-2",
      expiresAt: "2026-07-21T20:20:00.000Z",
    });
    const client = createStateSqlClient({
      loadHandle: async () => (++loads === 1 ? cloudHandle : refreshedHandle),
      fetch,
      createCloudClient: (handle) => ({
        execute: async () => {
          calls.push(handle.handleId);
          if (handle.handleId === cloudHandle.handleId) {
            oldStarted.resolve();
            await oldFinished;
          }
          return { columns: [], columnTypes: [], rows: [], rowsAffected: 0 };
        },
        batch: () => Promise.resolve([]),
        close: () => { closed.push(handle.handleId); },
      }),
      now: () => currentTime,
    });

    const oldOperation = client.execute({ sql: "SELECT old" });
    await oldStarted.promise;
    currentTime = new Date("2026-07-21T20:09:30.000Z");
    await client.execute({ sql: "SELECT new" });

    expect(calls).toEqual(["hnd_cloud_1", "hnd_cloud_2"]);
    expect(closed).toEqual([]);
    releaseOld?.();
    await oldOperation;
    expect(closed).toEqual(["hnd_cloud_1"]);
  });

  test("dispose drains an in-flight Cloud generation before closing it", async () => {
    const started = Promise.withResolvers<void>();
    const finish = Promise.withResolvers<void>();
    let closed = 0;
    const client = createStateSqlClient({
      loadHandle: async () => cloudHandle,
      fetch,
      createCloudClient: () => ({
        execute: async () => {
          started.resolve();
          await finish.promise;
          return { columns: [], columnTypes: [], rows: [], rowsAffected: 0 };
        },
        batch: () => Promise.resolve([]),
        close: () => { closed += 1; },
      }),
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    const operation = client.execute({ sql: "SELECT 1" });
    await started.promise;
    client.dispose();
    expect(closed).toBe(0);
    finish.resolve();
    await operation;
    expect(closed).toBe(1);
  });

  test("single-flights an expiring handle refresh and closes the previous Cloud client", async () => {
    let currentTime = new Date("2026-07-21T20:00:00.000Z");
    let loads = 0;
    const createdFor: string[] = [];
    let closed = 0;
    const refreshedHandle: StateSqlHandle = Object.freeze({
      ...cloudHandle,
      handleId: "hnd_cloud_2",
      authToken: "database-jwt-2",
      expiresAt: "2026-07-21T20:20:00.000Z",
    });
    const client = createStateSqlClient({
      loadHandle: async () => {
        loads += 1;
        await Promise.resolve();
        return loads === 1 ? cloudHandle : refreshedHandle;
      },
      fetch,
      createCloudClient: (handle) => {
        createdFor.push(handle.handleId);
        return {
          execute: () => Promise.resolve({
            columns: [], columnTypes: [], rows: [], rowsAffected: 0,
          }),
          batch: () => Promise.resolve([]),
          close: () => { closed += 1; },
        };
      },
      now: () => currentTime,
    });

    await client.execute({ sql: "SELECT 1" });
    currentTime = new Date("2026-07-21T20:09:30.000Z");
    await Promise.all([
      client.execute({ sql: "SELECT 1" }),
      client.execute({ sql: "SELECT 1" }),
    ]);

    expect(loads).toBe(2);
    expect(createdFor).toEqual(["hnd_cloud_1", "hnd_cloud_2"]);
    expect(closed).toBe(1);
  });

  test("invalidates expired local and Cloud handles without replaying the failed operation", async () => {
    const refreshedLocal = Object.freeze({
      ...localHandle,
      handleId: "hnd_local_2",
      capability: "opaque-sql-capability-2",
    });
    let localLoads = 0;
    let localRequests = 0;
    const localClient = createStateSqlClient({
      loadHandle: async () => (++localLoads === 1 ? localHandle : refreshedLocal),
      fetch: async () => {
        localRequests += 1;
        if (localRequests === 1) return Response.json({ ok: false }, { status: 401 });
        return Response.json({
          ok: true,
          operation: "execute",
          results: [{ columns: [], rows: [], rowsAffected: 0, lastInsertRowid: null }],
        });
      },
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    await expect(localClient.execute({ sql: "SELECT 1" })).rejects.toMatchObject({
      code: "expired_handle",
    });
    expect(localRequests).toBe(1);
    await localClient.execute({ sql: "SELECT 1" });
    expect(localLoads).toBe(2);
    expect(localRequests).toBe(2);

    const refreshedCloud = Object.freeze({
      ...cloudHandle,
      handleId: "hnd_cloud_2",
      authToken: "database-jwt-2",
    });
    let cloudLoads = 0;
    const cloudRequests: string[] = [];
    const closed: string[] = [];
    const cloudClient = createStateSqlClient({
      loadHandle: async () => (++cloudLoads === 1 ? cloudHandle : refreshedCloud),
      fetch,
      createCloudClient: (handle) => ({
        execute: async () => {
          cloudRequests.push(handle.handleId);
          if (handle.handleId === cloudHandle.handleId) {
            throw Object.assign(new Error("unauthorized token"), { code: "AUTH_FAILED" });
          }
          return { columns: [], columnTypes: [], rows: [], rowsAffected: 0 };
        },
        batch: () => Promise.resolve([]),
        close: () => { closed.push(handle.handleId); },
      }),
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    await expect(cloudClient.execute({ sql: "SELECT 1" })).rejects.toMatchObject({
      code: "expired_handle",
    });
    expect(cloudRequests).toEqual(["hnd_cloud_1"]);
    await cloudClient.execute({ sql: "SELECT 1" });
    expect(cloudLoads).toBe(2);
    expect(cloudRequests).toEqual(["hnd_cloud_1", "hnd_cloud_2"]);
    expect(closed).toEqual(["hnd_cloud_1"]);
  });

  test("does not invalidate a Cloud handle for an ordinary SQL error mentioning token", async () => {
    let loads = 0;
    let creates = 0;
    let requests = 0;
    let closes = 0;
    const client = createStateSqlClient({
      loadHandle: async () => {
        loads += 1;
        await Promise.resolve();
        return cloudHandle;
      },
      fetch,
      createCloudClient: () => {
        creates += 1;
        return {
          execute: async () => {
            requests += 1;
            if (requests === 1) throw new Error("no such column: token");
            return { columns: [], columnTypes: [], rows: [], rowsAffected: 0 };
          },
          batch: () => Promise.resolve([]),
          close: () => { closes += 1; },
        };
      },
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });

    await expect(client.execute({ sql: "SELECT token FROM sessions" })).rejects.toMatchObject({
      code: "unavailable",
    });
    await client.execute({ sql: "SELECT 1" });

    expect(loads).toBe(1);
    expect(creates).toBe(1);
    expect(requests).toBe(2);
    expect(closes).toBe(0);
  });

  test("accepts an exact local request envelope and rejects the next byte", async () => {
    let requests = 0;
    const response = {
      ok: true,
      operation: "execute",
      results: [{ columns: [], rows: [], rowsAffected: 0, lastInsertRowid: null }],
    };
    const client = createStateSqlClient({
      loadHandle: async () => localHandle,
      fetch: async () => {
        requests += 1;
        return Response.json(response);
      },
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });
    const baseStatements = [
      { sql: "SELECT ?", parameters: [""] },
      { sql: "SELECT ?", parameters: [""] },
    ] as const;
    const emptyBody = JSON.stringify({
      capability: localHandle.capability,
      atomic: true,
      statements: baseStatements,
    });
    const fillBytes = STATE_SQL_MAX_REQUEST_BYTES - new TextEncoder().encode(emptyBody).byteLength;
    const first = Math.floor(fillBytes / 2);
    const exactStatements = [
      { sql: "SELECT ?", parameters: ["x".repeat(first)] },
      { sql: "SELECT ?", parameters: ["x".repeat(fillBytes - first)] },
    ] as const;

    await client.batch(exactStatements);
    await expect(client.batch([
      exactStatements[0],
      { sql: "SELECT ?", parameters: [`${exactStatements[1].parameters[0]}x`] },
    ])).rejects.toMatchObject({ code: "result_too_large" });
    expect(requests).toBe(1);
  });

  test("enforces aggregate Cloud row and encoded-result byte limits", async () => {
    let rowCall = 0;
    const rowClient = createStateSqlClient({
      loadHandle: async () => cloudHandle,
      fetch,
      createCloudClient: () => ({
        execute: () => Promise.reject(new Error("unexpected execute")),
        batch: () => {
          rowCall += 1;
          const secondRows = rowCall === 1
            ? STATE_SQL_MAX_RESULT_ROWS / 2
            : STATE_SQL_MAX_RESULT_ROWS / 2 + 1;
          return Promise.resolve([
            { columns: [], columnTypes: [], rows: Array.from({ length: STATE_SQL_MAX_RESULT_ROWS / 2 }, () => []), rowsAffected: 0 },
            { columns: [], columnTypes: [], rows: Array.from({ length: secondRows }, () => []), rowsAffected: 0 },
          ]);
        },
        close() {},
      }),
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });
    await rowClient.batch([{ sql: "SELECT 1" }, { sql: "SELECT 2" }]);
    await expect(rowClient.batch([{ sql: "SELECT 1" }, { sql: "SELECT 2" }]))
      .rejects.toMatchObject({ code: "result_too_large" });

    const emptyTextRowBytes = new TextEncoder().encode(JSON.stringify([
      { type: "text", value: "" },
    ])).byteLength;
    const payloadBytes = STATE_SQL_MAX_RESULT_BYTES - emptyTextRowBytes * 2;
    const firstBytes = Math.floor(payloadBytes / 2);
    let byteCall = 0;
    const byteClient = createStateSqlClient({
      loadHandle: async () => cloudHandle,
      fetch,
      createCloudClient: () => ({
        execute: () => Promise.reject(new Error("unexpected execute")),
        batch: () => {
          byteCall += 1;
          return Promise.resolve([
            { columns: ["v"], columnTypes: ["TEXT"], rows: [["x".repeat(firstBytes)]], rowsAffected: 0 },
            {
              columns: ["v"],
              columnTypes: ["TEXT"],
              rows: [["x".repeat(payloadBytes - firstBytes + (byteCall === 1 ? 0 : 1))]],
              rowsAffected: 0,
            },
          ]);
        },
        close() {},
      }),
      now: () => new Date("2026-07-21T20:00:00.000Z"),
    });
    await byteClient.batch([{ sql: "SELECT 1" }, { sql: "SELECT 2" }]);
    await expect(byteClient.batch([{ sql: "SELECT 1" }, { sql: "SELECT 2" }]))
      .rejects.toMatchObject({ code: "result_too_large" });
  });
});
