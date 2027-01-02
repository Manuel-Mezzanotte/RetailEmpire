// Nei nomi non ci sono i codici delle regole: qui si provano le parole, non quando un comando viene rifiutato, e `rules:missing`
// crederebbe già costruite CO-54, CO-80, ME-102 e le altre.
import assert from 'node:assert/strict'
import test from 'node:test'
import { sayReason, type SpokenReason } from '@/text'
import { asInChapters, quotes, quotesOf, rowsOf } from './chapters'
import { reasons, spoken } from './examples/reasons'

const said = (reason: SpokenReason): string => asInChapters(sayReason(reason, 'it'))
const startsWith = (...starts: readonly string[]) => spoken(reasons).filter(({ code }) => starts.some((start) => code.startsWith(start)))

/** «… Luca le sta portando.»: con i puntini il capitolo non ripete l'inizio, che è quello della frase prima fino ai due punti. */
const wholeQuotesOf = (rule: string): readonly string[] =>
  quotesOf(rule).map((quote, at, all) => (quote.startsWith('…') ? quote.replace('…', all[at - 1].slice(0, all[at - 1].indexOf(':') + 1)) : quote))

/** Queste frasi non sono in nessun capitolo: le ho scritte io, e le deve approvare il direttore. */
const NOT_IN_CHAPTERS = ['cost.changed', 'gone', 'notReady', 'takeBack.nothing', 'store.nothing', 'putBack.nothing', 'skip.passed', 'price.range', 'stock.range']

test('le parole dei rifiuti: ciò che si legge quando un arredo non si può posare è la tabella del capitolo 2, tutta', () => {
  assert.deepEqual(new Set([...startsWith('place.').map(said), 'Ti mancano 120 €']), new Set(quotesOf('CO-54')))
})

test('le parole dei rifiuti: terreni, edificio, stanze, spostamenti e vendite usano le frasi del capitolo 2', () => {
  const chapter = new Set(quotesOf('CO-80'))
  for (const reason of startsWith('wall.', 'lot.', 'room.', 'building.', 'dock.', 'use.', 'sell.')) assert.ok(chapter.has(said(reason)), `${reason.code}: «${said(reason)}»`)
})

test('le parole dei rifiuti: per la merce si legge la tabella del capitolo 3, tutta quella della fase 1', () => {
  const chapter = rowsOf('ME-102').filter((row) => row.at(-1) === '1').flatMap((row) => quotes(row[2]))
  const mine = startsWith('order.', 'shelf.', 'restock.', 'rack.', 'takeBack.noRoom').map(said)
  assert.deepEqual(new Set([...mine, 'Ti mancano 5,90 €']), new Set(chapter))
})

test('le parole dei rifiuti: strada, apertura e salto sono quelle del capitolo 1', () => {
  assert.deepEqual(startsWith('walk.').map(said), quotesOf('PA-38'))
  assert.deepEqual(startsWith('open.noCheckout').map(said), quotesOf('PA-64'))
  assert.deepEqual(startsWith('open.nothing', 'open.noBags').map(said), wholeQuotesOf('PA-127'))
  const skip = startsWith('skip.').filter(({ code }) => code !== 'skip.passed').map(said)
  assert.deepEqual(new Set(skip), new Set(quotesOf('PA-85')))
})

test('le parole dei rifiuti: ogni frase è in un capitolo, tranne quelle scritte qui', () => {
  const chapters = new Set(['CO-54', 'CO-80', 'ME-102', 'PA-19', 'PA-38', 'PA-64', 'PA-85', 'PA-127', 'PA-128'].flatMap(wholeQuotesOf))
  const missing = spoken(reasons).filter((reason) => !chapters.has(said(reason))).map(({ code }) => code)
  assert.deepEqual([...new Set(missing)].sort(), [...NOT_IN_CHAPTERS].sort())
})

