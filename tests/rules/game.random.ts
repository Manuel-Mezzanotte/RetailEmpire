// Partite a caso (docs/TECNICA.md, 9): succede di tutto, e dopo ogni passo si rifanno tutti i controlli di docs/tecnica/regole.md, 12.
// Quando arrivano le altre regole, `BusyShop` cede il posto alle mosse vere.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, check, fingerprint, pack, takeFrame, unpack, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { ACTION, TRUCK, readSegments } from '../../src/shared/frame'
import { ownerOf } from '../../src/rules/people/owner'
import { BusyShop } from './busy'
import { S, put } from './placing'
import { clock, newShop } from './shop'

/**
 * Quante partite. Chi porta in magazzino posa solo in una su tre: allo scarico si gira intorno ai colli fino a quello giusto (ME-104), i viaggi
 * sono più lunghi e se ne lasciano di più a metà. In sei partite capitava una volta sola.
 */
const STEPS = 1_000, GAMES = 10
/** Se qualcosa non torna, dice con quale seme e a quale passo: con quelli succede di nuovo. */
const sound = (state: State, seed: number, step: number): void => assert.deepEqual(check(state), [], `seme ${seed}, passo ${step}, ${clock(state.now)}`)
const reopen = (state: State): State => unpack(JSON.parse(JSON.stringify(pack(state))))

/** Si comincia alle 23:10, con i soldi per comprare e uno scaffale nel retro: a metà della prova passa la mezzanotte. */
function busyShop(seed: number): BusyShop {
  const state = newShop({ seed })
  applyDev(state, { do: 'dev.money', more: 5_000_000 })
  put(state, ['storage-rack-small', 15, 2, S])
  advance(state, (23 * 60 + 10) * 1_000)
  return new BusyShop(state, seed)
}

/**
 * Ciò che è raro: in una partita sola può non capitare, in dieci sì. `left`: ha smesso un lavoro a metà, o una posa l'ha spostato. `aboard` sono
 * i passi in cui qualcosa aspetta sul camion, `gone` le volte che se n'è andato. `lifted` e `stocked` sono i gesti cominciati di chi
 * rifornisce, `held` i passi in cui si è fermato con la merce in mano. `stored` e `returned`: quelli in cui ne posa mentre porta in
 * magazzino, e mentre rimette a posto.
 */
const rare = { parcels: 0, left: 0, begun: 0, built: 0, aboard: 0, gone: 0, lifted: 0, stocked: 0, held: 0, stored: 0, returned: 0 }

for (let seed = 1; seed <= GAMES; seed++) {
  test(`una partita a caso, seme ${seed}: i conti tornano a ogni passo, viene sempre uguale, e riaperta continua uguale`, () => {
    const busy = busyShop(seed), twin = busyShop(seed)
    const parcels = new Set<number>()
    let copy = busyShop(seed)
    for (let step = 1; step <= STEPS; step++) {
      for (const one of [busy, twin, copy]) one.step()
      sound(busy.state, seed, step)
      const message = takeFrame(busy.state)
      const tracts = readSegments(message)
      rare.left += tracts.filter(({ atOnce }) => atOnce).length
      rare.begun += tracts.filter(({ action }) => action === ACTION.build).length
      rare.lifted += tracts.filter(({ action }) => action === ACTION.crate).length
      rare.stocked += tracts.filter(({ action }) => action === ACTION.stock).length
      if (busy.state.tasks.length === 0 && ownerOf(busy.state).goods.length > 0) rare.held++
      if (busy.state.deliveries.some(({ wake }) => wake === null)) rare.aboard++
      const kind = ownerOf(busy.state).gesture?.kind === 'put' && busy.state.tasks[0].work.kind
      if (kind === 'store') rare.stored++
      if (kind === 'putBack') rare.returned++
      for (const change of message.changes) {
        if (change.is === 'leave' && change.who === TRUCK) rare.gone++
        if (change.is !== 'furniture') continue
        const { slot, now } = change, was = parcels.has(slot)
        if (now?.state === 'parcel' && !was) { parcels.add(slot); rare.parcels++ }
        if (now?.state !== 'parcel' && was) { parcels.delete(slot); if (now?.state === 'ready') rare.built++ }
      }
      // la terza partita si salva e si riapre di continuo, anche a metà di un passo e con un ordine appena dato
      if (step % 7 === 0) copy = new BusyShop(reopen(copy.state), copy.seed)
      if (step % 50 === 0) assert.deepEqual([fingerprint(twin.state), fingerprint(copy.state)], [fingerprint(busy.state), fingerprint(busy.state)], `seme ${seed}, passo ${step}`)
    }
    const { nextId, furniture, history, money } = busy.state
    const happened = { days: money.days.length, furniture: furniture.length, people: nextId - 1 - furniture.length, products: history.goods.length, payments: money.rows.length }
    assert.ok(happened.days === 2 && happened.furniture > 65 && happened.people > 15 && happened.products > 3 && happened.payments > 20, `è successo poco: ${JSON.stringify(happened)}`)
  })
}
test('in dieci partite a caso arrivano dei pacchi, si comincia a montarli, si smette a metà e si finisce; e il camion aspetta un posto, e se ne va', () => {
  assert.ok(rare.parcels > 10 && rare.left > 10 && rare.begun > 5 && rare.built > 1 && rare.aboard > 100 && rare.gone > 0, `è successo poco: ${JSON.stringify(rare)}`)
})
/**
 * `stored` conta passi, e una posa ne dura dieci: più di 5 vuol dire almeno una posa, e con questi dieci semi ce n'è una sola. Finché gli avvisi
 * non aspettavano la prima apertura erano sette, ma è solo sorte: il giocatore a caso tira una volta in più quando c'è un avviso da leggere, e con
 * meno avvisi i tiri dopo sono altri. Senza quel tiro, in 200 partite le pose sono 131 con le regole di prima e con quelle di adesso.
 * `stocked` è sorte allo stesso modo: in 100 partite sono 65 con un collo per viaggio e 67 con due (ME-58), ma di dieci in dieci vanno da 3 a 14.
 */
test('in dieci partite a caso si va a prendere la merce, si sistema sui ripiani, si porta in magazzino, e ciò che resta in mano si rimette a posto', () => {
  assert.ok(rare.lifted > 10 && rare.stocked > 2 && rare.held > 50 && rare.stored > 5 && rare.returned > 5, `è successo poco: ${JSON.stringify(rare)}`)
})
