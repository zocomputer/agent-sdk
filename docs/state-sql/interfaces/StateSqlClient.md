[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-sql](../README.md) / StateSqlClient

# Interface: StateSqlClient

Defined in: [packages/agent-sdk/src/state-sql.ts:242](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-sql.ts#L242)

High-level SQL client. The selected provider is hidden behind each refreshed handle.

## Methods

### batch()

> **batch**(`statements`): `Promise`\<readonly [`StateSqlStatementResult`](StateSqlStatementResult.md)[]\>

Defined in: [packages/agent-sdk/src/state-sql.ts:246](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-sql.ts#L246)

Executes an atomic, ordered statement batch against the resolved SQL store.

#### Parameters

##### statements

readonly [`StateSqlStatement`](StateSqlStatement.md)[]

#### Returns

`Promise`\<readonly [`StateSqlStatementResult`](StateSqlStatementResult.md)[]\>

***

### dispose()

> **dispose**(): `void`

Defined in: [packages/agent-sdk/src/state-sql.ts:248](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-sql.ts#L248)

Releases resources held by the current provider client.

#### Returns

`void`

***

### execute()

> **execute**(`statement`): `Promise`\<[`StateSqlStatementResult`](StateSqlStatementResult.md)\>

Defined in: [packages/agent-sdk/src/state-sql.ts:244](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-sql.ts#L244)

Executes one statement against the resolved SQL store.

#### Parameters

##### statement

[`StateSqlStatement`](StateSqlStatement.md)

#### Returns

`Promise`\<[`StateSqlStatementResult`](StateSqlStatementResult.md)\>
