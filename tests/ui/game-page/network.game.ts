// La rete che manca (SC-19, SC-26, SC-31): le copie rimaste in questo browser partono prima del menu, e quando sul sito c'è altro sceglie chi gioca.
// Nel browser, con il processo dei salvataggi vero e il sito vero. Frasi e numeri sono riscritti qui a mano dai capitoli 1 e 8.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page, Route } from 'playwright-core'
import type { SlotNumber } from '../../../src/shared/saves'
import { somebody } from '../../server/somebody'
import { button, inMenu, process, signUp, writeSignIn } from '../entry/entry-page'
import { inShop, withNewGame } from '../entry/new-game-page'
import { answers, createGame, eraseElsewhere, hour, nextSave, plain, play, question, realDate, saveElsewhere, shopsOf, show, slot, slotsOf, stop, underContinue } from './saves-page'

const STAYS = 'Il sito non risponde. La partita resta in questo browser e parte la prossima volta.'
/** Sotto «Continua», quando non c'è niente da riaprire. */
const NONE = 'Non hai ancora partite.'
/** Il giorno 34, sabato 15:00, con 30.120 €; e il giorno 12, venerdì 07:30, con 36.200 € (PA-97). */
const SATURDAY = { now: 48_420_000, balance: 3_012_000 }, FRIDAY = { now: 16_290_000, balance: 3_620_000 }
/** Ciò di cui la pagina si lamenta quando la rete manca, o quando sul sito c'è altro. */
const NO_NETWORK = /ERR_FAILED|Failed to fetch|il sito non|40[09]/
/** Una pagina del sito senza il gioco. Risponde 400, perché non dice chi è. */
const EMPTY = '/api/session'

const sends = /\/api\/saves\/\d$/
/** Le copie non arrivano più al sito; tutto il resto sì. Restituisce ciò che rimette tutto a posto. */
async function cut(page: Page): Promise<() => Promise<void>> {
  const stopIt = (route: Route): Promise<void> => (route.request().method() === 'PUT' ? route.abort() : route.fallback())
  await page.route(sends, stopIt)
  return () => page.unroute(sends, stopIt)
}
const missing = (page: Page, now: string): Locator => page.getByRole('main').getByText(`La partita del giorno 1, lunedì ${now}, non è ancora sul sito.`)
const notice = (page: Page, title: string): Locator => page.getByRole('alertdialog', { name: title, exact: true })
const differs = (page: Page): Locator => notice(page, 'Sul sito c’è una copia diversa.')
/** Tutto ciò che si legge su una delle due copie, riga per riga. */
const linesOf = async (asks: Locator, where: 'Sul sito' | 'In questo browser'): Promise<string[]> => plain(await asks.getByRole('region', { name: where, exact: true }).innerText()).split('\n').filter((line) => line.trim())
/** Il browser chiede se uscire davvero, e si dice di sì. */
const always = (page: Page): void => { page.on('dialog', (dialog) => { dialog.accept().catch(() => {}) }) }

/** Una partita andata avanti qui senza la rete, e chiusa così: la sua copia è solo in questo browser. Restituisce l'ora a cui è arrivata. */
async function playedOffline(page: Page): Promise<{ readonly now: string; readonly back: () => Promise<void> }> {
  always(page)
  await createGame(page, 'Via Roma')
  const back = await cut(page)
  await play(page, /^Lunedì 07:0[2-9]$/)
  return { now: await stop(page), back }
}

/** Cambiando scheda parte una copia da sola (PA-88): è lei che scopre che sul sito c'è altro. */
async function saveAlone(page: Page): Promise<void> {
  await show(page, false)
  await show(page, true)
}

