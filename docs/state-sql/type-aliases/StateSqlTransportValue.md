[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-sql](../README.md) / StateSqlTransportValue

# Type Alias: StateSqlTransportValue

> **StateSqlTransportValue** = `null` \| `string` \| `number` \| \{ `type`: `"null"`; \} \| \{ `type`: `"text"`; `value`: `string`; \} \| \{ `type`: `"float"`; `value`: `number`; \} \| \{ `type`: `"integer"`; `value`: `string`; \} \| \{ `base64`: `string`; `type`: `"blob"`; \}

Defined in: [packages/agent-sdk/src/state-sql.ts:21](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/state-sql.ts#L21)

JSON-safe value representation used by the brokered local transport.
