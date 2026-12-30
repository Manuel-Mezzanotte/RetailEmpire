// Registrazione, accesso e uscita nella pagina del gioco, con il mouse e con la tastiera. Le frasi sono riscritte qui a mano dai capitoli 1 e 8.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { somebody } from '../../server/somebody'
import { withPage } from '../../setup/browser'
import { button, countRequests, field, holds, inMenu, messageOf, problem, signUp, writeSignIn, writeSignUp } from './entry-page'

const CHECK_TWICE = 'Controlla bene email e password: per ora non si possono cambiare né recuperare.'
const NO_ANSWER = 'Non riesco a collegarmi. Riprova tra poco.'
const WRONG = 'Nome utente, email o password non corretti.'
const NAME_TAKEN = 'Questo nome utente è già preso. Scegline un altro.'
const EMAIL_TAKEN = 'Con questa email c’è già un account. Accedi, oppure usane un’altra.'
const SIGN_UP = ['Email', 'Nome utente', 'Password', 'Conferma della password'] as const
const SIGN_IN = ['Nome utente o email', 'Password'] as const

const where = async (thing: Locator) => await thing.boundingBox() ?? assert.fail('non si vede')
const bottom = async (thing: Locator): Promise<number> => { const { y, height } = await where(thing); return y + height }
/** Dov'è la tastiera: l'etichetta della casella. */
const chosen = (page: Page): Promise<string | null | undefined> => page.evaluate(() => (document.activeElement as HTMLInputElement | null)?.labels?.[0]?.textContent)
/** Passa all'accesso, da dove ci si trova. */
const toSignIn = (page: Page): Promise<void> => button(page, 'Ho già un account').click()
/** Una pagina nuova di un altro browser, in cui il sito non arriva mai a rispondere: la richiesta cade subito. */
const cut = (page: Page): Promise<unknown> => page.route('**/api/**', (route) => route.abort())

test('PA-05, SC-17: le quattro voci in ordine, l’occhio accanto alla password, e l’email che si rilegge per intero sopra «Registrati»', async () => {
  await withPage('/', async (page) => {
    await button(page, 'Registrati').waitFor()
    assert.deepEqual(await page.locator('label').allInnerTexts(), [...SIGN_UP])
    assert.equal(await chosen(page), 'Email')

    // l'occhio: la password si vede, e poi non si vede più
    const password = field(page, 'Password'), type = () => password.getAttribute('type')
    assert.equal(await type(), 'password')
    await button(page, 'Mostra la password').first().click()
    assert.equal(await type(), 'text')
    await button(page, 'Nascondi la password').click()
    assert.equal(await type(), 'password')

    const usual = 'marta.rossi@example.com', last = await bottom(field(page, 'Conferma della password')), above = await where(button(page, 'Registrati'))
    await field(page, 'Email').fill(` ${usual} `)
    const read = page.getByText(usual, { exact: true }), warning = page.getByText(CHECK_TWICE)
    assert.ok((await where(read)).y > last && await bottom(read) <= (await where(warning)).y + 1 && await bottom(warning) < above.y, 'l’email e l’avviso non sono sopra il pulsante')
    // un'email lunghissima va a capo: si legge tutta
    const long = `una.persona.con.un.nome.lungo.${'x'.repeat(60)}@un-dominio-di-prova-altrettanto-lungo.example`
    await field(page, 'Email').fill(`  ${long} `)
    assert.ok(await page.getByText(long, { exact: true }).evaluate((node) => node.scrollWidth <= node.clientWidth), 'l’email è tagliata')
    assert.ok((await where(button(page, 'Ho già un account'))).y > above.y + above.height)
  })
})

