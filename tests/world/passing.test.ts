// Incrociarsi senza attraversarsi (docs/tecnica/negozio-3d.md, 7.7): prima il conto da solo, poi i clienti veri, che entrando passano in
// mezzo alla fila.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Edge, Passer } from '../../src/world/passing'
import { HALF, makeRoom, passerAt, placeAmong, stayOut, stepAside } from '../../src/world/passing'
import { getFurniture } from '../../src/catalog'
import { openReady } from '../../src/ready'
import { cellNumber, lot } from '../../src/shared/basics'
import { ACTION } from '../../src/shared/frame'
import { dayOf } from '../../src/shared/slots'
import type { Snapshot } from '../../src/shared/snapshot'
import type { AnyShop } from '../../src/stand-in/world'
import { Crowd, RealShop } from '../../src/stand-in/world'
import { cellAt, onGrid } from '../../src/world/grid'
import { runningShop } from './running'
import { blockOf, furniture, segment, snapshot } from './shop'

const FRAME = 1 / 60
/** Un negozio in cui succede solo ciò che è scritto lì. */
function scripted(shown: Snapshot): AnyShop {
  let { now } = shown
  return { get now() { return now }, paused: false, hasNews: false, advance(until) { now = until }, takeFrame: () => ({ now, paused: false, changes: [], ...blockOf([]) }), snapshot: () => shown, apply: () => assert.fail('qui non si dà nessun ordine') }
}
/** Uno che cammina, o sta fermo: z cresce verso sud, x verso est. */
const passer = (x: number, z: number, speedX: number, speedZ: number, busy = false): Passer => ({ ...passerAt(x, z), speedX, speedZ, busy, yaw: Math.atan2(speedX, speedZ), points: Math.atan2(speedX, speedZ) })
/** Un secondo e mezzo di strada. Dà quanto si sono avvicinati al massimo, e di quanto si era scostato ognuno in quel momento. */
function meet(one: Passer, other: Passer, room: (who: Passer) => number = () => 0.35): { readonly least: number; readonly aside: readonly number[]; readonly fastest: number } {
  let least = Infinity, aside: number[] = [], fastest = 0
  for (let i = 0; i < 90; i++) {
    for (const who of [one, other]) { who.x += who.speedX * FRAME; who.z += who.speedZ * FRAME }
    makeRoom([one, other], room)
    for (const who of [one, other]) { const { asideX, asideZ } = who; stepAside(who, FRAME); fastest = Math.max(fastest, Math.hypot(who.asideX - asideX, who.asideZ - asideZ) / FRAME) }
    const far = Math.hypot(one.x + one.asideX - other.x - other.asideX, one.z + one.asideZ - other.z - other.asideZ)
    if (far < least) { least = far; aside = [one.asideX, other.asideX] }
  }
  // passati oltre, ognuno torna sulla sua strada
  assert.ok([one, other].every(({ asideX, asideZ }) => Math.hypot(asideX, asideZ) < 0.02), 'è rimasto spostato')
  return { least, aside, fastest }
}

test('AS-145: due che si vengono incontro si scostano metà per uno, ognuno alla sua destra, e fra le teste resta dell’aria', () => {
  // il primo va a nord, e ha a destra l'est; l'altro va a sud
  const { least, aside: [first, second], fastest } = meet(passer(0, 2, 0, -2.5), passer(0, -2, 0, 2.5))
  assert.ok(least > 0.55, `si avvicinano a ${least.toFixed(2)} metri`)
  assert.ok(first > 0.26 && second < -0.26 && Math.abs(first + second) < 0.001, `si scostano di ${first.toFixed(4)} e ${second.toFixed(4)}, a ${least.toFixed(4)}`)
  assert.ok(fastest < 1.81, `di lato vanno a ${fastest.toFixed(1)} metri al secondo`)
  // da est a ovest succede la stessa cosa
  assert.ok(Math.abs(meet(passer(2, 0, -2.5, 0), passer(-2, 0, 2.5, 0)).least - least) < 0.001)
})

test('AS-145: chi ha due persone dalla stessa parte si scosta quanto basta per una: mai più di 35 centimetri, e mezzo metro solo se ce le ha già addosso', () => {
  const still = passer(0, 0, 0, 0), far = (): number => Math.hypot(still.toX, still.toZ)
  makeRoom([still, passer(-0.1, 0.6, 0, -2.5, true), passer(-0.15, -0.6, 0, 2.5, true)], () => 0.35)
  assert.ok(far() > 0.349 && far() < 0.351, `si scosta di ${far().toFixed(2)}`)
  // nemmeno se uno lo spinge a est e l'altro a nord
  makeRoom([still, passer(-0.25, 0.65, 0, -2.5, true), passer(-0.65, 0.25, 2.5, 0, true)], () => 0.35)
  assert.ok(still.toX > 0.2 && still.toZ < -0.2 && far() > 0.349 && far() < 0.351, `si scosta di ${far().toFixed(2)}, ${still.toX.toFixed(2)} a est`)
  // la strada di uno ha girato all'improvviso, ed è già qui
  makeRoom([still, passer(-0.1, 0.2, 0, -2.5, true), passer(-0.15, -0.2, 0, -2.5, true)], () => 0.35)
  assert.ok(far() > 0.351 && far() < 0.501, `si scosta di ${far().toFixed(2)}`)
  // verso un arredo, nemmeno allora
  makeRoom([still, passer(-0.1, 0.2, 0, -2.5, true), passer(-0.15, -0.2, 0, -2.5, true)], (_, x) => (x > 0 ? 0.2 : 0.35))
  assert.ok(still.toX < 0.201, `verso l’arredo si scosta di ${still.toX.toFixed(2)}`)
})

