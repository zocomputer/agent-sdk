[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-sandbox](../README.md) / RequestStateSandboxHandleOptions

# Interface: RequestStateSandboxHandleOptions

Defined in: [packages/agent-sdk/src/state-sandbox.ts:115](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-sandbox.ts#L115)

Options for requesting a state sandbox handle from the runtime broker.
Specifies the HTTP client, API base URL, state declaration details, and optional auth credentials.

## Properties

### access

> `readonly` **access**: [`StateSandboxAccess`](../type-aliases/StateSandboxAccess.md)

Defined in: [packages/agent-sdk/src/state-sandbox.ts:120](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-sandbox.ts#L120)

***

### agentToken?

> `readonly` `optional` **agentToken?**: `string`

Defined in: [packages/agent-sdk/src/state-sandbox.ts:122](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-sandbox.ts#L122)

Agent bearer token sent to the runtime broker as `x-zo-agent-token`.

***

### apiBaseUrl

> `readonly` **apiBaseUrl**: `string` \| `URL`

Defined in: [packages/agent-sdk/src/state-sandbox.ts:117](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-sandbox.ts#L117)

***

### declarationName

> `readonly` **declarationName**: `string`

Defined in: [packages/agent-sdk/src/state-sandbox.ts:118](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-sandbox.ts#L118)

***

### eveSessionKey?

> `readonly` `optional` **eveSessionKey?**: `string`

Defined in: [packages/agent-sdk/src/state-sandbox.ts:124](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-sandbox.ts#L124)

eve session key sent as `x-zo-eve-session`; the route derives resolver session identity from auth context.

***

### fetch

> `readonly` **fetch**: [`StateSandboxHandleFetch`](StateSandboxHandleFetch.md)

Defined in: [packages/agent-sdk/src/state-sandbox.ts:116](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-sandbox.ts#L116)

***

### headers?

> `readonly` `optional` **headers?**: [`StateSandboxHeadersInit`](../type-aliases/StateSandboxHeadersInit.md)

Defined in: [packages/agent-sdk/src/state-sandbox.ts:134](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-sandbox.ts#L134)

Extra headers; cannot override the SDK-managed content type or Zo auth headers.

***

### interface

> `readonly` **interface**: [`StateSandboxInterface`](../type-aliases/StateSandboxInterface.md)

Defined in: [packages/agent-sdk/src/state-sandbox.ts:119](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-sandbox.ts#L119)

***

### sessionCapability?

> `readonly` `optional` **sessionCapability?**: `string`

Defined in: [packages/agent-sdk/src/state-sandbox.ts:126](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-sandbox.ts#L126)

Opaque trusted-channel capability sent as `x-zo-session-capability`.

***

### suggestedDefaults?

> `readonly` `optional` **suggestedDefaults?**: [`StateSandboxSuggestedDefaults`](StateSandboxSuggestedDefaults.md)

Defined in: [packages/agent-sdk/src/state-sandbox.ts:132](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-sandbox.ts#L132)

Declaration defaults from `defineExternalState`. The sandbox client sends
`engine: "sandbox-daytona"` by default so unbound exec declarations do
not fall through to the broker's R2 zero-config default.
