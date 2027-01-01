// «Partita», nelle impostazioni (SC-151): si guarda a che punto sono le copie, si salva a mano, si riapre uno slot mentre si gioca, si esce.
// Nel browser, con il processo dei salvataggi vero e il sito vero. Frasi e numeri sono riscritti qui a mano dai capitoli 1 e 8.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import type { Locator, Page } from 'playwright-core'
import type { SlotNumber } from '../../../src/shared/saves'
import { button, countRequests, field, inMenu, process } from '../entry/entry-page'
import { inShop, withNewGame } from '../entry/new-game-page'
import { answers, createGame, hour, load, nextSave, play, plain, question, read, realDate, saveElsewhere, show, slot, slotsOf, stop, underContinue } from './saves-page'

const CONVERT = 'La versione nuova non apre questa partita. È al sicuro: riprova più avanti.'
const NEWER = 'Questa partita è stata salvata con una versione più nuova. Ricarica la pagina.'
const STAYS = 'Il sito non risponde. La partita resta in questo browser e parte la prossima volta.', FAILING = 'La partita non si salva. Tieni aperta questa pagina.'
/** Le copie di PA-97: quella del giorno 34, e quella del giorno 12. */
const SATURDAY = { now: 48_420_000, balance: 3_012_000 }, FRIDAY = { now: 16_290_000, balance: 3_620_000 }
const NO_NETWORK = /ERR_FAILED|ERR_INTERNET_DISCONNECTED|Failed to fetch|il sito non/

const tablet = (page: Page): Locator => page.getByRole('dialog', { name: 'Impostazioni', exact: true })
/** Dal negozio a «Partita», con l'ingranaggio. */
async function openPage(page: Page): Promise<void> {
  await button(page, 'Impostazioni').click()
  await tablet(page).waitFor()
}
/** Aspetta che in alto ci sia questa parola (PA-103). */
const says = (page: Page, word: string): Promise<void> => tablet(page).getByRole('status').getByText(word, { exact: true }).waitFor()
const saveHere = (page: Page, number: SlotNumber): Locator => slot(page, number).getByRole('button', { name: 'Salva qui', exact: true })
/** Che ora era in ogni copia che c'è sul sito: «07:04». Un minuto della partita sono 1.000. */
const timesOf = async (page: Page): Promise<(string | null)[]> => (await slotsOf(page)).map((copy) => {
  if (!copy) return null
  const minute = Math.floor(copy.summary.now / 1_000) % 1_440, two = (n: number) => String(n).padStart(2, '0')
  return `${two(Math.floor(minute / 60))}:${two(minute % 60)}`
})

/** Il sito tiene in sospeso le copie di uno slot finché non si chiama ciò che restituisce. */
async function holdSaves(page: Page, number: SlotNumber): Promise<() => void> {
  let go: () => void = () => {}
  const held = new Promise<void>((done) => { go = done })
  await page.route(`**/api/saves/${number}`, async (route) => {
    if (route.request().method() === 'PUT') await held
    await route.continue()
  })
  return go
}

test('SC-151, PA-103, PA-90, PA-91: dall’ingranaggio si apre «Partita»: in alto la parola e l’ora dell’ultimo salvataggio, sotto i tre slot, in fondo «Esci»', async () => {
  await withNewGame(async (page) => {
    const { savedAt } = await createGame(page, 'Via Roma')
    await openPage(page)
    await says(page, 'Salvato')
    await tablet(page).getByText(`Ultimo salvataggio: ${realDate(savedAt)}`, { exact: true }).waitFor()
    assert.deepEqual(await read(page, 1), ['Slot 1', 'Via Roma', 'Giorno 1, lunedì 07:00', '1.500 €', realDate(savedAt), 'Salva qui', 'Carica'])
    assert.deepEqual([await read(page, 2), await read(page, 3)], [['Vuoto', 'Salva qui'], ['Vuoto', 'Salva qui']])
    const [low, exit] = await Promise.all([slot(page, 1), button(page, 'Esci')].map((one) => one.boundingBox()))
    assert.ok(low && exit && exit.y > low.y + low.height)
    // nello slot 1 c'è già la partita com'è adesso: non si perde niente, e non si chiede niente
    const sent = countRequests(page, 'PUT /api/saves/1')
    await saveHere(page, 1).click()
    await page.waitForTimeout(700)
    assert.deepEqual([await tablet(page).getByRole('group').count(), sent()], [0, 0])
  })
})

