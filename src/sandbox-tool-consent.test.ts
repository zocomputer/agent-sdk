import { describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ToolContext } from "eve/tools";
import consentEnvelopeFixture from "../../fixtures/consent-envelope.fixture.json" with { type: "json" };
import { createSandboxFileTools } from "./index";
import { StateSandboxHandleError } from "./state-sandbox";

const ENVELOPE = consentEnvelopeFixture.valid;

function context(toolName: string): ToolContext {
  return {
    abortSignal: new AbortController().signal,
    callId: `call-${toolName}`,
    toolName,
    session: {
      id: "sandbox-consent-session",
      auth: { current: null, initiator: null },
      turn: { id: "turn-1", sequence: 1 },
    },
    getSandbox: () => Promise.reject(new Error("the injected resolver must win")),
    getSkill: () => {
      throw new Error("no skills in tests");
    },
    getToken: () => Promise.reject(new Error("no auth in tests")),
    requireAuth: () => {
      throw new Error("no auth in tests");
    },
  };
}

function sandboxToolsRejecting(error: Error) {
  return createSandboxFileTools({
    workspaceRoot: "/workspace",
    resolveSession: () => Promise.reject(error),
  }).tools;
}

function sandboxToolsRejectingAfter(error: Error) {
  const taskStorePath = join(mkdtempSync(join(tmpdir(), "sandbox-consent-")), "tasks.json");
  return createSandboxFileTools({
    workspaceRoot: "/workspace",
    taskStorePath,
    resolveSession: () =>
      new Promise((_, reject) => {
        setTimeout(() => reject(error), 20);
      }),
  });
}

describe("createSandboxFileTools state consent", () => {
  test("write turns consent_required into the model-facing consent steer", async () => {
    const tools = sandboxToolsRejecting(
      new StateSandboxHandleError("state sandbox broker request failed", {
        status: 409,
        code: "consent_required",
        consent: ENVELOPE,
      }),
    );

    await expect(
      tools.write.execute(
        { path: "library/created/test.txt", content: "hello\n" },
        context("write"),
      ),
    ).resolves.toBe(consentEnvelopeFixture.expectedConsentSteer);
  });

  test("bash turns consent_required into the model-facing consent steer", async () => {
    const tools = sandboxToolsRejecting(
      new StateSandboxHandleError("state sandbox broker request failed", {
        status: 409,
        code: "consent_required",
        consent: ENVELOPE,
      }),
    );

    await expect(
      tools.bash.execute({ command: "echo hello" }, context("bash")),
    ).resolves.toBe(consentEnvelopeFixture.expectedConsentSteer);
  });

  test("run_async preserves the consent steer through await_task", async () => {
    const sandbox = sandboxToolsRejectingAfter(
      new StateSandboxHandleError("state sandbox broker request failed", {
        status: 409,
        code: "consent_required",
        consent: ENVELOPE,
      }),
    );

    const started = await sandbox.taskTools.run_async.execute(
      { tool: "bash", input: { command: "echo hello" } },
      context("run_async"),
    );
    await expect(
      sandbox.taskTools.await_task.execute(
        { task_id: started.task_id, wait_ms: 5_000 },
        context("await_task"),
      ),
    ).resolves.toMatchObject({
      status: "error",
      error: consentEnvelopeFixture.expectedConsentSteer,
    });
  });

  test("auto-backgrounded bash preserves the consent steer through await_task", async () => {
    const sandbox = sandboxToolsRejectingAfter(
      new StateSandboxHandleError("state sandbox broker request failed", {
        status: 409,
        code: "consent_required",
        consent: ENVELOPE,
      }),
    );

    const started = await sandbox.tools.bash.execute(
      { command: "echo hello", foreground_ms: 1 },
      context("bash"),
    );
    if (typeof started === "string" || started.mode !== "backgrounded") {
      throw new Error("bash should auto-background before sandbox resolution");
    }
    await expect(
      sandbox.taskTools.await_task.execute(
        { task_id: started.task_id, wait_ms: 5_000 },
        context("await_task"),
      ),
    ).resolves.toMatchObject({
      status: "error",
      error: consentEnvelopeFixture.expectedConsentSteer,
    });
  });

  test("consent_required without an envelope remains an error", async () => {
    const error = new StateSandboxHandleError("state sandbox broker request failed", {
      status: 409,
      code: "consent_required",
    });
    const tools = sandboxToolsRejecting(error);

    await expect(
      tools.write.execute({ path: "test.txt", content: "hello\n" }, context("write")),
    ).rejects.toBe(error);
  });

  test("non-consent sandbox failures remain errors", async () => {
    const error = new StateSandboxHandleError("binding revoked", {
      status: 409,
      code: "binding_revoked",
    });
    const tools = sandboxToolsRejecting(error);

    await expect(
      tools.bash.execute({ command: "echo hello" }, context("bash")),
    ).rejects.toBe(error);
  });
});
