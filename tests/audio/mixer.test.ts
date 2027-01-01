// Chi si sente, quanto e quando (AS-110…117). I numeri delle regole sono riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { levels, Mixer, type Turn } from '../../src/audio/mixer'
import { feltAfter, murmurOf } from '../../src/audio/murmur'
import { FIRST_VOLUMES } from '../../src/audio/volumes'
import type { SoundName } from '../../src/shared/sounds'
import { NORMAL_DISTANCE } from '../../src/world/camera'

/** Un caso che si ripete uguale. */
const lucky = (seed: number) => (): number => { seed = (seed * 16_807) % 2_147_483_647; return seed / 2_147_483_647 }
/** Ciò che si ascolta nasce qui; si guarda da `distance` metri, `aside` più a ovest. */
const HERE = { x: 50, z: 70 }
const from = (distance: number, aside = 0, turn = 0) => ({ x: HERE.x - aside, z: HERE.z, distance, turn, people: 0 })
/** Un negozio che si ascolta da vicino, con suoni che durano tutti `seconds`. */
function near(seconds = 1, distance = 4, aside = 0): Mixer {
  const mixer = new Mixer(lucky(7), () => seconds)
  mixer.ears(from(distance, aside), 0)
  return mixer
}
const loud = (name: SoundName, distance: number, aside = 0): number => near(1, distance, aside).play(name, HERE, 0)?.start.loud ?? 0
/** I suoni ancora accesi dopo una fila di risposte: partiti, meno quelli fermati. */
const left = (turns: readonly (Turn | null)[]): Set<number> => {
  const on = new Set<number>()
  for (const turn of turns) if (turn) { on.add(turn.start.id); if (turn.stop) on.delete(turn.stop.id) }
  return on
}
/** Nascono in un punto e durano poco. */
const SPOTS = ['entranceDoor', 'scanner', 'sale', 'build', 'ready'] as const

test('AS-110: «Generale» abbassa tutto; un suono a zero non parte, e non prende il posto di nessuno', () => {
  assert.deepEqual(levels(FIRST_VOLUMES, 'none'), { all: 0.6, shop: 1 })
  const mixer = near()
  mixer.turn({ ...FIRST_VOLUMES, door: 0 })
  assert.deepEqual(SPOTS.filter((name) => !mixer.play(name, HERE, 0)), ['entranceDoor'])
  mixer.turn({ ...FIRST_VOLUMES, all: 0 })
  assert.equal(mixer.play('sale', HERE, 0), null)
})

test('AS-111: ciò che nasce in un punto si sente solo da vicino: sempre meno salendo e spostandosi, e dalla distanza normale in su niente', () => {
  assert.equal(NORMAL_DISTANCE, 28)
  for (const name of SPOTS) {
    const up = [4, 10, 16, 22, 28, 60].map((distance) => loud(name, distance)), aside = [0, 3, 6, 9, 10, 30].map((metres) => loud(name, 4, metres))
    for (const heard of [up, aside]) {
      assert.deepEqual(heard, heard.toSorted((a, b) => b - a), name)
      assert.ok(heard[0] === 1 && heard[3] > 0 && heard[3] < heard[2], `${name}: ${heard}`)
      assert.deepEqual(heard.slice(-2), [0, 0], name)
    }
  }
})
test('AS-111: livello nuovo, apertura e chiusura si sentono uguali da ovunque; la posa e «Non si può» anche dall’alto, piano', () => {
  for (const name of ['levelUp', 'shopOpen', 'shopClose'] as const) assert.equal(near(1, 90, 60).play(name, null, 0)?.start.loud, 1, name)
  for (const name of ['place', 'denied'] as const) assert.ok(loud(name, 4) > loud(name, 28) && loud(name, 28) > loud(name, 90) && loud(name, 90) > 0.2, name)
})
test('AS-111: un suono viene dalla parte da cui lo si vede, e girando la vista passa dall’altra', () => {
  const side = (turn: number): number => { const mixer = new Mixer(lucky(7), () => 1); mixer.ears(from(4, 5, turn), 0); return mixer.play('sale', HERE, 0)?.start.side ?? 0 }
  assert.deepEqual([side(0), side(Math.PI)].map((one) => Math.round(one * 10) / 10), [0.5, -0.5])
})
test('AS-111: il camion dura dieci secondi, e intanto segue la telecamera: parte anche se è lontana, e avvicinandosi si sente', () => {
  const mixer = near(9.8, 60), id = mixer.play('truckArrive', HERE, 0)?.start.id
  assert.ok(id)
  const [far] = mixer.ears(from(28), 2), [close] = mixer.ears(from(4), 3)
  assert.deepEqual([far.id, far.loud, close.id], [id, 0, id])
  // è il file più forte di tutti, 4 decibel sopra l'incasso: nel gioco sta sotto
  assert.ok(close.loud > 0.3 && close.loud < 0.4)
  assert.deepEqual(mixer.ears(from(4), 10), [])
})

