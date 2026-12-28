// Chi si sente, quanto e quando (AS-110…117). I numeri delle regole sono riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { levels, Mixer, NORMAL, stepsAmong, STEPS_WITHIN, volumeOf, type Turn, type Voiced } from '../../src/audio/mixer'
import { lucky } from '../../src/audio/synth'
import { FIRST_VOLUMES } from '../../src/audio/volumes'
import { NORMAL_DISTANCE } from '../../src/world/camera'
import { STEPS_WITHIN as SEEN_WITHIN } from '../../src/world/noises'

/** Un negozio che si ascolta da vicino, con suoni che durano tutti `seconds`. */
function near(seconds = 1, distance = 4): Mixer {
  const mixer = new Mixer(lucky(7), () => seconds)
  mixer.ears(distance, 0)
  return mixer
}
const started = (turns: readonly (Turn | null)[]): number => turns.filter(Boolean).length
/** I suoni ancora accesi dopo una fila di risposte: partiti, meno quelli fermati. */
const left = (turns: readonly (Turn | null)[]): Set<number> => {
  const on = new Set<number>()
  for (const turn of turns) if (turn) { on.add(turn.start.id); if (turn.stop) on.delete(turn.stop.id) }
  return on
}
const MANY: readonly Voiced[] = ['steps', 'shelf', 'crate', 'scanner', 'build', 'coolerDoor', 'sale', 'entranceDoor']

test('AS-110: «Generale» abbassa tutto e «Voci» il brusio; un suono a zero non parte, e non prende il posto di nessuno', () => {
  assert.deepEqual(levels(FIRST_VOLUMES, 'none'), { all: 0.6, shop: 1, crowd: 0.4 })
  assert.deepEqual(levels({ ...FIRST_VOLUMES, all: 100, voices: 0 }, 'none'), { all: 1, shop: 1, crowd: 0 })
  const mixer = near()
  mixer.turn({ ...FIRST_VOLUMES, steps: 0 })
  assert.deepEqual((['steps', 'scanner', 'sale', 'entranceDoor', 'shelf', 'truck', 'button'] as const).filter((name) => !mixer.play(name, 1000, 0, 0)), ['steps'])
  // con le voci spente c'è posto per un suono in più
  mixer.turn({ ...FIRST_VOLUMES, voices: 0 })
  mixer.ears(4, 3)
  assert.equal(left(Array.from({ length: 40 }, (_, i) => mixer.play(MANY[i % MANY.length], 1000, 0, 5))).size, 12)
  const silent = near()
  silent.turn({ ...FIRST_VOLUMES, all: 0 })
  assert.equal(silent.play('sale', 1000, 0, 0), null)
})

test('AS-111: un bip si sente solo vicino al centro, e più la telecamera sale più si abbassa', () => {
  assert.equal(NORMAL, NORMAL_DISTANCE)
  assert.equal(volumeOf('close', 1000, 4), 1)
  assert.equal(volumeOf('close', 0, 4), 0)
  assert.ok(volumeOf('close', 500, 4) < volumeOf('close', 900, 4))
  const climbing = [4, 10, 16, 22, 27, 28, 60].map((distance) => volumeOf('close', 1000, distance))
  assert.deepEqual(climbing, climbing.toSorted((a, b) => b - a))
  assert.deepEqual(climbing.slice(-2), [0, 0])
})
test('AS-111: un passo si sente solo da più vicino di 16 metri, e lì è sempre più piano di quanto sarebbe un bip', () => {
  assert.equal(STEPS_WITHIN, 16)
  assert.equal(SEEN_WITHIN, 16)
  assert.deepEqual([4, 10, 16, 27].map((distance) => volumeOf('feet', 1000, distance)), [1, 0.5, 0, 0])
  assert.ok(volumeOf('feet', 1000, 10) < volumeOf('close', 1000, 10))
  assert.equal(volumeOf('feet', 0, 4), 0)
})
test('AS-112: con quattro clienti in vista i passi si sentono interi, poi si abbassano, e da dodici in su resta solo il brusio', () => {
  assert.deepEqual([0, 4, 6, 8, 10, 12, 400].map(stepsAmong), [1, 1, 0.75, 0.5, 0.25, 0, 0])
  const mixer = near()
  mixer.ears(4, 12)
  assert.equal(mixer.play('steps', 1000, 0, 0), null)
  // gli altri suoni non cambiano
  assert.ok(mixer.play('shelf', 1000, 0, 0))
})
test('AS-111: dalla distanza normale in su restano, piano, l’incasso, la porta e l’arredo pronto; passi, ante e bip no', () => {
  for (const distance of [28, 60, 90]) {
    const heard = (['steps', 'coolerDoor', 'scanner', 'shelf', 'crate', 'build', 'sale', 'entranceDoor', 'ready'] as const).filter((name) => near(1, distance).play(name, 1000, 0, 0))
    assert.deepEqual(heard, ['sale', 'entranceDoor', 'ready'], `a ${distance} metri`)
  }
  assert.ok(volumeOf('kept', 1000, 28) < 0.5 && volumeOf('kept', 1000, 90) < volumeOf('kept', 1000, 28))
  // fuori dallo schermo un incasso si sente ancora, un passo no
  assert.ok(near().play('sale', 0, 0, 0))
  assert.equal(near().play('steps', 0, 0, 0), null)
})

