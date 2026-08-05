[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [initiator-auth](../README.md) / isVerifiedApiCaller

# Function: isVerifiedApiCaller()

> **isVerifiedApiCaller**(`token`, `subjects`): `boolean`

Defined in: [packages/agent-sdk/src/initiator-auth.ts:261](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/initiator-auth.ts#L261)

Whether an already-verified `token`'s `sub` matches one of the configured API
`subjects` — i.e. the caller is Zo's API, not the agent's own current-project
bypass token. The channel owner calls this AFTER `verifyVercelOidc` succeeds,
and only trusts `x-zo-initiator` when it returns `true`.

## Parameters

### token

`string`

### subjects

readonly `string`[]

## Returns

`boolean`
