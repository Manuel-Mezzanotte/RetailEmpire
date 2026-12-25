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

test('le parole degli avvisi: le due righe sono quelle della tabella del capitolo 8, tutte quelle della fase 1', () => {
  const chapter = rowsOf('SC-131').filter((row) => row.at(-1) === '1').flatMap(([, what, todo]) =>
    (todo.includes('«') ? quotes(todo) : [todo]).map((second) => `${what} / ${second}`))
  assert.deepEqual(new Set(spoken(notices).map((notice) => lines(notice))), new Set(chapter))
})

test('le parole degli avvisi: una cosa sola, o tutte dalla stessa parte', () => {
  assert.deepEqual(spoken(moreNotices).map((notice) => lines(notice)), [
    'Cassa 1: non serve nessuno / 1 cliente aspetta: servi tu.',
    'Il magazzino è pieno / 1 collo è rimasto allo scarico.',
    '1 collo è rimasto sul camion / Fai posto e scende da solo.',
    'Oggi è arrivato 1 collo / È in magazzino.',
    'Oggi è arrivato 1 collo / È allo scarico.',
    'Oggi sono arrivati 9 colli / Sono tutti in magazzino.',
    'Oggi sono arrivati 6 colli / Sono tutti allo scarico.',
    'Oggi sono arrivati 7 colli / 1 è in magazzino, 6 allo scarico.',
    'Oggi sono arrivati 9 colli / 3 sono in magazzino, 4 allo scarico.',
    'Il conto di domenica è pronto / Utile −12 €.',
  ])
  assert.deepEqual(spoken(moreNotices).map((notice) => lines(notice, 'en')), [
    'Checkout 1: nobody is serving / 1 customer is waiting: serve them yourself.',
    "The stockroom is full / 1 crate is still at the loading dock.",
    '1 crate is still on the truck / Make room and it comes off by itself.',
    "1 crate arrived today / It's in the stockroom.",
    "1 crate arrived today / It's at the loading dock.",
    "9 crates arrived today / They're all in the stockroom.",
    "6 crates arrived today / They're all at the loading dock.",
    '7 crates arrived today / 1 is in the stockroom, 6 at the loading dock.',
    '9 crates arrived today / 3 are in the stockroom, 4 at the loading dock.',
    "Sunday's statement is ready / Profit −€12.",
  ])
})
