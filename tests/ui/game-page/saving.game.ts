// Le partite si salvano da sole, e si ritrovano: nel browser, con il processo dei salvataggi vero e il sito vero. Frasi e numeri sono riscritti
// qui a mano dai capitoli 1 e 8.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { button, problem, process } from '../entry/entry-page'
import { create, inShop, nameField, withNewGame } from '../entry/new-game-page'
import { answers, backToMenu, createGame, hour, nextSave, play, question, saveElsewhere, shopsOf, show, slotsOf, underContinue } from './saves-page'

const NO_ANSWER = 'Non riesco a collegarmi. Riprova tra poco.', NOT_KEPT = 'Non riesco a conservare la partita. Riprova tra poco.'

test('PA-30, PA-15: chi ricarica la pagina ritrova il suo negozio con «Continua», in pausa', async () => {
  await withNewGame(async (page) => {
    const asked = Date.now(), { summary, name, savedAt } = await createGame(page, 'Via Roma')
    assert.deepEqual([summary.shop, summary.symbol, summary.main, summary.second, summary.now, summary.balance, name], ['Via Roma', 2, 24, 25, 420_000, 150_000, null])
    assert.ok(Math.abs(Date.parse(savedAt) - asked) < 60_000)

    await backToMenu(page)
    assert.equal(await underContinue(page), 'Via Roma, giorno 1, lunedì 07:00')
    await button(page, 'Continua').click()
    await inShop(page)
    for (const text of ['Chiuso', 'In pausa', '1.500,00 €']) await page.getByText(text, { exact: true }).waitFor()
  })
})

test('PA-14, SC-21, PA-15: il nome utente e le voci del menu, cinque quando c’è una partita; senza partite «Continua» è spento e dice perché; «Nuova partita» è il pulsante in evidenza', async () => {
  await withNewGame(async (page, { username }) => {
    // in evidenza è quello blu, con la scritta bianca (STILE-E): ce n'è uno solo
    const isMain = (name: string) => button(page, name).evaluate((node) => /rgb\((\d+), (\d+), (\d+)\)/.exec(getComputedStyle(node).backgroundImage)?.slice(1).map(Number)).then((color) => !!color && color[2] > 200 && color[0] < 100)
    await button(page, 'Menu').click()
    await page.getByText('Non hai ancora partite.', { exact: true }).waitFor()
    await page.getByText(username).waitFor()
    assert.equal(await button(page, 'Continua').getAttribute('aria-disabled'), 'true')
    assert.deepEqual([await isMain('Continua'), await isMain('Nuova partita')], [false, true])
    await button(page, 'Nuova partita').click()
    await createGame(page, 'Via Roma')
    await backToMenu(page)
    await page.mouse.move(0, 0)
    assert.deepEqual([await isMain('Continua'), await isMain('Nuova partita')], [true, false])
    await Promise.all(['Continua', 'Nuova partita', 'Carica partita', 'Impostazioni', 'Esci dall’account'].map((name) => button(page, name).waitFor()))
  })
})

test('PA-88: quando la pagina si nasconde ciò che è cambiato si salva, e riaprendo si riparte da lì', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    await play(page, /^Lunedì 07:0[3-9]$/)
    const saved = nextSave(page)
    await show(page, false)
    await saved
    // a pagina nascosta il tempo si ferma (PA-46): l'ora che si legge è quella salvata
    const left = await hour(page)
    await backToMenu(page)
    assert.equal(await underContinue(page), `Via Roma, giorno 1, lunedì ${left}`)
    await button(page, 'Continua').click()
    await page.getByText(`Lunedì ${left}`, { exact: true }).waitFor()
    await page.getByText('In pausa', { exact: true }).waitFor()
  })
})

