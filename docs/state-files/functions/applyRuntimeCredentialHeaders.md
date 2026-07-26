[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-files](../README.md) / applyRuntimeCredentialHeaders

# Function: applyRuntimeCredentialHeaders()

> **applyRuntimeCredentialHeaders**(`headers`, `explicitAgentToken?`): `void`

Defined in: [packages/agent-sdk/src/runtime-credential.ts:117](https://github.com/zocomputer/zov2-code/blob/d7d4d569bc6023570218f348a29a00c846b56892/packages/agent-sdk/src/runtime-credential.ts#L117)

Apply EXACTLY the current runtime credential to `headers`: clear every
credential header, then set the single ambient one. When no ambient credential
resolves and an explicit legacy `agentToken` is supplied (a caller that still
threads a token — tests, non-OIDC flows), it rides as the legacy header; the
ambient OIDC/local credential always wins when present so a mid-migration
hosted agent presents OIDC, never a stale threaded token.

## Parameters

### headers

`Headers`

### explicitAgentToken?

`string` \| `null`

## Returns

`void`
