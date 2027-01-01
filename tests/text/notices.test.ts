// Nei nomi non c'è il codice della regola: qui si provano le parole, non quando un avviso nasce, e `rules:missing` crederebbe costruita SC-131.
import assert from 'node:assert/strict'
import test from 'node:test'
import { sayNotice } from '@/text'
import { asInChapters, quotes, rowsOf } from './chapters'
import { moreNotices, notices, spoken, type Spoken } from './examples/notices'

const lines = (notice: Spoken, language: 'it' | 'en' = 'it'): string => {
  const { first, second } = sayNotice(notice, language)
  return asInChapters(`${first} / ${second}`)
}

/** Ciò che si può leggere in una casella: ognuna delle frasi fra «», o la casella intera. */
const readable = (cell: string): readonly string[] => (cell.includes('«') ? quotes(cell) : [cell])

/** Dopo «che cosa è fermo» queste due non ci starebbero intere: il capitolo le accorcia, sotto la tabella. */
const SHORTER: Readonly<Record<string, string>> = {
  'Fai posto allo scarico, poi ordina un collo di buste.': 'Fai posto allo scarico.', 'Per un collo di buste ti mancano 3 €.': 'Per le buste ti mancano 3 €.',
}

/** Le righe della fase 2 che hanno già le loro parole. Ogni giro aggiunge le sue. */
const WRITTEN: readonly string[] = ['CL-145']

test('le parole degli avvisi: le due righe sono quelle della tabella del capitolo 8, tutte quelle della fase 1 e quelle già scritte della 2', () => {
  const rows = rowsOf('SC-131')
  const chapter = rows.flatMap(([, what, todo, , rule, phase], at) => {
    if (phase !== '1' && !WRITTEN.includes(rule)) return []
    // le buste, quando è urgente: prima che cosa è fermo, poi che cosa fare
    const seconds = todo.endsWith('; poi la frase giusta della riga qui sotto')
      ? readable(todo).flatMap((stops) => readable(rows[at + 1][2]).map((remedy) => `${stops} ${SHORTER[remedy] ?? remedy}`))
      : readable(todo)
    return readable(what).flatMap((first) => seconds.map((second) => `${first} / ${second}`))
  })
  assert.deepEqual(new Set(spoken(notices).map((notice) => lines(notice))), new Set(chapter))
})

test('le parole degli avvisi: una cosa sola, o tutte dalla stessa parte', () => {
  assert.deepEqual(spoken(moreNotices).map((notice) => lines(notice)), [
    'Cassa 1: non serve nessuno / 1 cliente aspetta: servi tu.',
    'Cassa 1: resta 1 busta / Ordina un collo di buste.',
    'Cassa 1: senza buste / 1 cliente aspetta. Nel retro ci sono le buste: rifornisci.',
    "Non c'è posto per questo prodotto / 1 collo è allo scarico: aggiungi uno scaffale.",
    '1 collo è rimasto sul camion / Fai posto e scende da solo.',
    'È arrivato 1 collo / È in magazzino.',
    'È arrivato 1 collo / È allo scarico.',
    'Sono arrivati 9 colli / Sono tutti in magazzino.',
    'Sono arrivati 6 colli / Sono tutti allo scarico.',
    'Sono arrivati 7 colli / 1 è in magazzino, 6 allo scarico.',
    'Sono arrivati 9 colli / 3 sono in magazzino, 4 allo scarico, 2 sul camion.',
    'È arrivato 1 collo / È ancora sul camion.',
    'Sono arrivati 8 colli / 6 sono allo scarico, 2 sul camion.',
    'Sono arrivati 5 colli / 1 è in magazzino, 4 sul camion.',
    '1 cliente non ha trovato niente / Il più cercato: Latte fresco',
    'Il conto di domenica è pronto / Soldi di domenica: −12,00 €.',
  ])
  assert.deepEqual(spoken(moreNotices).map((notice) => lines(notice, 'en')), [
    'Checkout 1: nobody is serving / 1 customer is waiting: serve them yourself.',
    'Checkout 1: 1 bag left / Order a crate of bags.',
    'Checkout 1: out of bags / 1 customer is waiting. There are bags in the back room: restock.',
    "There's no room for this product / 1 crate is at the loading dock: add a rack.",
    '1 crate is still on the truck / Make room and it comes off by itself.',
    "1 crate arrived / It's in the stockroom.",
    "1 crate arrived / It's at the loading dock.",
    "9 crates arrived / They're all in the stockroom.",
    "6 crates arrived / They're all at the loading dock.",
    '7 crates arrived / 1 is in the stockroom, 6 at the loading dock.',
    '9 crates arrived / 3 are in the stockroom, 4 at the loading dock, 2 on the truck.',
    "1 crate arrived / It's still on the truck.",
    '8 crates arrived / 6 are at the loading dock, 2 on the truck.',
    '5 crates arrived / 1 is in the stockroom, 4 on the truck.',
    '1 customer found nothing / Most wanted: Fresh milk',
    "Sunday's statement is ready / Sunday's money: −€12.00.",
  ])
})
