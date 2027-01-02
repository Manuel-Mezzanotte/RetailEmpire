// La prova dei testi (docs/TECNICA.md, 6). Vale anche per quelli che si aggiungono dopo: chi scrive una frase con dei dati scrive il suo
// esempio in examples/, e il resto lo guarda questa.
import assert from 'node:assert/strict'
import test from 'node:test'
import { CARRIED_BY_HAND, CARRIES, FURNITURE, isBuilt, nameOf, NOT_SOLD_YET } from '@/catalog'
import type { Named } from '@/shared/basics'
import { bars, bell, cards, entry, finance, furniture, furnitureName, manual, manualPage, parts, saves, tablet, visit, type Language, type ManualEntry } from '@/text'
import { notices as noticesEn } from '@/text/en/notices'
import { reasons as reasonsEn } from '@/text/en/reasons'
import { notices as noticesIt } from '@/text/it/notices'
import { reasons as reasonsIt } from '@/text/it/reasons'
import type { NoticeLines } from '@/text/sentences'
import { problemsOf, topicProblems, type Examples } from './check'
import * as barsExamples from './examples/bars'
import * as bellExamples from './examples/bell'
import * as cardsExamples from './examples/cards'
import * as entryExamples from './examples/entry'
import * as financeExamples from './examples/finance'
import { moreNotices, notices } from './examples/notices'
import * as partsExamples from './examples/parts'
import { moreReasons, reasons } from './examples/reasons'
import * as savesExamples from './examples/saves'
import * as tabletExamples from './examples/tablet'
import * as visitExamples from './examples/visit'
import { manualProblems } from './manual'

type Lines = NoticeLines | ((facts: never) => NoticeLines)
/** Una riga sola di un avviso. */
const line = (which: keyof NoticeLines, lines: Lines) =>
  (typeof lines === 'function' ? (facts: never): string => lines(facts)[which] : lines[which])

test('SC-181, SC-182, SC-187: ogni rifiuto ha gli stessi dati nelle due lingue, e sta in 80 caratteri con il nome più lungo', () => {
  const problems = Object.keys(reasons).flatMap((key) => {
    const code = key as keyof typeof reasons
    return problemsOf(code, 'refusals', { it: reasonsIt[code], en: reasonsEn[code] }, [...reasons[code], ...(moreReasons[code] ?? [])])
  })
  assert.deepEqual(problems, [])
})

test('SC-181, SC-182, SC-187: ogni avviso ha gli stessi dati nelle due lingue, e sta in 60 e 70 caratteri con il nome più lungo', () => {
  const problems = Object.keys(notices).flatMap((key) => {
    const code = key as keyof typeof notices
    // il prodotto finito sta in `about`, e la frase lo riceve con il resto
    const facts = [...notices[code], ...(moreNotices[code] ?? [])].map(({ about, data }) => (code === 'product.missing' ? { ...data, product: about } : data))
    return (['first', 'second'] as const).flatMap((which) =>
      problemsOf(`${code}, ${which}`, which, { it: line(which, noticesIt[code]), en: line(which, noticesEn[code]) }, facts))
  })
  assert.deepEqual(problems, [])
})

test('SC-181, SC-187: barre, avvisi, tablet, schede, pezzi comuni, ciò che viene prima di giocare e le partite salvate', () => {
  assert.deepEqual([
    ...topicProblems('entry', entry, entryExamples.entry), ...topicProblems('bars', bars, barsExamples.bars),
    ...topicProblems('bell', bell, bellExamples.bell),
    ...topicProblems('tablet', tablet, tabletExamples.tablet), ...topicProblems('cards', cards, cardsExamples.cards),
    ...topicProblems('parts', parts, partsExamples.parts), ...topicProblems('saves', saves, savesExamples.saves),
    ...topicProblems('finance', finance, financeExamples.finance), ...topicProblems('visit', visit, visitExamples.visit),
  ], [])
})

test('SC-222: ogni arredo che si può comprare dice a che cosa serve, nelle due lingue, in una frase sola di 100 caratteri al massimo', () => {
  const sold = FURNITURE.filter((model) => isBuilt(model) && !NOT_SOLD_YET.includes(model.id))
  assert.ok(sold.length >= 8, `gli arredi in vendita sono ${sold.length}`)
  for (const language of ['it', 'en'] as const) {
    const said = Object.keys(furniture[language])
    assert.deepEqual(sold.filter(({ id }) => !said.includes(id)).map(({ id }) => id), [], `senza frase, ${language}`)
    // quelle della fase 2 sono pronte prima che si venda: nessuna però è di un arredo che non c'è, che non si vende o di una fase dopo
    assert.deepEqual(said.filter((id) => !FURNITURE.some((model) => model.id === id && model.phase <= 2 && !NOT_SOLD_YET.includes(id))), [], `in più, ${language}`)
  }
  assert.deepEqual(Object.keys(furniture.it).flatMap((id) => problemsOf(id, 'purposes', { it: furniture.it[id as keyof typeof furniture.it], en: furniture.en[id as keyof typeof furniture.en] })), [])
})

