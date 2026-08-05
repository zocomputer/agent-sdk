// Register the metered default provider FIRST. A declared subagent compiles
// into its own bundle, and a cold invocation may load it without the parent's
// agent.ts (and its ai/register side effect) having run — so the child
// registers the provider itself. With the slot registered, the bare catalog
// slug below stays gateway-routed through the Zo metering proxy and its
// context window auto-resolves. The child's authored web_search mirror has a
// real executor, so it shadows eve's execute-less built-in.
import "@zocomputer/agent-sdk/ai/register";
import {
  createTaskAgent,
  STDLIB_EXTERNAL_DEPENDENCIES,
} from "@zocomputer/agent-sdk";

// The fast task tier: a full-capability copy of this agent pinned to a fast,
// cheap model, sharing the parent session's sandbox (same workspace,
// cross-visible writes). Eve has no per-call model parameter — a subagent's
// model compiles from this file — so this directory IS the model knob: the
// parent picks a model by picking the tool, guided by this description.
//
// No modelBlurb on purpose: a blurb is checked-in catalog material (tool
// descriptions are part of the cached prompt prefix — never fetched at agent
// build time), and omitting it is fine per the SDK's task kit. Add a static
// blurb alongside the model if the tier ever warrants one.
export default createTaskAgent({
  model: "anthropic/claude-haiku-4.5",
  modelName: "Claude Haiku 4.5",
  use: "Prefer it for quick, well-scoped subtasks — exploration and how/where/what questions, mechanical edits, focused verification — where a fast, cheap model is enough.",
  capabilityNote:
    "It cannot ask the user anything and cannot request state consent — questions and approval-gated state operations stay with you.",
  workspaceNoun: "workspace",
  // A declared subagent compiles with its own manifest config — the parent's
  // externalDependencies list doesn't reach it (see ../../agent.ts).
  build: { externalDependencies: [...STDLIB_EXTERNAL_DEPENDENCIES] },
});
