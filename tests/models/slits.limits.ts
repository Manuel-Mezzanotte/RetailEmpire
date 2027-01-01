// AS-148, «da vicino nessuno spigolo sfarfalla»: ogni arredo disegnato da più parti, accanto a un altro uguale. Ci mette una decina di secondi,
// e per questo sta fra i conti lunghi. Dopo aver toccato un arredo si lancia da solo: `node --import tsx --test tests/models/slits.limits.ts`.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { ROOT, table, type Row } from '../../scripts/models/catalog'
import { readGlb, type Model } from '../../scripts/models/glb'
import { standsInRow } from '../../scripts/models/rules'
import { slitsIn, type Slit } from '../../scripts/models/slits'

const place = (row: Row): string => path.join(ROOT, `public/models/furniture/${row.codice}.glb`)
const built = table('arredi').filter((row) => row.posa === 'pavimento' && existsSync(place(row)))
const look = (model: Model, shape: string, row: Row): Slit[] => slitsIn(model, shape, Number(row.largo), Number(row.profondo), !standsInRow(row))
const say = ({ between, long, wide, at }: Slit): string => `${between}: ${Math.round(long * 100)} cm × ${Math.round(wide * 1000)} mm, a ${at.map((x) => x.toFixed(2)).join(' ')}`

test('AS-148: nessun arredo ha fessure che sfarfallano, da solo o accanto a un altro uguale', () => {
  assert.ok(built.length >= 8)
  for (const row of built) for (const shape of ['near', 'far']) assert.deepEqual(look(readGlb(readFileSync(place(row))), shape, row).map(say), [], `${row.codice} ${shape}`)
})

test('AS-148: nemmeno il camion e le automobili hanno fessure che sfarfallano', () => {
  const vehicles = readGlb(readFileSync(path.join(ROOT, 'public/models/vehicles.glb')))
  for (const shape of ['truck_near', 'truck_far', 'car_small_near', 'car_small_far']) assert.deepEqual(slitsIn(vehicles, shape, 0, 0, true).map(say), [], shape)
})

test('AS-148: una fessura di pochi millimetri si trova, che sia fra anta e scocca o fra due arredi', () => {
  const fridge = built.find((row) => row.codice === '017') as Row, shelf = built.find((row) => row.codice === '001') as Row
  /** Rimpicciolisce di lato ciò che dice `which`, intorno al suo centro: `by` metri per parte. */
  const narrow = (row: Row, by: number, which: (zone: string, part: number) => boolean): string[] => {
    const model = readGlb(readFileSync(place(row))), shape = model.shapes.get('near')!, own: number[] = []
    for (let i = 0; i < shape.position.length / 3; i++) if (which(model.zones[Math.round(shape.data[i * 4])].name, Math.round(shape.data[i * 4 + 1]))) own.push(i * 3)
    const low = Math.min(...own.map((i) => shape.position[i])), high = Math.max(...own.map((i) => shape.position[i])), middle = (low + high) / 2
    for (const i of own) shape.position[i] = middle + (shape.position[i] - middle) * (1 - (2 * by) / (high - low))
    return look(model, 'near', row).map(({ between }) => between)
  }
  const door = (zone: string, part: number): boolean => part === 1 && zone !== 'handles', all = (): boolean => true
  assert.deepEqual(narrow(fridge, 0, door), [])
  assert.ok(narrow(fridge, 0.011, door).some((between) => /panels.*frame/.test(between)))
  // una fuga larga due centimetri è un'altra cosa: si vede sempre, da ferma e in movimento
  assert.deepEqual(narrow(fridge, 0.025, door), [])
  assert.ok(narrow(shelf, 0.003, all).some((between) => /edges.*edges’/.test(between)))
})