test('SC-152, SC-221, PA-92, PA-103: «Salva qui» fa scrivere un nome fino a 30 caratteri; la copia nasce subito, e si gioca mentre il sito la prende', async () => {
  await withNewGame(async (page) => {
    const { save } = await createGame(page, 'Via Roma'), arrive = await holdSaves(page, 2)
    await openPage(page)
    await saveHere(page, 2).click()
    const asks = question(page, 'Salva nello slot 2'), name = field(page, 'Nome')
    assert.deepEqual(await answers(asks), ['Salva', 'Annulla'])
    // si può già scrivere, e nella casella vuota si legge come si chiamerà senza un nome
    assert.deepEqual([await name.getAttribute('placeholder'), await name.evaluate((node) => node === document.activeElement)], ['Giorno 1, 07:00', true])
    await page.keyboard.type('Prima del nuovo piano, e di tutto il resto')
    assert.equal(await name.inputValue(), 'Prima del nuovo piano, e di tu')
    await name.fill('  Prima del nuovo\u200b piano ')
    await page.keyboard.press('Enter')
    await asks.waitFor({ state: 'detached' })
    await says(page, 'In attesa')
    assert.deepEqual((await read(page, 2)).toSpliced(6, 1), ['Slot 2', 'Prima del nuovo piano', 'Via Roma', 'Giorno 1, lunedì 07:00', '1.500 €', 'In attesa', 'Salva qui', 'Carica'])
    // intanto si gioca
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await play(page, /^Lunedì 07:0[1-9]$/)
    assert.equal((await slotsOf(page))[1], null)
    arrive()
    await openPage(page)
    await says(page, 'Salvato')
    const [first, second] = await slotsOf(page)
    assert.deepEqual([second?.name, second?.summary.now, first?.save], ['Prima del nuovo piano', 420_000, save])
    assert.equal((await read(page, 2))[5], realDate(second?.savedAt))
  })
})

test('PA-93, PA-91, PA-92, PA-90: su uno slot pieno prima si legge quale copia si perde e si conferma; senza un nome la copia si chiama con il suo momento, e gli altri slot non cambiano', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const old = await saveElsewhere(page, 2, { ...FRIDAY, name: 'Prima del nuovo piano' }), other = await saveElsewhere(page, 3, SATURDAY)
    await play(page, /^Lunedì 07:0[2-9]$/)
    const now = await stop(page)
    // aprendo la pagina si trova ciò che intanto ha salvato un altro computer
    await openPage(page)
    await saveHere(page, 2).click()
    const asks = question(page, 'Salva nello slot 2')
    await asks.getByText('Si perde “Prima del nuovo piano”, Via Roma, giorno 12, venerdì 07:30, 36.200 €.', { exact: true }).waitFor()
    // Esc chiude una cosa alla volta (SC-165): la domanda, e non il tablet
    await page.keyboard.press('Escape')
    await asks.waitFor({ state: 'detached' })
    assert.equal((await read(page, 2))[1], 'Prima del nuovo piano')

    const second = nextSave(page, 2)
    await saveHere(page, 2).click()
    await button(page, 'Salva').click()
    await second
    await slot(page, 2).getByRole('heading', { name: `Giorno 1, ${now}`, exact: true }).waitFor()
    const [, two, three] = await slotsOf(page)
    assert.deepEqual([two?.name, three?.save, await timesOf(page)], [null, other, ['07:00', now, '15:00']])
    assert.notEqual(two?.save, old)

    // anche lo slot 1 dice che cosa si perde; il nome lì è quello del negozio
    const first = nextSave(page)
    await saveHere(page, 1).click()
    await question(page, 'Salva nello slot 1').getByText('Si perde Via Roma, giorno 1, lunedì 07:00, 1.500 €.', { exact: true }).waitFor()
    assert.equal(await field(page, 'Nome').count(), 0)
    await page.keyboard.press('Enter')
    await first
    assert.deepEqual(await timesOf(page), [now, now, '15:00'])
  })
})

