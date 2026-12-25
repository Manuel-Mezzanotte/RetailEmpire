// L'ultimo pezzo di `npm run build`, dopo Next:
// 1. prepara la versione brotli di ogni modello, che il sito manda al posto dell'originale (docs/TECNICA.md, 14);
// 2. controlla che nel gioco per il sito non sia finita nessuna controfigura (docs/TECNICA.md, 11).
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { brotliCompress, constants } from 'node:zlib'
import type { ModelIndex } from '../../src/shared/models'

const compress = promisify(brotliCompress)
const MODELS = 'public/models'

/** Le compresse stanno in `.next/models`, che la costruzione dopo cancella; una copia resta in `.next/cache`, che non cancella. */
async function compressModels(): Promise<void> {
  if (!existsSync(`${MODELS}/index.json`)) return console.log('Modelli: ancora nessuno.')
  const { files } = JSON.parse(readFileSync(`${MODELS}/index.json`, 'utf8')) as ModelIndex
  mkdirSync('.next/models', { recursive: true })
  mkdirSync('.next/cache/models', { recursive: true })
  const weights = await Promise.all(
    Object.entries(files).map(async ([name, { hash }]) => {
      const original = readFileSync(`${MODELS}/${name}.glb`)
      const found = createHash('sha256').update(original).digest('hex').slice(0, hash.length)
      if (found !== hash) throw new Error(`${name}.glb ha impronta ${found}, ma in index.json c'è ${hash}: rilancia npm run models.`)
      const kept = `.next/cache/models/${hash}.br`
      if (!existsSync(kept)) {
        writeFileSync(kept, await compress(original, { params: { [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY, [constants.BROTLI_PARAM_SIZE_HINT]: original.length } }))
      }
      const small = readFileSync(kept)
      writeFileSync(`.next/models/${hash}.br`, small)
      return [original.length, small.length]
    }),
  )
  const total = (which: 0 | 1) => Math.round(weights.reduce((sum, weight) => sum + weight[which], 0) / 1000)
  console.log(`Modelli: ${weights.length}, da ${total(0)} a ${total(1)} kB con brotli.`)
}

/** Ogni file che il sito manda, o che esegue. */
function built(folder: string): string[] {
  if (!existsSync(folder)) return []
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(js|css|html|json|rsc)$/.test(entry.name))
    .map((entry) => path.join(entry.parentPath, entry.name))
}

function refuseStandIns(): void {
  if (process.env.DEV_PAGES === '1') return
  const guilty = [...built('.next/static'), ...built('.next/server')].filter((file) => readFileSync(file, 'utf8').includes('STAND_IN'))
  if (guilty.length === 0) return
  console.error(`Nel gioco per il sito c'è una controfigura (docs/TECNICA.md, 11):\n${guilty.join('\n')}`)
  process.exit(1)
}

await compressModels()
refuseStandIns()
