[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-sql](../README.md) / RequestStateSqlHandleOptions

# Interface: RequestStateSqlHandleOptions

Defined in: [packages/agent-sdk/src/state-sql.ts:145](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L145)

Options for requesting a SQL handle from the runtime broker.

## Properties

### access

> `readonly` **access**: [`StateSqlAccess`](../type-aliases/StateSqlAccess.md)

Defined in: [packages/agent-sdk/src/state-sql.ts:149](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L149)

***

### agentToken?

> `readonly` `optional` **agentToken?**: `string`

Defined in: [packages/agent-sdk/src/state-sql.ts:150](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L150)

***

### apiBaseUrl

> `readonly` **apiBaseUrl**: `string` \| `URL`

Defined in: [packages/agent-sdk/src/state-sql.ts:147](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L147)

***

### declarationName

> `readonly` **declarationName**: `string`

Defined in: [packages/agent-sdk/src/state-sql.ts:148](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L148)

***

### eveSessionKey?

> `readonly` `optional` **eveSessionKey?**: `string`

Defined in: [packages/agent-sdk/src/state-sql.ts:151](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L151)

***

### fetch

> `readonly` **fetch**: [`StateSqlFetch`](StateSqlFetch.md)

Defined in: [packages/agent-sdk/src/state-sql.ts:146](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L146)

***

### requestTimeoutMs?

> `readonly` `optional` **requestTimeoutMs?**: `number`

Defined in: [packages/agent-sdk/src/state-sql.ts:154](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L154)

Maximum time to wait for the control-plane broker.

***

### sessionCapability?

> `readonly` `optional` **sessionCapability?**: `string`

Defined in: [packages/agent-sdk/src/state-sql.ts:152](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L152)

***

### suggestedDefaults?

> `readonly` `optional` **suggestedDefaults?**: `object`

Defined in: [packages/agent-sdk/src/state-sql.ts:155](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L155)

#### engine?

> `readonly` `optional` **engine?**: [`StateSqlEngine`](../type-aliases/StateSqlEngine.md)

#### partition?

> `readonly` `optional` **partition?**: [`StateSqlPartition`](../type-aliases/StateSqlPartition.md)