test('PA-98: eliminando lo slot 1 mentre si gioca resta vuoto, e «Esci» lo salva di nuovo anche se non è cambiato niente', async () => {
  await withNewGame(async (page) => {
    const { save } = await createGame(page, 'Via Roma')
    await openPage(page)
    await button(page, 'Elimina lo slot 1').click()
    await button(page, 'Elimina').click()
    await slot(page, 1).getByText('Vuoto', { exact: true }).waitFor()
    assert.deepEqual(await slotsOf(page), [null, null, null])
    const saved = nextSave(page)
    await button(page, 'Esci').click()
    await saved
    await inMenu(page).waitFor()
    const [first] = await slotsOf(page)
    assert.ok(first && first.save !== save)
  })
})

test('PA-96, PA-97, PA-109, SC-07: caricando lo slot 2 mentre si gioca si legge com’è la partita adesso, e la si può conservare così', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const kept = await saveElsewhere(page, 2, { ...FRIDAY, name: 'Prima del nuovo piano' })
    await play(page, /^Lunedì 07:0[2-9]$/)
    await openPage(page)
    await load(page, 2).click()
    const asks = question(page, 'Torni al giorno 12, venerdì 07:30.'), lost = async (): Promise<string> => plain(await asks.getByText(/^Si perde/).innerText())
    // mentre si legge il tempo corre, e le cifre si aggiornano
    const before = await lost()
    assert.match(before, /^Si perde Via Roma, giorno 1, lunedì 07:\d\d, 1\.500 €\.$/)
    for (let tries = 0; tries < 60 && await lost() === before; tries++) await page.waitForTimeout(50)
    assert.notEqual(await lost(), before)
    const now = await stop(page)
    assert.equal(await lost(), `Si perde Via Roma, giorno 1, lunedì ${now}, 1.500 €.`)
    assert.deepEqual(await answers(asks), ['Torna al giorno 12, 07:30', 'Conservala nello slot 3', 'Annulla'])

    const saved = page.waitForResponse('**/api/saves/copy').then(() => nextSave(page))
    await button(page, 'Conservala nello slot 3').click()
    await inShop(page)
    await saved
    assert.equal(await tablet(page).count(), 0)
    // la partita di prima è nello slot 3 com'era in quel momento; si gioca nello slot 1, e la copia dello slot 2 resta com'è
    assert.equal((await slotsOf(page))[1]?.save, kept)
    assert.deepEqual(await timesOf(page), ['07:00', '07:30', now])
  })
})