test('AS-112: insieme al massimo dodici suoni, e mai più di tre uguali; se sono di più restano i più vicini', () => {
  const mixer = near(), turns = Array.from({ length: 40 }, (_, i) => mixer.play(SPOTS[i % SPOTS.length], { ...HERE, x: HERE.x + 9 - i / 5 }, i / 1000))
  assert.equal(left(turns).size, 12)
  const metres = [7, 1, 5, 3, 8, 2], tills = near(), same = metres.map((aside) => tills.play('sale', { ...HERE, x: HERE.x + aside }, 0)), on = left(same)
  assert.deepEqual(same.flatMap((turn, i) => (turn && on.has(turn.start.id) ? [metres[i]] : [])).sort(), [1, 2, 3])
  // ciò che riguarda chi gioca passa davanti a tutti
  assert.ok(mixer.play('levelUp', null, 0.05)?.stop)
})

test('AS-112: fino a nove persone vicine non c’è brusio, da dieci si sente appena, a quaranta è pieno; salendo si abbassa', () => {
  const all = (people: number, distance = 4): number => { const { crowdFew, crowdMany } = murmurOf(people, distance); return Math.hypot(crowdFew, crowdMany) }
  assert.deepEqual([0, 5, 9].map((people) => all(people)), [0, 0, 0])
  const rising = [10, 15, 20, 30, 40].map((people) => all(people))
  assert.ok(rising[0] > 0.1 && rising[0] < 0.35, `con dieci ${rising[0]}`)
  assert.deepEqual(rising, rising.toSorted((a, b) => a - b))
  assert.deepEqual([all(40), all(400)], [1, 1])
  // con poca gente si sente il primo ciclo, con tanta il secondo
  assert.ok(murmurOf(12, 4).crowdFew > murmurOf(12, 4).crowdMany && murmurOf(35, 4).crowdMany > murmurOf(35, 4).crowdFew)
  assert.ok(all(40, 16) < all(40, 8) && all(40, 28) === 0)
})
test('AS-112: il brusio cambia in un paio di secondi, mai di colpo, e non trema se le persone sono ora nove e ora dieci', () => {
  let felt = 0
  const rising = Array.from({ length: 15 }, () => (felt = feltAfter(felt, 40, 0.2)))
  assert.ok(rising[0] < 10 && rising[9] > 35 && rising[14] > 38, rising.join(' '))
  const look = (people: number): number => { felt = feltAfter(felt, people, 0.2); return murmurOf(felt, 4).crowdFew + murmurOf(felt, 4).crowdMany }
  for (let i = 0; i < 40; i++) look(9 + (i % 2))
  const trembling = Array.from({ length: 20 }, (_, i) => look(9 + (i % 2)))
  assert.ok(Math.max(...trembling) - Math.min(...trembling) < 0.04, trembling.join(' '))
})