test('SC-19, PA-120, PA-102: le copie rimaste partono da sole prima del menu, una alla volta, dalla più vecchia; si legge quale parte, e quante sono', async () => {
  await withNewGame(async (page) => {
    always(page)
    await createGame(page, 'Via Roma')
    const back = await cut(page), times: string[] = []
    for (const number of [3, 2] as const) {
      await play(page, new RegExp(`^Lunedì 07:0[${number === 3 ? '1-4' : '5-9'}]$`))
      times.push(await stop(page))
      await button(page, 'Impostazioni').click()
      await slot(page, number).getByRole('button', { name: 'Salva qui', exact: true }).click()
      await button(page, 'Salva').click()
      await slot(page, number).getByText('Da sincronizzare', { exact: true }).waitFor()
      await page.keyboard.press('Escape')
    }
    await play(page, /^Lunedì 07:1\d$/)
    times.push(await stop(page))
    // intanto una pagina senza il gioco: di qui non parte più niente
    await page.goto(EMPTY)
    await back()

    // il sito le tiene in sospeso finché non lo dice la prova
    const sent: string[] = []
    let go: () => void = () => {}
    await page.route(sends, async (route) => {
      if (route.request().method() !== 'PUT') return route.fallback()
      sent.push(route.request().url().slice(-1))
      await new Promise<void>((next) => { go = next })
      await route.continue()
    })
    await page.goto('/dev/entry')
    for (const [i, now] of times.entries()) {
      await missing(page, now).waitFor()
      await page.getByRole('main').getByText(`${i + 1} di 3`, { exact: true }).waitFor()
      assert.match(await missing(page, now).innerText(), /non è ancora sul sito\. La mando adesso\.$/)
      assert.deepEqual([sent, await inMenu(page).count()], [['3', '2', '1'].slice(0, i + 1), 0])
      go()
    }
    await inMenu(page).waitFor()
    assert.equal(await underContinue(page), `Via Roma, giorno 1, lunedì ${times[2]}`)
    assert.deepEqual(await shopsOf(page), ['Via Roma', 'Via Roma', 'Via Roma'])
  }, '/dev/entry', NO_NETWORK)
})

test('SC-19, PA-120: se una non riesce ci sono «Riprova» e «Vai al menu»: resta in questo browser, e «Continua» riapre lei', async () => {
  await withNewGame(async (page) => {
    const { now, back } = await playedOffline(page)
    await page.reload()
    await page.getByRole('alert').getByText(STAYS, { exact: true }).waitFor()
    assert.equal(await missing(page, now).innerText(), `La partita del giorno 1, lunedì ${now}, non è ancora sul sito.`)
    // era una sola: «1 di 1» non serve a niente
    assert.equal(await page.getByRole('main').getByText(/^\d di \d$/).count(), 0)
    await button(page, 'Riprova').click()
    await page.getByRole('alert').getByText(STAYS, { exact: true }).waitFor()
    await button(page, 'Vai al menu').click()
    await inMenu(page).waitFor()
    assert.equal(await underContinue(page), `Via Roma, giorno 1, lunedì ${now}`)
    await button(page, 'Continua').click()
    await page.getByText(`Lunedì ${now}`, { exact: true }).waitFor()

    // tornata la rete «Riprova» la manda, e si apre il menu
    await page.reload()
    await page.getByRole('alert').getByText(STAYS, { exact: true }).waitFor()
    await back()
    await button(page, 'Riprova').click()
    await inMenu(page).waitFor()
    assert.equal(Math.floor(((await slotsOf(page))[0]?.summary.now ?? 0) / 1_000) % 60, Number(now.slice(-2)))
  }, '/dev/entry', NO_NETWORK)
})

test('PA-106, PA-120: se la copia non parte perché si gioca su un altro computer si legge quello, e non che il sito non risponde', async () => {
  await withNewGame(async (page) => {
    const { back } = await playedOffline(page), refuse = (route: Route): Promise<void> => (route.request().method() === 'PUT'
      ? route.fulfill({ status: 409, json: { error: { code: 'PLAYING_ELSEWHERE', savedAt: null } } }) : route.fallback())
    await page.route(sends, refuse)
    await back()
    await page.reload()
    await page.getByRole('alert').getByText('Adesso stai giocando in un’altra finestra o su un altro computer. Esci da lì e riprova: intanto la copia resta in questo browser.', { exact: true }).waitFor()
    // di là si è usciti: «Riprova» la manda
    await page.unroute(sends, refuse)
    await button(page, 'Riprova').click()
    await inMenu(page).waitFor()
  }, '/dev/entry', NO_NETWORK)
})