test('PA-97, PA-96: chi gioca può tornare all’ultima copia dello slot 1: finché decide nessun’altra ne prende il posto, e con «Annulla» continua da dov’era', async () => {
  await withNewGame(async (page) => {
    const { save } = await createGame(page, 'Via Roma'), sent = countRequests(page, 'PUT /api/saves/1')
    // non è cambiato niente: si riapre e basta
    await openPage(page)
    await load(page, 1).click()
    await tablet(page).waitFor({ state: 'detached' })
    await inShop(page)

    await play(page, /^Lunedì 07:0[2-9]$/)
    await openPage(page)
    await load(page, 1).click()
    const asks = question(page, 'Torni al giorno 1, lunedì 07:00.')
    assert.deepEqual(await answers(asks), ['Torna al giorno 1, 07:00', 'Annulla'])
    await show(page, false)
    await page.waitForTimeout(800)
    await show(page, true)
    assert.equal(sent(), 0)
    await page.keyboard.press('Escape')
    await asks.waitFor({ state: 'detached' })
    const now = await stop(page)
    assert.ok(now >= '07:02', `si continua dalle ${now}`)

    await load(page, 1).click()
    await asks.getByText(`Si perde Via Roma, giorno 1, lunedì ${now}, 1.500 €.`, { exact: true }).waitFor()
    await page.keyboard.press('Enter')
    await inShop(page)
    await page.getByText('In pausa', { exact: true }).waitFor()
    assert.deepEqual([(await slotsOf(page))[0]?.save, sent()], [save, 0])
    // e da qui le copie ripartono
    await play(page, /^Lunedì 07:0[1-9]$/)
    const saved = nextSave(page)
    await show(page, false)
    await saved
    await show(page, true)

    // chi ha detto «Annulla» continua, e le copie con lui
    await page.getByText(/^Lunedì 07:(0[3-9]|1\d)$/).first().waitFor()
    await openPage(page)
    await load(page, 1).click()
    const again = tablet(page).getByRole('group')
    await again.waitFor()
    await page.keyboard.press('Escape')
    await again.waitFor({ state: 'detached' })
    const kept = nextSave(page)
    await show(page, false)
    await kept
  })
})

test('PA-119, SC-191, PA-96: se la copia caricata mentre si gioca non si apre si legge perché, e la partita di prima non si perde', async () => {
  const file = (text: string) => new Uint8Array(gzipSync(text))
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    await saveElsewhere(page, 2, { ...FRIDAY, file: file('rotta') })
    await saveElsewhere(page, 3, { ...FRIDAY, file: file(JSON.stringify({ format: 99, build: 'domani', game: crypto.randomUUID(), state: {}, page: null })) })
    await play(page, /^Lunedì 07:0[2-9]$/)
    const now = await stop(page)
    await openPage(page)
    // è rovinata: chi salva se ne accorge subito, e si continua a giocare
    await load(page, 2).click()
    await button(page, 'Torna al giorno 12, 07:30').click()
    await slot(page, 2).getByText(CONVERT, { exact: true }).waitFor()
    assert.deepEqual([await tablet(page).getByRole('group').count(), await load(page, 2).count(), await saveHere(page, 2).count(), await hour(page)], [0, 0, 1, now])
    // questa se ne accorgono le regole, quando l'altra è già chiusa: è nello slot 1, com'era
    await load(page, 3).click()
    await button(page, 'Torna al giorno 12, 07:30').click()
    await page.getByRole('heading', { name: 'Carica partita', exact: true }).waitFor()
    await slot(page, 3).getByText(NEWER, { exact: true }).waitFor()
    assert.equal((await read(page, 1))[2], `Giorno 1, lunedì ${now}`)
    await load(page, 1).click()
    await page.getByText(`Lunedì ${now}`, { exact: true }).waitFor()
  }, '/dev/entry', /salvataggi|SyntaxError|JSON/)
})

test('PA-99, SC-12: «Esci» ferma il tempo, salva nello slot 1, aspetta che il sito confermi e torna al menu', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const arrive = await holdSaves(page, 1)
    await play(page, /^Lunedì 07:0[2-9]$/)
    await openPage(page)
    await button(page, 'Esci').click()
    await button(page, 'Salvo la partita…').waitFor()
    await tablet(page).getByRole('button', { name: 'Fai ripartire' }).waitFor()
    const now = await hour(page)
    for (const other of await tablet(page).getByRole('button', { name: /^(Salvo|Salva qui|Carica)/ }).all()) assert.equal(await other.getAttribute('aria-disabled'), 'true')
    assert.equal(await inMenu(page).count(), 0)
    arrive()
    await inMenu(page).waitFor()
    assert.deepEqual([await timesOf(page), await underContinue(page)], [[now, null, null], `Via Roma, giorno 1, lunedì ${now}`])
    // chi non ha cambiato niente esce subito
    const sent = countRequests(page, 'PUT /api/saves/1')
    await button(page, 'Continua').click()
    await page.getByText(`Lunedì ${now}`, { exact: true }).waitFor()
    await openPage(page)
    await button(page, 'Esci').click()
    await inMenu(page).waitFor()
    assert.equal(sent(), 0)
  })
})