test('SC-158, SC-175: le voci del manuale sono le stesse nelle due lingue, e ogni riga ha il suo «Portami lì»', () => {
  assert.deepEqual([...manualProblems(manual), ...topicProblems('manualPage', manualPage, {})], [])
})

test('ME-58: il manuale dice quanti colli si portano per volta, nelle due lingue', () => {
  const said = (['it', 'en'] as const).map((language) => manual[language].flatMap(({ lines }) => lines).filter(({ text }) => / (per volta|at a time)\.$/.test(text)).map(({ text }) => text.split('. ').at(-1)))
  assert.deepEqual([CARRIED_BY_HAND, ...said], [2, ['Porti dentro due colli per volta.'], ['You take in two crates at a time.']])
})

test('CL-65: il manuale dice quanti pezzi si portano in mano e in un cestino, nelle due lingue', () => {
  for (const language of ['it', 'en'] as const) {
    const said = manual[language].find(({ id }) => id === 'baskets')?.lines[0].text.match(/\d+/g)?.map(Number)
    assert.deepEqual(said, [CARRIES.hand, CARRIES.basket], language)
  }
})

test('SC-180, SC-181, SC-187: il controllo dei testi si accorge degli sbagli', () => {
  const wrong = (it: string, en: string, group: 'buttons' | 'info' | 'purposes' = 'buttons') => problemsOf('prova', group, { it, en }).join('\n')
  assert.equal(wrong('Apri ora', 'Open now'), '')
  assert.match(wrong('Apri ora!', 'Open now'), /punto esclamativo/)
  assert.match(wrong("L'orario", 'The hours'), /apostrofo/)
  assert.match(wrong('Orari', 'Hours "now"'), /virgolette dritte/)
  assert.match(wrong('Apri...', 'Open'), /tre puntini/)
  assert.match(wrong('Apri  ora', 'Open now'), /due spazi/)
  assert.match(wrong('Apri ora ', 'Open now'), /uno spazio in fondo/)
  assert.match(wrong('Annulla', 'Annulla'), /uguale nelle due lingue/)
  assert.equal(wrong('+1', '+1'), '')
  assert.match(wrong('Porta la Scatola', 'Bring the crate'), /usa «scatola»/)
  assert.match(wrong('Porta il collo', 'Bring the box'), /usa «box»/)
  assert.equal(wrong('Lo scatolame', 'The boxed food'), '')
  assert.equal(wrong('a'.repeat(26), 'b'.repeat(26)), '')
  assert.match(wrong('a'.repeat(26), 'b'.repeat(27)), /è di 27 caratteri, al massimo 26/)
  assert.equal(wrong('Una frase. Due frasi.', 'One sentence. Two sentences.', 'info'), '')
  assert.match(wrong('Una. Due. Tre.', 'One. Two.', 'info'), /troppe frasi/)
  assert.match(wrong('Una. Due.', 'One.', 'purposes'), /troppe frasi/)
})

test('SC-181: il controllo prova ogni frase con i suoi dati, con il nome più lungo, e vede se una lingua ne dimentica uno', () => {
  const sell = { it: ({ product }: { product: string }) => `Vendi ${product}`, en: ({ product }: { product: string }) => `Sell ${product}` }
  assert.match(problemsOf('prova', 'words', sell).join('\n'), /nessun esempio/)
  assert.deepEqual(problemsOf('prova', 'words', sell, [{ product: 'fresh-milk' }]), [])
  // la seconda il prodotto lo legge, ma non lo scrive: non basta
  for (const en of [() => 'Sell it', ({ product }: { product: string }) => (product ? 'Sell it' : 'Sell')]) {
    assert.match(problemsOf('prova', 'words', { ...sell, en }, [{ product: 'fresh-milk' }]).join('\n'), /l'italiano usa product, l'inglese nessun dato/)
  }
  const where = { it: ({ at }: { at: string }) => (at === 'back' ? 'Va nel retro' : 'Va in sala'), en: () => 'Goes inside' }
  assert.match(problemsOf('prova', 'words', where, [{ at: 'back' }, { at: 'sales' }]).join('\n'), /«Va nel retro» e «Va in sala» in inglese sono «Goes inside» e «Goes inside»/)
  // «Cassa 1» ci sta; «Postazione dimostrativa per console 1500» no
  const name = (language: Language) => ({ furniture }: { furniture: Named }) => furnitureName(furniture, language)
  const examples = [{ furniture: { id: 1, model: 'checkout-compact', number: 1 } }]
  assert.match(problemsOf('prova', 'buttons', { it: name('it'), en: name('en') }, examples).join('\n'), /console 1500» è di 40 caratteri, al massimo 26/)
})