test('AS-145: chi ha già l’altro da una parte si scosta dall’altra, e solo di quanto manca', () => {
  const { least, aside: [first, second] } = meet(passer(0, 2, 0, -2.5), passer(0.3, -2, 0, 2.5))
  assert.ok(least > 0.55, `si avvicinano a ${least.toFixed(2)} metri`)
  assert.ok(first < -0.13 && first > -0.16 && second > 0.13 && second < 0.16, `si scostano di ${first.toFixed(2)} e ${second.toFixed(2)}`)
  assert.equal(meet(passer(0, 2, 0, -2.5), passer(0.7, -2, 0, 2.5)).fastest, 0, 'c’era posto, e si sono scostati')
})

test('AS-145: chi prende o paga non si sposta, e fa tutto l’altro; verso un muro ci si scosta meno, e il resto lo fa chi ha posto', () => {
  const busy = meet(passer(0, 2, 0, -2.5), passer(0.25, 0, 0, 0, true))
  assert.equal(busy.aside[1], 0)
  assert.equal(meet(passer(0.25, 0, 0, 0, true), passer(0, 2, 0, -2.5)).aside[0], 0)
  assert.ok(busy.aside[0] < -0.32 && busy.aside[0] >= -0.35 && busy.least > 0.55, `si scosta di ${busy.aside[0].toFixed(2)}`)
  const wall = passer(0, 2, 0, -2.5), near = meet(wall, passer(0, 0, 0, 0), (who) => (who === wall ? 0.2 : 0.35))
  assert.ok(near.aside[0] > 0.18 && near.aside[0] <= 0.2 && near.aside[1] < -0.32, `si scostano di ${near.aside.map((x) => x.toFixed(2)).join(' e ')}`)
})

/** Come si girano il petto e la testa di uno mentre un altro gli passa accanto: i due angoli più larghi, in gradi, e lo scatto più grande in un fotogramma. */
function turning(one: Passer, other: Passer, seconds = 1.5): { readonly chest: number; readonly head: number; readonly jerk: number; readonly heads: readonly number[] } {
  let chest = 0, head = 0, jerk = 0
  const degrees = 180 / Math.PI, heads: number[] = []
  for (let i = 0; i < seconds * 60; i++) {
    for (const who of [one, other]) { who.x += who.speedX * FRAME; who.z += who.speedZ * FRAME }
    makeRoom([one, other], () => 0.35)
    const before = [one.chest, one.head]
    for (const who of [one, other]) stepAside(who, FRAME)
    jerk = Math.max(jerk, Math.abs(one.chest - before[0]) * degrees, Math.abs(one.head - before[1]) * degrees)
    if (Math.abs(one.chest) > Math.abs(chest)) chest = one.chest
    if (Math.abs(one.head) > Math.abs(head)) head = one.head
    heads.push(one.head * degrees)
  }
  assert.ok(Math.abs(one.chest) < 0.03 && Math.abs(one.head) < 0.03, 'resta girato')
  return { chest: chest * degrees, head: head * degrees, jerk, heads }
}

test('AS-145: chi si incrocia volta il petto verso l’altro, mai più di 40 gradi, e la testa accompagna appena', () => {
  // uno va a sud e l'altro a nord: ognuno tiene la destra, e l'altro gli passa a sinistra, che per chi va a sud è l'est
  const south = turning(passer(0, -2, 0, 2.5), passer(0, 2, 0, -2.5)), north = turning(passer(0, 2, 0, -2.5), passer(0, -2, 0, 2.5))
  for (const { chest, head, jerk } of [south, north]) assert.ok(chest > 25 && chest <= 40 && head > 5 && head <= 12 && jerk < 6, JSON.stringify({ chest, head, jerk }))
  // se l'altro è già dalla parte della sua destra, si gira di là
  assert.ok(turning(passer(0, -2, 0, 2.5), passer(-0.3, 2, 0, -2.5)).chest < -25)
  // chi passa nella casella accanto non fa girare nessuno
  assert.equal(turning(passer(0, -2, 0, 2.5), passer(1, 2, 0, -2.5)).chest, 0)
})

test('AS-145: chi è fermo non gira il petto e guarda chi passa, prima da una parte e poi dall’altra; dietro le spalle non si volta', () => {
  // guarda a sud, e gli passano davanti da ovest a est
  const { chest, heads } = turning(passer(0, 0, 0, 0), passer(-2, 0.8, 2.5, 0), 2.5)
  assert.equal(chest, 0)
  assert.ok(Math.min(...heads) < -20 && Math.max(...heads) > 20 && heads.indexOf(Math.min(...heads)) < heads.indexOf(Math.max(...heads)), `${Math.min(...heads)} ${Math.max(...heads)}`)
  assert.ok(heads.every((angle) => Math.abs(angle) <= 60))
  assert.ok(Math.abs(turning(passer(0, 0, 0, 0), passer(0, -2, 0, 0.01)).head) < 1)
})

test('AS-145: chi prende o paga non si gira, e chi porta un collo tiene dritto il petto', () => {
  assert.deepEqual([turning(passer(0, 0, 0, 0, true), passer(-2, 0.4, 2.5, 0), 2.5)].map(({ chest, head }) => [chest, head]), [[0, 0]])
  const { chest, head } = turning({ ...passer(0, -2, 0, 2.5), laden: true }, passer(0, 2, 0, -2.5))
  assert.ok(chest === 0 && head > 5)
})