test('PA-06, SC-211: ogni messaggio sta sotto la sua voce, e ciò che si è scritto resta', async () => {
  const taken = somebody()
  await withPage('/', async (other) => signUp(other, taken))
  await withPage('/', async (page) => {
    const marta = somebody(), length = 'La password deve avere da 8 a 64 caratteri.'
    const cases = [
      { change: { email: 'marta@' }, wrong: { Email: 'Controlla l’email: sembra scritta male.' } },
      { change: { username: '1marta' }, wrong: { 'Nome utente': 'Usa da 3 a 20 caratteri: lettere, numeri, - e _. Il primo è una lettera.' } },
      { change: { password: 'x'.repeat(7) }, wrong: { Password: length } },
      { change: { password: 'x'.repeat(65) }, wrong: { Password: length } },
      { change: { password: marta.username.toUpperCase() }, wrong: { Password: 'Scegli una password diversa dal nome utente e dall’email.' } },
      { change: {}, again: 'un’altra', wrong: { 'Conferma della password': 'Le due password non sono uguali.' } },
      { change: { username: taken.username.toUpperCase() }, wrong: { 'Nome utente': NAME_TAKEN } },
      { change: { email: taken.email.toUpperCase() }, wrong: { Email: EMAIL_TAKEN } },
      { change: { email: taken.email, username: taken.username }, wrong: { Email: EMAIL_TAKEN, 'Nome utente': NAME_TAKEN } },
    ]
    for (const { change, again, wrong } of cases) {
      const person = { ...marta, ...change }, repeated = again ?? person.password, what = Object.keys(wrong).join(' e ')
      await writeSignUp(page, person, repeated)
      await button(page, 'Registrati').click()
      await page.getByText(Object.values(wrong)[0]).waitFor()
      const messages = await Promise.all(SIGN_UP.map((label) => messageOf(page, label)))
      assert.deepEqual(Object.fromEntries(SIGN_UP.map((label, i) => [label, messages[i]] as const).filter(([, message]) => message)), wrong)
      // la tastiera è già sulla prima voce da correggere
      assert.equal(await chosen(page), Object.keys(wrong)[0])
      for (const [label, text] of [['Email', person.email], ['Nome utente', person.username], ['Password', person.password], ['Conferma della password', repeated]] as const) {
        assert.ok(await holds(page, label, text), `${what}: in «${label}» non c’è più ciò che si era scritto`)
      }
    }
    // corretto tutto, si entra
    await signUp(page, marta)
  }, /422/)
})

test('PA-02, PA-06: due registrazioni insieme con lo stesso nome, a maiuscole diverse: una entra, l’altra legge che è già preso', async () => {
  await withPage('/', async (one) => withPage('/', async (two) => {
    const marta = somebody(), luca = { ...somebody(), username: marta.username.toUpperCase() }
    await Promise.all([writeSignUp(one, marta), writeSignUp(two, luca)])
    await Promise.all([button(one, 'Registrati').click(), button(two, 'Registrati').click()])
    const entered = await Promise.all([one, two].map(async (page) => {
      await inMenu(page).or(page.getByText(NAME_TAKEN)).waitFor()
      return inMenu(page).isVisible()
    }))
    assert.equal(entered.filter(Boolean).length, 1)
    const late = entered[0] ? two : one
    assert.equal(await messageOf(late, 'Nome utente'), NAME_TAKEN)
    await field(late, 'Nome utente').fill(somebody().username)
    await button(late, 'Registrati').click()
    await inMenu(late).waitFor()
  }, /422/), /422/)
})

test('SC-12: mentre si aspetta il pulsante si spegne e dice che cosa succede; un doppio clic e altri Invio non mandano niente di più', async () => {
  await withPage('/', async (page) => {
    const sent = countRequests(page, 'POST /api/account')
    let answer = () => {}
    const held = new Promise<void>((done) => { answer = done })
    await page.route('**/api/account', async (route) => { await held; await route.continue() })
    await writeSignUp(page, somebody())
    await button(page, 'Registrati').dblclick()
    const waiting = button(page, 'Creo l’account…')
    assert.equal(await waiting.getAttribute('aria-disabled'), 'true')
    for (const label of SIGN_UP) await field(page, label).press('Enter')
    await waiting.click({ force: true })
    assert.equal(sent(), 1)
    answer()
    await inMenu(page).waitFor()
    assert.equal(sent(), 1)
  })
})

