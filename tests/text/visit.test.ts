// Le frasi della scheda di un cliente. Nei nomi non ci sono i codici delle regole: qui si provano le parole, non quando nascono, e
// `rules:missing` crederebbe già costruite CL-98, CL-129 e CL-130.
import assert from 'node:assert/strict'
import test from 'node:test'
import { PRODUCTS, nameOf } from '@/catalog'
import type { ListItem, Visit } from '@/shared/pages/customer'
import { CAUSES, CARRIERS, PROFILES, type Thought } from '@/shared/visitors'
import { sayArticle, sayDoing, sayThought, sayVisitor, tablet, visit } from '@/text'
import { theProduct } from '../../src/text/it/endings'
import { asInChapters, quotesOf, rowsOf } from './chapters'

const thinks = (is: Thought['is'], product = 'fresh-milk'): Thought => ({ is, product }) as Thought
const SATURDAY = 5 * 1_440_000

test('le parole di una visita: i pensieri sono quelli della tabella, tutti quelli della fase 2', () => {
  const mine = Object.keys(visit.it.words.thinks).map((is) => asInChapters(sayThought(thinks(is as Thought['is']), 'it').slice(1, -1)))
  // la tabella accorcia il nome del latte; e ciò che si pensa della pulizia arriva con la fase 3
  const chapter = quotesOf('CL-130').map((quote) => quote.replace('il latte.', 'il latte fresco.')).filter((quote) => !['Qui è tutto pulito.', 'Che sporco.'].includes(quote))
  assert.deepEqual(new Set(mine), new Set(chapter))
  assert.deepEqual([sayThought(thinks('notFound', 'eggs'), 'it'), sayThought(thinks('notFound', 'eggs'), 'en')], ['«Non trovo le uova.»', '“I can’t find the eggs.”'])
})

test('le parole di una visita: le cause hanno il nome che hanno nel capitolo, nello stesso ordine', () => {
  assert.deepEqual(CAUSES.map((cause) => asInChapters(visit.it.words.causes[cause])), rowsOf('CL-98').map((row) => row[1]))
})

test('le parole di una visita: sotto il nome si legge chi è e quante volte è venuto, come nella tavola; di chi è uscito, quando', () => {
  const said = (profile: Visit['profile'], woman: boolean, companions: number, visits: number, doing: Visit['doing'] = { is: 'paying' }) =>
    [sayVisitor({ profile, woman, companions, visits, doing }, 'it'), sayVisitor({ profile, woman, companions, visits, doing }, 'en')]
  assert.deepEqual(said('family', false, 2, 17), ['Famiglia di 3, 17 visite', 'Family of 3, 17 visits'])
  assert.deepEqual(said('student', true, 0, 2), ['Studentessa, 2 visite', 'Student, 2 visits'])
  assert.deepEqual(said('worker', true, 0, 1), ['Lavoratrice, 1 visita', 'Worker, 1 visit'])
  assert.deepEqual(said('student', true, 0, 2, { is: 'left', at: SATURDAY + 555_000, why: null }), ['Studentessa, sabato 09:15', 'Student, Saturday 09:15'])
  for (const profile of PROFILES) for (const woman of [true, false]) assert.ok(said(profile, woman, 0, 1).every((text) => !text.includes('undefined')))
})

test('SC-186, e le parole di una visita: che cosa fa sta in due righe, una fila lunga è in ore e minuti, e chi va via senza comprare dice subito perché', () => {
  const list: readonly ListItem[] = [{ product: 'rice', units: 1, went: 'taken', cost: 300 }]
  const said = (doing: Visit['doing'], carrier: Visit['carrier'] = 'hand', its = list) => { const { small, strong } = sayDoing({ doing, carrier, list: its }, 'it'); return [small, strong?.replaceAll('\u00a0', ' ') ?? null] }
  assert.deepEqual(said({ is: 'seeking', product: 'fresh-milk' }), ['Cerca', 'Latte fresco'])
  assert.deepEqual(CARRIERS.map((carrier) => said({ is: 'toCheckout', full: true }, carrier)[0]), ['Ha le mani piene.', 'Il cestino è pieno.', 'Il carrello è pieno.'])
  assert.deepEqual(said({ is: 'toCheckout', full: false }), ['Ha finito la spesa.', 'Va alla cassa'])
  assert.deepEqual([16, 1, 0].map((minutes) => said({ is: 'inLine', minutes })), [['Ha finito la spesa.', 'In fila da 16 minuti'], ['Ha finito la spesa.', 'In fila da 1 minuto'], ['Ha finito la spesa.', 'In fila']])
  // una fila lunga si legge in ore e minuti, mai «276 minuti» (SC-186)
  const waited = (minutes: number): string[] => (['it', 'en'] as const).map((language) => sayDoing({ doing: { is: 'inLine', minutes }, carrier: 'hand', list }, language).strong.replaceAll('\u00a0', ' '))
  assert.deepEqual([276, 185, 60].map(waited), [['In fila da 4 ore e 36 minuti', 'In line for 4 hours 36 minutes'], ['In fila da 3 ore e 5 minuti', 'In line for 3 hours 5 minutes'], ['In fila da 1 ora', 'In line for 1 hour']])
  const why = { cause: 'missing', product: 'fresh-milk', goTo: {} } as const
  assert.deepEqual([said({ is: 'leaving', why: null }), said({ is: 'leaving', why: null }, 'hand', []), said({ is: 'leaving', why })], [[null, 'Esce con la spesa'], [null, 'Sta uscendo'], ['Se ne va', 'Prodotto mancante']])
  assert.deepEqual([said({ is: 'left', at: 0, why: null }), said({ is: 'left', at: 0, why })], [[null, 'Visita finita'], [null, 'Prodotto mancante']])
})

