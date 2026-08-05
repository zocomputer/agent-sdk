[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [custom-channel](../README.md) / ZoCustomChannelOptions

# Interface: ZoCustomChannelOptions

Defined in: [packages/agent-sdk/src/custom-channel.ts:376](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/custom-channel.ts#L376)

Test-only authentication override for the platform channel.

## Properties

### auth?

> `readonly` `optional` **auth?**: readonly `AuthFn`[]

Defined in: [packages/agent-sdk/src/custom-channel.ts:378](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/custom-channel.ts#L378)

Injected only by tests; production always verifies Zo API OIDC subjects.

***

### redeemBridgeCapability?

> `readonly` `optional` **redeemBridgeCapability?**: (`token`) => `Promise`\<`boolean`\>

Defined in: [packages/agent-sdk/src/custom-channel.ts:382](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/custom-channel.ts#L382)

Injected only by tests; production redeems through Zo's authenticated API.

#### Parameters

##### token

`string`

#### Returns

`Promise`\<`boolean`\>

***

### verifyBridgeCapability?

> `readonly` `optional` **verifyBridgeCapability?**: (`token`) => `Promise`\<[`BridgeCapabilityClaims`](BridgeCapabilityClaims.md) \| `null`\>

Defined in: [packages/agent-sdk/src/custom-channel.ts:380](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/custom-channel.ts#L380)

Injected only by tests; production verifies the API-signed Ed25519 token.

#### Parameters

##### token

`string`

#### Returns

`Promise`\<[`BridgeCapabilityClaims`](BridgeCapabilityClaims.md) \| `null`\>
