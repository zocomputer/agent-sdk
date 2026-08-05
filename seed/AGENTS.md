# Contents

- `agent.ts` – Eve runtime definition, model configuration, and build settings.
- `instructions.md` – the agent's persona, durable behavior, and domain rules.
- `sandbox.ts` – the Zo-backed sandbox used by file and command tools.
- `channels/` – web, health, and Slack entry points.
- `hooks/` – Eve stream-event hooks that report root-session conversation observations to the Zo API.
- `instructions/` – dynamic instruction modules composed after `instructions.md`.
- `shared/` – shared tool instances and lesson/state helpers.
- `state/` – external state and sandbox capability declarations.
- `subagents/` – specialized child agents and their scoped tool surfaces.
- `tools/` – the agent's authored search, media, file, command, and consent tools.
- `scripts/` – build-time artifact generation, plus the `postinstall` that restores eve's unpublished declaration files.
- `patches/eve-declarations/` – **generated, never hand-edited.** The two declaration files `eve` imports from its own `.d.ts` but omits from its tarball, mirrored here by the repo root's `bun run restore-eve-declarations --generate`. They live here (duplicating the root's copy) because a standalone seed install can only see files tracked under `apps/api/seed/`, and that isolated install is what `check:seed-build` builds and what a deployed agent is.
- `package.json` – local development, build, and runtime commands.
- `tsconfig.json` – standalone TypeScript and Eve authored-module build settings.
- `nitro.config.ts` – deployment tracing for runtime dependencies.

# Guidelines

- Keep repository conventions in `AGENTS.md`; keep the agent's runtime persona and behavior in `instructions.md`.
- **The `postinstall` restores eve's missing declaration files and must never fail an install.** `scripts/restore-eve-declarations.mjs` copies the generated `patches/eve-declarations/` into the installed eve, because eve omits two chunks its own `.d.ts` files import and every type they declare would otherwise be `any` here. It is deliberately non-fatal — a warning and exit 0 on any problem — since a failing `postinstall` would break agent deploys. Be precise about the coverage that buys: for the **checked-in seed**, CI is the backstop (`bun run check:dep-types` plus the assertion in `scripts/check-seed-build.ts`); for a **deployed agent**, there is none — it installs on Vercel from its own repo and never runs this repo's CI, so a warning is the only signal and it degrades to `any` types rather than a failed deploy. What makes that safe is that an agent's copy is produced from the same seed CI verifies, so a break surfaces in CI first. It is self-contained on purpose: nothing in it may import from the repo root, which doesn't exist in an isolated install. Regenerate the vendored files from the repo root, never by hand.
- Every `AGENTS.md` has exactly two sections: `Contents`, then `Guidelines`. List only direct children in `Contents`; add a scoped `AGENTS.md` when a directory needs its own rules.
- Do not add `AGENTS.md` beneath `instructions/` or `subagents/`: Eve composes Markdown there into runtime prompts.
- Import `@zocomputer/agent-sdk/ai/register` before model resolution in every independently bundled agent or subagent that uses a bare model slug.
- Reasoning depth, visible reasoning, and processing speed are separate, model-specific controls. Prefer eve's top-level `reasoning`; check the exact model and serving route before adding native options: `openai.reasoningEffort`/`reasoningSummary`; adaptive `anthropic.thinking` + `effort` and eligible `speed`; Google/Vertex `thinkingConfig`; `xai.reasoningEffort`; `bedrock.reasoningConfig`; Groq, Cohere, DeepSeek, Moonshot, Fireworks, Alibaba, Cerebras, and Hugging Face provider namespaces for their documented model-specific controls. Perplexity Sonar uses raw snake_case model options under `perplexity`: `reasoning_effort`, `search_mode`, `return_images`, and nested `web_search_options.search_context_size`. These model options are separate from the seeded `web_search` tool's Perplexity backend. `gateway.serviceTier: "priority" | "flex"` affects supported OpenAI/Google/Vertex routes only. xAI's upstream `service_tier: "priority"` is not exposed through the current Gateway/AI SDK path. The retired Grok `*-fast-*` aliases are not a speed control. Groq's separate `flex` has different semantics. Providers without a documented native control require model/host selection. Never invent values, and preserve `visibleReasoningModelOptions` plus caching options when composing `providerOptions`. The audited provider matrix lives in `@zocomputer/agent-sdk/GUIDE.md`.
- Reuse the shared tool instances in `shared/`; keep files in `tools/` as thin re-exports unless a capability is genuinely agent-specific.
- Never commit secrets or generated output. Keep credentials in environment variables or connected services.
- Run `bun run build` after changing runtime code, tools, channels, state declarations, or dependencies.