test('PA-83: appena finito un salto la partita si salva nello slot 1, senza aspettare i due minuti', async () => {
  await withNewGame(async (page) => {
    // un negozio appena nato è chiuso, ed è lunedì alle 07:00
    await createGame(page, 'Via Roma')
    await page.locator('header').first().getByRole('button', { name: 'Chiuso', exact: true }).click()
    const saved = nextSave(page)
    await button(page, 'Salta alle 08:00').click()
    await page.getByRole('region', { name: 'Lunedì 08:00', exact: true }).waitFor()
    await saved
    assert.equal((await slotsOf(page))[0]?.summary.now, 480_000)
  })
})

test('PA-88: giocando, dopo due minuti veri la partita si salva da sola', async () => {
  await withNewGame(async (page) => {
    await page.clock.install()
    await createGame(page, 'Via Roma')
    await play(page, /^Lunedì 07:0[1-9]$/)
    let sent = 0
    page.on('request', (request) => { if (request.method() === 'PUT') sent++ })
    await page.clock.runFor(118_000)
    assert.equal(sent, 0)
    const saved = nextSave(page)
    await page.clock.runFor(4_000)
    await saved
    const [first] = await slotsOf(page)
    assert.ok(first && first.summary.now > 420_000, 'nella copia il tempo non è andato avanti')
  })
})

test('SC-23, PA-29, PA-109: con una partita nello slot 1 «Nuova partita» prima chiede; conservandola non si perde niente', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    await backToMenu(page)
    const asks = question(page, 'Nello slot 1 c’è già una partita.')

    // un doppio clic non risponde alla domanda che compare sotto il puntatore
    await button(page, 'Nuova partita').dblclick()
    await asks.getByText('Via Roma, giorno 1, lunedì 07:00, 1.500 €', { exact: true }).waitFor()
    assert.deepEqual(await answers(asks), ['Conservala nello slot 2', 'Conservala nello slot 3', 'Sostituiscila', 'Annulla'])
    await button(page, 'Annulla').click()
    await button(page, 'Continua').waitFor()
    await button(page, 'Nuova partita').click()
    await page.keyboard.press('Escape')
    await button(page, 'Continua').waitFor()
    assert.deepEqual(await shopsOf(page), ['Via Roma', null, null])

    // Invio la conserva nel primo slot libero. Finché non si preme «Crea partita» non cambia niente
    await button(page, 'Nuova partita').click()
    await page.keyboard.press('Enter')
    await nameField(page).fill('Via Milano')
    assert.deepEqual(await shopsOf(page), ['Via Roma', null, null])
    await createGame(page, 'Via Milano')
    assert.deepEqual(await shopsOf(page), ['Via Milano', 'Via Roma', null])

    // lo slot 2 adesso è pieno: accanto si legge che cosa si perde, e Invio va al 3
    const lost = (shop: string) => `Si perde ${shop}, giorno 1, lunedì 07:00, 1.500 €.`
    await backToMenu(page)
    assert.equal(await underContinue(page), 'Via Milano, giorno 1, lunedì 07:00')
    await button(page, 'Nuova partita').click()
    assert.deepEqual(await answers(asks), [`Conservala nello slot 2\n${lost('Via Roma')}`, 'Conservala nello slot 3', 'Sostituiscila', 'Annulla'])
    await page.keyboard.press('Enter')
    await createGame(page, 'Via Torino')
    assert.deepEqual(await shopsOf(page), ['Via Torino', 'Via Roma', 'Via Milano'])

    // sono pieni tutti e due: Invio non sceglie quale partita si perde
    await backToMenu(page)
    await button(page, 'Nuova partita').click()
    assert.deepEqual(await answers(asks), [`Conservala nello slot 2\n${lost('Via Roma')}`, `Conservala nello slot 3\n${lost('Via Milano')}`, 'Sostituiscila', 'Annulla'])
    await page.keyboard.press('Enter')
    await asks.waitFor()
    await button(page, /^Conservala nello slot 2/).click()
    await createGame(page, 'Via Napoli')
    assert.deepEqual(await shopsOf(page), ['Via Napoli', 'Via Torino', 'Via Milano'])

    // «Sostituiscila» non conserva niente
    await backToMenu(page)
    await button(page, 'Nuova partita').click()
    await button(page, 'Sostituiscila').click()
    await createGame(page, 'Via Bari')
    assert.deepEqual(await shopsOf(page), ['Via Bari', 'Via Torino', 'Via Milano'])
  })
})