test('le parole dei rifiuti: una cosa sola, o tante', () => {
  const say = (reason: SpokenReason) => [asInChapters(sayReason(reason, 'it')), asInChapters(sayReason(reason, 'en'))]
  const checkout = { id: 1_042, model: 'checkout-compact', number: 1 }
  assert.deepEqual(say({ code: 'sell.noRoom', units: 1 }), ["Non c'è posto per 1 pezzo", 'No room for 1 item'])
  assert.deepEqual(say({ code: 'takeBack.noRoom', units: 1_200 }), ["Non c'è posto per 1.200 pezzi", 'No room for 1,200 items'])
  assert.deepEqual(say({ code: 'order.noRoom', crates: 1, fits: 0 }), ["Non c'è posto per 1 collo", 'No room for 1 crate'])
  assert.deepEqual(say({ code: 'skip.closing', customers: 1 }), ["C'è ancora 1 cliente nel negozio.", "There's still 1 customer in the store."])
  assert.deepEqual(say({ code: 'money.short', missing: 100 }), ['Ti manca 1 €', 'You need €1 more'])
  assert.deepEqual(say({ code: 'place.closesWay', to: checkout, others: 0 }), ['Chiude la strada verso: Cassa 1', 'Blocks the way to: Checkout 1'])
  assert.deepEqual(say({ code: 'place.closesWay', to: checkout, others: 1 }), ['Chiude la strada verso: Cassa 1 e un altro', 'Blocks the way to: Checkout 1 and 1 more'])
  assert.deepEqual(say({ code: 'place.noFront', furniture: checkout, side: 'front', others: 2 }), ['Non resta spazio davanti: Cassa 1 e altri 2', 'No room left in front: Checkout 1 and 2 more'])
})

test('CO-54: quando non resta spazio si legge da che lato, e se quello che si ha in mano si usa da tutti i lati si legge «intorno»', () => {
  const inHand = { id: 0, model: 'checkout-compact', number: 1 }
  const say = (side: 'front' | 'back' | 'around') => (['it', 'en'] as const).map((language) => sayReason({ code: 'place.noFront', furniture: inHand, side, others: 0 }, language))
  assert.deepEqual([say('front'), say('back'), say('around')], [
    ['Non resta spazio davanti', 'No room left in front'], ['Non resta spazio dietro', 'No room left behind'], ['Non resta spazio intorno', 'No room left on any side'],
  ])
})

test('le parole dei rifiuti: la cosa che si ha in mano non si nomina, perché la scritta è già accanto alla sua sagoma', () => {
  const say = (reason: SpokenReason) => [sayReason(reason, 'it'), sayReason(reason, 'en')]
  const inHand = { id: 0, model: 'fridge-double-door', number: 3 }, there = { ...inHand, id: 1_042 }
  // anche se con lei ce ne sono altri: senza un nome, «e altri 2» non direbbe di che cosa
  for (const others of [0, 1, 2]) {
    assert.deepEqual(say({ code: 'place.noFront', furniture: inHand, side: 'front', others }), ['Non resta spazio davanti', 'No room left in front'])
    assert.deepEqual(say({ code: 'place.closesWay', to: inHand, others }), ['Qui non ci si arriva', 'There’s no way to get here'])
  }
  // uno con lo stesso nome, ma già nel negozio, si nomina
  assert.deepEqual(say({ code: 'place.noFront', furniture: there, side: 'front', others: 0 }), ['Non resta spazio davanti: Frigorifero a due porte 3', 'No room left in front: Double-door fridge 3'])
  assert.deepEqual(say({ code: 'place.closesWay', to: there, others: 0 }), ['Chiude la strada verso: Frigorifero a due porte 3', 'Blocks the way to: Double-door fridge 3'])
})

test('le parole dei rifiuti: l’esempio di TECNICA.md, 6, nelle due lingue', () => {
  const reason = { code: 'money.short', missing: 12_000 } as const
  assert.equal(asInChapters(sayReason(reason, 'it')), 'Ti mancano 120 €')
  assert.equal(sayReason(reason, 'en'), 'You need €120 more')
})