test('SC-182: in un messaggio il nome sta da solo, senza articolo, e i numeri sono in cifre', () => {
  const examples = [{ product: 'fresh-milk' }]
  const en = ({ product }: { product: string }) => `Not here: ${nameOf(product).en}`
  const check = (it: (data: { product: string }) => string) => problemsOf('prova', 'refusals', { it, en }, examples).join('\n')
  assert.equal(check(({ product }) => `${nameOf(product).it}: non c’è niente da portare`), '')
  assert.equal(check(({ product }) => `Qui non si può mettere: ${nameOf(product).it}`), '')
  assert.match(check(({ product }) => `Manca il ${nameOf(product).it}`), /«Latte fresco» in mezzo alla frase/)
})

test('SC-181: in un argomento ogni testo ha il suo gruppo, e ogni frase con dei dati il suo esempio', () => {
  const it = { hours: { buttons: { open: 'Apri ora' }, words: { until: ({ at }: { at: string }) => `Riapre alle ${at}` } } }
  const en: typeof it = { hours: { buttons: { open: 'Open now' }, words: { until: ({ at }) => `Reopens at ${at}` } } }
  // con questo tipo l'esempio di `until` è obbligatorio, e quello di `open` non si può scrivere
  const examples: Examples<typeof it> = { hours: { words: { until: [{ at: '08:00' }] } } }
  assert.deepEqual(topicProblems('prova', { it, en }, examples), [])
  assert.match(topicProblems('prova', { it, en }, {}).join('\n'), /prova\.hours\.words\.until: ha dei dati ma nessun esempio/)
  assert.match(topicProblems('prova', { it: { open: 'Apri' }, en: { open: 'Open' } }, {}).join('\n'), /deve stare in un gruppo solo/)
  assert.match(topicProblems('prova', { it: { info: { buttons: { a: 'Sì' } } }, en: { info: { buttons: { a: 'Yes' } } } }, {}).join('\n'), /un gruppo solo/)
})

test('SC-158, SC-175: il controllo del manuale vede una voce che manca, in un altro ordine, o senza «Portami lì»', () => {
  const milk: ManualEntry = { id: 'milk', section: 'Merci', question: 'Il latte scade?', lines: [{ text: 'No, mai.', goTo: { page: 'stockroom' } }] }
  const milkEn: ManualEntry = { ...milk, section: 'Goods', question: 'Does milk expire?', lines: [{ text: 'No, never.', goTo: { page: 'stockroom' } }] }
  const other = { it: { ...milk, id: 'other' }, en: { ...milkEn, id: 'other' } }
  assert.deepEqual(manualProblems({ it: [milk], en: [milkEn] }), [])
  assert.match(manualProblems({ it: [milk, other.it], en: [milkEn] }).join('\n'), /non sono le stesse/)
  assert.match(manualProblems({ it: [milk, other.it], en: [other.en, milkEn] }).join('\n'), /non sono le stesse/)
  assert.match(manualProblems({ it: [milk, milk], en: [milkEn, milkEn] }).join('\n'), /due volte/)
  assert.match(manualProblems({ it: [{ ...milk, lines: [{ text: 'No, mai.' }] }], en: [{ ...milkEn, lines: [{ text: 'No, never.' }] }] }).join('\n'), /Portami lì/)
  assert.match(manualProblems({ it: [milk], en: [{ ...milkEn, lines: [{ text: 'No, never.', goTo: { page: 'prices' } }] }] }).join('\n'), /non porta allo stesso posto/)
  assert.match(manualProblems({ it: [milk], en: [{ ...milkEn, lines: [...milkEn.lines, ...milkEn.lines] }] }).join('\n'), /quante righe/)
  const long = { it: Array.from({ length: 5 }, () => milk.lines[0]), en: Array.from({ length: 5 }, () => milkEn.lines[0]) }
  assert.match(manualProblems({ it: [{ ...milk, lines: long.it }], en: [{ ...milkEn, lines: long.en }] }).join('\n'), /al massimo quattro righe/)
  assert.match(manualProblems({ it: [milk], en: [{ ...milkEn, question: milk.question }] }).join('\n'), /uguale nelle due lingue/)
})

/** Tutti i pulsanti di un argomento, nelle due lingue. */
const buttonsIn = (topic: object, inside = false): string[] => Object.entries(topic).flatMap(([name, value]) => (
  typeof value === 'object' ? buttonsIn(value, inside || name === 'buttons') : inside && typeof value === 'string' ? [value] : []))

test('SC-06: nessun pulsante salva una modifica, perché vale appena la si fa: si salva solo la partita', () => {
  const all = Object.entries({ bars, bell, cards, entry, finance, manualPage, parts, tablet, saves }).flatMap(([name, topic]) => buttonsIn(topic).map((button) => ({ name, button })))
  assert.ok(all.length > 150, 'i pulsanti si trovano')
  assert.deepEqual([...new Set(all.filter(({ button }) => /^(salv|sav|confirm|conferm)/i.test(button)).map(({ name }) => name))], ['saves'])
})
