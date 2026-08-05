[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [custom-channel](../README.md) / zoCustomChannel

# Function: zoCustomChannel()

> **zoCustomChannel**(`options?`): `Channel`\<`undefined`, `Record`\<`string`, `unknown`\>, `Record`\<`string`, `unknown`\>\>

Defined in: [packages/agent-sdk/src/custom-channel.ts:390](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/custom-channel.ts#L390)

The platform-owned, deployment-overlaid Eve channel used by every Custom
webhook. It accepts only an API-authenticated external subject and returns
Eve's stable session identity after `send` accepts the turn.

## Parameters

### options?

[`ZoCustomChannelOptions`](../interfaces/ZoCustomChannelOptions.md) = `{}`

## Returns

`Channel`\<`undefined`, `Record`\<`string`, `unknown`\>, `Record`\<`string`, `unknown`\>\>
