import { StorageClient } from '../src/index'

/**
 * upload() strips leading slashes from a path before writing the object key.
 * The methods that send paths in a request body must strip them the same way,
 * otherwise a path that upload accepted targets a different object.
 */
describe('leading slashes in body paths', () => {
  let calls: { url: string; method?: string; body: any }[]
  let storage: StorageClient

  beforeEach(() => {
    calls = []
    storage = new StorageClient('http://127.0.0.1:54321/storage/v1', {
      apikey: 'test-key',
      Authorization: 'Bearer test-key',
    })

    global.fetch = (async (input: any, init?: any) => {
      const url = String(input)
      calls.push({
        url,
        method: init?.method,
        body: init?.body ? JSON.parse(init.body) : undefined,
      })
      const payload = url.includes('/object/sign/') ? [] : init?.method === 'DELETE' ? [] : {}
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as any
  })

  afterEach(() => {
    // @ts-expect-error test cleanup
    delete global.fetch
  })

  test('remove() strips a leading slash', async () => {
    await storage.from('avatars').remove(['/folder/a.txt'])
    expect(calls[0].body).toEqual({ prefixes: ['folder/a.txt'] })
  })

  test('list() strips a leading slash from the prefix', async () => {
    await storage.from('avatars').list('/folder')
    expect(calls[0].body.prefix).toBe('folder')
  })

  test('copy() strips leading slashes from both keys', async () => {
    await storage.from('avatars').copy('/folder/a.txt', '/folder/b.txt')
    expect(calls[0].body.sourceKey).toBe('folder/a.txt')
    expect(calls[0].body.destinationKey).toBe('folder/b.txt')
  })

  test('move() strips leading slashes from both keys', async () => {
    await storage.from('avatars').move('/folder/a.txt', '/folder/b.txt')
    expect(calls[0].body.sourceKey).toBe('folder/a.txt')
    expect(calls[0].body.destinationKey).toBe('folder/b.txt')
  })

  test('createSignedUrls() strips leading slashes', async () => {
    await storage.from('avatars').createSignedUrls(['/folder/a.txt'], 60)
    expect(calls[0].body.paths).toEqual(['folder/a.txt'])
  })

  test('listV2() strips a leading slash from the prefix', async () => {
    await storage.from('avatars').listV2({ prefix: '/folder' })
    expect(calls[0].body.prefix).toBe('folder')
  })
})
