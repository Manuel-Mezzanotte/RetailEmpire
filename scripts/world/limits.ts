// `npm run world:limits`: quanto costa disegnare il negozio pieno, sul gioco costruito e con la scheda grafica vera (docs/tecnica/negozio-3d.md,
// 9). Se un limite è superato finisce con un errore. `-- --keep` tiene le misure: la prossima volta ci si confronta con quelle; lo usa chi unisce.
// `-- --scene 400` misura la scena di carico con la gente finta: `50`, `100`, `200`, `400` o `worst`. Le sue misure non si tengono.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { main } from '../app/commands'
import { withSite } from '../app/site'
import { LIMITS, broken, nameOf, slower, type Measures } from './judge'

const KEPT = path.join(import.meta.dirname, 'last-limits.json'), MB = 1024 * 1024

const asked = process.argv.indexOf('--scene'), scene = asked < 0 ? 'full' : process.argv[asked + 1]

async function measure(url: string): Promise<Measures> {
  // il sito e il database li spegne `withSite`, anche se qualcuno ferma il comando: il browser non deve pensarci lui
  const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-precise-memory-info'], handleSIGINT: false, handleSIGTERM: false })
  try {
    const context = await browser.newContext({ baseURL: url, viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, locale: 'it-IT' }), page = await context.newPage(), problems: string[] = []
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
    page.on('pageerror', (error) => problems.push(String(error)))
    await page.goto(`/dev/load-test?scene=${scene}`)
    await page.getByRole('button', { name: 'Misura tutto' }).click({ timeout: 60_000 })
    const said = await page.locator('[data-measures]').getAttribute('data-measures', { timeout: 240_000 }).catch((cause: unknown) => { throw new Error(`Le misure non arrivano. ${problems.join('\n')}`, { cause }) })
    if (problems.length || !said) throw new Error(`Errori nella pagina:\n${problems.join('\n')}`)
    return JSON.parse(said) as Measures
  } finally {
    await browser.close()
  }
}

await main(() => withSite({ devPages: true }, async (url) => {
  const now = await measure(url), { card, browser, people, script, rows } = now
  console.log(`${people} clienti, scena ${scene} · ${card} · ${/Chrom\w*\/[\d.]+/.exec(browser)?.[0] ?? browser} · JavaScript ${Math.round(script / MB)} MB\n`)
  console.table(Object.fromEntries(rows.map((row) => [nameOf(row), { ms: row.ms.toFixed(2), chiamate: row.calls, triangoli: row.triangles, punti: `${row.width} × ${row.height}`, 'scheda, MB': Math.round(row.memory / MB), ...(row.rhythm ? { 'al secondo': Math.round(row.rhythm.fps), 'il più lungo, ms': Math.round(row.rhythm.longest), 'oltre 20 ms': row.rhythm.slow } : {}) }])))
  if (scene === 'full' && existsSync(KEPT)) {
    const worse = slower(now, JSON.parse(readFileSync(KEPT, 'utf8')) as Measures)
    if (worse.length) console.log(`Peggiorato di oltre il 20% dall'ultima unione, cerca il motivo:\n  ${worse.join('\n  ')}`)
  }
  if (scene === 'full' && process.argv.includes('--keep')) writeFileSync(KEPT, `${JSON.stringify(now, null, 2)}\n`)
  const over = broken(now, LIMITS[scene])
  if (!over.length) { console.log('Tutto nei limiti.'); return 0 }
  console.error(`Fuori dai limiti:\n  ${over.join('\n  ')}`)
  return 1
}))
