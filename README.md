# storage-js: paths with a leading slash upload fine, then never match

A reproducible defect in `@supabase/storage-js`, with a fix and tests.

## The gap

`upload()` normalises a path before writing the object key: `_getFinalPath` strips
leading slashes, so `upload('/folder/a.txt')` stores `folder/a.txt`.

The methods that send paths in a request body do not normalise them:

| method | what it sends today |
|---|---|
| `remove(['/folder/a.txt'])` | `{"prefixes":["/folder/a.txt"]}` |
| `list('/folder')` | `{"prefix":"/folder"}` |
| `copy('/a.png', '/b.png')` | `{"sourceKey":"/a.png","destinationKey":"/b.png"}` |
| `move('/a.png', '/b.png')` | same |
| `createSignedUrls(['/a.png'])` | `{"paths":["/a.png"]}` |
| `listV2({ prefix: '/folder' })` | `{"prefix":"/folder"}` |

An app that builds keys once, as `` `/${userId}/avatar.png` ``, uploads successfully and then
targets a different object on every later call. `remove()` is the dangerous one: it returns no
error, so the app believes the file is gone while the object stays in the bucket. That is a
broken delete path and a data-retention problem for anything with a deletion requirement.

## Evidence

`repro.js` prints the requests the published client sends for a leading-slash path:

```
DELETE /object/avatars body={"prefixes":["/folder/pic.png"]}
POST /object/list/avatars body={"limit":100,"offset":0,"sortBy":{...},"prefix":"/folder"}
POST /object/copy body={"bucketId":"avatars","sourceKey":"/a.png","destinationKey":"/b.png"}
POST /object/move body={"bucketId":"avatars","sourceKey":"/a.png","destinationKey":"/b.png"}
POST /object/sign/avatars body={"expiresIn":60,"paths":["/a.png"]}
```

With the patch applied and the package rebuilt, the same script prints:

```
DELETE /object/avatars body={"prefixes":["folder/pic.png"]}
POST /object/list/avatars body={"limit":100,"offset":0,"sortBy":{...},"prefix":"folder"}
POST /object/copy body={"bucketId":"avatars","sourceKey":"a.png","destinationKey":"b.png"}
POST /object/move body={"bucketId":"avatars","sourceKey":"a.png","destinationKey":"b.png"}
POST /object/sign/avatars body={"expiresIn":60,"paths":["a.png"]}
```

## The fix

`storage-leading-slash.patch` adds one private helper and uses it in the six methods:

```ts
private _normalizePath(path: string) {
  return path.replace(/^\/+/, '')
}
```

`remove()` also accepts `{ path, versionId }` entries, so those are normalised field-by-field
without dropping `versionId`.

## Tests

`leadingSlashPaths.test.ts` covers all six methods with a stubbed `fetch`, so it runs without a
local Supabase stack. All six fail on unpatched `master` and pass with the patch:

```
Tests:       6 passed, 6 total
```

## How to run

```bash
git clone https://github.com/supabase/supabase-js && cd supabase-js
git apply storage-leading-slash.patch
cd packages/core/storage-js && pnpm install --ignore-scripts && pnpm build
npx jest test/leadingSlashPaths.test.ts
```

## Limits

- Verified client-side: the request bodies and the upload/remove asymmetry. I did not run a
  Supabase project, so the server-side behaviour is taken from the reporter's reproduction in
  supabase/supabase-js#3061.
- Only the six body-path methods are covered. `uploadToSignedUrl` and the vector/analytics clients
  were not audited.
- Behaviour change: a path that is only a slash (`'/'`) now normalises to an empty string, which
  the API rejects as a missing key rather than targeting a literal `/` object.
