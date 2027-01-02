import { existsSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import type { ModelIndex } from '@/shared/models'

export interface ModelFolders {
  /** Dove stanno i `.glb`, `packs.json` e `index.json`. */
  readonly models: string
  /** Le versioni compresse, una per impronta: `<impronta>.br`. Le prepara `npm run build` (scripts/app/after-build.ts). */
  readonly compressed: string
  /** Vero sul sito costruito: solo lì il browser tiene un modello per sempre. */
  readonly keep: boolean
}

export interface ModelAnswer {
  readonly status: 200 | 404
  readonly headers: Readonly<Record<string, string>>
  readonly body: Buffer | null
}

const NOT_FOUND: ModelAnswer = { status: 404, headers: { 'cache-control': 'no-store' }, body: null }

/** Il browser dice di saper leggere brotli: `br` nell'elenco, e non con peso zero. */
export function readsBrotli(acceptEncoding: string | undefined): boolean {
  return (acceptEncoding ?? '').split(',').some((item) => {
    const [name, ...options] = item.split(';').map((part) => part.trim().toLowerCase())
    return name === 'br' && !options.some((option) => /^q=0(\.0*)?$/.test(option))
  })
}

/**
 * I modelli 3D (docs/TECNICA.md, 14). Si chiedono a `/models/<impronta>/<nome>.glb`, dove il nome è una chiave di
 * `files` in index.json: `/models/62d8d379/furniture/001.glb`. Allo stesso modo si chiedono i fogli stampati sulle confezioni,
 * `/models/<impronta>/packs.json`. Cambia il modello, cambia l'indirizzo: nessuno vede mai un modello vecchio con un gioco nuovo. Con un'impronta che non è quella di adesso si risponde «non trovato», e mai con il
 * modello nuovo: il gioco della versione prima salva e propone di ricaricare.
 */
export function createModels(folders: ModelFolders): (hash: string, file: string, acceptEncoding: string | undefined) => Promise<ModelAnswer> {
  const list = path.join(folders.models, 'index.json')
  let known: { index: ModelIndex; written: number } | null = null

  // riletto solo se è cambiato: in sviluppo `npm run models` lo riscrive a sito acceso
  async function index(): Promise<ModelIndex> {
    const { mtimeMs } = await stat(list)
    if (known?.written !== mtimeMs) known = { index: JSON.parse(await readFile(list, 'utf8')) as ModelIndex, written: mtimeMs }
    return known.index
  }

  return async function model(hash, file, acceptEncoding) {
    const name = file.endsWith('.glb') ? file.slice(0, -'.glb'.length) : ''
    const { files, packs } = await index(), sheets = file === 'packs.json'
    // solo i nomi scritti nell'elenco: un indirizzo inventato non arriva mai al disco
    const listed = sheets ? packs : Object.hasOwn(files, name) ? files[name] : null
    if (listed?.hash !== hash) return NOT_FOUND

    const small = path.join(folders.compressed, `${hash}.br`)
    const brotli = readsBrotli(acceptEncoding) && existsSync(small)
    const body = await readFile(brotli ? small : path.join(folders.models, file))
    return {
      status: 200,
      headers: {
        'content-type': sheets ? 'application/json' : 'model/gltf-binary',
        'content-length': String(body.length),
        ...(brotli ? { 'content-encoding': 'br' } : {}),
        vary: 'Accept-Encoding',
        // in sviluppo non si tiene niente: per un attimo, mentre `npm run models` scrive, sotto l'impronta vecchia c'è il file nuovo
        'cache-control': folders.keep ? 'public, max-age=31536000, immutable' : 'no-store',
      },
      body,
    }
  }
}

const here = process.cwd()
export const findModel = createModels({
  models: path.join(/* turbopackIgnore: true */ here, 'public', 'models'),
  compressed: path.join(/* turbopackIgnore: true */ here, '.next', 'models'),
  keep: process.env.NODE_ENV === 'production',
})
