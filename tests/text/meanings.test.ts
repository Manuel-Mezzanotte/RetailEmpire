// Ogni codice dice la sua frase, e non quella di un altro. reasons.test.ts confronta le frasi tutte insieme: se due si scambiano
// («la freccia che entra» e «la freccia che esce») lì tornano lo stesso. Qui si guarda la riga della tabella, una per una.
// Come lì, nei nomi non ci sono i codici delle regole: si provano le parole, non quando un comando viene rifiutato.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { Reasons } from '@/shared/reasons'
import { bars, bell, cards, entry, furniture, manual, manualPage, parts, sayNotice, sayReason, tablet, type SpokenReason } from '@/text'
import type { Topic } from '@/text/sentences'
import { asInChapters, quotes, quotesOf, rowsOf } from './chapters'
import { moreNotices, notices, spoken as spokenNotices } from './examples/notices'
import { moreReasons, reasons, spoken } from './examples/reasons'

type Code = SpokenReason['code']
const said = (reason: SpokenReason): string => asInChapters(sayReason(reason, 'it'))
const saidBy = (...codes: readonly Code[]): readonly string[] =>
  codes.flatMap((code) => reasons[code].map((data) => said({ code, ...data } as SpokenReason)))

test('le parole dei rifiuti: per la posa, i codici di formati.md e le frasi del capitolo 2 sono nello stesso ordine', () => {
  const codes = Object.keys(reasons).filter((code) => code.startsWith('place.')) as Code[]
  assert.deepEqual([...saidBy(...codes), said({ code: 'money.short', missing: 12_000 })], quotesOf('CO-54'))
})

/** Questi cambiano con ciò che si nomina: sono nella prova qui sotto. */
const TWO_WAYS = ['wall.first', 'room.cannotHold']

test('le parole dei rifiuti: terreni, edificio, stanze, muri, spostamenti e vendite dicono ognuno la frase della sua riga', () => {
  const rows = rowsOf('CO-80')
  const row = (what: string, when: string): readonly string[] => {
    const found = rows.filter((cells) => cells[0].startsWith(what) && cells[1].startsWith(when))
    assert.equal(found.length, 1, `${what} | ${when}`)
    return quotes(found[0][2])
  }
  const expected: readonly (readonly [codes: readonly Code[], row: readonly string[]])[] = [
    [['lot.apart'], row('Comprare terreno', 'Non tocca')],
    [['room.apart'], row('Allargare una stanza', 'Le caselle')],
    [['building.apart'], row('Fare una stanza nuova', 'Le prime')],
    [['building.already'], row('Ingrandire', 'Tutta la porzione')],
    // la seconda frase della riga è dei piani superiori, che arrivano con la fase 4
    [['building.notEmpty'], row('Rimpicciolire', 'La parte').slice(0, 1)],
    [['building.splits'], row('Rimpicciolire', 'Quello che resta')],
    [['room.customers'], row('Cambiare uso a una stanza', 'Ci sono clienti')],
    [['dock.needsDoor'], row('Spostare lo scarico', 'Non tocca')],
    [['wall.closesBuilding'], row('Demolire un muro esterno pieno', 'Chiude')],
    [['wall.needsOuter'], row('Mettere un pezzo da muro esterno', 'Lì non')],
    [['wall.tooShort'], row('Mettere un pezzo largo più di un bordo', 'Il muro')],
    [['wall.same'], row('Mettere un pezzo di muro', "Ce n'è già uno uguale")],
    [['wall.lastEntrance'], row('Un lavoro qualunque', 'Non resterebbe')],
    [['paint.outdoors'], row('Dipingere un pavimento', "È all'aperto")],
    [['use.busy', 'use.queue'], row('Spostare, vendere, demolire o coprire', 'È in uso')],
    [['sell.onTheWay'], row('Vendere', 'È ancora in viaggio')],
    [['sell.noRoom'], row('Vendere', 'Il contenuto')],
    [['sell.neededAt'], row('Vendere un arredo da deposito', 'Serve')],
    [['sell.lastCheckout'], row("Vendere l'ultima cassa pronta", 'Il negozio')],
    [['sell.holds'], row('Vendere', 'Sopra')],
  ]
  for (const [codes, sentences] of expected) assert.deepEqual(saidBy(...codes), sentences, codes.join(', '))
  const mine = Object.keys(reasons).filter((code) => /^(lot|room|building|dock|wall|paint|use|sell)\./.test(code) && !TWO_WAYS.includes(code))
  assert.deepEqual(expected.flatMap(([codes]) => codes).sort(), mine.sort())
})

