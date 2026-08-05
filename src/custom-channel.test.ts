import { describe, expect, test } from "bun:test";
import { generateKeyPairSync, sign } from "node:crypto";
import {
  CUSTOM_CHANNEL_CAPABILITY_ATTRIBUTE,
  EXTERNAL_PRINCIPAL_ATTRIBUTE,
  SESSION_CAPABILITY_ATTRIBUTE,
  TRUSTED_SUBJECT_KIND_ATTRIBUTE,
} from "./initiator-auth";
import {
  customChannelBridgeDigest,
  parseCustomChannelTurn,
  redeemCustomChannelBridgeCapability,
  verifyBridgeCapability,
  type BridgeCapabilityClaims,
  zoCustomChannel,
} from "./custom-channel";

const postBody = JSON.stringify({
  version: 1,
  continuationToken: "ecs_1",
  message: "hello",
});

const externalAuth = {
  principalId: "exp_1",
  principalType: "service",
  authenticator: "zo-external-principal",
  subject: "exp_1",
  attributes: {
    agentId: "agt_1",
    [EXTERNAL_PRINCIPAL_ATTRIBUTE]: "exp_1",
    [TRUSTED_SUBJECT_KIND_ATTRIBUTE]: "external_principal",
    [CUSTOM_CHANNEL_CAPABILITY_ATTRIBUTE]: "dispatch-capability",
    [SESSION_CAPABILITY_ATTRIBUTE]: "session-capability",
  },
};

function lifecycleClaims(
  body = postBody,
): BridgeCapabilityClaims {
  return {
    agentProjectId: "agt_1",
    deploymentId: "dpl_1",
    customChannelId: "cch_1",
    inboxEventId: "cie_1",
    externalChannelSessionId: "xcs_1",
    externalPrincipalId: "exp_1",
    lifecycleGeneration: 1,
    nonce: "lease-1",
    operations: ["session.lifecycle"],
    bodySha256: customChannelBridgeDigest("body", body),
    sessionCapabilitySha256: customChannelBridgeDigest(
      "session-capability",
      "session-capability",
    ),
    customCapabilitySha256: customChannelBridgeDigest(
      "custom-capability",
      "dispatch-capability",
    ),
  };
}

const outputClaims: BridgeCapabilityClaims = {
  agentProjectId: "agt_1",
  deploymentId: "dpl_1",
  customChannelId: "cch_1",
  inboxEventId: "cie_1",
  externalChannelSessionId: "xcs_1",
  externalPrincipalId: "exp_1",
  lifecycleGeneration: 1,
  nonce: "lease-output",
  operations: ["session.output"],
  eveSessionId: "ses_stream",
};

describe("parseCustomChannelTurn", () => {
  test("accepts the strict normalized bridge contract", () => {
    expect(parseCustomChannelTurn({
      version: 1,
      continuationToken: "ecs_1",
      message: "hello",
      title: "Support",
      inputResponses: [{ requestId: "req_1", optionId: "approve" }],
    })).toEqual({
      version: 1,
      continuationToken: "ecs_1",
      message: "hello",
      title: "Support",
      inputResponses: [{ requestId: "req_1", optionId: "approve" }],
    });
  });

  test("rejects unknown fields, incomplete responses, and oversize messages", () => {
    for (const value of [
      { version: 1, continuationToken: "ecs_1", message: "hello", extra: true },
      {
        version: 1,
        continuationToken: "ecs_1",
        message: "hello",
        inputResponses: [{ requestId: "req_1" }],
      },
      { version: 1, continuationToken: "ecs_1", message: "x".repeat(32 * 1_024 + 1) },
    ]) {
      expect(parseCustomChannelTurn(value)).toBeNull();
    }
  });
});

describe("verifyBridgeCapability", () => {
  test("accepts the API signature and rejects a forged payload", async () => {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const header = Buffer.from(JSON.stringify({
      alg: "EdDSA",
      typ: "zo-custom-channel-bridge-capability",
    })).toString("base64url");
    const encodedPayload = (agentProjectId: string) => Buffer.from(JSON.stringify({
      typ: "zo-custom-channel-bridge-capability",
      iss: "zo-api",
      aud: "zo-custom-channel-bridge",
      exp: 1_785_534_520,
      agentProjectId,
      deploymentId: "dpl_1",
      customChannelId: "cch_1",
      inboxEventId: "cie_1",
      externalChannelSessionId: "xcs_1",
      externalPrincipalId: "exp_1",
      lifecycleGeneration: 1,
      nonce: "lease-1",
      operations: ["session.output"],
      eveSessionId: "ses_1",
    })).toString("base64url");
    const payload = encodedPayload("agt_1");
    const signature = sign(
      null,
      Buffer.from(`${header}.${payload}`, "ascii"),
      privateKey,
    ).toString("base64url");
    const token = `${header}.${payload}.${signature}`;
    const verifier = publicKey.export({ format: "der", type: "spki" }).toString("base64url");
    expect(await verifyBridgeCapability(
      token,
      verifier,
      new Date("2026-07-31T12:00:00.000Z"),
    )).toMatchObject({
      agentProjectId: "agt_1",
      eveSessionId: "ses_1",
    });
    expect(await verifyBridgeCapability(
      `${header}.${encodedPayload("agt_forged")}.${signature}`,
      verifier,
      new Date("2026-07-31T12:00:00.000Z"),
    )).toBeNull();
    expect(await verifyBridgeCapability(
      `${token}.extra`,
      verifier,
      new Date("2026-07-31T12:00:00.000Z"),
    )).toBeNull();
    expect(await verifyBridgeCapability(
      token,
      verifier,
      new Date("2026-08-01T12:00:00.000Z"),
    )).toBeNull();
  });
});

