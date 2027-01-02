// I modelli veri letti dal disco, per le prove: gli stessi file che il gioco scarica.
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { ModelSource } from '../../src/world/model'

const FOLDER = path.resolve(import.meta.dirname, '../../public/models')
/** I lettori dei .glb di three.js cercano `self`, che in Node non c'è. */
;(globalThis as { self?: unknown }).self ??= globalThis

const read = (name: string): ArrayBuffer | null => {
  const file = path.join(FOLDER, name)
  if (!existsSync(file)) return null
  const bytes = readFileSync(file)
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

/** Ciò che manca resta `null`, come nel gioco: al suo posto si vedono le scatole grigie. */
export function diskModels(): ModelSource {
  const open = async <Kind>(key: string, how: (file: ArrayBuffer) => Promise<Kind>): Promise<Kind | null> => { const file = read(`${key}.glb`); return file && how(file) }
  return {
    load: async (key) => open(key, (await import('../../src/world/models')).readModel),
    pack: async (key) => open(key, (await import('../../src/world/models')).readPack),
    people: async () => open('people', (await import('../../src/world/models')).readPeople),
    sheets: async () => { const file = read('packs.json'); return file && (await import('../../src/world/pack-sheet')).readSheets(file) },
  }
}
