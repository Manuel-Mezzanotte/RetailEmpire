// Quanto pesa il gioco la prima volta (docs/TECNICA.md, 10): tutto il JavaScript e lo stile che si raggiungono dalla prima
// pagina, compressi. Si segue ciò che ogni file nomina, processi separati compresi. Da AI Giants, che pesa 907 kB.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { withSite } from '../../scripts/app/site'

const STATIC = path.resolve(import.meta.dirname, '../../.next/static')

/** Una pagina del sito acceso. Nelle prove `fetch` è vietato (tests/setup/no-network.ts), e questo sito è su questo computer. */
async function html(url: string): Promise<string> {
  const { get } = await import('node:http')
  return new Promise((resolve, reject) => {
    get(url, (response) => {
      let text = ''
      response.setEncoding('utf8').on('data', (part: string) => (text += part)).on('end', () => resolve(text))
    }).on('error', reject)
  })
}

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

test('TECNICA 10: la prima volta si scaricano al massimo 900 kB di programma', async (context) => {
  const page = await withSite({ devPages: false }, html)
  const weights = filesFrom(page, (name) => readFileSync(path.join(STATIC, name), 'utf8'))
  assert.ok([...weights.keys()].some((name) => name.endsWith('.js')) && [...weights.keys()].some((name) => name.endsWith('.css')), 'nella prima pagina non si trovano i file del gioco')
  const total = [...weights.values()].reduce((sum, weight) => sum + weight, 0)
  context.diagnostic(`${weights.size} file, ${Math.round(total / 1024)} kB compressi`)
  const heaviest = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, weight]) => `${name} ${Math.round(weight / 1024)} kB`)
  assert.ok(total <= 900 * 1024, `${Math.round(total / 1024)} kB. I più pesanti: ${heaviest.join(', ')}`)
})

test('il conto segue i file nominati da altri file, una volta sola, e salta quelli per i browser vecchi', () => {
  const files: Record<string, string> = { 'chunks/a.js': 'load("static/chunks/b.js");load("static/chunks/a.js")', 'chunks/b.js': 'new Worker("static/chunks/turbopack-worker-1.js")', 'chunks/turbopack-worker-1.js': '1', 'chunks/s.css': 'a{}' }
  const page = '<link rel="stylesheet" href="/_next/static/chunks/s.css?dpl=1"/><script src="/_next/static/chunks/a.js" async=""></script><script src="/_next/static/chunks/old.js" noModule=""></script>'
  assert.deepEqual([...filesFrom(page, (name) => files[name]).keys()].sort(), ['chunks/a.js', 'chunks/b.js', 'chunks/s.css', 'chunks/turbopack-worker-1.js'])
})
