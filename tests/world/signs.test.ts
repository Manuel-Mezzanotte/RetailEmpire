// Le scritte sopra gli arredi: che cosa dicono, dove stanno, quali si vedono (docs/tecnica/negozio-3d.md, 4.5).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { FurnitureLook } from '@/shared/frame'
import { countdowns, layOut, minutesLeft } from '../../src/world/signs'
import { furniture } from './shop'

/** Un'ora di gioco, in millesimi di minuto. */
const HOUR = 60_000, NOW = 9 * HOUR
const travelling = (...looks: FurnitureLook[]) => looks.map((look) => ({ look, at: { x: look.place.col, z: look.place.row, turn: 0, width: 1, depth: 1 }, model: null as never }))
/** Fra un numero e la sua parola la riga non va mai a capo: nelle attese lo spazio che non si spezza è scritto `~`. */
const said = (signs: readonly { text: string }[]): string[] => signs.map(({ text }) => text.replaceAll('\u00a0', '~'))
const screen = (x: number, y: number, z: number) => ({ x: x * 100, y: z * 100 - y * 10 })

test('CO-57: sopra ciò che è in viaggio c’è scritto quanto manca, a parole, nella lingua di chi gioca; chi arriva prima è il primo', () => {
  const things = travelling(
    furniture(4, 'fridge-double-door', 1, [5, 5, 2], { state: 'ghost', arrives: NOW + 2 * HOUR }),
    furniture(9, 'wall-shelf-small', 1, [8, 5, 2], { state: 'ghost', arrives: NOW + 1.5 * HOUR }),
    furniture(7, 'wall-shelf-small', 2, [9, 5, 2], { state: 'ghost', arrives: NOW + 1.5 * HOUR }),
  )
  assert.deepEqual(said(countdowns(things, 0, NOW, 'it', screen)), ['Arriva tra 1~ora e 30~minuti', 'Arriva tra 1~ora e 30~minuti', 'Arriva tra 2~ore'])
  assert.deepEqual(said(countdowns(things, 0, NOW, 'en', screen)), ['Arrives in 1~hour 30~minutes', 'Arrives in 1~hour 30~minutes', 'Arrives in 2~hours'])
  // a parità di ora il più vecchio, 7 prima di 9: così la scritta che si vede è sempre la stessa. Sono alti tutti e due 2 metri
  assert.deepEqual(countdowns(things, 0, NOW, 'it', screen).map(({ x, y }) => [x, Math.round(y)]), [[5700, 7080], [5600, 7080], [5300, 7080]])
})

test('CO-57: non si legge mai che mancano zero minuti; un pacco già arrivato non dice niente, e nemmeno chi è su un altro piano', () => {
  const late = travelling(furniture(4, 'fridge-double-door', 1, [5, 5, 2], { state: 'ghost', arrives: NOW - 300 }))
  assert.deepEqual(said(countdowns(late, 0, NOW, 'it', screen)), ['Arriva tra 1~minuto'])
  assert.deepEqual(countdowns(travelling(furniture(4, 'fridge-double-door', 1, [5, 5, 2], { state: 'ghost' })), 0, NOW, 'it', screen), [])
  assert.deepEqual(countdowns(late, 1, NOW, 'it', screen), [])
})

test('AS-101: sopra ciò che qualcuno monta c’è scritto solo quanto manca, nella lingua di chi gioca e mai zero', () => {
  const [shelf, fridge] = travelling(furniture(4, 'wall-shelf-small', 1, [5, 5, 2], { state: 'parcel' }), furniture(9, 'fridge-double-door', 1, [8, 5, 2], { state: 'parcel' }))
  const things = [{ ...shelf, left: 12_000 }, { ...fridge, left: 300 }]
  assert.deepEqual(said(minutesLeft(things, 'it', screen)), ['12~minuti', '1~minuto'])
  assert.deepEqual(said(minutesLeft(things, 'en', screen)), ['12~minutes', '1~minute'])
  // sopra la cima dell'arredo finito, 2 metri, anche quando ne è montato poco: così la scritta non sale mentre lui cresce
  assert.deepEqual(minutesLeft(things, 'it', screen).map(({ x, y }) => [x, Math.round(y)]), [[5300, 7080], [5600, 7080]])
})

test('negozio-3d, 4.5: di due scritte che si coprono si legge quella che conta di più, e le altre restano', () => {
  const wide = () => 100, seen = (...at: [text: string, x: number, y: number][]) => layOut(at.map(([text, x, y]) => ({ text, x, y })), wide).map(({ text }) => text).join('')
  assert.equal(seen(['a', 500, 300], ['b', 560, 310], ['c', 700, 300], ['d', 500, 340]), 'acd')
  // la seconda è nascosta dalla prima: la terza, che copriva solo la seconda, si legge
  assert.equal(seen(['a', 500, 300], ['b', 590, 300], ['c', 680, 300]), 'ac')
  // tre punti d'aria bastano, due no: di lato e in su
  assert.equal(seen(['a', 500, 300], ['b', 603, 300]), 'ab')
  assert.equal(seen(['a', 500, 300], ['b', 602, 300]), 'a')
  assert.equal(seen(['a', 500, 300], ['b', 500, 327]), 'ab')
  assert.equal(seen(['a', 500, 300], ['b', 500, 326]), 'a')
  // e nemmeno se arriva dall'altra parte: da sinistra, o da sopra
  assert.equal(seen(['a', 500, 300], ['b', 398, 300]), 'a')
  assert.equal(seen(['a', 500, 300], ['b', 397, 300]), 'ab')
  assert.equal(seen(['a', 500, 300], ['b', 500, 274]), 'a')
  assert.equal(seen(['a', 500, 300], ['b', 500, 273]), 'ab')
})

test('negozio-3d, 4.5: una scritta sta sopra il suo punto, in mezzo, ed è larga quanto le sue parole', () => {
  assert.deepEqual(layOut([{ text: 'Arriva tra 2 ore', x: 500, y: 300 }], (text) => text.length * 10), [{ text: 'Arriva tra 2 ore', left: 420, top: 300 - 4 - 24, width: 160, alpha: 1 }])
  // chi sta svanendo si vede quanto dice lei
  assert.deepEqual(layOut([{ text: '+1,60 €', x: 500, y: 300, alpha: 0.4 }], () => 60).map(({ alpha }) => alpha), [0.4])
})