test('negozio-3d, 7.7: due che vanno insieme senza toccarsi, o aspettano vicini, non si scostano', () => {
  assert.equal(meet(passer(0, 2, 0, -2.5), passer(0.2, 2.9, 0, -2.5)).fastest, 0)
  assert.equal(meet(passer(0, 0, 0, 0), passer(0.4, 0, 0, 0)).fastest, 0)
})

/** Le coppie che per oltre mezzo secondo, o per `most`, camminano dalla stessa parte con meno di 35 centimetri fra i centri: quali, e per quanto. */
function fused(shop: Awaited<ReturnType<typeof runningShop>>, seconds: number, most = 0.5): { readonly pairs: string[]; readonly walkers: number } {
  const { play: { motion, rows, clock } } = shop, since = new Map<string, number>(), long = new Map<string, number>()
  let walkers = 0
  shop.run(seconds, () => {
    const all = [...rows].filter(([, row]) => motion.action(row) === ACTION.walk)
    walkers = Math.max(walkers, all.length)
    all.forEach(([who, row], i) => {
      for (const [other, its] of all.slice(i + 1)) {
        const pair = `${who} e ${other}`
        if (Math.hypot(motion.x[row] - motion.x[its], motion.z[row] - motion.z[its]) >= 0.35 || Math.cos(motion.yaw[row] - motion.yaw[its]) < 0.7) { since.delete(pair); continue }
        const from = since.get(pair) ?? clock.time
        since.set(pair, from)
        if (clock.time - from > most) long.set(pair, clock.time - from)
      }
    })
  })
  return { pairs: [...long].map(([pair, time]) => `${pair} per ${time.toFixed(1)} secondi`), walkers }
}

test('AS-145, CL-78: due che fanno la stessa strada nello stesso momento si affiancano, metà per uno e uno mezzo passo indietro, e non si scambiano di posto', () => {
  // vanno a nord tutti e due: la destra è a est
  const one = passer(0, 0, 0, -2.5), other = passer(0, 0, 0, -2.5), far = (): readonly [x: number, z: number] => [one.x + one.asideX - other.x - other.asideX, one.z + one.asideZ - other.z - other.asideZ]
  const go = (seconds: number, room = 0.35, each = (): void => {}): void => {
    for (let i = 0; i < seconds * 60; i++) {
      for (const who of [one, other]) { who.x += who.speedX * FRAME; who.z += who.speedZ * FRAME }
      makeRoom([one, other], (_, x, z) => (Math.abs(z) > Math.abs(x) ? room : 0.35))
      for (const who of [one, other]) stepAside(who, FRAME)
      each()
    }
  }
  go(0.5)
  const [x, z] = far()
  assert.ok(Math.abs(x) > 0.5 && Math.abs(x) < 0.6 && Math.abs(one.asideX + other.asideX) < 0.01, `di lato ${x.toFixed(2)}`)
  assert.ok(Math.abs(z) > 0.12 && Math.abs(z) < 0.2, `uno è avanti di ${z.toFixed(2)}`)
  // in curva, uno un attimo prima dell'altro: restano vicini, e quello che era a destra è ancora a destra
  const right = Math.sign(-x)
  Object.assign(one, { speedX: 2.5, speedZ: 0 })
  go(0.1)
  Object.assign(other, { speedX: 2.5, speedZ: 0, x: one.x - 0.2, z: one.z })
  for (const who of [one, other]) who.yaw = who.points = Math.PI / 2
  go(0.5)
  assert.equal(Math.sign(far()[1] * -1), right, 'si sono scambiati di posto')
  // fra due scaffali, con venti centimetri per parte, il resto lo fa il passo indietro
  go(1, 0.2)
  assert.ok(Math.hypot(...far()) > 0.5, `restano a ${Math.hypot(...far()).toFixed(2)}`)
})

/** Camminano tutti insieme per quei secondi. Dà la distanza più piccola fra due, lo scarto più veloce, e quante volte qualcuno è saltato da una parte all’altra di un altro. */
function walkTogether(all: readonly Passer[], seconds: number, { room = (): number => 0.35, each = (): void => {} }: { readonly room?: Parameters<typeof makeRoom>[1]; readonly each?: (time: number) => void } = {}): { readonly least: number; readonly fastest: number; readonly swaps: number } {
  let least = Infinity, fastest = 0, swaps = 0
  const sides = new Map<string, number>()
  for (let i = 0; i < seconds * 60; i++) {
    for (const who of all) { who.x += who.speedX * FRAME; who.z += who.speedZ * FRAME }
    makeRoom(all, room)
    for (const who of all) { const { asideX, asideZ } = who; stepAside(who, FRAME); fastest = Math.max(fastest, Math.hypot(who.asideX - asideX, who.asideZ - asideZ) / FRAME) }
    all.forEach((one, k) => {
      for (const [n, other] of all.slice(k + 1).entries()) {
        // il punto più vicino di ciò che hanno davanti: il carrello è una fila di punti
        const body = (who: Passer): (readonly [number, number])[] => Array.from({ length: who.ahead ? 5 : 1 }, (_, at) => [who.x + who.asideX + Math.sin(who.yaw) * who.ahead * (at / 4), who.z + who.asideZ + Math.cos(who.yaw) * who.ahead * (at / 4)])
        const far = Math.min(...body(one).flatMap(([x, z]) => body(other).map(([x2, z2]) => Math.hypot(x - x2, z - z2))))
        least = Math.min(least, far)
        // chi va a nord o a sud ha l'altro a est o a ovest
        const side = Math.sign(one.x + one.asideX - other.x - other.asideX), pair = `${k} ${k + 1 + n}`
        if (far < 0.8 && side) { if (sides.has(pair) && sides.get(pair) !== side) swaps++; sides.set(pair, side) }
      }
    })
    each(i * FRAME)
  }
  return { least, fastest, swaps }
}

