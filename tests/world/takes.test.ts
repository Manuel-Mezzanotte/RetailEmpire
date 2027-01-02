// Dove si sta a prendere la merce: lo dicono le regole (`cellsToUse`) e lo dice il modello (`take_…`). Se non dicono la stessa cosa, in
// partita una mano prende il latte da un'altra casella. Qui si guarda ogni modello che c'è, in tutti e quattro i versi (PA-124, CO-46).
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { FURNITURE } from '../../src/catalog'
import { cellsToUse } from '../../src/rules/plan/access'
import { footprint, planOf } from '../../src/rules/plan/plan'
import type { Facing } from '../../src/shared/basics'
import { cellFrom, cellNumber, lot } from '../../src/shared/basics'
import { cellAt, cellsOf, standing, toGround } from '../../src/world/grid'
import { newShop } from '../rules/shop'
import { diskModels } from './disk'

const FACINGS: readonly Facing[] = [0, 1, 2, 3]
const FOLDER = path.resolve(import.meta.dirname, '../../public/models/furniture')

test('un arredo copre le stesse caselle per le regole e per la vista, in tutti e quattro i versi', () => {
  for (const entry of FURNITURE) for (const facing of FACINGS) {
    const place = { ...lot(11, 9), facing }
    assert.deepEqual(cellsOf(place, entry).map(cellNumber), [...footprint(entry.id, place)], `${entry.id}, verso ${facing}`)
  }
})

test('modelli, 3 (M3): i clienti stanno dove dicono le regole', async () => {
  const plan = planOf(newShop()), source = diskModels(), files = readdirSync(FOLDER).filter((name) => /^\d{3}\.glb$/.test(name))
  assert.ok(files.length >= 2)
  for (const file of files) {
    const code = file.slice(0, 3), entry = FURNITURE.find((one) => one.code === code), model = await source.load(`furniture/${code}`)
    assert.ok(entry && model, file)
    for (const facing of FACINGS) {
      // un punto libero del lotto: qui anche il più lungo, di sei caselle, ha libere tutte quelle davanti, in ogni verso
      const place = { ...lot(3, 3), facing }, at = standing(place, entry)
      const rules = cellsToUse(plan, { model: entry.id, place }, 'customers').map(cellFrom).map(({ col, row }) => `${col},${row}`).sort()
      const seen: readonly string[] = model.takes.map(({ x, z }) => { const point = toGround(at, x, z), { col, row } = cellAt(point.x, point.z, 0); return `${col},${row}` })
      assert.deepEqual([...new Set(seen)].sort(), rules, `${entry.id}, verso ${facing}`)
    }
  }
})