describe("redeemCustomChannelBridgeCapability", () => {
  test("fails closed without an API URL or runtime credential", async () => {
    expect(await redeemCustomChannelBridgeCapability("bridge-token", {
      apiUrl: "",
      fetch: () => Promise.resolve(new Response(null, { status: 200 })),
    })).toBe(false);
    expect(await redeemCustomChannelBridgeCapability("bridge-token", {
      apiUrl: "https://api.example.test",
      applyCredentialHeaders: () => undefined,
      fetch: () => Promise.resolve(new Response(null, { status: 200 })),
    })).toBe(false);
  });

  test("presents the ambient credential and bridge token to the redemption route", async () => {
    const requests: Request[] = [];
    expect(await redeemCustomChannelBridgeCapability("bridge-token", {
      apiUrl: "https://api.example.test/base",
      applyCredentialHeaders: (headers) => headers.set("x-zo-local-agent", "agt_local"),
      fetch: (input, init) => {
        const url = typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
        requests.push(new Request(url, init));
        return Promise.resolve(new Response(null, { status: 200 }));
      },
    })).toBe(true);
    expect(requests[0]?.url).toBe(
      "https://api.example.test/runtime/custom-channel-bridge/redeem",
    );
    expect(requests[0]?.headers.get("x-zo-local-agent")).toBe("agt_local");
    expect(requests[0]?.headers.get("x-zo-custom-channel-bridge-capability"))
      .toBe("bridge-token");
  });
});