test('AS-112: insieme al massimo dodici suoni, e mai più di tre uguali', () => {
  const mixer = near(), turns = Array.from({ length: 40 }, (_, i) => mixer.play(MANY[i % MANY.length], 100 + i * 20, 0, i / 1000))
  assert.equal(left(turns).size, 12)
  const steps = near(), same = Array.from({ length: 20 }, (_, i) => steps.play('steps', 100 + i, 0, i / 1000))
  assert.equal(left(same).size, 3)
})
test('AS-112: se sono di più restano i più vicini, e uno più lontano non parte', () => {
  const mixer = near(), nears = [300, 900, 500, 700, 200, 800], turns = nears.map((at) => mixer.play('steps', at, 0, 0)), on = left(turns)
  assert.deepEqual(turns.flatMap((turn, i) => (turn && on.has(turn.start.id) ? [nears[i]] : [])).sort(), [700, 800, 900])
  assert.equal(turns[4], null)
  // finiti quelli, si ricomincia
  assert.ok(mixer.play('steps', 200, 0, 1.2))
})
test('AS-112: il brusio, quando si sente, è uno dei dodici', () => {
  const mixer = near()
  mixer.ears(4, 3)
  assert.equal(left(Array.from({ length: 40 }, (_, i) => mixer.play(MANY[i % MANY.length], 500, 0, 0))).size, 11)
})
test('un suono della pagina passa davanti a dodici suoni vicini', () => {
  const mixer = near()
  for (let i = 0; i < 40; i++) mixer.play(MANY[i % MANY.length], 1000, 0, 0)
  assert.ok(mixer.play('levelUp', undefined, 0, 0)?.stop)
})

test('AS-114: cento bip di fila non sono mai due volte uguali, in altezza e in forza', () => {
  const mixer = near(0.1), voices = Array.from({ length: 100 }, (_, i) => mixer.play('scanner', 1000, 0, i)?.start)
  for (let i = 1; i < voices.length; i++) {
    const [before, now] = [voices[i - 1], voices[i]]
    assert.ok(before && now)
    assert.notEqual(now.take, before.take)
    assert.ok(Math.abs(now.speed - before.speed) > 0.001, `bip ${i}: ${before.speed} e ${now.speed}`)
    assert.ok(Math.abs(now.loud - before.loud) > 0.01, `bip ${i}: ${before.loud} e ${now.loud}`)
    // un poco, non tanto: resta un bip
    assert.ok(Math.abs(now.speed - 1) < 0.03 && now.loud > 0.7 && now.loud <= 1.0001, `bip ${i}: ${now.speed}, ${now.loud}`)
  }
})

