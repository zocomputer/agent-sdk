[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-sql](../README.md) / StateSqlCloudClient

# Interface: StateSqlCloudClient

Defined in: [packages/agent-sdk/src/state-sql.ts:126](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L126)

Injectable subset of Turso's fetch-only serverless client.

## Methods

### batch()

> **batch**(`statements`, `options`): `Promise`\<readonly [`StateSqlCloudResult`](StateSqlCloudResult.md)[]\>

Defined in: [packages/agent-sdk/src/state-sql.ts:133](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L133)

Executes an atomic, ordered statement batch against Turso Cloud.

#### Parameters

##### statements

`object`[]

##### options

###### mode

`"write"` \| `"read"`

###### raw

`true`

#### Returns

`Promise`\<readonly [`StateSqlCloudResult`](StateSqlCloudResult.md)[]\>

***

### close()

> **close**(): `void`

Defined in: [packages/agent-sdk/src/state-sql.ts:141](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L141)

Releases resources held by the provider client.

#### Returns

`void`

***

### execute()

> **execute**(`statement`): `Promise`\<[`StateSqlCloudResult`](StateSqlCloudResult.md)\>

Defined in: [packages/agent-sdk/src/state-sql.ts:128](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L128)

Executes one statement against Turso Cloud.

#### Parameters

##### statement

###### args?

readonly `unknown`[] \| `Readonly`\<`Record`\<`string`, `unknown`\>\>

###### sql

`string`

#### Returns

`Promise`\<[`StateSqlCloudResult`](StateSqlCloudResult.md)\>
