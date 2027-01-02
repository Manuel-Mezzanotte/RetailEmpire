// Quanto pesa il gioco la prima volta (docs/TECNICA.md, 10): tutto il JavaScript e lo stile che si raggiungono dalla prima
// pagina, compressi. Si segue ciò che ogni file nomina, processi separati compresi. Da AI Giants, che pesa 907 kB.
// I disegni delle confezioni non sono programma: viaggiano come i modelli, e hanno un limite loro.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { before, test } from 'node:test'
import { brotliDecompressSync, gunzipSync, gzipSync } from 'node:zlib'
import index from '../../public/models/index.json'
import { withSite } from '../../scripts/app/site'

const STATIC = path.resolve(import.meta.dirname, '../../.next/static')

interface Answer { readonly encoding: string | undefined; readonly body: Buffer }
/** Una risposta del sito acceso, com'è arrivata. Nelle prove `fetch` è vietato (tests/setup/no-network.ts), e questo sito è su questo computer. */
async function ask(url: string, encoding = 'identity'): Promise<Answer> {
  const { get } = await import('node:http')
  return new Promise((resolve, reject) => {
    get(url, { headers: { 'accept-encoding': encoding } }, (response) => {
      const parts: Buffer[] = []
      response.on('data', (part: Buffer) => parts.push(part)).on('end', () => resolve({ encoding: response.headers['content-encoding'], body: Buffer.concat(parts) }))
    }).on('error', reject)
  })
}

/** Il sito si costruisce e si accende una volta sola: la prima pagina, e i disegni delle confezioni per un browser di oggi e per uno che non legge brotli. */
let page = '', sheets: readonly Answer[] = []
before(async () => {
  await withSite({ devPages: false }, async (url) => {
    const address = `${url}/models/${index.packs.hash}/packs.json`
    page = (await ask(url)).body.toString()
    sheets = [await ask(address, 'gzip, deflate, br, zstd'), await ask(address, 'gzip')]
  })
})

export function filesFrom(page: string, read: (name: string) => string): Map<string, number> {
  // gli script `noModule` sono per i browser di dieci anni fa: quelli che il gioco sostiene non li scaricano
  const wanted = page.replace(/<script[^>]*\snoModule[^>]*>/gi, '')
  const weights = new Map<string, number>()
  const queue = [...wanted.matchAll(/\/_next\/static\/([^"'\\\s)<>?]+\.(?:js|css))/g)].map((match) => match[1])
  for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
    if (weights.has(name)) continue
    const text = read(name)
    weights.set(name, gzipSync(text).length)
    for (const match of text.matchAll(/static\/((?:chunks|css)\/[A-Za-z0-9_.~/-]+\.(?:js|css))/g)) queue.push(match[1])
  }
  return weights
}

test('TECNICA 10: la prima volta si scaricano al massimo 900 kB di programma', (context) => {
  const weights = filesFrom(page, (name) => readFileSync(path.join(STATIC, name), 'utf8'))
  assert.ok([...weights.keys()].some((name) => name.endsWith('.js')) && [...weights.keys()].some((name) => name.endsWith('.css')), 'nella prima pagina non si trovano i file del gioco')
  const total = [...weights.values()].reduce((sum, weight) => sum + weight, 0)
  context.diagnostic(`${weights.size} file, ${Math.round(total / 1024)} kB compressi`)
  const heaviest = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, weight]) => `${name} ${Math.round(weight / 1024)} kB`)
  assert.ok(total <= 900 * 1024, `${Math.round(total / 1024)} kB. I più pesanti: ${heaviest.join(', ')}`)
})

test('TECNICA 10: i disegni delle confezioni pesano al massimo 450 kB, e arrivano sempre compressi', (context) => {
  const [today, old] = sheets, file = readFileSync(path.resolve(import.meta.dirname, '../../public/models/packs.json'))
  context.diagnostic(`${Math.round(today.body.length / 1024)} kB compressi`)
  assert.deepEqual([today.encoding, old.encoding], ['br', 'gzip'])
  assert.ok(brotliDecompressSync(today.body).equals(file) && gunzipSync(old.body).equals(file), 'non è il file di oggi')
  assert.ok(today.body.length <= 450 * 1024, `${Math.round(today.body.length / 1024)} kB`)
})

test('il conto segue i file nominati da altri file, una volta sola, e salta quelli per i browser vecchi', () => {
  const files: Record<string, string> = { 'chunks/a.js': 'load("static/chunks/b.js");load("static/chunks/a.js")', 'chunks/b.js': 'new Worker("static/chunks/turbopack-worker-1.js")', 'chunks/turbopack-worker-1.js': '1', 'chunks/s.css': 'a{}' }
  const page = '<link rel="stylesheet" href="/_next/static/chunks/s.css?dpl=1"/><script src="/_next/static/chunks/a.js" async=""></script><script src="/_next/static/chunks/old.js" noModule=""></script>'
  assert.deepEqual([...filesFrom(page, (name) => files[name]).keys()].sort(), ['chunks/a.js', 'chunks/b.js', 'chunks/s.css', 'chunks/turbopack-worker-1.js'])
})