test('PA-100: se il sito tace, dopo 10 secondi si sceglie fra «Riprova» ed «Esci lo stesso»; la copia resta in questo browser e parte la volta dopo', async () => {
  await withNewGame(async (page) => {
    await page.clock.install()
    await createGame(page, 'Via Roma')
    const arrive = await holdSaves(page, 1)
    await play(page, /^Lunedì 07:0[2-9]$/)
    const now = await stop(page)
    await openPage(page)
    await button(page, 'Esci').click()
    await button(page, 'Salvo la partita…').waitFor()
    await page.clock.runFor(9_000)
    assert.equal(await button(page, 'Esci lo stesso').count(), 0)
    await page.clock.runFor(1_500)
    await tablet(page).getByRole('alert').getByText(STAYS, { exact: true }).waitFor()
    await button(page, 'Riprova').click()
    await button(page, 'Salvo la partita…').waitFor()
    await page.clock.runFor(10_500)
    await button(page, 'Esci lo stesso').waitFor()
    // chi intanto ci ha ripensato e ha giocato ancora non perde nemmeno quello
    await play(page, new RegExp(`^Lunedì 07:0(?!${now.slice(-1)})\\d$`))
    const after = await stop(page)
    await button(page, 'Esci lo stesso').click()
    await inMenu(page).waitFor()
    assert.deepEqual([await timesOf(page), await underContinue(page)], [['07:00', null, null], `Via Roma, giorno 1, lunedì ${after}`])
    const saved = nextSave(page)
    arrive()
    await saved
    // la prima era già partita: poi arriva anche l'ultima
    for (let tries = 0; tries < 60 && (await timesOf(page))[0] !== after; tries++) await page.waitForTimeout(100)
    assert.deepEqual(await timesOf(page), [after, null, null])
  }, '/dev/entry', /non ha risposto in 10 secondi/)
})

test('PA-100: anche se il negozio non risponde più, dopo 10 secondi «Esci lo stesso» riporta al menu', async () => {
  await withNewGame(async (page) => {
    await page.clock.install()
    const { save } = await createGame(page, 'Via Roma')
    await play(page, /^Lunedì 07:0[1-9]$/)
    await openPage(page)
    // le regole non finiscono più: la copia non può nascere, e quella di prima è già sul sito
    await (await process(page, 'rules')).evaluate(() => { setTimeout(() => { for (;;); }) })
    await button(page, 'Esci').click()
    await button(page, 'Salvo la partita…').waitFor()
    await page.clock.runFor(10_500)
    await button(page, 'Esci lo stesso').click()
    await page.clock.runFor(3_500)
    await inMenu(page).waitFor()
    assert.equal((await slotsOf(page))[0]?.save, save)
  }, '/dev/entry', /non ha risposto in 10 secondi|la partita è stata chiusa/)
})

test('PA-99, PA-103: se un invio non riesce lo si sa subito, e tornata la rete «Riprova» esce', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    await play(page, /^Lunedì 07:0[2-9]$/)
    const now = await stop(page)
    await openPage(page)
    await page.route('**/api/saves/1', (route) => route.abort())
    await button(page, 'Esci').click()
    await tablet(page).getByRole('alert').getByText(STAYS, { exact: true }).waitFor()
    await says(page, 'Da sincronizzare')
    assert.equal((await read(page, 1))[4], 'Da sincronizzare')
    await page.unroute('**/api/saves/1')
    await button(page, 'Riprova').click()
    await inMenu(page).waitFor()
    assert.deepEqual(await timesOf(page), [now, null, null])
  }, '/dev/entry', NO_NETWORK)
})