test('CL-05, AS-145: chi va svelto sorpassa chi va piano sulla stessa strada passandogli accanto, e poi ci torna', () => {
  // un lavoratore al 120%, uno al 100% e un anziano al 70%
  for (const [fast, slow] of [[2.7, 1.6], [2.7, 2.25], [2.25, 1.6]]) {
    const all = [passer(0, 0, 0, -slow), passer(0, 1.6, 0, -fast)], { least, fastest, swaps } = walkTogether(all, 6)
    assert.ok(least > 0.53, `a ${fast} e ${slow} metri al secondo si avvicinano a ${least.toFixed(2)} metri`)
    assert.ok(fastest < 1.81 && swaps === 0, `di lato vanno a ${fastest.toFixed(2)}, e si scambiano di posto ${swaps} volte`)
    assert.ok(all[1].z < all[0].z - 0.8, 'non l’ha ancora sorpassato')
    assert.ok(all.every(({ asideX, asideZ }) => Math.hypot(asideX, asideZ) < 0.02), 'sono rimasti spostati')
  }
})

test('CL-05, AS-145: con un muro accanto chi sorpassa passa dalla parte libera; e due in compagnia li sorpassa senza finirci dentro', () => {
  const beside = (who: Passer, x: number): number => (x > 0 && who.x > -1 ? 0.2 : 0.35)
  const all = [passer(0, 0, 0, -1.6), passer(0, 1.6, 0, -2.7)], { least, swaps } = walkTogether(all, 2.5, { room: beside, each: () => { assert.ok(all.every(({ asideX }) => asideX < 0.201), 'finisce contro il muro') } })
  assert.ok(least > 0.5 && swaps === 0, `si avvicinano a ${least.toFixed(2)} metri, e si scambiano di posto ${swaps} volte`)
  // due affiancati si aprono, e lo svelto passa in mezzo
  const pair = [passer(0, 0, 0, -1.6), passer(0, 0, 0, -1.6)]
  walkTogether(pair, 1)
  const three = walkTogether([...pair, passer(0, pair[0].z + 2.2, 0, -2.7)], 5)
  assert.ok(three.least > 0.45 && three.fastest < 1.81, `in tre ci si avvicina a ${three.least.toFixed(2)} metri, e di lato si va a ${three.fastest.toFixed(2)}`)
})

test('CL-05, AS-145: chi spinge un carrello è più largo e più lungo: chi lo sorpassa o lo incrocia gli lascia più posto', () => {
  const cart = (x: number, z: number, speedZ: number): Passer => ({ ...passer(x, z, 0, speedZ), half: 0.29, ahead: 1 })
  const over = walkTogether([cart(0, 0, -1.6), passer(0, 1.6, 0, -2.7)], 6), against = walkTogether([cart(0, 0, -1.6), passer(0, -5, 0, 2.25)], 3), two = walkTogether([cart(0, 0, -1.6), cart(0, -5, 1.6)], 3)
  for (const [what, { least, fastest }] of Object.entries({ over, against, two })) assert.ok(least > 0.5 && fastest < 1.81, `${what}: si avvicinano a ${least.toFixed(2)} metri, e di lato vanno a ${fastest.toFixed(2)}`)
})

test('AS-145, CL-78: due clienti entrati nello stesso istante non camminano mai uno dentro l’altro', async () => {
  // sei coppie, ognuna con la sua lista: finché vanno dalla stessa parte le regole le tengono nello stesso punto
  const state = openReady('full-plan')
  for (let i = 0; i < 12; i++) state.visits.late.push({ group: 1 + i, day: dayOf(state.now), at: state.now + 4_000 + Math.floor(i / 2) * 6_000 })
  const { pairs, walkers } = fused(await runningShop(1, new RealShop(state, [[0, { do: 'shop.open' }]])), 60)
  assert.ok(walkers >= 6, `camminano al massimo in ${walkers}`)
  assert.deepEqual(pairs, [])
})

test('AS-145: in tre, due insieme e uno che viene incontro, si prendono più posto e non si toccano; dopo ognuno torna sulla sua strada', () => {
  // i due sono già uno di fianco all'altro
  const three = [{ ...passer(0, 0, 0, 2.66), asideX: 0.3 }, { ...passer(0, 0.2, 0, 2.9), asideX: -0.3 }, passer(0, 8, 0, -2.9)], { least, fastest } = walkTogether(three, 4)
  assert.ok(least > 0.49 && fastest < 1.81, `si avvicinano a ${least.toFixed(2)} metri, e di lato vanno a ${fastest.toFixed(2)}`)
  assert.ok(Math.hypot(three[2].asideX, three[2].asideZ) < 0.02, 'è rimasto spostato')
  // dove le caselle accanto non sono libere nessuno esce dal suo posto
  let most = 0
  const narrow = [passer(0, 0, 0, 2.66), passer(0, 0.2, 0, 2.9), passer(0, 8, 0, -2.9)]
  walkTogether(narrow, 4, { room: () => 0.2, each: () => { most = Math.max(most, ...narrow.map(({ asideX }) => Math.abs(asideX))) } })
  assert.ok(most < 0.201, `in una corsia stretta si scosta di ${most.toFixed(2)}`)
})

