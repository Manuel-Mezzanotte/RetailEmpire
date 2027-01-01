// Il file che il gioco legge al posto dei CSV: src/catalog/generated/catalog.ts. Una voce per riga, così due versioni si confrontano a occhio.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Catalog } from './transform'

const TYPES: Readonly<Record<keyof Catalog, string>> = {
  FURNITURE: 'FurnitureModel', PRODUCTS: 'ProductModel', SUPPLIES: 'SupplyModel', SHAPES: 'ShapeModel', DEPARTMENTS: 'DepartmentModel',
  STRUCTURE: 'StructurePiece', TREE_NODES: 'TreeNodeModel', ROLES: 'RoleModel',
}

/** Otto lettere e cifre calcolate dal contenuto: se cambia anche una virgola, cambiano. */
export const fingerprintOf = (catalog: Catalog): string => createHash('sha256').update(JSON.stringify(catalog)).digest('hex').slice(0, 8)

export function sourceOf(catalog: Catalog): string {
  const names = Object.keys(TYPES) as (keyof Catalog)[]
  const lists = names.map((name) => {
    const entries = catalog[name].map((entry) => `  ${JSON.stringify(entry)},\n`).join('')
    return `export const ${name}: readonly ${TYPES[name]}[] = [\n${entries}]\n`
  })
  return [
    '// Lo scrive `npm run catalog` dai CSV di docs/catalogo/: non si tocca a mano e non va in git (docs/TECNICA.md, 4).\n'
      + `import type { ${names.map((name) => TYPES[name]).sort().join(', ')} } from '../../shared/catalog'\n`,
    `/** L'impronta di tutto ciò che c'è qui sotto. */\nexport const CATALOG_FINGERPRINT = '${fingerprintOf(catalog)}'\n`,
    ...lists,
  ].join('\n')
}

/** Scrive solo se è cambiato qualcosa: chi guarda i file mentre si lavora non riparte per niente. */
export function writeIfChanged(file: string, text: string): boolean {
  if (existsSync(file) && readFileSync(file, 'utf8') === text) return false
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, text)
  return true
}
