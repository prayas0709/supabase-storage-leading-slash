// Shows what storage-js sends today for the same path string.
const { StorageClient } = require('@supabase/storage-js')

global.fetch = async (url, opts) => {
  console.log((opts.method || 'GET') + ' ' + String(url).replace('https://proj.supabase.co/storage/v1', '') +
    ' body=' + (opts.body || '-'))
  const payload = String(url).includes('/object/sign/') ? [] : opts.method === 'DELETE' ? [] : {}
  return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } })
}

const storage = new StorageClient('https://proj.supabase.co/storage/v1', { apikey: 'k', Authorization: 'Bearer k' })
const files = storage.from('avatars')

;(async () => {
  await files.remove(['/folder/pic.png'])
  await files.list('/folder')
  await files.copy('/a.png', '/b.png')
  await files.move('/a.png', 'b.png')
  await files.createSignedUrls(['/a.png'], 60)
})()