test('AS-145, AS-142: nemmeno fra quattrocento persone due camminano una dentro l’altra', async () => {
  // qui le strade passano anche dentro gli arredi, e chi ne ha uno accanto non si scosta: una coppia si tocca per sei decimi
  const { pairs, walkers } = fused(await runningShop(60, new Crowd({ people: 400, furniture: 300, shapes: 40 })), 15, 0.75)
  assert.ok(walkers > 250, `camminano al massimo in ${walkers}`)
  assert.deepEqual(pairs, [])
})

test('AS-145, CL-05: con le regole vere, in quattro negozi, chi cammina non resta mai addosso a un altro per più di mezzo secondo, da qualunque parte vadano', async () => {
  // nella folla inventata si accetta una coppia che si tocca più a lungo: qui no, con profili, file e arredi del gioco
  for (const [game, from, seconds] of [['first-fridge', 0, 200], ['two-checkouts', 0, 150], ['neighbourhood', 0, 150], ['full-plan', 300, 100]] as const) {
    const shop = await runningShop(from, new RealShop(game, game === 'first-fridge' || game === 'full-plan' ? [[0, { do: 'shop.open' }]] : [])), { play: { motion, rows, clock } } = shop, since = new Map<string, number>()
    let close = 0, longest = 0
    shop.run(seconds, () => {
      const all = [...rows]
      all.forEach(([who, row], i) => {
        for (const [other, its] of all.slice(i + 1)) {
          const far = Math.hypot(motion.x[row] - motion.x[its], motion.z[row] - motion.z[its]), pair = `${who} ${other}`
          if (far < 0.8) close++
          if (far >= 0.35 || (motion.action(row) !== ACTION.walk && motion.action(its) !== ACTION.walk)) { since.delete(pair); continue }
          const start = since.get(pair) ?? clock.time
          since.set(pair, start)
          longest = Math.max(longest, clock.time - start)
        }
      })
    })
    assert.ok(close > 500, `${game}: vicini solo per ${close} fotogrammi`)
    assert.ok(longest < 0.5, `${game}: due si toccano per ${longest.toFixed(2)} secondi`)
  }
})

test('AS-145, CL-78: chi è in fila resta al suo posto e guarda chi passa: si scosta soltanto chi cammina, di quanto basta a stargli a 35 centimetri', () => {
  const waits = { ...passer(0.02, 0, 0, 0), gives: 0 }, { least, aside: [walks, stands] } = meet(passer(0, 2, 0, -2.5), waits)
  assert.equal(stands, 0)
  assert.ok(least > 0.33 && Math.abs(walks) < 0.37, `chi passa si scosta di ${walks.toFixed(2)}, a ${least.toFixed(2)} metri da chi aspetta`)
  const { chest, head } = turning({ ...passer(0, 0, 0, 0), gives: 0 }, passer(-2, 0.6, 2.5, 0), 2.5)
  assert.ok(chest === 0 && Math.abs(head) > 5, `chi aspetta gira la testa di ${head.toFixed(0)} gradi, e il petto di ${chest.toFixed(0)}`)
})

test('AS-145, CL-78: chi entra in negozio passa in mezzo alla fila: due che camminano restano a mezzo metro, e chi è in fila non si sposta di un dito', async () => {
  // in momenti diversi si incontrano persone diverse: uno solo non basta a dirlo
  for (const from of [0, 150, 300]) {
    const shop = await runningShop(from, new RealShop('first-fridge', [[0, { do: 'shop.open' }]])), { motion } = shop.play
    let walking = Infinity, leaving = Infinity, through = Infinity, moved = 0, waited = 0, east = 0
    const crossed = new Set<string>(), since = new Map<number, number>(), walks = new Map<number, number>()
    shop.run(200, () => {
      const { standing } = shop.cast
      standing.forEach(({ row }, i) => {
        // la sala finisce a 61 metri, e una testa è larga 54 centimetri
        if (motion.z[row] < 76) east = Math.max(east, motion.x[row] + 0.27)
        const waits = motion.action(row) === ACTION.wait
        // nel primo mezzo secondo torna in mezzo: si era scostato camminando
        since.set(row, waits ? (since.get(row) ?? 0) + 1 : 0)
        walks.set(row, motion.action(row) === ACTION.walk ? (walks.get(row) ?? 0) + 1 : 0)
        if ((since.get(row) ?? 0) > 30 && motion.still(row)) { waited++; moved = Math.max(moved, Math.hypot(motion.asideX(row), motion.asideZ(row))) }
        for (const { row: other } of standing.slice(i + 1)) {
          const far = Math.hypot(motion.x[row] - motion.x[other], motion.z[row] - motion.z[other]), road = Math.hypot(motion.x[row] - motion.asideX(row) - motion.x[other] + motion.asideX(other), motion.z[row] - motion.asideZ(row) - motion.z[other] + motion.asideZ(other))
          // chi è appena ripartito da un ripiano era fermo mentre l'altro gli passava attraverso: ci mette un attimo a staccarsene
          if (motion.action(row) === ACTION.walk && motion.action(other) === ACTION.walk) { if (Math.min(walks.get(row) ?? 0, walks.get(other) ?? 0) > 20) walking = Math.min(walking, far); else leaving = Math.min(leaving, far) }
          else if (waits || motion.action(other) === ACTION.wait) through = Math.min(through, far)
          if (road < 0.1) crossed.add(`${row} ${other}`)
        }
      })
    })
    assert.ok(crossed.size >= 8 && waited > 1000, `le strade di ${crossed.size} coppie passano dallo stesso punto, e in fila si sta per ${waited} fotogrammi`)
    assert.ok(walking > 0.49, `dal secondo ${from} due che camminano si avvicinano a ${walking.toFixed(2)} metri`)
    assert.ok(leaving > 0.3, `dal secondo ${from} chi riparte da un ripiano sta a ${leaving.toFixed(2)} metri da chi gli passa accanto`)
    assert.ok(moved < 0.01, `chi è in fila si sposta di ${(moved * 100).toFixed(1)} centimetri`)
    assert.ok(through > 0.33, `dal secondo ${from} chi passa si avvicina a ${through.toFixed(2)} metri da chi è in fila`)
    assert.ok(east < 61.001, `una testa arriva a ${east.toFixed(2)}`)
  }
})

