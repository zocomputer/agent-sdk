// The stdlib file toolset over the SESSION SANDBOX (`ctx.getSandbox()`), not
// the deployed function's own disk: on the hosted topology the eve process
// runs on Vercel while the workspace lives in the Daytona sandbox, so the
// local (node:fs) stdlib would read the wrong filesystem entirely. The file
// tools in `tools/` (read, write, edit, glob, grep, bash, tasks, look)
// re-export from this set; read_file / write_file carry disable shims since
// these tools replace them under the Claude Code / opencode names (glob/grep
// shadow eve's built-ins by name).
//
// The workspace root is the Zo sandbox's working directory — /home/daytona,
// not eve's nominal /workspace, which doesn't exist on the Daytona image (see
// @zocomputer/agent-sdk/sandbox's ssh-session).
import { createSandboxFileTools, DEFAULT_MEDIA_ORACLE } from "@zocomputer/agent-sdk";
// The vendored runtime-ai barrel (fat-SDK subpath): the metering header
// constant the proxy uses to label a tool's own model traffic.
import { ZO_TOOL_HEADER } from "@zocomputer/agent-sdk/ai";

const WORKSPACE_ROOT = "/home/daytona";

export const fileTools = createSandboxFileTools({
  workspaceRoot: WORKSPACE_ROOT,
  spillDir: `${WORKSPACE_ROOT}/.agent/tool-outputs`,
  // The `look` media oracle: delegate one question about a media file in the
  // workspace to a model that can see it. This agent's own model gets
  // sandbox media as metadata only (no attachment delivery on this
  // topology), so `look` is its sight. The default oracle's slug
  // (google/gemini-3-flash) resolves through the registered default provider
  // — i.e. the metered Zo proxy — and `x-zo-tool` labels the usage events.
  mediaOracle: {
    ...DEFAULT_MEDIA_ORACLE,
    headers: { [ZO_TOOL_HEADER]: "look" },
  },
  // The subagent tiers named in the SDK's subagents instruction section; each
  // `when` is what steers the model between them. Children resolve the same
  // sandbox as the parent (the broker keys a child's sandbox on the ROOT
  // session's id), so that section's contract — same workspace, writes visible
  // in both directions — holds for eve's built-in `agent` clone and the
  // declared tier alike.
  subagentRoster: [
    {
      name: "task_fast",
      when: "quick, well-scoped subtasks — exploration, focused questions, mechanical edits — where its fast, cheap model (Claude Haiku 4.5) is enough",
    },
  ],
});