test('PA-121: «Esci dall’account» con una copia ancora da mandare avverte prima; un altro account non la vede, e parte quando rientra lo stesso', async () => {
  await withNewGame(async (page, person) => {
    const { now, back } = await playedOffline(page)
    await page.reload()
    await button(page, 'Vai al menu').click()
    await button(page, 'Esci dall’account').click()
    const asks = question(page, `La partita del giorno 1, lunedì ${now}, non è ancora sul sito.`)
    await asks.getByText('La copia resta in questo browser e parte quando rientri.', { exact: true }).waitFor()
    assert.deepEqual(await answers(asks), ['Esci lo stesso', 'Annulla'])
    await button(page, 'Annulla').click()
    await button(page, 'Esci dall’account').click()
    await button(page, 'Esci lo stesso').click()

    await button(page, 'Crea un account').click()
    await back()
    await signUp(page, somebody())
    assert.deepEqual([await page.getByText(NONE, { exact: true }).count(), await shopsOf(page)], [1, [null, null, null]])
    // a lui non manca niente: esce senza domande
    await button(page, 'Esci dall’account').click()

    const arrived = page.waitForResponse((answer) => answer.request().method() === 'PUT' && answer.ok())
    await writeSignIn(page, person.username, person.password)
    await button(page, 'Accedi').click()
    await arrived
    await inMenu(page).waitFor()
    assert.equal(await underContinue(page), `Via Roma, giorno 1, lunedì ${now}`)
  }, '/dev/entry', NO_NETWORK)
})

test('PA-108, SC-26, SC-19: prima del menu, se sul sito c’è un’altra copia si vedono tutte e due e quale è più avanti; Esc e chiudere la pagina non scelgono', async () => {
  await withNewGame(async (page) => {
    const { now, back } = await playedOffline(page), theirs = await saveElsewhere(page, 1, SATURDAY)
    await back()
    for (const again of [false, true]) {
      await page.reload()
      await differs(page).waitFor()
      const [there] = await slotsOf(page), [onSite, here] = [await linesOf(differs(page), 'Sul sito'), await linesOf(differs(page), 'In questo browser')]
      assert.deepEqual(onSite, ['Sul sito', 'Più avanti', 'Via Roma', 'Giorno 34, sabato 15:00', '30.120 €', realDate(there?.savedAt)])
      assert.deepEqual([here.slice(0, 4), here.slice(5)], [['In questo browser', 'Via Roma', `Giorno 1, lunedì ${now}`, '1.500 €'], ['Se la conservi va nello slot 2, se no si perde.']])
      assert.match(here[4], /^\d+ [a-z]+ \d{4}, \d\d:\d\d$/)
      assert.deepEqual(await answers(differs(page)), ['Usa quella del sito', 'Conserva questa copia'])
      await page.keyboard.press('Escape')
      await page.waitForTimeout(400)
      assert.deepEqual([await differs(page).count(), there?.save, (await slotsOf(page)).slice(1)], [1, theirs, [null, null]], again ? 'dopo aver ricaricato' : '')
    }

    // Invio la conserva, e quella del sito resta dov'è
    await page.keyboard.press('Enter')
    await inMenu(page).waitFor()
    const [first, second, third] = await slotsOf(page)
    assert.deepEqual([first?.save, second?.summary.shop, second?.summary.balance, third], [theirs, 'Via Roma', 150_000, null])
    assert.equal(Math.floor((second?.summary.now ?? 0) / 1_000) % 60, Number(now.slice(-2)))
  }, '/dev/entry', NO_NETWORK)
})

