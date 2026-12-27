// Dove stanno un'icona e un incasso rispetto alle teste (docs/tecnica/negozio-3d.md, 4.5; AS-83): i conti sui punti dello schermo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Head, Room } from '../../src/world/above'
import { Aside, aside } from '../../src/world/above'

/** Un cartoncino largo 40, fra 60 e 100 dall'alto. Una testa larga 20, alla sua altezza. */
const ROOM: Room = { half: 20, top: 60, bottom: 100 }
const head = (x: number, more: Partial<Head> = {}): Head => ({ x, half: 10, top: 80, bottom: 110, ...more })
const FRAME = 1 / 60

test('AS-83: un cartoncino si scosta il meno possibile, e solo da una testa che coprirebbe', () => {
  assert.deepEqual(aside(500, ROOM, []), { right: 0, up: 0 })
  // 20 di mezzo cartoncino, 10 di mezza testa e 2 d'aria: una testa 8 punti a sinistra lo manda 24 a destra
  assert.deepEqual(aside(500, ROOM, [head(492)]), { right: 24, up: 0 })
  assert.deepEqual(aside(500, ROOM, [head(508)]), { right: -24, up: 0 })
  assert.deepEqual(aside(500, ROOM, [head(468)]), { right: 0, up: 0 }, 'a 32 punti c’è già l’aria che serve')
  // più in alto o più in basso non lo tocca
  assert.deepEqual(aside(500, ROOM, [head(500, { top: 100, bottom: 130 }), head(500, { top: 20, bottom: 60 })]), { right: 0, up: 0 })
  assert.deepEqual(aside(500, ROOM, [head(500, { top: 99, bottom: 130 })]).right !== 0, true)
})

test('AS-83: dove di lato non c’è posto si sale sopra le teste, e non si va lontano dall’arredo', () => {
  // una fila intera, una testa ogni 30 punti: libero ci sarebbe solo a 130 punti
  const line = [-90, -60, -30, 0, 30, 60, 90].map((x) => head(500 + x))
  assert.deepEqual(aside(500, ROOM, line), { right: 0, up: 20 }, 'il fondo del cartoncino arriva in cima alle teste')
  // fra due teste ci sta giusto giusto
  assert.deepEqual(aside(503, ROOM, [head(468), head(532)]), { right: -3, up: 0 })
})

/** Un cartoncino seguito per tanti secondi: dove sta alla fine, e il passo più lungo fra due fotogrammi. */
function follow(one: Aside, seconds: number, people: readonly Head[], posts: readonly Head[] = [], x = 500, calm = false): { right: number; step: number } {
  let right = one.place(x, ROOM, posts, people, 0, calm).right, step = 0
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    const now = one.place(x, ROOM, posts, people, FRAME, calm).right
    step = Math.max(step, Math.abs(now - right))
    right = now
  }
  return { right, step }
}

test('AS-83: quando qualcuno si ferma lì scivola di lato senza scatti, e torna al suo posto solo un attimo dopo che se n’è andato', () => {
  const one = new Aside()
  assert.equal(follow(one, 1, []).right, 0)
  assert.equal(one.moving, false)
  const away = follow(one, 1, [head(492)])
  assert.ok(away.right === 24 && away.step < 4, `arriva a ${away.right}, con passi di ${away.step} punti`)
  assert.equal(one.moving, false, 'a gioco fermo si ridisegnerebbe per sempre')
  // chi va e viene non lo fa ballare: per otto decimi resta dov'è
  assert.equal(follow(one, 0.7, []).right, 24)
  assert.equal(one.moving, true, 'in pausa resterebbe di lato')
  assert.equal(follow(one, 0.5, [head(492)]).right, 24)
  assert.equal(follow(one, 0.7, []).right, 24)
  const back = follow(one, 1.5, [])
  assert.ok(back.right === 0 && back.step < 4, `torna a ${back.right}, con passi di ${back.step} punti`)
  assert.equal(one.moving, false)
})

test('AS-83: quando gira la vista segue le teste che ci sono sempre senza restare indietro, e se cambia lato scivola', () => {
  const one = new Aside()
  // la testa si sposta piano verso destra: finché sta a sinistra del mezzo, il cartoncino le resta attaccato
  for (let x = 480; x < 499; x += 0.5) assert.ok(Math.abs(one.place(500, ROOM, [head(x)], [], FRAME, false).right - (x + 32 - 500)) < 1e-9)
  const before = one.place(500, ROOM, [head(499)], [], FRAME, false).right, after = one.place(500, ROOM, [head(502)], [], FRAME, false).right
  assert.ok(before === 31 && after > 15 && after < 31, `salta da ${before} a ${after}`)
  assert.equal(follow(one, 1, [], [head(502)]).right, -30)
})

test('AS-107: con «riduci movimento» si scosta di colpo', () => {
  const one = new Aside()
  one.place(500, ROOM, [], [], FRAME, true)
  assert.equal(one.place(500, ROOM, [], [head(492)], FRAME, true).right, 24)
})
