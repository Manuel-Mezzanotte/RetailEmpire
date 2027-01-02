// M13 (docs/tecnica/modelli.md, 4): ciò che il catalogo ammette su un arredo ci sta davvero, a grandezza vera, fra le assi del suo modello.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { ROOT } from '../../scripts/models/catalog'
import { readGlb } from '../../scripts/models/glb'
import { fits, FURNITURE, measuresOf, PRODUCTS } from '../../src/catalog'

test('M13: ogni prodotto ammesso su un arredo sta in piedi fra due assi, a grandezza vera', () => {
  const small: string[] = []
  let pairs = 0
  for (const model of FURNITURE) {
    const file = path.join(ROOT, `public/models/furniture/${model.code}.glb`)
    if (!existsSync(file) || model.category === 'stockroom') continue   // in magazzino stanno i colli, non i pezzi
    const boards = readGlb(readFileSync(file)).points.filter(({ name }) => name.startsWith('board_')).map(({ data }) => data.size as readonly [number, number, number])
    for (const product of PRODUCTS.filter((one) => fits(model, one))) {
      const [width, depth, height] = measuresOf(product).map((mm) => mm / 1000)
      pairs++
      // un pezzo si può girare di un quarto, ma resta in piedi
      if (!boards.some(([wide, deep, free]) => height <= free + 1e-6 && ((width <= wide && depth <= deep) || (depth <= wide && width <= deep)))) small.push(`${product.id} su ${model.code}`)
    }
  }
  assert.ok(pairs > 300, `solo ${pairs} coppie`)
  // l'unica eccezione scritta (7): le cucce, profonde 42 cm, sulle tre gondole si vedono un po' più piccole
  assert.deepEqual(small.toSorted(), ['pet-beds su 005', 'pet-beds su 006', 'pet-beds su 007'])
})
