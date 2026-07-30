[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [index](../README.md) / SandboxRunnerOptions

# Interface: SandboxRunnerOptions

Defined in: [packages/agent-sdk/src/sandbox-run.ts:80](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/sandbox-run.ts#L80)

Options for creating a sandbox-backed command runner provider.

## Properties

### resolveSession?

> `optional` **resolveSession?**: (`ctx`) => `PromiseLike`\<[`SandboxSessionLike`](SandboxSessionLike.md)\>

Defined in: [packages/agent-sdk/src/sandbox-run.ts:92](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/sandbox-run.ts#L92)

Resolves the sandbox session for one tool call. Defaults to
`ctx.getSandbox()` — the eve session sandbox. Injectable for tests and
for callers that hold a session some other way (e.g. the Builder's
workspace bootstrap).

#### Parameters

##### ctx

[`IoToolContext`](IoToolContext.md) \| `undefined`

#### Returns

`PromiseLike`\<[`SandboxSessionLike`](SandboxSessionLike.md)\>

***

### root

> **root**: `string`

Defined in: [packages/agent-sdk/src/sandbox-run.ts:85](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/sandbox-run.ts#L85)

Absolute path of the workspace root **inside the sandbox**. Commands run
from here by default, and `cwd` resolves within it.

***

### spillDir?

> `optional` **spillDir?**: `string`

Defined in: [packages/agent-sdk/src/sandbox-run.ts:100](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/sandbox-run.ts#L100)

Absolute directory **inside the sandbox** for spilled command output.
Omit to disable spilling (truncation markers then carry no file
pointer).
