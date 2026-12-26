// Legge dal disco ciò che serve al catalogo: gli otto CSV, i nomi delle parti che si colorano e, se ci sono, i documenti da confrontare.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { PaintNames } from '../../../src/shared/models'
import { readFiles, type Files } from './csv'
import type { Documents } from './view'

export const PAGE = 'docs/CATALOGO.md'
const CHAPTERS = 'docs/progetto'

export interface Sources { readonly files: Files; readonly paint: PaintNames; readonly documents?: Documents }

export function readSources(root: string): Sources {
  const read = (file: string): string => readFileSync(path.join(root, file), 'utf8')
  return {
    files: readFiles((file) => read(`docs/catalogo/${file}.csv`)), paint: JSON.parse(read('src/shared/paint-names.json')) as PaintNames,
    // nell'immagine di Docker c'è solo docs/catalogo: gli altri controlli sono già passati prima di mandarla
    documents: existsSync(path.join(root, PAGE)) ? {
      guide: read('docs/guida/guida.txt'), page: read(PAGE), exists: (file) => existsSync(path.join(root, 'docs', file)),
      chapters: new Map(readdirSync(path.join(root, CHAPTERS)).filter((name) => name.endsWith('.md')).map((name) => [name, read(`${CHAPTERS}/${name}`)])),
    } : undefined,
  }
}
