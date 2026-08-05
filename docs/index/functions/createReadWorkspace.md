[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [index](../README.md) / createReadWorkspace

# Function: createReadWorkspace()

> **createReadWorkspace**(`root`, `additionalRoots`): [`Workspace`](../interfaces/Workspace.md)

Defined in: [packages/agent-sdk/src/workspace.ts:57](https://github.com/zocomputer/zov2-code/blob/2f410dffc3f7b8f1c3674bb9d2e117bde315bb54/packages/agent-sdk/src/workspace.ts#L57)

Build a read-only path resolver with one workspace root plus explicit
absolute roots. Relative paths still resolve from the workspace. Consumers
must use this only for read surfaces; edit/write keep `createWorkspace`.

## Parameters

### root

`string`

### additionalRoots

readonly `string`[]

## Returns

[`Workspace`](../interfaces/Workspace.md)