describe("zoCustomChannel", () => {
  test("sends under the external auth context and returns Eve's stable session", async () => {
    const channel = zoCustomChannel({
      auth: [() => externalAuth],
      verifyBridgeCapability: () => Promise.resolve(lifecycleClaims()),
      redeemBridgeCapability: () => Promise.resolve(true),
    });
    const route = channel.routes[0];
    if (route === undefined || route.transport !== "http") {
      throw new Error("missing custom channel route");
    }
    const sent: unknown[] = [];
    const args: Parameters<typeof route.handler>[1] = {
      send: (payload, options) => {
        sent.push({ payload, options });
        return Promise.resolve({
          id: "ses_1",
          continuationToken: "zo-custom:ecs_1",
          cancel: () => Promise.resolve({ status: "no_active_turn" }),
          getEventStream: () => Promise.resolve(new ReadableStream()),
          getStreamTailIndex: () => Promise.resolve(-1),
        });
      },
      resolveActiveSession: () => Promise.resolve(undefined),
      cancel: () => Promise.resolve({ status: "no_active_turn" }),
      reset: () => Promise.resolve({ status: "no_active_session" }),
      getSession: () => {
        throw new Error("unused");
      },
      receive: () => Promise.reject(new Error("unused")),
      params: {},
      waitUntil: () => undefined,
      requestIp: "127.0.0.1",
    };
    const response = await route.handler(new Request("https://agent.test/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: postBody,
    }), args);
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({
      version: 1,
      sessionId: "ses_1",
      continuationToken: "zo-custom:ecs_1",
    });
    expect(sent).toEqual([{
      payload: { message: "hello" },
      options: {
        auth: externalAuth,
        initiatorAuth: externalAuth,
        continuationToken: "ecs_1",
      },
    }]);

    const tampered = await route.handler(new Request("https://agent.test/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        version: 1,
        continuationToken: "ecs_1",
        message: "tampered",
      }),
    }), args);
    expect(tampered.status).toBe(403);
    expect(sent).toHaveLength(1);

    for (const attribute of [
      SESSION_CAPABILITY_ATTRIBUTE,
      CUSTOM_CHANNEL_CAPABILITY_ATTRIBUTE,
    ]) {
      let redeemed = false;
      const mismatchedRoute = zoCustomChannel({
        auth: [() => ({
          ...externalAuth,
          attributes: { ...externalAuth.attributes, [attribute]: "substituted-capability" },
        })],
        verifyBridgeCapability: () => Promise.resolve(lifecycleClaims()),
        redeemBridgeCapability: () => {
          redeemed = true;
          return Promise.resolve(true);
        },
      }).routes[0];
      if (mismatchedRoute === undefined || mismatchedRoute.transport !== "http") {
        throw new Error("missing custom channel route");
      }
      const mismatched = await mismatchedRoute.handler(new Request("https://agent.test/", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: postBody,
      }), args);
      expect(mismatched.status).toBe(403);
      expect(redeemed).toBe(false);
      expect(sent).toHaveLength(1);
    }

    const unredeemedRoute = zoCustomChannel({
      auth: [() => externalAuth],
      verifyBridgeCapability: () => Promise.resolve(lifecycleClaims()),
      redeemBridgeCapability: () => Promise.resolve(false),
    }).routes[0];
    if (unredeemedRoute === undefined || unredeemedRoute.transport !== "http") {
      throw new Error("missing custom channel route");
    }
    const unredeemed = await unredeemedRoute.handler(new Request("https://agent.test/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: postBody,
    }), args);
    expect(unredeemed.status).toBe(403);
    expect(sent).toHaveLength(1);
  });

  test("refuses a Zo user even when the caller is otherwise authenticated", async () => {
    const channel = zoCustomChannel({
      auth: [() => ({ ...externalAuth, attributes: {
        ...externalAuth.attributes,
        [TRUSTED_SUBJECT_KIND_ATTRIBUTE]: "zo_user",
      } })],
      verifyBridgeCapability: () => Promise.resolve(lifecycleClaims("{}")),
      redeemBridgeCapability: () => Promise.resolve(true),
    });
    const route = channel.routes[0];
    if (route === undefined || route.transport !== "http") {
      throw new Error("missing custom channel route");
    }
    const response = await route.handler(
      new Request("https://agent.test/", { method: "POST", body: "{}" }),
      {
        send: () => Promise.reject(new Error("must not send")),
        resolveActiveSession: () => Promise.resolve(undefined),
        cancel: () => Promise.resolve({ status: "no_active_turn" }),
        reset: () => Promise.resolve({ status: "no_active_session" }),
        getSession: () => { throw new Error("unused"); },
        receive: () => Promise.reject(new Error("unused")),
        params: {},
        waitUntil: () => undefined,
        requestIp: null,
      },
    );
    expect(response.status).toBe(403);
  });

  test("streams only the exactly capability-bound Eve session", async () => {
    const channel = zoCustomChannel({
      auth: [() => ({
        ...externalAuth,
        attributes: {
          ...externalAuth.attributes,
        },
      })],
      verifyBridgeCapability: () => Promise.resolve(outputClaims),
    });
    const route = channel.routes[1];
    if (route === undefined || route.transport !== "http") {
      throw new Error("missing custom stream route");
    }
    const response = await route.handler(
      new Request("https://agent.test/ses_stream/stream?startIndex=2"),
      {
        send: () => Promise.reject(new Error("unused")),
        resolveActiveSession: () => Promise.resolve(undefined),
        cancel: () => Promise.resolve({ status: "no_active_turn" }),
        reset: () => Promise.resolve({ status: "no_active_session" }),
        getSession: (id) => ({
          id,
          continuationToken: "continuation",
          cancel: () => Promise.resolve({ status: "no_active_turn" }),
          getEventStream: ({ startIndex } = {}) => Promise.resolve(new ReadableStream({
            start(controller) {
              controller.enqueue({
                type: "turn.completed",
                data: { sequence: startIndex ?? 0, turnId: "turn_stream" },
                meta: { at: "2026-07-31T12:00:00.000Z", id: "evt_1" },
              });
              controller.close();
            },
          })),
          getStreamTailIndex: () => Promise.resolve(2),
        }),
        receive: () => Promise.reject(new Error("unused")),
        params: { sessionId: "ses_stream" },
        waitUntil: () => undefined,
        requestIp: null,
      },
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(
      `${JSON.stringify({
        type: "turn.completed",
        data: { sequence: 2, turnId: "turn_stream" },
        meta: { at: "2026-07-31T12:00:00.000Z", id: "evt_1" },
      })}\n`,
    );

    const forbidden = await route.handler(
      new Request("https://agent.test/ses_other/stream?startIndex=0"),
      {
        send: () => Promise.reject(new Error("unused")),
        resolveActiveSession: () => Promise.resolve(undefined),
        cancel: () => Promise.resolve({ status: "no_active_turn" }),
        reset: () => Promise.resolve({ status: "no_active_session" }),
        getSession: () => { throw new Error("must not read"); },
        receive: () => Promise.reject(new Error("unused")),
        params: { sessionId: "ses_other" },
        waitUntil: () => undefined,
        requestIp: null,
      },
    );
    expect(forbidden.status).toBe(403);
  });
});
