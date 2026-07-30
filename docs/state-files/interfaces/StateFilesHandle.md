[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-files](../README.md) / StateFilesHandle

# Interface: StateFilesHandle

Defined in: [packages/agent-sdk/src/state-files.ts:56](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L56)

Bearer-secret handle for direct object-store access.

`handleId`, `storeId`, `stateInstanceId`, `bucketName`, and `partition` are safe to log for
debugging. Never log the full object: `credentials.secretAccessKey` and
`credentials.sessionToken` grant temporary bucket access.

## Properties

### access

> `readonly` **access**: [`StateFilesAccess`](../type-aliases/StateFilesAccess.md)

Defined in: [packages/agent-sdk/src/state-files.ts:60](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L60)

***

### bucketName

> `readonly` **bucketName**: `string`

Defined in: [packages/agent-sdk/src/state-files.ts:65](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L65)

***

### credentials

> `readonly` **credentials**: [`StateFilesCredentials`](StateFilesCredentials.md)

Defined in: [packages/agent-sdk/src/state-files.ts:67](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L67)

***

### declarationName

> `readonly` **declarationName**: `string`

Defined in: [packages/agent-sdk/src/state-files.ts:58](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L58)

***

### endpoint

> `readonly` **endpoint**: `string`

Defined in: [packages/agent-sdk/src/state-files.ts:66](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L66)

***

### engine

> `readonly` **engine**: `"zo-blob-r2"`

Defined in: [packages/agent-sdk/src/state-files.ts:61](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L61)

***

### handleId

> `readonly` **handleId**: `string`

Defined in: [packages/agent-sdk/src/state-files.ts:57](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L57)

***

### interface

> `readonly` **interface**: `"files"`

Defined in: [packages/agent-sdk/src/state-files.ts:59](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L59)

***

### partition

> `readonly` **partition**: [`StateFilesPartition`](../type-aliases/StateFilesPartition.md)

Defined in: [packages/agent-sdk/src/state-files.ts:64](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L64)

***

### stateInstanceId

> `readonly` **stateInstanceId**: `string`

Defined in: [packages/agent-sdk/src/state-files.ts:63](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L63)

***

### storeId

> `readonly` **storeId**: `string`

Defined in: [packages/agent-sdk/src/state-files.ts:62](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L62)