test('AS-145: chi si scosta scivola accanto a un arredo, a un muro e ai loro spigoli, e non ci entra mai, né lui né il suo carrello', () => {
  // un arredo di una casella, con il suo spigolo a mezzo metro a est e mezzo metro a nord della strada
  const corner: readonly Edge[] = [[0.5, -0.5, 1.5, -0.5], [0.5, -1.5, 0.5, -0.5]], far = (x: number, z: number): number => Math.hypot(Math.max(0, 0.5 - x), Math.max(0, z + 0.5))
  for (const ahead of [0, 1]) {
    const half = ahead ? 0.29 : HALF, one = { ...passer(0, 2, 0, -2.5), half, ahead }, pushing = [passer(-0.1, 0, 0, 0, true), passer(-0.15, -0.9, 0, 0, true)]
    let least = Infinity, jump = 0, aside = 0
    for (let i = 0; i < 90; i++) {
      one.z -= 2.5 * FRAME
      makeRoom([one, ...pushing], () => 0.35)
      const { asideX, asideZ } = one
      stepAside(one, FRAME)
      stayOut(one, FRAME, [one.x, one.z], () => corner)
      jump = Math.max(jump, Math.hypot(one.asideX - asideX, one.asideZ - asideZ) / FRAME)
      aside = Math.max(aside, one.asideX)
      for (const part of ahead ? [0, 0.5, 1] : [0]) least = Math.min(least, far(one.x + one.asideX, one.z + one.asideZ - part))
    }
    assert.ok(least > half - 0.011, `${ahead ? 'il carrello' : 'la testa'} arriva a ${least.toFixed(3)} metri dallo spigolo`)
    // lo spingevano proprio lì, e ci arriva senza scatti
    assert.ok(aside > 0.15 && jump < 2.6, `si scosta di ${aside.toFixed(2)}, e di lato va a ${jump.toFixed(2)} metri al secondo`)
  }
})

test('AS-145: nel negozio vero nessuno, scostandosi, finisce dentro un arredo, una cassa, un muro o uno spigolo: fra toccare una persona e toccare un mobile, meglio la persona', async () => {
  for (const [game, from, seconds] of [['first-fridge', 0, 200], ['two-checkouts', 0, 100], ['neighbourhood', 0, 100], ['full-plan', 330, 60]] as const) {
    const shop = await runningShop(from, new RealShop(game, game === 'first-fridge' || game === 'full-plan' ? [[0, { do: 'shop.open' }]] : [])), { motion, plan: { exits } } = shop.play
    /** Quanto è lontano il lato più vicino da cui non si passa, riscritto qui da capo. */
    const toEdge = (x: number, z: number): number => {
      let least = Infinity
      for (const atX of [-1, 0, 1]) for (const atZ of [-1, 0, 1]) {
        const cell = cellAt(x + atX, z + atZ, 0), west = Math.floor(x + atX), north = Math.floor(z + atZ)
        if (!onGrid(cell)) continue
        const sides = [[west, north, west + 1, north], [west + 1, north, west + 1, north + 1], [west, north + 1, west + 1, north + 1], [west, north, west, north + 1]]
        sides.forEach(([x1, z1, x2, z2], side) => { if (!(exits.squad[cellNumber(cell)] & (1 << side))) least = Math.min(least, Math.hypot(x - Math.max(x1, Math.min(x2, x)), z - Math.max(z1, Math.min(z2, z)))) })
      }
      return least
    }
    let least = Infinity, moved = 0
    shop.run(seconds, () => {
      for (const { row } of shop.cast.standing) {
        const asideX = motion.asideX(row), asideZ = motion.asideZ(row)
        if (motion.action(row) !== ACTION.walk || Math.hypot(asideX, asideZ) < 0.05 || toEdge(motion.x[row] - asideX, motion.z[row] - asideZ) < HALF) continue
        moved++
        least = Math.min(least, toEdge(motion.x[row], motion.z[row]))
      }
    })
    assert.ok(moved > 200 && least > HALF - 0.005, `${game}: in ${moved} fotogrammi una testa, larga ${HALF * 2} metri, arriva a ${least.toFixed(3)} metri da un arredo o da un muro`)
  }
})

