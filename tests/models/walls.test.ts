// I pezzi di muro della fase 1 (docs/progetto/2-costruire.md, CO-127; docs/tecnica/modelli.md, 2 e 3.1), misurati nel file costruito.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { ROOT, table } from '../../scripts/models/catalog'
import { corner, readGlb, type Shape } from '../../scripts/models/glb'

const building = readGlb(readFileSync(path.join(ROOT, 'public/models/building.glb')))
const piece = (name: string, lod = 'near'): Shape => building.shapes.get(`${name}_${lod}`) ?? assert.fail(name)
/** Fin dove arriva una parte del pezzo: `x`, `y` e `z`, dal più basso al più alto. */
function reach(shape: Shape, from: readonly number[]): readonly (readonly [number, number])[] {
  const at = from.map((i) => corner(shape, i))
  return [0, 1, 2].map((axis) => [Math.min(...at.map((p) => p[axis])), Math.max(...at.map((p) => p[axis]))] as const)
}
const whole = (shape: Shape) => reach(shape, [...shape.index])
const glass = (shape: Shape) => reach(shape, [...shape.index].filter((_, i) => shape.glass[Math.floor(i / 3)]))

/** Il soffitto, e dove finiscono in alto le finestre (modelli.md, 3.1). */
const CEILING = 3.2, HEAD = 2.4
/** CO-127: da che altezza comincia il vetro. La vetrata va da terra al soffitto: il telaio ne copre otto centimetri. */
const GLASS: Readonly<Record<string, readonly [low: number, high: number] | null>> = {
  wall: null, 'wall-with-window': [1, HEAD], 'wall-with-large-window': [0.5, HEAD], window: [0, CEILING], partition: null,
}

test('CO-127: ogni pezzo di muro ha il vetro dove dice la regola, da vicino e da lontano', () => {
  for (const [name, wants] of Object.entries(GLASS)) for (const lod of ['near', 'far']) {
    const shape = piece(name, lod)
    assert.equal(shape.glass.includes(1), !!wants, `${name}_${lod}: ${wants ? 'senza' : 'con del'} vetro`)
    if (!wants) continue
    const [, [low, high]] = glass(shape)
    assert.ok(Math.abs(low - wants[0]) < 0.1 && Math.abs(high - wants[1]) < 0.1, `${name}_${lod}: il vetro va da ${low.toFixed(2)} a ${high.toFixed(2)} m`)
  }
})

test('CO-127: un pezzo è largo quanto dice il catalogo e arriva al soffitto, così in fila non resta un buco', () => {
  for (const { id, largo } of table('struttura').filter(({ fase, misura }) => fase === '1' && misura === 'bordo')) {
    const name = id.replace('structure-', '')
    if (name === 'finishes') continue
    for (const lod of ['near', 'far']) {
      const [[left, right], [low, high]] = whole(piece(name, lod))
      assert.ok(Math.abs(right - left - Number(largo)) < 0.002 && Math.abs(right + left) < 0.002, `${name}_${lod}: ${(right - left).toFixed(3)} m, non ${largo}`)
      assert.ok(Math.abs(low) < 0.002 && Math.abs(high - CEILING) < 0.005, `${name}_${lod}: da ${low.toFixed(3)} a ${high.toFixed(3)} m`)
    }
  }
})
