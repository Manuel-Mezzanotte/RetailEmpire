// Apre tutti i .glb di una cartella. Un file rovinato non ferma gli altri: si dice quale è e che cos'ha.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { ModelIndex } from '../../src/shared/models'
import { readGlb, type Model } from './glb'

export interface Opened { readonly file: Buffer; readonly model: Model }
export interface Folder {
  /** Con il nome che i modelli hanno in index.json: `furniture/017`. */
  readonly models: ReadonlyMap<string, Opened>
  /** I file che non si leggono, e perché. */
  readonly broken: ReadonlyMap<string, string>
  readonly index: ModelIndex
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
  const listed = path.join(folder, 'index.json')
  const index = existsSync(listed) ? attempt('index.json', () => JSON.parse(readFileSync(listed, 'utf8')) as ModelIndex) : null
  return { models, broken, index: index ?? { blender: '', files: {}, products: {} } }
}
