[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-sql](../README.md) / STATE\_SQL\_LOCAL\_REQUEST\_TIMEOUT\_MS

# Variable: STATE\_SQL\_LOCAL\_REQUEST\_TIMEOUT\_MS

> `const` **STATE\_SQL\_LOCAL\_REQUEST\_TIMEOUT\_MS**: `75000` = `75_000`

Defined in: [packages/agent-sdk/src/state-sql.ts:288](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L288)

Default wall-clock bound for brokered local SQL. The API can spend 15s
reattaching a sandbox and then 45s executing, so the client leaves another
15s for the broker to encode and return the bounded result. A shorter client
deadline can report failure while a write is still committing.