test('SC-17, SC-18: Invio in una casella qualunque vale come il pulsante', async () => {
  await withPage('/', async (page) => {
    await cut(page)
    const marta = somebody(), signUps = countRequests(page, 'POST /api/account'), signIns = countRequests(page, 'POST /api/session')
    await writeSignUp(page, marta)
    for (const [i, label] of SIGN_UP.entries()) {
      await field(page, label).press('Enter')
      await button(page, 'Registrati').waitFor()
      assert.equal(signUps(), i + 1, label)
    }
    await toSignIn(page)
    await writeSignIn(page, marta.username, marta.password)
    for (const [i, label] of SIGN_IN.entries()) {
      await field(page, label).press('Enter')
      await button(page, 'Accedi').waitFor()
      assert.equal(signIns(), i + 1, label)
    }
    assert.equal(await problem(page).innerText(), NO_ANSWER)
  }, /ERR_FAILED|Failed to fetch/)
})

test('SC-12, SC-211: dopo dieci secondi veri senza risposta tutto torna com’era, password compresa, e la frase sta sopra il pulsante', async () => {
  const marta = somebody()
  /** Il sito riceve la richiesta, ma la sua risposta non arriva mai. */
  const deaf = async (page: Page, address: string, arrives: boolean) => page.route(address, async (route) => {
    if (!arrives) return
    await route.fetch()
    // la prova ha i cookie in comune con la pagina, e la pagina non deve averli visti
    await page.context().clearCookies()
  }, { times: 1 })
  const waitFor10 = async (page: Page, press: string, doing: string) => {
    const start = Date.now()
    await button(page, press).click()
    await button(page, doing).waitFor()
    await problem(page).waitFor()
    const seconds = (Date.now() - start) / 1_000
    assert.ok(seconds > 9.9 && seconds < 12, `ha aspettato ${seconds} secondi`)
    assert.equal(await problem(page).innerText(), NO_ANSWER)
    const at = await where(button(page, press))
    assert.ok(await bottom(problem(page)) <= at.y && at.y - await bottom(problem(page)) < 24, 'la frase non è sopra il pulsante')
    assert.notEqual(await button(page, press).getAttribute('aria-disabled'), 'true')
  }
  await withPage('/', async (one) => withPage('/', async (two) => {
    await writeSignUp(one, marta)
    await toSignIn(two)
    // prima un accesso sbagliato: la sua frase deve lasciare il posto a quella nuova
    await writeSignIn(two, marta.username, 'una password sbagliata')
    await button(two, 'Accedi').click()
    await two.getByText(WRONG).waitFor()
    await writeSignIn(two, marta.username, marta.password)
    await deaf(one, '**/api/account', true)
    await deaf(two, '**/api/session', false)
    await Promise.all([waitFor10(one, 'Registrati', 'Creo l’account…'), waitFor10(two, 'Accedi', 'Entro…')])
    for (const [label, text] of [['Email', marta.email], ['Nome utente', marta.username], ['Password', marta.password], ['Conferma della password', marta.password]] as const) {
      assert.ok(await holds(one, label, text), `registrazione, «${label}»`)
    }
    for (const [label, text] of [['Nome utente o email', marta.username], ['Password', marta.password]] as const) assert.ok(await holds(two, label, text), `accesso, «${label}»`)
    // la registrazione era riuscita, ma non si sapeva: premendo di nuovo si entra, invece di leggere che il proprio nome è già preso
    await button(one, 'Registrati').click()
    await inMenu(one).waitFor()
    await button(two, 'Accedi').click()
    await inMenu(two).waitFor()
  }, /non ha risposto in 10 secondi|401/), /non ha risposto in 10 secondi|422/)
})

