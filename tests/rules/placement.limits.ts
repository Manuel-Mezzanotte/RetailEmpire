// Quanto chiede la posa mentre la sagoma si muove (docs/TECNICA.md, 10): il controllo si rifà a ogni casella che il puntatore attraversa.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openReady } from '../../src/ready'
import { snapshot } from '../../src/rules'
import { checkPlacement, checkWall, planFrom } from '../../src/rules/placement'
import { lot, type Facing } from '../../src/shared/basics'
import { best, lasts, within } from './timing'

test('TECNICA 10: controllare un arredo in ogni casella del lotto, e un pezzo di muro su ogni bordo, nella pianta piena', (context) => {
  within(context, best(() => {
    const plan = planFrom(snapshot(openReady('full-plan'))), times: number[] = [], walls: number[] = []
    let green = 0, red = 0
    for (let row = 1; row <= 20; row++) for (let col = 1; col <= 24; col++) {
      for (const facing of [0, 1, 2, 3] as Facing[]) times.push(lasts(() => {
        if (checkPlacement(plan, { model: 'gondola-small' }, { ...lot(col, row), facing }, 100_000)) red++
        else green++
      }))
      for (const side of ['north', 'west'] as const) walls.push(lasts(() => { checkWall(plan, { piece: 'structure-window' }, { ...lot(col, row), side }, 100_000) }))
    }
    assert.ok(green > 20 && red > 1_000, `verdi ${green}, rosse ${red}`)
    const mean = (list: number[]): number => list.reduce((sum, time) => sum + time, 0) / list.length
    return { 'un arredo in media, ms': mean(times), 'l’arredo più lungo, ms': Math.max(...times), 'il pezzo di muro più lungo, ms': Math.max(...walls) }
  }), { 'un arredo in media, ms': [0.05, 4], 'l’arredo più lungo, ms': [0.5, 4], 'il pezzo di muro più lungo, ms': [0.8, 4] })
})
