// Point the AI SDK's default provider at OUR metering proxy (apps/api
// `/runtime/ai/*`): it injects the real AI_GATEWAY_API_KEY server-side and
// meters every request, so this agent needs NO gateway key. Import first —
// with the slot registered, a bare catalog slug below stays gateway-routed and
// auto-resolves the context window. The seed's executable tools/web_search.ts
// shadows eve's execute-less built-in; registration does not replace authored
// tools that have a real executor. Override ZO_AI_BASE_URL (prod:
// https://api.zo.app/runtime/ai/v4/ai) + ZO_AI_KEY as needed.
// See plans/ray/ai-gateway-proxy-design.md.
import "@zocomputer/agent-sdk/ai/register";
import { STDLIB_EXTERNAL_DEPENDENCIES } from "@zocomputer/agent-sdk";
import { visibleReasoningModelOptions } from "@zocomputer/agent-sdk/visible-reasoning";
import { defineAgent } from "eve";

const model = "anthropic/claude-sonnet-5";
// Several models hide their thinking by default (Anthropic's adaptive
// generation returns it encrypted; Gemini omits it) — reasoning happens but
// no "Thinking…" text ever streams in the chat UI. This applies the provider
// options that make it visible; no-op for models whose default already
// streams it, and it never returns options a model would reject.
const modelOptions = visibleReasoningModelOptions(model);

export default defineAgent({
  model,
  // Enable extended thinking. eve streams it as `reasoning` parts, which the
  // chat UI renders as collapsible "Thinking…" blocks. Provider-agnostic levels:
  // none | minimal | low | medium | high | xhigh.
  reasoning: "medium",
  ...(modelOptions ? { modelOptions } : {}),
  // Keep the agent-sdk dependency graph external while eve compiles the
  // authored modules on deploy (each tool/hook bundles separately; inlining
  // the SDK's extraction deps into every bundle is the dominant cost of the
  // Vercel `eve build`). Packaging-only — the same modules load from
  // node_modules at run time; package.json mirrors the dep list (the SDK's
  // build-externals contract). `nitro.config.ts`'s `traceDeps: ["zod*"]`
  // (sibling file) is what keeps zod's `zod/v4` subpath barrel in the traced
  // function output despite zod being external here — see that file's
  // comment for the `ERR_MODULE_NOT_FOUND` bug this works around.
  build: { externalDependencies: [...STDLIB_EXTERNAL_DEPENDENCIES] },
});
