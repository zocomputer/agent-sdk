[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [custom-channel](../README.md) / verifyBridgeCapability

# Function: verifyBridgeCapability()

> **verifyBridgeCapability**(`token`, `encodedPublicKey?`, `now?`): `Promise`\<[`BridgeCapabilityClaims`](../interfaces/BridgeCapabilityClaims.md) \| `null`\>

Defined in: [packages/agent-sdk/src/custom-channel.ts:113](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/custom-channel.ts#L113)

Verify a short-lived API-signed capability with the deployment public key.

## Parameters

### token

`string`

### encodedPublicKey?

`string` = `...`

### now?

`Date` = `...`

## Returns

`Promise`\<[`BridgeCapabilityClaims`](../interfaces/BridgeCapabilityClaims.md) \| `null`\>