/** Gli avvisi arrivano a queste ore; che cosa suona, e quando. */
function notices(arrive: readonly (readonly [number, 'warning' | 'urgent'])[]): (readonly [string, number])[] {
  const mixer = near(0.5), told: (readonly [string, number])[] = []
  for (let tick = 0; tick <= 2_000; tick++) {
    const now = tick / 100
    for (const [at, name] of arrive) if (Math.round(at * 100) === tick) assert.equal(mixer.play(name, undefined, 0, now), null, 'un avviso aspetta sempre un attimo')
    const turn = mixer.notice(now)
    if (turn) told.push([turn.start.name, now])
  }
  return told
}
test('AS-115: fra due suoni d’avviso passano almeno 4 secondi, e chi arriva prima si salta', () => {
  const told = notices([[0, 'warning'], [1, 'warning'], [3.9, 'warning'], [6, 'warning'], [7, 'urgent'], [8, 'urgent']])
  assert.deepEqual(told.map(([name]) => name), ['warning', 'warning', 'urgent'])
  for (let i = 1; i < told.length; i++) assert.ok(told[i][1] - told[i - 1][1] >= 4, JSON.stringify(told))
})
test('AS-115: un avviso più grave non si perde, aspetta che siano passati i 4 secondi', () => {
  const told = notices([[0, 'warning'], [1, 'urgent']])
  assert.deepEqual(told.map(([name]) => name), ['warning', 'urgent'])
  assert.ok(told[1][1] - told[0][1] >= 4 && told[1][1] < 4.3, JSON.stringify(told))
})
test('AS-E10: dieci avvisi in un secondo, e suona solo l’urgente', () => {
  // le informazioni sono mute: la pagina non chiede nessun suono
  assert.deepEqual(notices([[0, 'warning'], [0, 'warning'], [0.05, 'urgent'], [0.6, 'warning']]).map(([name]) => name), ['urgent'])
  const later = notices([[0, 'urgent'], [0.9, 'warning'], [4.5, 'warning']])
  assert.deepEqual(later.map(([name]) => name), ['urgent', 'warning'])
  assert.ok(later[1][1] - later[0][1] >= 4)
})

test('AS-116: in pausa il negozio tace e restano i pulsanti; un arredo si posa anche in pausa, e si sente', () => {
  const mixer = near()
  mixer.play('sale', 900, 0, 0)
  mixer.play('button', undefined, 0, 0)
  assert.deepEqual(mixer.hush('shop', 0.1).map(({ name }) => name), ['sale'])
  assert.deepEqual((['steps', 'sale', 'entranceDoor', 'truck', 'shopOpen'] as const).filter((name) => mixer.play(name, 1000, 0, 0.2)), [])
  assert.equal(started([mixer.play('button', undefined, 0, 0.2), mixer.play('tablet', undefined, 0, 0.2), mixer.play('place', 900, 0, 0.2)]), 3)
  mixer.play('urgent', undefined, 0, 0.3)
  assert.equal(mixer.due, null)
  assert.equal(levels(FIRST_VOLUMES, 'shop').shop, 0)
})
test('AS-116: con il tablet o il manuale aperti il negozio suona a metà volume, pulsanti e avvisi no', () => {
  assert.deepEqual(levels(FIRST_VOLUMES, 'half'), { all: 0.6, shop: 0.5, crowd: 0.2 })
  const mixer = near()
  mixer.play('sale', 900, 0, 0)
  assert.deepEqual(mixer.hush('half', 0.1), [])
  assert.ok(mixer.play('steps', 900, 0, 0.2))
})
test('AS-116: a pagina nascosta, e durante un salto, niente; poi si sente l’apertura', () => {
  const mixer = near()
  mixer.play('button', undefined, 0, 0)
  mixer.play('sale', 900, 0, 0)
  mixer.play('urgent', undefined, 0, 0)
  assert.equal(mixer.hush('all', 0.01).length, 2)
  assert.equal(mixer.due, null)
  assert.equal(started([mixer.play('button', undefined, 0, 1), mixer.play('sale', 900, 0, 1), mixer.play('shopOpen', 1000, 0, 1)]), 0)
  assert.equal(levels(FIRST_VOLUMES, 'all').all, 0)
  mixer.hush('none', 2)
  assert.ok(mixer.play('shopOpen', 1000, 0, 2))
})
test('lasciata la barra di un volume lo si sente subito, anche in pausa: gli avvisi e le voci come gli altri; a pagina nascosta no', () => {
  const mixer = near()
  mixer.hush('shop', 0)
  for (const name of ['sale', 'warning', 'steps', 'truck'] as const) assert.equal(mixer.sample(name, 0)?.start.stays, true, name)
  assert.equal(levels(FIRST_VOLUMES, 'shop', true).crowd, 0.4)
  assert.equal(levels(FIRST_VOLUMES, 'shop').crowd, 0)
  mixer.hush('all', 1)
  assert.equal(mixer.sample('sale', 1), null)
})
test('AS-117: ciò che non è ancora pronto si salta, non si mette in coda', () => {
  let ready = false
  const mixer = new Mixer(lucky(1), () => (ready ? 1 : null))
  mixer.ears(4, 0)
  assert.equal(mixer.play('sale', 900, 0, 0), null)
  ready = true
  assert.equal(mixer.play('sale', 900, 0, 0.1)?.stop, null)
})