test('PA-104: se il sito non può prendere la copia si legge di tenere aperta la pagina; lo slot conserva quella di prima, e quando torna lo spazio la copia arriva', async () => {
  await withNewGame(async (page) => {
    const { save } = await createGame(page, 'Via Roma')
    await play(page, /^Lunedì 07:0[2-9]$/)
    await openPage(page)
    await page.route('**/api/saves/1', (route) => route.fulfill({ status: 503, headers: { 'retry-after': '1' }, json: { error: { code: 'DISK_FULL' } } }))
    await saveHere(page, 1).click()
    await button(page, 'Salva').click()
    await tablet(page).getByRole('alert').getByText(FAILING, { exact: true }).waitFor()
    await says(page, 'Da sincronizzare')
    await page.unroute('**/api/saves/1')
    assert.equal((await slotsOf(page))[0]?.save, save)
    await says(page, 'Salvato')
    assert.equal(await tablet(page).getByText(FAILING).count(), 0)
    assert.notEqual((await slotsOf(page))[0]?.save, save)
  }, '/dev/entry', /503/)
})

test('PA-104, SC-129, SC-04: mentre si fa altro il guaio passa sotto la campana, e un clic apre «Partita»; se ricomincia si legge un’altra volta', async () => {
  const line = (page: Page) => page.getByRole('button', { name: 'La partita non si salva', exact: true })
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const fail = () => page.route('**/api/saves/1', (route) => route.fulfill({ status: 503, headers: { 'retry-after': '1' }, json: { error: { code: 'DISK_FULL' } } }))
    await fail()
    await play(page, /^Lunedì 07:0[2-9]$/)
    await button(page, 'Prodotti').click()
    await page.getByRole('dialog', { name: 'Prodotti', exact: true }).waitFor()
    await show(page, false)
    await show(page, true)
    await line(page).click()
    await tablet(page).getByRole('alert').getByText(FAILING, { exact: true }).waitFor()
    assert.equal(await line(page).count(), 0)
    // «‹» sta all'inizio della prima riga, e riporta dov'era
    const back = button(page, 'Indietro: Prodotti'), [arrow, word] = await Promise.all([back, tablet(page).getByRole('status').filter({ hasText: /./ })].map((one) => one.boundingBox()))
    assert.ok(arrow && word && arrow.x + arrow.width <= word.x && Math.abs(arrow.y + arrow.height / 2 - word.y - word.height / 2) < 4)
    await page.unroute('**/api/saves/1')
    await says(page, 'Salvato')
    await back.click()
    await page.getByRole('dialog', { name: 'Prodotti', exact: true }).waitFor()

    // in pausa l'ora è la stessa: è comunque un guaio nuovo
    await stop(page)
    await fail()
    await page.keyboard.press('Escape')
    await openPage(page)
    await saveHere(page, 1).click()
    await button(page, 'Salva').click()
    await tablet(page).getByRole('alert').getByText(FAILING, { exact: true }).waitFor()
    await line(page).waitFor()
  }, '/dev/entry', /503/)
})

test('PA-104, PA-100: se i salvataggi si fermano la partita va avanti; ogni volta che si prova a salvare si legge che non si riesce, e uscire resta possibile', async () => {
  await withNewGame(async (page) => {
    const { save } = await createGame(page, 'Via Roma')
    await play(page, /^Lunedì 07:0[1-9]$/)
    await (await process(page, 'saves')).evaluate(() => { setTimeout(() => { throw new Error('rotto apposta dalla prova') }) })
    await openPage(page)
    await tablet(page).getByRole('alert').getByText(FAILING, { exact: true }).waitFor()
    await saveHere(page, 2).click()
    await button(page, 'Salva').click()
    await question(page, 'Salva nello slot 2').getByRole('alert').getByText('Non riesco a conservare la partita. Riprova tra poco.', { exact: true }).waitFor()
    await page.keyboard.press('Escape')
    await button(page, 'Esci').click()
    await button(page, 'Esci lo stesso').click()
    await inMenu(page).waitFor()
    assert.deepEqual((await slotsOf(page)).map((copy) => copy?.save ?? null), [save, null, null])
  }, '/dev/entry', /rotto apposta dalla prova|i salvataggi si sono fermati/)
})
