[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-files](../README.md) / CreateRefreshingStateFilesClientOptions

# Interface: CreateRefreshingStateFilesClientOptions

Defined in: [packages/agent-sdk/src/state-files.ts:303](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-files.ts#L303)

Options for creating a state-files client that auto-refreshes expiring handles.

## Properties

### loadHandle

> `readonly` **loadHandle**: () => `Promise`\<[`StateFilesHandle`](StateFilesHandle.md)\>

Defined in: [packages/agent-sdk/src/state-files.ts:305](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-files.ts#L305)

Loads a fresh handle when the current one is near expiration.

#### Returns

`Promise`\<[`StateFilesHandle`](StateFilesHandle.md)\>

***

### now?

> `readonly` `optional` **now?**: () => `Date`

Defined in: [packages/agent-sdk/src/state-files.ts:308](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-files.ts#L308)

Returns the current time. Defaults to `() => new Date()`. Inject for testing.

#### Returns

`Date`

***

### refreshWindowMs?

> `readonly` `optional` **refreshWindowMs?**: `number`

Defined in: [packages/agent-sdk/src/state-files.ts:310](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-files.ts#L310)

Reload when the handle expires within this window. Defaults to 60 seconds.

***

### s3

> `readonly` **s3**: [`StateFilesS3Client`](StateFilesS3Client.md)

Defined in: [packages/agent-sdk/src/state-files.ts:306](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-files.ts#L306)
