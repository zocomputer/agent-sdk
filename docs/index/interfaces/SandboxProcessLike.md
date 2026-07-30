[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [index](../README.md) / SandboxProcessLike

# Interface: SandboxProcessLike

Defined in: [packages/agent-sdk/src/sandbox-run.ts:38](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/sandbox-run.ts#L38)

The structural slice of a spawned sandbox process the runner needs.
Matches eve's `SandboxProcess` (itself the AI SDK sandbox process shape):
byte streams for stdout/stderr, a wait for the exit code, and an
idempotent kill.

## Properties

### stderr

> `readonly` **stderr**: `ReadableStream`\<`Uint8Array`\<`ArrayBufferLike`\>\>

Defined in: [packages/agent-sdk/src/sandbox-run.ts:42](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/sandbox-run.ts#L42)

Bytes the process writes to standard error.

***

### stdout

> `readonly` **stdout**: `ReadableStream`\<`Uint8Array`\<`ArrayBufferLike`\>\>

Defined in: [packages/agent-sdk/src/sandbox-run.ts:40](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/sandbox-run.ts#L40)

Bytes the process writes to standard output.

## Methods

### kill()

> **kill**(): `PromiseLike`\<`void`\>

Defined in: [packages/agent-sdk/src/sandbox-run.ts:46](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/sandbox-run.ts#L46)

Terminate the process. Idempotent.

#### Returns

`PromiseLike`\<`void`\>

***

### wait()

> **wait**(): `PromiseLike`\<\{ `exitCode`: `number`; \}\>

Defined in: [packages/agent-sdk/src/sandbox-run.ts:44](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/sandbox-run.ts#L44)

Resolves when the process exits, with its exit code.

#### Returns

`PromiseLike`\<\{ `exitCode`: `number`; \}\>