test('PA-109, PA-108: con gli slot 2 e 3 pieni si sceglie dove, e si legge quale copia si perde; «Annulla» torna alle due copie', async () => {
  await withNewGame(async (page) => {
    const { back } = await playedOffline(page)
    const second = await saveElsewhere(page, 2, { ...FRIDAY, name: 'Prima del nuovo piano' })
    await saveElsewhere(page, 3, { shop: 'Via Milano', now: 39_960_000, balance: 1_250_050, name: 'Da provare' })
    const theirs = await saveElsewhere(page, 1, SATURDAY)
    await back()
    await page.reload()
    await differs(page).getByText('Se non la conservi si perde.', { exact: true }).waitFor()
    // Invio da solo non fa perdere niente: chiede dove, e lì un altro Invio non sceglie
    await page.keyboard.press('Enter')
    const where = notice(page, 'Dove la conservi?')
    await where.waitFor()
    assert.deepEqual(await answers(where), [
      'Conservala nello slot 2\nSi perde “Prima del nuovo piano”, Via Roma, giorno 12, venerdì 07:30, 36.200 €.',
      'Conservala nello slot 3\nSi perde “Da provare”, Via Milano, giorno 28, domenica 18:00, 12.500,50 €.',
      'Annulla',
    ])
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)
    assert.deepEqual([await where.count(), (await slotsOf(page)).map((copy) => copy?.summary.balance)], [1, [3_012_000, 3_620_000, 1_250_050]])
    await button(page, 'Annulla').click()
    await button(page, 'Conserva questa copia').click()
    await button(page, /^Conservala nello slot 3/).click()
    await inMenu(page).waitFor()
    assert.deepEqual((await slotsOf(page)).map((copy) => copy?.summary.balance), [3_012_000, 3_620_000, 150_000])
    assert.deepEqual((await slotsOf(page)).slice(0, 2).map((copy) => copy?.save), [theirs, second])
  }, '/dev/entry', NO_NETWORK)
})

test('PA-108: «Usa quella del sito» toglie solo quella di questo browser', async () => {
  await withNewGame(async (page) => {
    const { back } = await playedOffline(page), theirs = await saveElsewhere(page, 1, SATURDAY)
    await back()
    await page.reload()
    await differs(page).waitFor()
    await button(page, 'Usa quella del sito').click()
    await inMenu(page).waitFor()
    assert.equal(await underContinue(page), 'Via Roma, giorno 34, sabato 15:00')
    assert.deepEqual((await slotsOf(page)).map((copy) => copy?.save ?? null), [theirs, null, null])
    // non torna
    await page.reload()
    await inMenu(page).waitFor()
    assert.equal(await differs(page).count(), 0)
  }, '/dev/entry', NO_NETWORK)
})

/** Il sito risponde che quello slot è stato eliminato da un altro computer (PA-121). Non c'è ancora il pulsante per farlo davvero. */
async function erasedElsewhere(page: Page, number: SlotNumber): Promise<() => Promise<void>> {
  const refuse = (route: Route): Promise<void> => (route.request().method() === 'PUT' ? route.fulfill({ status: 409, json: { error: { code: 'NEWER_COPY', slot: number, now: null, knew: true } } }) : route.fallback())
  await page.route(`**/api/saves/${number}`, refuse)
  return () => page.unroute(`**/api/saves/${number}`, refuse)
}
const erased = (page: Page): Locator => notice(page, 'Lo slot 1 è stato eliminato, ma in questo browser ce n’è ancora una copia.')