test('AS-114: di cento bip di fila mai due con la stessa variante, e si sentono tutte e tre; altezza e forza restano quelle scelte', () => {
  const mixer = near(0.1), bips = Array.from({ length: 100 }, (_, i) => mixer.play('scanner', HERE, i)?.start ?? assert.fail(`bip ${i}`))
  assert.deepEqual(bips.filter(({ take }, i) => i > 0 && take === bips[i - 1].take), [])
  assert.deepEqual([new Set(bips.map(({ take }) => take)).size, new Set(bips.map(({ loud }) => loud)).size], [3, 1])
})

/** Gli avvisi arrivano a queste ore; che cosa suona, e quando. */
function notices(arrive: readonly (readonly [number, 'warning' | 'urgent'])[]): (readonly [string, number])[] {
  const mixer = near(0.5), told: (readonly [string, number])[] = []
  for (let tick = 0; tick <= 2_000; tick++) {
    const now = tick / 100
    for (const [at, name] of arrive) if (Math.round(at * 100) === tick) assert.equal(mixer.play(name, null, now), null, 'un avviso aspetta sempre un attimo')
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

test('AS-116: in pausa il negozio tace; restano l’arredo posato e «Non si può», che rispondono a chi gioca', () => {
  const mixer = near()
  mixer.play('sale', HERE, 0)
  mixer.play('place', HERE, 0)
  assert.deepEqual(mixer.hush('shop', 0.1).map(({ name }) => name), ['sale'])
  assert.deepEqual((['sale', 'entranceDoor', 'truckArrive', 'build', 'ready', 'levelUp', 'place', 'denied'] as const).filter((name) => mixer.play(name, HERE, 0.2)), ['place', 'denied'])
  mixer.play('urgent', null, 0.3)
  assert.equal(mixer.due, null)
  assert.equal(levels(FIRST_VOLUMES, 'shop').shop, 0)
})
test('AS-116: con il tablet o il manuale aperti il negozio suona a metà volume', () => {
  assert.deepEqual(levels(FIRST_VOLUMES, 'half'), { all: 0.6, shop: 0.5 })
  const mixer = near()
  mixer.play('sale', HERE, 0)
  assert.deepEqual(mixer.hush('half', 0.1), [])
  assert.ok(mixer.play('scanner', HERE, 0.2))
})
test('AS-116: a pagina nascosta, e durante un salto, niente; poi si sente l’apertura, anche se il gioco è in pausa', () => {
  const mixer = near()
  mixer.play('place', HERE, 0)
  mixer.play('sale', HERE, 0)
  mixer.play('urgent', null, 0)
  assert.equal(mixer.hush('all', 0.01).length, 2)
  assert.equal(mixer.due, null)
  assert.deepEqual((['place', 'sale', 'shopOpen'] as const).filter((name) => mixer.play(name, HERE, 1)), [])
  assert.equal(levels(FIRST_VOLUMES, 'all').all, 0)
  mixer.hush('shop', 2)
  assert.ok(mixer.play('shopOpen', null, 2))
})
test('lasciata la barra di un volume lo si sente subito, anche in pausa e da lontano: gli avvisi come gli altri; a pagina nascosta no', () => {
  const mixer = near(9, 90)
  mixer.hush('shop', 0)
  for (const name of ['sale', 'warning', 'build', 'truckArrive'] as const) assert.equal(mixer.sample(name, 0)?.start.stays, true, name)
  mixer.hush('all', 1)
  assert.equal(mixer.sample('sale', 1), null)
})
test('AS-117: ciò che non è ancora pronto si salta, non si mette in coda', () => {
  let ready = false
  const mixer = new Mixer(lucky(1), () => (ready ? 1 : null))
  mixer.ears(from(4), 0)
  assert.equal(mixer.play('sale', HERE, 0), null)
  ready = true
  assert.equal(mixer.play('sale', HERE, 0.1)?.stop, null)
})
