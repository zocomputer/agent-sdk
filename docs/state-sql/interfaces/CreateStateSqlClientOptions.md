[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-sql](../README.md) / CreateStateSqlClientOptions

# Interface: CreateStateSqlClientOptions

Defined in: [packages/agent-sdk/src/state-sql.ts:252](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L252)

Options for a refreshing, provider-neutral SQL client.

## Properties

### createCloudClient?

> `readonly` `optional` **createCloudClient?**: (`handle`) => [`StateSqlCloudClient`](StateSqlCloudClient.md)

Defined in: [packages/agent-sdk/src/state-sql.ts:259](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L259)

Overrides construction of the Turso Cloud client.

#### Parameters

##### handle

[`StateSqlCloudHandle`](StateSqlCloudHandle.md)

#### Returns

[`StateSqlCloudClient`](StateSqlCloudClient.md)

***

### fetch

> `readonly` **fetch**: [`StateSqlFetch`](StateSqlFetch.md)

Defined in: [packages/agent-sdk/src/state-sql.ts:255](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L255)

***

### loadHandle

> `readonly` **loadHandle**: () => `Promise`\<[`StateSqlHandle`](../type-aliases/StateSqlHandle.md)\>

Defined in: [packages/agent-sdk/src/state-sql.ts:254](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L254)

Loads or refreshes the current provider handle.

#### Returns

`Promise`\<[`StateSqlHandle`](../type-aliases/StateSqlHandle.md)\>

***

### localRequestAuth?

> `readonly` `optional` **localRequestAuth?**: () => [`StateSqlLocalRequestAuth`](StateSqlLocalRequestAuth.md)

Defined in: [packages/agent-sdk/src/state-sql.ts:257](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L257)

Supplies the identity that authenticated a brokered local SQL handle.

#### Returns

[`StateSqlLocalRequestAuth`](StateSqlLocalRequestAuth.md)

***

### now?

> `readonly` `optional` **now?**: () => `Date`

Defined in: [packages/agent-sdk/src/state-sql.ts:261](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L261)

Supplies the current time for handle-expiry decisions.

#### Returns

`Date`

***

### refreshWindowMs?

> `readonly` `optional` **refreshWindowMs?**: `number`

Defined in: [packages/agent-sdk/src/state-sql.ts:262](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L262)

***

### requestTimeoutMs?

> `readonly` `optional` **requestTimeoutMs?**: `number`

Defined in: [packages/agent-sdk/src/state-sql.ts:268](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/state-sql.ts#L268)

Maximum wall-clock time for one provider SQL operation when explicitly
overridden. Defaults are provider-specific because local execution also
includes sandbox reattachment.