test('PA-121, SC-26: se lo slot è stato eliminato da un altro computer si chiede: «Rimettila lì» la rimanda, «Lasciala perdere» la toglie', async () => {
  for (const putBack of [true, false]) {
    await withNewGame(async (page) => {
      always(page)
      // al sito questa partita non è mai arrivata: lo slot è vuoto davvero
      const back = await cut(page)
      await page.getByLabel('Nome del negozio', { exact: true }).fill('Via Roma')
      await button(page, 'Crea partita').click()
      await inShop(page)
      await back()
      const answersAgain = await erasedElsewhere(page, 1)
      await page.reload()
      await erased(page).waitFor()
      const lines = await linesOf(erased(page), 'In questo browser')
      assert.deepEqual(lines.slice(0, 4), ['In questo browser', 'Via Roma', 'Giorno 1, lunedì 07:00', '1.500 €'])
      assert.deepEqual(await answers(erased(page)), ['Lasciala perdere', 'Rimettila lì'])
      await page.keyboard.press('Escape')
      assert.equal(await erased(page).count(), 1)
      await answersAgain()
      await button(page, putBack ? 'Rimettila lì' : 'Lasciala perdere').click()
      await inMenu(page).waitFor()
      assert.deepEqual([await shopsOf(page), await page.getByText(NONE, { exact: true }).count()], putBack ? [['Via Roma', null, null], 0] : [[null, null, null], 1])
    }, '/dev/entry', NO_NETWORK)
  }
})

test('PA-108, SC-26: mentre si gioca la partita si ferma, e la copia da conservare è la partita com’è adesso; poi si riapre quella del sito', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const theirs = await saveElsewhere(page, 1, { ...SATURDAY, shop: 'Via Milano' })
    await play(page, /^Lunedì 07:0[1-9]$/)
    await saveAlone(page)
    await differs(page).waitFor()
    const [now, lines] = [await hour(page), await linesOf(differs(page), 'In questo browser')]
    assert.equal(lines[2], `Giorno 1, lunedì ${now}`)
    await page.waitForTimeout(1_500)
    assert.equal(await hour(page), now, 'la partita è ferma')
    await page.keyboard.press('Escape')
    assert.equal(await differs(page).count(), 1)

    await button(page, 'Conserva questa copia').click()
    // è quella del sito: il file è lo stesso, ma la partita si è riaperta da capo
    await page.getByText('Lunedì 07:00', { exact: true }).first().waitFor()
    assert.equal(await differs(page).count(), 0)
    for (let tries = 0; tries < 60 && !(await slotsOf(page))[1]; tries++) await page.waitForTimeout(100)
    const [first, second] = await slotsOf(page)
    assert.deepEqual([first?.save, Math.floor((second?.summary.now ?? 0) / 1_000) % 60], [theirs, Number(now.slice(-2))])
  }, '/dev/entry', NO_NETWORK)
})

test('PA-108, SC-12: scelta quella del sito mentre si gioca, se il sito tace si può riprovare o tornare al menu', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const theirs = await saveElsewhere(page, 1, SATURDAY)
    await play(page, /^Lunedì 07:0[1-9]$/)
    await saveAlone(page)
    await differs(page).waitFor()
    await page.route('**/api/saves/1', (route) => route.abort())
    await button(page, 'Usa quella del sito').click()
    const reopens = notice(page, 'Si riparte dalla copia del sito.')
    await reopens.getByRole('alert').waitFor()
    assert.deepEqual(await answers(reopens), ['Torna al menu', 'Riprova'])
    await page.unroute('**/api/saves/1')
    await button(page, 'Riprova').click()
    await page.getByText('Lunedì 07:00', { exact: true }).first().waitFor()
    assert.deepEqual((await slotsOf(page)).map((copy) => copy?.save ?? null), [theirs, null, null])
  }, '/dev/entry', NO_NETWORK)
})

test('PA-121: mentre si gioca, «Rimettila lì» fa andare avanti la partita, e «Lasciala perdere» torna al menu', async () => {
  for (const putBack of [true, false]) {
    await withNewGame(async (page) => {
      await createGame(page, 'Via Roma')
      await eraseElsewhere(page, 1)
      await play(page, /^Lunedì 07:0[1-9]$/)
      await saveAlone(page)
      await erased(page).waitFor()
      const now = await hour(page)
      if (!putBack) {
        await button(page, 'Lasciala perdere').click()
        return inMenu(page).waitFor()
      }
      const saved = nextSave(page)
      await button(page, 'Rimettila lì').click()
      await saved
      await erased(page).waitFor({ state: 'detached' })
      assert.equal(await hour(page), now)
    }, '/dev/entry', NO_NETWORK)
  }
})