test('PA-06: dopo una risposta persa, chi ha scelto nome ed email di un altro non entra nel suo account', async () => {
  const marta = somebody()
  await withPage('/', async (page) => signUp(page, marta))
  await withPage('/', async (page) => {
    await page.route('**/api/account', (route) => route.abort(), { times: 1 })
    await writeSignUp(page, { ...marta, password: somebody().password })
    await button(page, 'Registrati').click()
    await problem(page).waitFor()
    // una voce da correggere: si legge solo quella, perché al sito non si è chiesto niente
    await field(page, 'Email').fill('marta@')
    await button(page, 'Registrati').click()
    assert.deepEqual([await messageOf(page, 'Email'), await problem(page).count()], ['Controlla l’email: sembra scritta male.', 0])
    await field(page, 'Email').fill(marta.email)
    await button(page, 'Registrati').click()
    await page.getByText(NAME_TAKEN).waitFor()
    assert.deepEqual([await messageOf(page, 'Email'), await messageOf(page, 'Nome utente'), await inMenu(page).count()], [EMAIL_TAKEN, NAME_TAKEN, 0])
    // la frase di prima non c'è più: questa volta il sito ha risposto
    assert.equal(await problem(page).count(), 0)
  }, /ERR_FAILED|Failed to fetch|422|401/)
})

test('PA-08, SC-211: accesso sbagliato, sempre la stessa frase sopra il pulsante; dopo dieci errori si legge quanto aspettare', async () => {
  const marta = somebody()
  await withPage('/', async (page) => signUp(page, marta))
  await withPage('/', async (page) => {
    // un indirizzo di rete suo, per non mescolare i suoi errori con quelli delle altre prove
    await page.setExtraHTTPHeaders({ 'cf-connecting-ip': '198.51.100.7' })
    const sent = countRequests(page, 'POST /api/session')
    await toSignIn(page)
    // una casella vuota: la frase è la stessa, e il sito non la conta
    await button(page, 'Accedi').click()
    assert.equal(await problem(page).innerText(), WRONG)
    await writeSignIn(page, marta.username, '')
    await button(page, 'Accedi').click()
    assert.deepEqual([await problem(page).innerText(), sent()], [WRONG, 0])

    for (const who of [marta.username, marta.email, somebody().username]) {
      await writeSignIn(page, who, 'una password sbagliata')
      const answered = page.waitForResponse('**/api/session')
      await button(page, 'Accedi').click()
      await answered
      await problem(page).waitFor()
      assert.equal(await problem(page).innerText(), WRONG)
    }
    const at = await where(button(page, 'Accedi'))
    assert.ok(await bottom(problem(page)) <= at.y && (await where(problem(page))).y > await bottom(field(page, 'Password')))

    // altri nove con lo stesso nome, senza passare dai pulsanti: con quello di prima fanno dieci di fila
    await page.evaluate(async (who) => {
      for (let i = 0; i < 9; i++) await fetch('/api/session', { method: 'POST', body: JSON.stringify({ who, password: 'un’altra sbagliata' }) })
    }, marta.username)
    await writeSignIn(page, marta.username, marta.password)
    await button(page, 'Accedi').click()
    await page.getByText('Troppi tentativi. Riprova tra 15 minuti.').waitFor()
    assert.ok(await holds(page, 'Password', marta.password))
  }, /401|429/)
})

test('PA-09: tornando indietro con il browser si ritrova il menu, e dopo «Esci dall’account» non più', async () => {
  await withPage('/', async (page) => {
    await signUp(page, somebody())
    await page.goto('/una-pagina-che-non-c-e')
    await page.goBack()
    await inMenu(page).click()
    await button(page, 'Accedi').waitFor()
    await page.goto('/una-pagina-che-non-c-e')
    await page.goBack()
    await button(page, 'Accedi').waitFor()
    assert.equal(await inMenu(page).count(), 0)
  }, /404/)
})

