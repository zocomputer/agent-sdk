[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [initiator-auth](../README.md) / trustedSubjectSessionAuth

# Function: trustedSubjectSessionAuth()

> **trustedSubjectSessionAuth**(`identity`, `sessionCapability`, `customChannelCapability?`): \{ `attributes`: \{ `agentId`: `string`; `zoCustomChannelCapability?`: `undefined`; `zoSessionCapability?`: `undefined`; `zoSubjectKind`: `"zo_user"`; \} \| \{ `agentId`: `string`; `zoCustomChannelCapability`: `string`; `zoSessionCapability?`: `undefined`; `zoSubjectKind`: `"zo_user"`; \} \| \{ `agentId`: `string`; `zoCustomChannelCapability?`: `undefined`; `zoSessionCapability`: `string`; `zoSubjectKind`: `"zo_user"`; \} \| \{ `agentId`: `string`; `zoCustomChannelCapability`: `string`; `zoSessionCapability`: `string`; `zoSubjectKind`: `"zo_user"`; \}; `authenticator`: `string`; `principalId`: `string`; `principalType`: `string`; `subject`: `string`; \} \| \{ `attributes`: \{ `agentId`: `string`; `zoCustomChannelCapability?`: `undefined`; `zoExternalPrincipalId`: `string`; `zoSessionCapability?`: `undefined`; `zoSubjectKind`: `"external_principal"`; \} \| \{ `agentId`: `string`; `zoCustomChannelCapability`: `string`; `zoExternalPrincipalId`: `string`; `zoSessionCapability?`: `undefined`; `zoSubjectKind`: `"external_principal"`; \} \| \{ `agentId`: `string`; `zoCustomChannelCapability?`: `undefined`; `zoExternalPrincipalId`: `string`; `zoSessionCapability`: `string`; `zoSubjectKind`: `"external_principal"`; \} \| \{ `agentId`: `string`; `zoCustomChannelCapability`: `string`; `zoExternalPrincipalId`: `string`; `zoSessionCapability`: `string`; `zoSubjectKind`: `"external_principal"`; \}; `authenticator`: `string`; `principalId`: `string`; `principalType`: `string`; `subject`: `string`; \}

Defined in: [packages/agent-sdk/src/initiator-auth.ts:94](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/initiator-auth.ts#L94)

Project a trusted subject into Eve without classifying an external sender as a Zo user.

## Parameters

### identity

[`TrustedSubjectIdentity`](../type-aliases/TrustedSubjectIdentity.md)

### sessionCapability

`string` \| `null`

### customChannelCapability?

`string` \| `null`

## Returns

\{ `attributes`: \{ `agentId`: `string`; `zoCustomChannelCapability?`: `undefined`; `zoSessionCapability?`: `undefined`; `zoSubjectKind`: `"zo_user"`; \} \| \{ `agentId`: `string`; `zoCustomChannelCapability`: `string`; `zoSessionCapability?`: `undefined`; `zoSubjectKind`: `"zo_user"`; \} \| \{ `agentId`: `string`; `zoCustomChannelCapability?`: `undefined`; `zoSessionCapability`: `string`; `zoSubjectKind`: `"zo_user"`; \} \| \{ `agentId`: `string`; `zoCustomChannelCapability`: `string`; `zoSessionCapability`: `string`; `zoSubjectKind`: `"zo_user"`; \}; `authenticator`: `string`; `principalId`: `string`; `principalType`: `string`; `subject`: `string`; \} \| \{ `attributes`: \{ `agentId`: `string`; `zoCustomChannelCapability?`: `undefined`; `zoExternalPrincipalId`: `string`; `zoSessionCapability?`: `undefined`; `zoSubjectKind`: `"external_principal"`; \} \| \{ `agentId`: `string`; `zoCustomChannelCapability`: `string`; `zoExternalPrincipalId`: `string`; `zoSessionCapability?`: `undefined`; `zoSubjectKind`: `"external_principal"`; \} \| \{ `agentId`: `string`; `zoCustomChannelCapability?`: `undefined`; `zoExternalPrincipalId`: `string`; `zoSessionCapability`: `string`; `zoSubjectKind`: `"external_principal"`; \} \| \{ `agentId`: `string`; `zoCustomChannelCapability`: `string`; `zoExternalPrincipalId`: `string`; `zoSessionCapability`: `string`; `zoSubjectKind`: `"external_principal"`; \}; `authenticator`: `string`; `principalId`: `string`; `principalType`: `string`; `subject`: `string`; \}
