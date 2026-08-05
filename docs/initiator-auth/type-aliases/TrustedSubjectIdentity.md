[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [initiator-auth](../README.md) / TrustedSubjectIdentity

# Type Alias: TrustedSubjectIdentity

> **TrustedSubjectIdentity** = \{ `agentId`: `string`; `kind`: `"zo_user"`; `userId`: `string`; \} \| \{ `agentId`: `string`; `externalPrincipalId`: `string`; `kind`: `"external_principal"`; \}

Defined in: [packages/agent-sdk/src/initiator-auth.ts:46](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/initiator-auth.ts#L46)

Mirror of runtime-auth's API-injected turn subject.
