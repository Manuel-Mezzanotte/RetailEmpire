// Partite di merce a caso guardate dal tablet: a ogni sguardo tutte le pagine e gli avvisi dicono ciò che c'è scritto nel quaderno, e ogni
// pulsante spento il motivo vero (tablet-by-hand.ts). Sono i numeri di SC-59…62, SC-77…81, SC-84 e SC-131: come si vedono lo prova chi le
// disegna. Un motivo che non capita mai non è provato: qui capitano tutti quelli della merce.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Reason } from '../../src/shared/reasons'
import { GoodsGame } from './goods-game'
import { checkTablet } from './tablet-by-hand'

const GAMES = 400, MOVES = 40

/**
 * Quante volte, almeno, un pulsante spento ha letto quel motivo: quelli di ME-102 e CO-80 che nella fase 1 possono capitare. Quello della merce
 * rimasta sul camion qui è troppo raro, e così «Libera» su un modulo che serve a una consegna (ME-33): sono in goods-corners.test.ts.
 */
const REASONS: Readonly<Record<string, readonly string[]>> = {
  Paga: ['order.noRoom', 'money.short'],
  Rifornisci: ['restock.full', 'restock.nothing', 'restock.nothing, in arrivo', 'rack.needed', 'takeBack.noRoom', 'impossible'],
  'Rifornisci tutti': ['restock.full', 'restock.nothing', 'restock.nothing, in arrivo', 'rack.needed', 'takeBack.noRoom', 'impossible'],
  'Assegna prodotto': ['shelf.wrongShape', 'shelf.needs', 'shelf.only', 'shelf.neededAt', 'impossible'],
  Libera: ['impossible'],
  'Riporta in magazzino': ['takeBack.nothing', 'rack.needed', 'takeBack.noRoom', 'impossible'],
  'Porta in magazzino': ['store.nothing', 'rack.needed', 'takeBack.noRoom', 'impossible'],
  'Rimetti a posto': ['impossible'],
  Fermati: ['impossible'],
  Monta: ['impossible'],
  Vendi: ['sell.noRoom', 'sell.neededAt'],
}
/** Gli avvisi della merce, con i loro rimedi (SC-131). Quello di ciò che aspetta sul camion è in goods-corners.test.ts. */
const NOTICES = [
  ...['checkout.bags', 'product.missing'].flatMap((code) => ['coming', 'restock', 'arrives', 'order'].map((then) => `${code} ${then}`)),
  ...['coming', 'restock', 'arrives', 'order'].map((then) => `checkout.bags ${then}, urgente`),
  'stockroom.full', 'truck.holding', 'delivery.arrived', 'parcel.arrived', 'shop.nothingToSell', 'furniture.ready product', 'furniture.ready serve', 'furniture.ready store',
]
/** Le righe della domanda di «Vendi» (CO-71, CO-75). */
const SALES = ['dove va la merce', 'chi resta senza un ripiano', 'è l’unico: checkout', 'è l’unico: shelf']

test('ME-09, ME-10, ME-28, ME-32, ME-41, ME-102, CO-70, CO-71, CO-72, CO-75, CO-80, SC-125: a ogni sguardo il tablet dice i pezzi, i soldi, gli avvisi e i motivi del quaderno', (t) => {
  const seen = new Map<string, number>()
  const told = (button: string, why: Reason | null): void => {
    const what = `${button}: ${why === null ? 'acceso' : why.code}${why?.code === 'restock.nothing' && why.arrives !== undefined ? ', in arrivo' : ''}`
    seen.set(what, (seen.get(what) ?? 0) + 1)
  }
  for (let seed = 1; seed <= GAMES; seed++) {
    const game = new GoodsGame(seed, { customers: true, poor: seed % 3 === 0, late: seed % 4 === 0 })
    for (let move = 0; move < MOVES; move++) {
      game.play(1)
      if (game.roll(3) > 0) continue
      game.look()
      checkTablet(game, game.basket(), game.choice(), told)
    }
  }
  t.diagnostic(JSON.stringify(Object.fromEntries([...seen].sort())))
  for (const notice of NOTICES) assert.ok((seen.get(`avviso ${notice}: acceso`) ?? 0) >= 5, `non c’è mai stato ${notice}`)
  for (const line of SALES) assert.ok((seen.get(`Vendi dice ${line}: acceso`) ?? 0) >= 5, `«Vendi» non ha mai detto ${line}`)
  for (const [button, codes] of Object.entries(REASONS)) for (const code of codes) assert.ok((seen.get(`${button}: ${code}`) ?? 0) >= 5, `«${button}» non ha mai letto ${code}`)
})
