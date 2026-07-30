[**@zocomputer/agent-sdk**](../../README.md)

***

[@zocomputer/agent-sdk](../../README.md) / [state-files](../README.md) / StateFilesS3Client

# Interface: StateFilesS3Client

Defined in: [packages/agent-sdk/src/state-files.ts:257](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L257)

S3-compatible client interface for low-level state-files bucket operations.

## Methods

### deleteObject()

> **deleteObject**(`input`): `Promise`\<`void`\>

Defined in: [packages/agent-sdk/src/state-files.ts:265](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L265)

Deletes an object from the bucket.

#### Parameters

##### input

[`StateFilesS3DeleteInput`](StateFilesS3DeleteInput.md)

#### Returns

`Promise`\<`void`\>

***

### listObjects()

> **listObjects**(`input`): `Promise`\<readonly [`StateFilesObject`](StateFilesObject.md)[]\>

Defined in: [packages/agent-sdk/src/state-files.ts:259](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L259)

Lists objects in the bucket, optionally filtered by prefix.

#### Parameters

##### input

[`StateFilesS3ListInput`](StateFilesS3ListInput.md)

#### Returns

`Promise`\<readonly [`StateFilesObject`](StateFilesObject.md)[]\>

***

### readObject()

> **readObject**(`input`): `Promise`\<`Uint8Array`\<`ArrayBufferLike`\>\>

Defined in: [packages/agent-sdk/src/state-files.ts:261](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L261)

Reads an object's body as bytes.

#### Parameters

##### input

[`StateFilesS3ReadInput`](StateFilesS3ReadInput.md)

#### Returns

`Promise`\<`Uint8Array`\<`ArrayBufferLike`\>\>

***

### writeObject()

> **writeObject**(`input`): `Promise`\<`void`\>

Defined in: [packages/agent-sdk/src/state-files.ts:263](https://github.com/zocomputer/zov2-code/blob/d3d6b43dfd4f36976cde42b4059bb1bf8be89d68/packages/agent-sdk/src/state-files.ts#L263)

Writes an object to the bucket.

#### Parameters

##### input

[`StateFilesS3WriteInput`](StateFilesS3WriteInput.md)

#### Returns

`Promise`\<`void`\>