test('le parole dei rifiuti: che cosa si toglie prima, e che cosa in una stanza non può stare, si leggono con il loro nome', () => {
  const till = { id: 14, model: 'checkout-compact', number: 1 }, rack = { id: 22, model: 'storage-rack-small', number: 2 }
  const say = (reason: SpokenReason): readonly string[] => [sayReason(reason, 'it'), sayReason(reason, 'en')]
  // un ingresso e un portone sono lo stesso pezzo del catalogo, «Ingresso o portone»: qui si legge quale dei due è
  assert.deepEqual(say({ code: 'wall.first', piece: 'structure-door', door: 'entrance' }), ['Prima togli: Ingresso', 'Remove this first: Entrance'])
  assert.deepEqual(say({ code: 'wall.first', piece: 'structure-door', door: 'loading' }), ['Prima togli: Portone', 'Remove this first: Loading door'])
  assert.deepEqual(say({ code: 'wall.first', piece: 'structure-wall-with-window' }), ['Prima togli: Muro con finestra', 'Remove this first: Wall with window'])
  assert.deepEqual(say({ code: 'room.cannotHold', use: 'back', furniture: till }), ['Non può stare nel retro: Cassa 1', 'Can’t go in the back room: Checkout 1'])
  assert.deepEqual(say({ code: 'room.cannotHold', use: 'sales', furniture: rack }), ['Non può stare in sala: Scaffale industriale piccolo 2', 'Can’t go on the sales floor: Small storage rack 2'])
})

test('le parole dei rifiuti: la merce, l’apertura e il salto dicono ognuno la frase della sua riga', () => {
  const goods = rowsOf('ME-102').filter((row) => row.at(-1) === '1').flatMap((row) => quotes(row[2]))
  assert.deepEqual([
    ...saidBy('order.noRoom'), said({ code: 'money.short', missing: 590 }),
    ...saidBy('shelf.wrongShape', 'shelf.needs', 'shelf.only', 'shelf.tooBig', 'shelf.tooTall', 'shelf.neededAt', 'restock.full', 'restock.nothing', 'restock.aboard', 'rack.needed', 'takeBack.noRoom'),
  ], goods)
  assert.deepEqual(saidBy('skip.open', 'skip.closing', 'skip.noOpening', 'skip.always'), rowsOf('PA-85').flatMap((row) => quotes(row[1])))
})

// l'inglese non è in nessun capitolo: qui ci sono le coppie che si possono scambiare senza accorgersene, con la parola che le distingue
test('le parole dei rifiuti: in inglese due frasi quasi uguali non si sono scambiate', () => {
  const english = <C extends Code>(code: C, data: Reasons[C]): string => sayReason({ code, ...data } as unknown as SpokenReason, 'en')
  const at = 33 * 1_440_000 + 14 * 60_000
  const pairs: readonly (readonly [sentence: string, word: RegExp])[] = [
    [english('place.needsSupport', { support: 'roadIn' }), /pointing in$/],
    [english('place.needsSupport', { support: 'roadOut' }), /pointing out$/],
    [english('place.needsSupport', { support: 'table' }), /sink/],
    [english('place.needsSupport', { support: 'backTable' }), /back room/],
    [english('place.needsSupport', { support: 'aboveCheckout' }), /above a checkout/],
    [english('place.needsSupport', { support: 'aboveFresh' }), /above a fresh food/],
    [english('place.wrongRoom', { needs: 'outside' }), /outdoors/],
    [english('place.wrongRoom', { needs: 'inside' }), /inside/],
    [english('place.wrongRoom', { needs: 'back' }), /back room$/],
    [english('place.wrongRoom', { needs: 'backGround' }), /ground floor/],
    [english('shelf.needs', { keeps: 'cold' }), /refrigerated/],
    [english('shelf.needs', { keeps: 'frozen' }), /freezer/],
    [english('shelf.only', { keeps: 'cold' }), /refrigerated/],
    [english('shelf.only', { keeps: 'frozen' }), /frozen/],
    [english('rack.needed', { product: 'fresh-milk', keeps: 'cold' }), /^Fresh milk: it needs a refrigerated rack$/],
    [english('rack.needed', { product: 'rice', keeps: 'normal' }), /storage rack$/],
    [english('rack.needed', { product: 'fresh-milk', keeps: 'frozen' }), /freezer$/],
    [english('restock.nothing', { product: 'fresh-milk' }), /nothing to bring/],
    [english('restock.nothing', { product: 'fresh-milk', arrives: at }), /arriving at 14:00/],
    [english('restock.aboard', { product: 'fresh-milk' }), /still on the truck/],
    [english('open.nothing', {}), /a checkout and paper bags/],
    [english('place.closesWay', { to: 'entrance', others: 0 }), /entrance/],
    [english('place.closesWay', { to: 'dock', others: 0 }), /loading dock/],
    [english('wall.needsOuter', {}), /exterior wall$/],
    [english('wall.closesBuilding', {}), /enclose/],
  ]
  for (const [sentence, word] of pairs) assert.match(sentence, word)
})

test('nessuna scritta è vuota, in nessuna delle due lingue', () => {
  const empty: string[] = []
  const look = (where: string, text: unknown): void => {
    if (typeof text === 'string' && text.trim() === '') empty.push(where)
    if (typeof text === 'object' && text !== null) for (const [name, inside] of Object.entries(text as Topic)) look(`${where}.${name}`, inside)
  }
  for (const language of ['it', 'en'] as const) {
    for (const [name, topic] of Object.entries({ bars, bell, cards, entry, furniture, manual, manualPage, parts, tablet })) look(`${name}.${language}`, topic[language])
    for (const list of [reasons, moreReasons]) for (const reason of spoken(list)) look(`${reason.code}.${language}`, sayReason(reason, language))
    for (const list of [notices, moreNotices]) for (const notice of spokenNotices(list)) look(`${notice.code}.${language}`, sayNotice(notice, language))
  }
  assert.deepEqual(empty, [])
})