test('PA-09, SC-18: se l’accesso finisce mentre si è nel menu, tornando alla pagina si trova l’accesso; e «Esci» non si lamenta', async () => {
  const marta = somebody()
  await withPage('/', async (page) => {
    await signUp(page, marta)
    // l'accesso finisce: per il browser è come se i trenta giorni fossero passati
    await page.context().clearCookies()
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await button(page, 'Accedi').waitFor()

    await writeSignIn(page, marta.username, marta.password)
    await button(page, 'Accedi').click()
    await inMenu(page).waitFor()
    await page.context().clearCookies()
    await inMenu(page).click()
    await button(page, 'Accedi').waitFor()
    // la password di prima non è rimasta nella casella
    assert.equal(await field(page, 'Password').inputValue(), '')
  }, /401/)
})

test('SC-18: chi scopre di avere già un account ritrova nell’accesso l’email che aveva scritto; quando esce, le caselle sono vuote', async () => {
  const marta = somebody()
  await withPage('/', async (page) => signUp(page, marta))
  await withPage('/', async (page) => {
    await field(page, 'Email').fill(` ${marta.email} `)
    await toSignIn(page)
    assert.ok(await holds(page, 'Nome utente o email', marta.email))
    assert.equal(await chosen(page), 'Password')
    await field(page, 'Password').fill(marta.password)
    await button(page, 'Accedi').click()
    await inMenu(page).click()
    await button(page, 'Accedi').waitFor()
    assert.ok(await holds(page, 'Nome utente o email', '') && await holds(page, 'Password', ''))
    assert.equal(await chosen(page), 'Nome utente o email')
  })
})

