[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-files](../README.md) / StateFilesClient

# Interface: StateFilesClient

Defined in: [packages/agent-sdk/src/state-files.ts:274](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-files.ts#L274)

High-level client for state-files operations. Paths are relative; handles are managed internally.

## Methods

### delete()

> **delete**(`path`): `Promise`\<`void`\>

Defined in: [packages/agent-sdk/src/state-files.ts:282](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-files.ts#L282)

Deletes a file. Requires a handle with `rw` access.

#### Parameters

##### path

`string`

#### Returns

`Promise`\<`void`\>

***

### list()

> **list**(`prefix?`): `Promise`\<readonly [`StateFilesObject`](StateFilesObject.md)[]\>

Defined in: [packages/agent-sdk/src/state-files.ts:276](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-files.ts#L276)

Lists files under the optional prefix. Returns metadata for each match.

#### Parameters

##### prefix?

`string`

#### Returns

`Promise`\<readonly [`StateFilesObject`](StateFilesObject.md)[]\>

***

### read()

> **read**(`path`): `Promise`\<`Uint8Array`\<`ArrayBufferLike`\>\>

Defined in: [packages/agent-sdk/src/state-files.ts:278](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-files.ts#L278)

Reads a file's body as bytes.

#### Parameters

##### path

`string`

#### Returns

`Promise`\<`Uint8Array`\<`ArrayBufferLike`\>\>

***

### write()

> **write**(`path`, `body`, `options?`): `Promise`\<`void`\>

Defined in: [packages/agent-sdk/src/state-files.ts:280](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-files.ts#L280)

Writes a file. Requires a handle with `rw` access.

#### Parameters

##### path

`string`

##### body

[`StateFilesBody`](../type-aliases/StateFilesBody.md)

##### options?

[`StateFilesWriteOptions`](StateFilesWriteOptions.md)

#### Returns

`Promise`\<`void`\>