test('AS-145, CL-60: chi è solo davanti a un ripiano sta in mezzo; gli altri gli stanno intorno, dalla parte da cui arrivano, e mai dentro un arredo', () => {
  // girati a nord, verso l'arredo: la destra è a est, dietro è a sud
  const north = Math.PI, free = (): boolean => true, at = ([x, z]: readonly [number, number]): readonly [number, number] => [Math.round(x * 100) / 100 + 0, Math.round(z * 100) / 100 + 0]
  assert.deepEqual(at(placeAmong([], [5, 5], north, [3, 5], free)), [0, 0])
  assert.deepEqual(at(placeAmong([[5, 5]], [5, 5], north, [4, 5], free)), [-0.5, 0.12])
  assert.deepEqual(at(placeAmong([[5, 5]], [5, 5], north, [6, 5], free)), [0.5, 0.12])
  // a est c'è un muro: anche chi arriva di lì va dall'altra parte
  assert.deepEqual(at(placeAmong([[5, 5]], [5, 5], north, [6, 5], (x) => x < 5.2)), [-0.5, 0.12])
  // chi era in mezzo se n'è andato: il prossimo sta di nuovo lì
  assert.deepEqual(at(placeAmong([[4.5, 5.12]], [5, 5], north, [6, 5], free)), [0, 0])
  // uno in fila sta appena lì accanto: in mezzo si toccherebbero
  assert.deepEqual(at(placeAmong([[5.2, 5]], [5, 5], north, [4, 5], free)), [-0.5, 0.12])
  // tutto intorno è chiuso: allora in mezzo, uno sull'altro
  assert.deepEqual(at(placeAmong([[5, 5]], [5, 5], north, [6, 5], () => false)), [0, 0])

  const all: (readonly [number, number])[] = []
  for (let i = 0; i < 10; i++) {
    const [x, z] = placeAmong(all, [5, 5], north, [i % 2 ? 6 : 4, 5], free)
    assert.ok(z >= 0, `il ${i + 1}º sta ${-z} metri più vicino all’arredo`)
    all.push([5 + x, 5 + z])
  }
  const between = (few: readonly (readonly [number, number])[]): number => Math.min(...few.flatMap(([x, z], i) => few.slice(i + 1).map(([x2, z2]) => Math.hypot(x - x2, z - z2))))
  assert.ok(between(all.slice(0, 6)) >= 0.5, `fra i primi sei ci sono ${between(all.slice(0, 6)).toFixed(2)} metri`)
  assert.ok(between(all) > 0.25, `in dieci si sta a ${between(all).toFixed(2)} metri`)
})

test('AS-145, CL-60: sei clienti allo stesso ripiano si vedono tutti e sei: ognuno tiene il suo punto finché non riparte, girato verso l’arredo', async () => {
  // uno scaffale contro il muro a nord, e la casella davanti
  const shelf = furniture(1, 'wall-shelf-small', 1, [6, 2, 2], { shelves: [{ product: null, units: 0 }] }), { col, row } = lot(6, 3), x = col - 0.5, z = row - 0.5
  // il settimo passa in mezzo a tutti e sei
  const people = Array.from({ length: 7 }, (_, i) => ({ who: i + 1, person: { id: i + 1, kind: 'customer' as const, look: i, wardrobe: 1, companions: 0 }, holds: null, face: 'calm' as const, hurry: false }))
  const segments = people.flatMap(({ who }, i) => {
    if (i === 6) return [segment(who, { action: ACTION.walk, fromX: x - 5, fromZ: z + 0.4, toX: x + 5, toZ: z + 0.4, start: 3, end: 7 })]
    const from = x + (i % 2 ? 2.5 : -2.5), arrives = 1 + i * 0.5
    return [
      segment(who, { action: ACTION.walk, fromX: from, fromZ: z, toX: x, toZ: z, start: arrives - 1, end: arrives }),
      segment(who, { action: ACTION.miss, furniture: 1, shelf: 1, fromX: x, fromZ: z, toX: x, toZ: z - 0.5, start: arrives, end: arrives + (i ? 6 : 4) }),
      // il primo se ne va mentre gli altri sono ancora lì, e il mezzo resta libero
      segment(who, { action: ACTION.walk, fromX: x, fromZ: z, toX: x, toZ: z + 5, start: arrives + (i ? 6 : 4), end: arrives + (i ? 8 : 6) }),
    ]
  })
  const shop = await runningShop(0, scripted(snapshot({ step: 0, furniture: [{ slot: 1, now: shelf, icon: null }], people, ...blockOf(segments) }))), { motion, rows } = shop.play, places = new Map<number, [number, number][]>()
  const before = new Map<number, readonly [number, number]>()
  let least = Infinity, together = 0, jumps = 0, feet = 0
  shop.run(9.5, () => {
    for (const [who, its] of rows) {
      const now = [motion.asideX(its), motion.asideZ(its)] as const, last = before.get(who) ?? now
      before.set(who, now)
      jumps = Math.max(jumps, Math.hypot(now[0] - last[0], now[1] - last[1]) * 60)
    }
    const still = people.flatMap(({ who }) => { const its = rows.get(who); return its !== undefined && motion.action(its) === ACTION.miss && motion.start(its) + 0.4 < shop.play.clock.time ? [{ who, its }] : [] })
    together = Math.max(together, still.length)
    still.forEach(({ who, its }, i) => {
      places.set(who, [...(places.get(who) ?? []), [motion.x[its], motion.z[its]]])
      feet = Math.max(feet, Math.hypot(motion.standX(its) - motion.x[its], motion.standZ(its) - motion.z[its]))
      for (const { its: other } of still.slice(i + 1)) least = Math.min(least, Math.hypot(motion.x[its] - motion.x[other], motion.z[its] - motion.z[other]))
    })
  })
  assert.equal(together, 6)
  assert.ok(jumps > 1 && jumps < 1.81, `di lato si va a ${jumps.toFixed(2)} metri al secondo`)
  assert.ok(feet < 0.03, `i piedi vanno a ${feet.toFixed(2)} metri dal corpo`)
  assert.ok(least > 0.47, `due si vedono a ${least.toFixed(2)} metri`)
  for (const [who, all] of places) {
    const wide = Math.hypot(Math.max(...all.map(([x1]) => x1)) - Math.min(...all.map(([x1]) => x1)), Math.max(...all.map(([, z1]) => z1)) - Math.min(...all.map(([, z1]) => z1)))
    assert.ok(wide < 0.03, `il cliente ${who} si sposta di ${wide.toFixed(2)} metri mentre arrivano gli altri`)
    // verso l'arredo non va nessuno
    assert.ok(all.every(([, z1]) => z1 > z - 0.03), `il cliente ${who} sta ${(z - Math.min(...all.map(([, z1]) => z1))).toFixed(2)} metri più vicino all’arredo`)
  }
})

