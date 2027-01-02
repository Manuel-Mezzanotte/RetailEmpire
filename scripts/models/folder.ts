// Apre tutti i .glb di una cartella, e i fogli stampati sulle confezioni che stanno lì accanto. Un file rovinato non ferma gli altri: si dice quale è e che cos'ha.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { ModelIndex } from '../../src/shared/models'
import type { PackSheets } from '../../src/shared/symbols/pack-sheets'
import { readGlb, type Model } from './glb'

export interface Opened { readonly file: Buffer; readonly model: Model }
export interface Folder {
  /** Con il nome che i modelli hanno in index.json: `furniture/017`. */
  readonly models: ReadonlyMap<string, Opened>
  /** I file che non si leggono, e perché. */
  readonly broken: ReadonlyMap<string, string>
  readonly index: ModelIndex
  /** packs.json. `null`: non c'è, o non si legge. */
  readonly packs: { readonly file: Buffer; readonly sheets: PackSheets } | null
}

/** Le cartelle `style-…` sono le prove della sosta sullo stile: non vanno in git e non si guardano. */
export function openFolder(folder: string): Folder {
  const names = existsSync(folder) ? readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.glb') && !name.startsWith('style-')) : []
  const models = new Map<string, Opened>(), broken = new Map<string, string>()
  const attempt = <T>(name: string, read: () => T): T | null => {
    try { return read() } catch (error) {
      broken.set(name, `non si legge: ${error instanceof Error ? error.message : String(error)}`)
      return null
    }
  }
  for (const key of names.map((name) => name.slice(0, -4).split(path.sep).join('/')).sort()) {
    const file = readFileSync(path.join(folder, `${key}.glb`)), model = attempt(key, () => readGlb(file))
    if (model) models.set(key, { file, model })
  }
  const json = <T>(name: string): { readonly file: Buffer; readonly data: T } | null => {
    const at = path.join(folder, name), file = existsSync(at) ? readFileSync(at) : null
    return file && attempt(name, () => ({ file, data: JSON.parse(file.toString()) as T }))
  }
  const index = json<ModelIndex>('index.json')?.data ?? { blender: '', packs: { hash: '', bytes: 0 }, files: {}, products: {} }, packs = json<PackSheets>('packs.json')
  return { models, broken, index, packs: packs && { file: packs.file, sheets: packs.data } }
}