test('le parole di una visita: sotto un articolo si legge quanto costa o com’è andata, e la parola si accorda', () => {
  const said = (went: ListItem['went'], product: string, more: Partial<ListItem> = {}) => sayArticle({ product, went, cost: null, ...more }, 'it').replace('\u00a0', ' ')
  assert.deepEqual([said('taken', 'fresh-milk', { cost: 320 }), said('taken', 'fresh-milk', { cost: 320, extra: true })], ['3,20 €', 'in più'])
  assert.deepEqual([said('missing', 'butter'), said('missing', 'eggs'), said('price', 'fresh-pasta'), said('noRoom', 'spaghetti'), said('notTaken', 'eggs')], ['manca', 'mancano', 'troppo cara', 'non ci stanno', 'non prese'])
  assert.deepEqual([said('toTake', 'salt'), said('similar', 'salt'), said('without', 'salt')], ['da prendere', 'un simile', 'ne fa a meno'])
})

test('le parole di una visita: ogni prodotto delle fasi 1 e 2 ha il suo articolo, anche davanti a una vocale o a un suono duro', () => {
  const all = PRODUCTS.filter(({ phase }) => phase <= 2).map(({ id }) => theProduct(id))
  assert.equal(all.length, 104)
  const starts = (article: string): string[] => all.filter((name) => name.startsWith(article)).map((name) => name.slice(article.length)).sort()
  assert.deepEqual(starts('l’'), ['aceto', 'acqua frizzante', 'acqua naturale', 'aranciata', 'olio d’oliva', 'orata', 'uva'])
  assert.deepEqual(starts('lo '), ['spumante', 'yogurt', 'zucchero'])
  assert.deepEqual(starts('gli '), ['hamburger', 'spaghetti', 'spinaci'])
  assert.deepEqual(starts('i '), [
    'bastoncini di pesce', 'biscotti', 'broccoli', 'calamari', 'ceci', 'cereali', 'cornetti gelato', 'cracker', 'fagioli', 'gamberi', 'ghiaccioli', 'grissini', 'kiwi',
    'limoni', 'meloni', 'pelati', 'peperoni', 'piselli', 'pomodori', 'taralli',
  ])
  assert.deepEqual(starts('le '), [
    'angurie', 'arachidi', 'arance', 'banane', 'barrette', 'caramelle', 'carote', 'cipolle', 'cozze', 'fette biscottate', 'fragole', 'gomme da masticare', 'lasagne', 'melanzane',
    'mele', 'patate', 'patatine', 'patatine da forno', 'penne', 'pere', 'salsicce', 'uova', 'zucchine',
  ])
  assert.deepEqual(starts('la '), [
    'bevanda energetica', 'birra', 'bistecca', 'cola', 'confettura', 'crema di nocciole', 'farina', 'gassosa', 'lattuga', 'limonata', 'maionese', 'mozzarella', 'panna',
    'passata', 'pasta fresca', 'pizza surgelata', 'polenta', 'ricotta',
  ])
  assert.deepEqual([tablet.it.products.words.whereToPut({ product: 'chickpeas' }), tablet.en.products.words.whereToPut({ product: 'chickpeas' })], ['Dove mettiamo i ceci?', 'Where do we put the chickpeas?'])
  assert.equal(nameOf('chickpeas').it, 'Ceci', 'da solo resta maiuscolo')
})
