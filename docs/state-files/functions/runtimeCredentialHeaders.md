[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-files](../README.md) / runtimeCredentialHeaders

# Function: runtimeCredentialHeaders()

> **runtimeCredentialHeaders**(): `Record`\<`string`, `string`\>

Defined in: [packages/agent-sdk/src/runtime-credential.ts:86](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/runtime-credential.ts#L86)

The single credential for the current request. Exactly ONE is chosen (the API
rejects a request carrying more than one), by precedence: a live invocation
OIDC token (hosted) → a sandbox-injected `VERCEL_OIDC_TOKEN` (used only when
there is NO invocation context) → the legacy `ZO_AGENT_TOKEN` HMAC (migration;
removed once every runtime is on OIDC) → a reserved local agent id. `{}` when
nothing is present. See `credential-fetch.ts` for the full ordering rationale.

## Returns

`Record`\<`string`, `string`\>