test('SC-23: se intanto un altro computer ha salvato, «Crea partita» non copre niente: la domanda si rifà, e ciò che era scritto resta', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    await backToMenu(page)
    await button(page, 'Nuova partita').click()
    await button(page, 'Sostituiscila').click()
    await nameField(page).fill('Via Milano')
    await saveElsewhere(page, 1, { now: 48_420_000, balance: 3_012_000 })
    await create(page).click()
    await question(page, 'Nello slot 1 c’è già una partita.').getByText('Via Roma, giorno 34, sabato 15:00, 30.120 €', { exact: true }).waitFor()
    await button(page, 'Conservala nello slot 2').click()
    assert.equal(await nameField(page).inputValue(), 'Via Milano')
    await createGame(page, 'Via Milano')
    assert.deepEqual((await slotsOf(page)).map((copy) => copy && [copy.summary.shop, copy.summary.balance]), [['Via Milano', 150_000], ['Via Roma', 3_012_000], null])
  }, '/dev/entry', /409/)
})

test('PA-118, SC-12: se il sito non risponde «Crea partita» non cambia niente e lo dice; ciò che era scritto resta, e poi si può riprovare', async () => {
  await withNewGame(async (page) => {
    // slot 1 vuoto: non c'è niente da conservare
    await nameField(page).fill('Via Roma')
    await page.context().setOffline(true)
    await create(page).click()
    await problem(page).getByText(NO_ANSWER, { exact: true }).waitFor()
    assert.equal(await nameField(page).inputValue(), 'Via Roma')
    await page.context().setOffline(false)
    await createGame(page, 'Via Roma')

    await backToMenu(page)
    await button(page, 'Nuova partita').click()
    await button(page, 'Conservala nello slot 3').click()
    await nameField(page).fill('Via Milano')
    await page.route('**/api/saves/copy', (route) => route.fulfill({ status: 503, json: { error: { code: 'DISK_FULL' } } }))
    await create(page).click()
    await problem(page).getByText(NOT_KEPT, { exact: true }).waitFor()
    assert.deepEqual(await shopsOf(page), ['Via Roma', null, null])
    await page.unroute('**/api/saves/copy')
    await createGame(page, 'Via Milano')
    assert.deepEqual(await shopsOf(page), ['Via Milano', null, 'Via Roma'])
    assert.equal(await problem(page).count(), 0)
  }, '/dev/entry', /ERR_INTERNET_DISCONNECTED|Failed to fetch|il sito non dice|503/)
})

test('PA-15: se il sito non dice che partite ci sono il menu lo dice, con «Riprova»', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    await page.route('**/api/saves', (route) => route.abort())
    await page.reload()
    await problem(page).getByText(NO_ANSWER, { exact: true }).waitFor()
    assert.equal(await button(page, 'Continua').count(), 0)
    await button(page, 'Riprova').click()
    await problem(page).getByText(NO_ANSWER, { exact: true }).waitFor()
    await page.unroute('**/api/saves')
    await button(page, 'Riprova').click()
    await button(page, 'Continua').click()
    await inShop(page)
  }, '/dev/entry', /ERR_FAILED|Failed to fetch|il sito non risponde/)
})