test('PA-102, PA-121: una copia scritta dalla versione di prima, quando il browser non segnava ancora gli accessi, si ritrova e parte', async () => {
  await withNewGame(async (page) => {
    const { now, back } = await playedOffline(page)
    // una pagina senza il gioco: appena quella di prima ha finito di chiudersi, la memoria del browser non la tiene aperta nessuno
    await page.goto(EMPTY)
    const rows = await page.evaluate(`(async () => {
      const done = (asked) => new Promise((yes, no) => { asked.onsuccess = () => yes(asked.result); asked.onerror = () => no(asked.error) })
      const newest = await done(indexedDB.open('retail-empire')), kept = {}
      for (const name of ['copies', 'files']) kept[name] = await done(newest.transaction(name).objectStore(name).getAll())
      newest.close()
      await done(indexedDB.deleteDatabase('retail-empire'))
      const asking = indexedDB.open('retail-empire', 1)
      asking.onupgradeneeded = () => {
        asking.result.createObjectStore('copies', { keyPath: 'save' }).createIndex('player', 'player')
        asking.result.createObjectStore('files', { keyPath: 'save' })
        asking.result.createObjectStore('last', { keyPath: 'window' })
      }
      const first = await done(asking)
      for (const name of ['copies', 'files']) for (const one of kept[name]) await done(first.transaction(name, 'readwrite').objectStore(name).put(one))
      first.close()
      return kept.copies.length
    })()`)
    assert.equal(rows, 1)
    await back()
    await page.goto('/dev/entry')
    await inMenu(page).waitFor()
    assert.equal(await underContinue(page), `Via Roma, giorno 1, lunedì ${now}`)
    assert.equal(Math.floor(((await slotsOf(page))[0]?.summary.now ?? 0) / 1_000) % 60, Number(now.slice(-2)))
  }, '/dev/entry', NO_NETWORK)
})

test('SC-31, PA-102, PA-103: finché una copia è da sincronizzare, accanto all’ingranaggio c’è una nuvola sbarrata; sopra si legge l’ora dell’ultimo salvataggio confermato', async () => {
  await withNewGame(async (page) => {
    const { savedAt } = await createGame(page, 'Via Roma'), cloud = page.getByRole('img', { name: 'Da sincronizzare', exact: true })
    assert.equal(await cloud.count(), 0)
    await page.context().setOffline(true)
    await play(page, /^Lunedì 07:0[1-9]$/)
    await saveAlone(page)
    await cloud.waitFor()
    assert.equal(await cloud.getAttribute('title'), `Da sincronizzare\nUltimo salvataggio: ${realDate(savedAt)}`)
    // subito a sinistra dell'ingranaggio, alla stessa altezza
    const [mine, gear] = await Promise.all([cloud.boundingBox(), button(page, 'Impostazioni').boundingBox()])
    assert.ok(mine && gear && gear.x - (mine.x + mine.width) >= 0 && gear.x - (mine.x + mine.width) <= 12 && Math.abs(gear.y - mine.y) < 1)
    // la partita va avanti
    const now = await hour(page)
    await page.getByText(new RegExp(`^Lunedì 07:0(?!${now.slice(-1)})\\d$`)).first().waitFor()
    // tornata la rete parte da sola, e la nuvola se ne va
    await page.context().setOffline(false)
    // il Chromium delle prove ai processi non lo dice
    await (await process(page, 'saves')).evaluate('self.dispatchEvent(new Event("online"))')
    await cloud.waitFor({ state: 'detached' })
  }, '/dev/entry', /ERR_INTERNET_DISCONNECTED|Failed to fetch|il sito non/)
})
