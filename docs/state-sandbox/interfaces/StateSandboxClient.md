[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-sandbox](../README.md) / StateSandboxClient

# Interface: StateSandboxClient

Defined in: [packages/agent-sdk/src/state-sandbox.ts:386](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sandbox.ts#L386)

High-level client for a state sandbox with automatic handle renewal and session caching.
Exposes exec, spawn, and file I/O; manages the underlying session lifecycle transparently.

## Properties

### files

> `readonly` **files**: [`StateSandboxFilesClient`](StateSandboxFilesClient.md)

Defined in: [packages/agent-sdk/src/state-sandbox.ts:387](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sandbox.ts#L387)

## Methods

### dispose()

> **dispose**(): `Promise`\<`void`\>

Defined in: [packages/agent-sdk/src/state-sandbox.ts:401](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sandbox.ts#L401)

Disposes the client, closing the underlying session and any pending operations.

#### Returns

`Promise`\<`void`\>

***

### exec()

> **exec**(`command`, `options?`): `Promise`\<[`StateSandboxRunResult`](StateSandboxRunResult.md)\>

Defined in: [packages/agent-sdk/src/state-sandbox.ts:391](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sandbox.ts#L391)

Runs a shell command to completion in the sandbox. Requires `rw` access.

#### Parameters

##### command

`string`

##### options?

[`StateSandboxRunOptions`](StateSandboxRunOptions.md)

#### Returns

`Promise`\<[`StateSandboxRunResult`](StateSandboxRunResult.md)\>

***

### spawn()

> **spawn**(`command`, `options?`): `Promise`\<[`StateSandboxSpawnedProcess`](StateSandboxSpawnedProcess.md)\>

Defined in: [packages/agent-sdk/src/state-sandbox.ts:396](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sandbox.ts#L396)

Spawns a long-running shell command with streaming output. Requires `rw` access.

#### Parameters

##### command

`string`

##### options?

[`StateSandboxRunOptions`](StateSandboxRunOptions.md)

#### Returns

`Promise`\<[`StateSandboxSpawnedProcess`](StateSandboxSpawnedProcess.md)\>

***

### status()

> **status**(): [`StateSandboxStatus`](../type-aliases/StateSandboxStatus.md)

Defined in: [packages/agent-sdk/src/state-sandbox.ts:389](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sandbox.ts#L389)

Returns the current lifecycle state of the client.

#### Returns

[`StateSandboxStatus`](../type-aliases/StateSandboxStatus.md)
