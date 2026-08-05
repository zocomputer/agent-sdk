[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-sql](../README.md) / StateSqlStatementResult

# Interface: StateSqlStatementResult

Defined in: [packages/agent-sdk/src/state-sql.ts:44](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L44)

Result of one statement. Rows are positional so duplicate column names remain lossless.

## Properties

### columns

> `readonly` **columns**: readonly [`StateSqlColumn`](StateSqlColumn.md)[]

Defined in: [packages/agent-sdk/src/state-sql.ts:45](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L45)

***

### lastInsertRowid

> `readonly` **lastInsertRowid**: `bigint` \| `null`

Defined in: [packages/agent-sdk/src/state-sql.ts:48](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L48)

***

### rows

> `readonly` **rows**: readonly readonly [`StateSqlValue`](../type-aliases/StateSqlValue.md)[][]

Defined in: [packages/agent-sdk/src/state-sql.ts:46](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L46)

***

### rowsAffected

> `readonly` **rowsAffected**: `number`

Defined in: [packages/agent-sdk/src/state-sql.ts:47](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L47)