test('AS-145: chi si ferma dove c’è già un altro gli sta accanto anche senza un ripiano: chi si accorge che manca qualcosa, chi aspetta, e chi è in fila quando le caselle sono finite', async () => {
  for (const [first, second] of [[ACTION.idle, ACTION.miss], [ACTION.miss, ACTION.miss], [ACTION.miss, ACTION.build], [ACTION.wait, ACTION.wait]] as const) {
    const { col, row } = lot(6, 6), x = col - 0.5, z = row - 0.5, people = [1, 2, 3].map((who) => ({ who, person: { id: who, kind: 'customer' as const, look: who, wardrobe: 1, companions: 0 }, holds: null, face: 'calm' as const, hurry: false }))
    const segments = [
      segment(1, { action: first, fromX: x, fromZ: z, toX: x, toZ: z - 0.5, start: 0, end: 9 }),
      segment(2, { action: ACTION.walk, fromX: x - 2.5, fromZ: z, toX: x, toZ: z, start: 0, end: 1 }), segment(2, { action: second, fromX: x, fromZ: z, toX: x, toZ: z - 0.5, start: 1, end: 9 }),
      // chi è in fila nella casella accanto, da solo, sta in mezzo alla sua
      segment(3, { action: ACTION.wait, fromX: x + 1, fromZ: z, toX: x + 1, toZ: z - 0.5, start: 0, end: 9 }),
    ]
    const { play: { motion, rows }, run } = await runningShop(0, scripted(snapshot({ step: 0, furniture: [], people, ...blockOf(segments) }))), at = (who: number): readonly [number, number] => { const its = rows.get(who) ?? assert.fail(); return [motion.x[its] - x, motion.z[its] - z] }
    let moved = 0
    run(3, () => { moved = Math.max(moved, Math.hypot(...at(1)), Math.hypot(at(3)[0] - 1, at(3)[1])) })
    assert.ok(moved < 0.01, `chi c’era già si sposta di ${moved.toFixed(2)} metri`)
    assert.ok(Math.hypot(...at(2)) > 0.45 && at(2)[0] < 0, `il secondo sta a ${Math.hypot(...at(2)).toFixed(2)} metri`)
  }
})

test('AS-145, PA-48: due fermi nella stessa casella stanno già uno accanto all’altro appena si apre la partita, in pausa', async () => {
  const people = [1, 2].map((who) => ({ who, person: { id: who, kind: 'customer' as const, look: who, wardrobe: 1, companions: 0 }, holds: null, face: 'calm' as const, hurry: false }))
  const { play: { motion, rows }, cast } = await runningShop(0, scripted(snapshot({ step: 0, furniture: [], people, ...blockOf(people.map(({ who }) => segment(who, { action: ACTION.wait, fromX: 55.5, fromZ: 72.5, toX: 55.5, toZ: 72, start: 0, end: 9 }))) })))
  cast.update(0, true)
  const [one, other] = [...rows.values()]
  assert.ok(Math.hypot(motion.x[one] - motion.x[other], motion.z[one] - motion.z[other]) > 0.45)
})

test('AS-145: in due minuti di negozio pieno chi prende non si lascia spostare da chi passa, e nessuno finisce contro un arredo o un muro', async () => {
  const shop = await runningShop(), { play: { motion, plan, shop: { furniture } }, cast } = shop, still = new Map<number, number>()
  let taking = 0, beside = 0
  shop.run(120, () => {
    for (const { row } of cast.standing) {
      const x = motion.asideX(row), z = motion.asideZ(row), action = motion.action(row), one = furniture.get(motion.furniture(row))
      // da quanti fotogrammi fa la stessa cosa: il gesto di prima lo lascia spostato ancora per un momento
      const busy = action !== ACTION.walk && action !== ACTION.wait && action !== ACTION.idle, since = busy === (still.get(row) ?? 0) < 0 ? (still.get(row) ?? 0) + (busy ? -1 : 1) : busy ? -1 : 1
      still.set(row, since)
      if (action === ACTION.take && since < -30 && one && getFurniture(one.now.model).category !== 'refrigeration') {
        taking++
        assert.ok(Math.hypot(x, z) < 0.14, `chi prende si sposta di ${Math.hypot(x, z).toFixed(2)} metri`)
      }
      const cell = cellAt(motion.x[row] - x, motion.z[row] - z, 0)
      if (since < 60 || !onGrid(cell)) continue
      // verso nord, est, sud, ovest: dove non si passa c'è un arredo o un muro
      ;[-z, x, z, -x].forEach((far, side) => {
        if (plan.exits.squad[cellNumber(cell)] & (1 << side)) return
        beside = Math.max(beside, far)
      })
    }
  })
  assert.ok(taking > 200, `solo ${taking} fotogrammi di chi prende`)
  assert.ok(beside > 0.1 && beside < 0.205, `verso un arredo ci si scosta di ${beside.toFixed(2)} metri`)
})