test('salvataggi, 4: se in un’altra scheda è entrato un altro, il suo accesso non si tocca, e qui si trova il suo menu', async () => {
  await withPage('/', async (page) => {
    await signUp(page, somebody())
    const other = await page.context().newPage()
    await other.goto('/')
    await inMenu(other).click()
    await button(other, 'Crea un account').click()
    await signUp(other, somebody())

    await page.evaluate(() => { document.title = 'la pagina di prima' })
    await inMenu(page).click()
    await page.waitForFunction(() => document.title !== 'la pagina di prima')
    await inMenu(page).waitFor()
    // il secondo account è ancora dentro
    await other.reload()
    await inMenu(other).click()
    // ne entra un terzo: questa volta basta tornare alla prima scheda
    await button(other, 'Crea un account').click()
    await signUp(other, somebody())
    await page.evaluate(() => {
      document.title = 'la pagina di prima'
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.waitForFunction(() => document.title !== 'la pagina di prima')
    await inMenu(page).waitFor()
  }, /409/)
})

test('SC-184: la prima volta l’italiano se il browser è in italiano, se no l’inglese; le due lingue in alto a destra, e cambiandole ciò che si è scritto resta', async () => {
  await withPage('/', async (italian) => {
    await button(italian, 'Registrati').waitFor()
    const browser = italian.context().browser() ?? assert.fail()
    const german = await browser.newContext({ baseURL: new URL(italian.url()).origin, locale: 'de-DE', viewport: { width: 1280, height: 720 } })
    try {
      const page = await german.newPage()
      await page.goto('/')
      await button(page, 'Sign up').waitFor()
      assert.deepEqual(await page.locator('label').allInnerTexts(), ['Email', 'Username', 'Password', 'Confirm password'])
      await field(page, 'Username').fill('Marta')
      // quella scelta sta un poco più in basso: è premuta
      const it = await where(button(page, 'Italiano')), en = await where(button(page, 'English'))
      assert.ok(it.y < 40 && Math.abs(it.y - en.y) < 4 && en.x > it.x && en.x + en.width > 1_240, 'non sono in alto a destra')
      await button(page, 'Italiano').click()
      await button(page, 'Registrati').waitFor()
      assert.ok(await holds(page, 'Nome utente', 'Marta'))
      // la scelta resta, anche nell'accesso
      await page.reload()
      await toSignIn(page)
      assert.deepEqual(await page.locator('label').allInnerTexts(), [...SIGN_IN])
      await button(page, 'English').click()
      await button(page, 'Sign in').waitFor()
    } finally {
      await german.close()
    }
  })
})

test('SC-169, SC-172: nella finestra più piccola la registrazione ci sta tutta, nelle due lingue; con tanti messaggi insieme scorrono le caselle, e i pulsanti sono fermi', async () => {
  await withPage('/', async (page) => {
    await page.setViewportSize({ width: 1152, height: 620 })
    /** Le caselle: quanto è alto ciò che contengono, e quanto se ne vede. */
    const fields = () => page.locator('form > div').first().evaluate(({ scrollHeight, clientHeight }) => ({ scrollHeight, clientHeight }))
    for (const [language, press, other, warning] of [
      ['Italiano', 'Registrati', 'Ho già un account', CHECK_TWICE],
      ['English', 'Sign up', 'I already have an account', 'Check your email and password carefully: for now they can’t be changed or recovered.'],
    ]) {
      await button(page, language).click()
      const all = await fields()
      assert.equal(all.scrollHeight, all.clientHeight, `${language}: le caselle non ci stanno`)
      await page.getByText(warning).waitFor()
      // tutte le voci sbagliate insieme: quattro messaggi, e si leggono tutti
      await page.locator('input').last().fill('x')
      await page.locator('input').first().fill('marta@')
      await button(page, press).click()
      assert.equal(await page.locator('input[aria-invalid=true]').count(), 4)
      const box = await where(page.locator('form > div').first()), under = await page.locator('form p[aria-live]').evaluateAll((lines) => lines.map((line) => line.getBoundingClientRect().bottom))
      assert.equal(under.length, 4)
      for (const line of under) assert.ok(line <= box.y + box.height + 1, `${language}: un messaggio non si vede`)
      assert.ok(await bottom(button(page, other)) <= 620)
      await page.reload()
      await button(page, 'English').waitFor()
    }
    // un'email su tre righe: scorrono le caselle, e il messaggio della voce sbagliata è in vista
    await button(page, 'Italiano').click()
    await writeSignUp(page, { ...somebody(), email: `una.persona.con.un.nome.lungo.${'x'.repeat(30)}@un-dominio-di-prova-${'y'.repeat(30)}.altrettanto-lungo.example` }, 'un’altra')
    await button(page, 'Registrati').click()
    const { scrollHeight, clientHeight } = await fields()
    assert.ok(scrollHeight > clientHeight)
    const message = page.getByText('Le due password non sono uguali.'), box = await where(page.locator('form > div').first())
    assert.ok(await bottom(message) <= box.y + box.height + 1, 'il messaggio è nascosto')
    assert.ok(await bottom(button(page, 'Ho già un account')) <= 620)
  })
})

test('prima di entrare: in una finestra troppo piccola c’è l’avviso, e allargandola si ritrova ciò che si era scritto', async () => {
  await withPage('/', async (page) => {
    const marta = somebody()
    await writeSignUp(page, marta)
    await page.setViewportSize({ width: 1151, height: 620 })
    await page.getByText('Risoluzione troppo bassa per giocare.').waitFor()
    await page.keyboard.press('Escape')
    assert.ok(await page.getByText('Risoluzione troppo bassa per giocare.').isVisible())
    await page.setViewportSize({ width: 1152, height: 620 })
    await page.getByText('Risoluzione troppo bassa per giocare.').waitFor({ state: 'detached' })
    assert.ok(await holds(page, 'Email', marta.email) && await holds(page, 'Password', marta.password))
  })
})

test('un indirizzo che non esiste lo dice, nella lingua di chi gioca, e porta al gioco', async () => {
  await withPage('/una-pagina-che-non-c-e', async (page) => {
    await page.getByText('Questa pagina non c’è.').waitFor()
    await page.evaluate(() => localStorage.setItem('language', 'en'))
    await page.reload()
    await page.getByText('This page doesn’t exist.').waitFor()
    await button(page, 'Go to the game').click()
    await button(page, 'Sign up').waitFor()
    assert.equal(new URL(page.url()).pathname, '/')
  }, /404/)
})
