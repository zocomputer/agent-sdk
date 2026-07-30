import { defineTool, type ToolDefinition } from "eve/tools";
import type { TaskRegistry } from "./async-tasks";
import { buildConsentSteer } from "./state-consent-wrapper";
import { StateSandboxHandleError } from "./state-sandbox";

function stateSandboxConsentSteer(error: unknown): string | null {
  return error instanceof StateSandboxHandleError &&
    error.code === "consent_required" &&
    error.consent !== null
    ? buildConsentSteer(error.consent)
    : null;
}

/**
 * Turn a declared state sandbox's consent gate into a successful tool result.
 *
 * The low-level state client must throw so non-tool consumers cannot mistake a
 * pending binding for a sandbox handle. At the model-facing tool boundary,
 * though, `consent_required` is an instruction: call the approval-rail tool
 * with the broker-authored envelope, then retry the original operation.
 */
export function withStateSandboxConsent<TInput, TOutput>(
  tool: ToolDefinition<TInput, TOutput>,
): ToolDefinition<TInput, TOutput | string> {
  const { execute, outputSchema, toModelOutput, ...metadata } = tool;
  if (outputSchema !== undefined || toModelOutput !== undefined) {
    throw new Error(
      "State-consent wrapping requires a tool without an output schema or projection.",
    );
  }
  return defineTool<TInput, TOutput | string>({
    ...metadata,
    async execute(input, ctx) {
      try {
        return await execute(input, ctx);
      } catch (error) {
        const steer = stateSandboxConsentSteer(error);
        if (steer !== null) return steer;
        throw error;
      }
    },
  });
}

/** Preserve a broker-authored consent steer when sandbox work settles in the background. */
export function withStateSandboxTaskConsent(registry: TaskRegistry): TaskRegistry {
  return {
    ...registry,
    spawnTask(scope, tool, label, work) {
      const consentAwareWork = work.catch((error: unknown) => {
        const steer = stateSandboxConsentSteer(error);
        if (steer !== null) throw new Error(steer);
        throw error;
      });
      return registry.spawnTask(scope, tool, label, consentAwareWork);
    },
  };
}
