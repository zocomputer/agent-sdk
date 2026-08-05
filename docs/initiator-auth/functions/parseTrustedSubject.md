[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [initiator-auth](../README.md) / parseTrustedSubject

# Function: parseTrustedSubject()

> **parseTrustedSubject**(`value`): [`TrustedSubjectIdentity`](../type-aliases/TrustedSubjectIdentity.md) \| `null`

Defined in: [packages/agent-sdk/src/initiator-auth.ts:59](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/initiator-auth.ts#L59)

Parse the trusted-subject header; malformed or partial identities fail closed.

## Parameters

### value

`string` \| `null` \| `undefined`

## Returns

[`TrustedSubjectIdentity`](../type-aliases/TrustedSubjectIdentity.md) \| `null`