test('PA-97: se la più recente è nello slot 3, «Continua» dice a quando si torna e che cosa si perde; intanto si può conservare', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    await saveElsewhere(page, 3, { shop: 'Via Milano', now: 16_290_000, balance: 3_620_000 })
    await saveElsewhere(page, 1, { now: 48_420_000, balance: 3_012_000 })
    const kept = await saveElsewhere(page, 3, { shop: 'Via Milano', now: 16_290_000, balance: 3_620_000 })
    await backToMenu(page)
    assert.equal(await underContinue(page), 'Via Milano, giorno 12, venerdì 07:30')
    await button(page, 'Continua').click()
    const asks = question(page, 'Torni al giorno 12, venerdì 07:30.')
    await asks.getByText('Si perde Via Roma, giorno 34, sabato 15:00, 30.120 €.', { exact: true }).waitFor()
    assert.deepEqual(await answers(asks), ['Torna al giorno 12, 07:30', 'Conservala nello slot 2', 'Annulla'])
    await button(page, 'Annulla').click()
    await button(page, 'Continua').click()

    // la copia appena aperta si salva anche nello slot 1 (PA-96), e quella dello slot 3 resta com'è
    const saved = nextSave(page)
    await button(page, 'Conservala nello slot 2').click()
    await inShop(page)
    await saved
    const [first, second, third] = await slotsOf(page)
    assert.deepEqual([second?.summary.shop, second?.summary.balance, third?.save], ['Via Roma', 3_012_000, kept])
    assert.ok(first && first.save !== kept && Date.parse(first.savedAt) > Date.parse(second?.savedAt ?? ''))
  })
})

test('PA-119, SC-191: se la copia non si apre «Continua» si spegne e dice perché, e lo slot resta com’è', async () => {
  const file = (text: string) => new Uint8Array(gzipSync(text))
  for (const [saved, why] of [
    [file('rotta'), 'La versione nuova non apre questa partita. È al sicuro: riprova più avanti.'],
    [file(JSON.stringify({ format: 99, build: 'domani', game: crypto.randomUUID(), state: {}, page: null })), 'Questa partita è stata salvata con una versione più nuova. Ricarica la pagina.'],
  ] as const) {
    await withNewGame(async (page) => {
      await createGame(page, 'Via Roma')
      const save = await saveElsewhere(page, 1, { file: saved })
      await backToMenu(page)
      await button(page, 'Continua').click()
      await page.getByText(why, { exact: true }).waitFor()
      assert.equal(await button(page, 'Continua').getAttribute('aria-disabled'), 'true')
      assert.equal((await slotsOf(page))[0]?.save, save)
      // e si può ancora cominciarne un'altra, conservando questa
      await button(page, 'Nuova partita').click()
      await button(page, 'Conservala nello slot 2').click()
      await createGame(page, 'Via Milano')
    }, '/dev/entry', /salvataggi|SyntaxError|JSON/)
  }
})

test('se la copia che si vuole riaprire non c’è più lo si dice, e «Continua» apre quella che c’è adesso', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    await backToMenu(page)
    await saveElsewhere(page, 1, { now: 48_420_000 })
    await button(page, 'Continua').click()
    await problem(page).getByText('Questa copia non c’è più.', { exact: true }).waitFor()
    assert.equal(await underContinue(page), 'Via Roma, giorno 34, sabato 15:00')
    await button(page, 'Continua').click()
    await inShop(page)
  })
})

test('se il negozio si ferma mentre si gioca, «Riprova» riparte dall’ultima copia e non da capo', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    await play(page, /^Lunedì 07:0[3-9]$/)
    const saved = nextSave(page)
    await show(page, false)
    await saved
    await show(page, true)
    const left = await hour(page)
    await (await process(page, 'rules')).evaluate(() => { setTimeout(() => { throw new Error('rotto apposta dalla prova') }) })
    const notice = page.getByRole('alertdialog', { name: 'Il negozio si è fermato.' })
    await notice.getByRole('button', { name: 'Riprova' }).click()
    await notice.waitFor({ state: 'detached' })
    await page.getByText(`Lunedì ${left}`, { exact: true }).waitFor()
    // da qui le copie partono di nuovo
    await play(page, /^Lunedì 07:(0[6-9]|1\d)$/)
    const again = nextSave(page)
    await show(page, false)
    await again
  }, '/dev/entry', /rotto apposta dalla prova/)
})
