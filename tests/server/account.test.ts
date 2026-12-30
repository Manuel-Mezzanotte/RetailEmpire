// Registrarsi, entrare e uscire, con il database vero. Le risposte sono riscritte qui a mano (docs/tecnica/salvataggi.md, 4 e 7).
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Database } from '../../src/server/db/create'
import { createDatabase } from '../../src/server/db/create'
import { withDatabase } from '../setup/database'
import { somebody } from './somebody'
import { type Answer, quickPasswords, siteWith, Visitor } from './visitor'

const DAY = 86_400_000
const seen = ({ status, body }: Answer) => ({ status, body })
const no = (status: number, error: object) => ({ status, body: { error } })
const wrong = no(401, { code: 'WRONG_CREDENTIALS' })
const wait = no(429, { code: 'TOO_MANY_REQUESTS' })

test('PA-01, PA-07, PA-09: chi si registra è già dentro, e rientra con il nome utente o con l’email', async () => {
  await withDatabase('enter', async (db) => {
    const { accounts } = siteWith(db), marta = somebody(), home = new Visitor(accounts)
    const written = { ...marta, username: marta.username.replace('prova', 'Prova'), email: ` ${marta.email.toUpperCase()} ` }
    const signedUp = await home.signUp(written)
    const { id } = await db.user.findUniqueOrThrow({ where: { username: marta.username } })
    // il nome si vede com'è stato scritto; il codice della sessione nella risposta non c'è
    const player = { id, username: written.username, email: marta.email }
    assert.deepEqual(seen(signedUp), { status: 200, body: { player } })
    assert.deepEqual(seen(await home.send('GET /api/session')), { status: 200, body: { player } })

    for (const who of [marta.username, ` ${marta.username.toUpperCase()} `, marta.email, marta.email.toUpperCase()]) {
      const elsewhere = new Visitor(accounts)
      assert.deepEqual(seen(await elsewhere.signIn(who, marta.password)), { status: 200, body: { player } }, who)
      assert.deepEqual(seen(await elsewhere.send('GET /api/session')), { status: 200, body: { player } }, who)
    }
    // le maiuscole della password contano, e il nome da solo non basta (PA-04)
    for (const password of [marta.password.toLowerCase(), `${marta.password} `, '', marta.username]) {
      assert.deepEqual(seen(await new Visitor(accounts).signIn(marta.username, password)), wrong)
    }
  })
})

test('PA-02, PA-03: maiuscole diverse sono lo stesso nome e la stessa email; di due registrazioni insieme ne passa una', async () => {
  await withDatabase('taken', async (db) => {
    const { accounts } = siteWith(db), marta = somebody(), luca = somebody()
    const signUp = async (person: object) => seen(await new Visitor(accounts).send('POST /api/account', person))
    const taken = (problems: object) => no(422, { code: 'SIGN_UP_REFUSED', problems })
    const both = await Promise.all([signUp(marta), signUp({ ...marta, email: luca.email }), signUp({ ...marta, username: marta.username.toUpperCase() })])
    assert.equal(both.filter(({ status }) => status === 200).length, 1)
    assert.equal(both.filter(({ status }) => status === 422).length, 2)
    assert.equal(await db.user.count(), 1)

    const { username, email } = await db.user.findFirstOrThrow(), anna = somebody()
    assert.deepEqual(await signUp({ ...anna, username: username.toUpperCase() }), taken({ username: 'taken' }))
    assert.deepEqual(await signUp({ ...anna, email: ` ${email.toUpperCase()} ` }), taken({ email: 'taken' }))
    assert.deepEqual(await signUp({ ...anna, username, email }), taken({ email: 'taken', username: 'taken' }))
    assert.equal(await db.user.count(), 1)
  })
})

test('PA-06: il sito riguarda da sé ogni voce, e dice quale non va', async () => {
  await withDatabase('forms', async (db) => {
    const { accounts } = siteWith(db), marta = somebody()
    const refused = async (change: object) => seen(await new Visitor(accounts).send('POST /api/account', { ...marta, ...change }))
    const because = (problems: object) => no(422, { code: 'SIGN_UP_REFUSED', problems })
    assert.deepEqual(await refused({ email: 'marta@', username: '1marta', password: 'corta' }), because({ email: 'malformed', username: 'malformed', password: 'length' }))
    assert.deepEqual(await refused({ password: marta.email.toUpperCase() }), because({ password: 'sameAsName' }))
    for (const broken of [{ admin: true }, { password: undefined }, { email: 3 }]) assert.deepEqual(await refused(broken), no(400, { code: 'INVALID_INPUT' }))
    assert.equal(await db.user.count(), 0)
  })
})

test('PA-08: un nome che non c’è e una password sbagliata hanno la stessa risposta, con lo stesso lavoro', async () => {
  await withDatabase('same', async (db) => {
    const passwords = quickPasswords(), { accounts } = siteWith(db, passwords), marta = somebody()
    await new Visitor(accounts).signUp(marta)
    const tried = async (who: string) => {
      const before = passwords.work, answer = await new Visitor(accounts).signIn(who, 'password sbagliata')
      const headers = [...answer.headers].filter(([name]) => name !== 'date')
      return { ...seen(answer), headers, work: passwords.work - before }
    }
    const [name, noName, email, noEmail] = [await tried(marta.username), await tried('prova-nessuno'), await tried(marta.email), await tried('nessuno@example.com')]
    assert.deepEqual(name, { ...wrong, headers: [['cache-control', 'private, no-store'], ['content-type', 'application/json']], work: 1 })
    for (const other of [noName, email, noEmail]) assert.deepEqual(other, name)
    // anche ciò che non può essere né un nome né un'email
    for (const who of ['', 'a', 'màrta', '@', 'a@b', '💥']) assert.deepEqual(seen(await new Visitor(accounts).signIn(who, marta.password)), wrong, who)
  })
})

test('PA-08: dopo dieci errori di fila si aspetta un quarto d’ora, anche con la password giusta e anche se il nome non esiste', async () => {
  await withDatabase('ten', async (db) => {
    const { accounts, clock } = siteWith(db), marta = somebody()
    await new Visitor(accounts).signUp(marta)
    for (const who of [marta.username, marta.email, 'prova-nessuno']) {
      // ogni volta da un indirizzo diverso: conta ciò che è scritto
      for (let i = 1; i <= 10; i++) assert.deepEqual(seen(await new Visitor(accounts, `198.51.100.${i}`).signIn(who.toUpperCase(), 'sbagliata')), wrong, `${who} ${i}`)
      const stopped = await new Visitor(accounts).signIn(who, marta.password)
      assert.deepEqual([seen(stopped), stopped.headers.get('retry-after')], [wait, '900'], who)
    }
    clock.now += 899_000
    const almost = await new Visitor(accounts).signIn(marta.username, marta.password)
    assert.deepEqual([seen(almost), almost.headers.get('retry-after')], [wait, '1'])
    clock.now += 1_000
    assert.equal((await new Visitor(accounts).signIn(marta.username, marta.password)).status, 200)
  })
})

test('PA-08: un nome con dentro un carattere che il database non sa scrivere è sbagliato come gli altri, e conta', async () => {
  await withDatabase('letters', async (db) => {
    const { accounts } = siteWith(db), marta = somebody(), home = new Visitor(accounts)
    await home.signUp(marta)
    for (const who of [`${marta.username}\0`, `${marta.username}\0@example.com`, `\ud800${marta.username}`]) {
      for (let i = 1; i <= 10; i++) assert.deepEqual(seen(await new Visitor(accounts, `198.51.100.${i}`).signIn(who, marta.password)), wrong, `${JSON.stringify(who)} ${i}`)
      assert.deepEqual(seen(await new Visitor(accounts).signIn(who, marta.password)), wait, JSON.stringify(who))
    }
    // anche dal browser in cui Marta è già entrata, dove il nome si cerca subito
    assert.deepEqual(seen(await home.signIn(`${marta.username}\0\0`, marta.password)), wrong)
    // chi si registra legge che il nome non va
    for (const change of [{ username: 'prova\0marta' }, { email: 'marta\0@example.com' }]) {
      const [field] = Object.keys(change), answer = seen(await new Visitor(accounts).send('POST /api/account', { ...somebody(), ...change }))
      assert.deepEqual(answer, no(422, { code: 'SIGN_UP_REFUSED', problems: { [field]: 'malformed' } }))
    }
  })
})

test('PA-08: cinquanta errori in un’ora dallo stesso indirizzo, con nomi diversi, e da lì si aspetta', async () => {
  await withDatabase('fifty', async (db) => {
    const { accounts } = siteWith(db), marta = somebody()
    await new Visitor(accounts, '198.51.100.9').signUp(marta)
    for (let i = 1; i <= 50; i++) assert.deepEqual(seen(await new Visitor(accounts, '198.51.100.7').signIn(`prova-${i}`, 'sbagliata')), wrong, String(i))
    assert.deepEqual(seen(await new Visitor(accounts, '198.51.100.7').signIn(marta.username, marta.password)), wait)
    assert.equal((await new Visitor(accounts, '198.51.100.8').signIn(marta.username, marta.password)).status, 200)
  })
})

test('PA-08: se il sito non sa rispondere, il tentativo non conta', async () => {
  const nowhere = createDatabase('postgresql://nessuno:nessuno@127.0.0.1:1/niente')
  const { accounts } = siteWith(nowhere), home = new Visitor(accounts), report = console.error
  console.error = () => {}
  try {
    for (let i = 1; i <= 12; i++) assert.equal((await home.signIn('prova-marta', 'qualunque')).status, 503, String(i))
  } finally { console.error = report }
  await nowhere.$disconnect()
})

test('PA-08: gli errori fatti altrove non fermano il browser in cui si è già entrati, finché non si esce', async () => {
  await withDatabase('known', async (db) => {
    const { accounts } = siteWith(db), marta = somebody(), luca = somebody(), home = new Visitor(accounts)
    await home.signUp(marta)
    const attack = async () => { for (let i = 0; i < 11; i++) await new Visitor(accounts, '203.0.113.5').signIn(marta.username, 'sbagliata') }
    await attack()
    assert.deepEqual(seen(await new Visitor(accounts, '203.0.113.6').signIn(marta.username, marta.password)), wait)
    // la sessione è finita, ma il browser è lo stesso
    await db.session.deleteMany()
    assert.equal((await home.signIn(marta.email, marta.password)).status, 200)

    // i suoi dieci li ha anche lui
    for (let i = 1; i <= 10; i++) assert.deepEqual(seen(await home.signIn(marta.username, 'sbagliata')), wrong, String(i))
    assert.deepEqual(seen(await home.signIn(marta.username, marta.password)), wait)
    // e per un altro account il cookie di Marta non vale niente
    const other = new Visitor(accounts)
    await other.signUp(luca)
    assert.deepEqual(seen(await other.signIn(marta.username, marta.password)), wait)
    // un cookie rifatto a mano non passa
    const forged = new Visitor(accounts), { id } = await db.user.findUniqueOrThrow({ where: { username: marta.username } })
    forged.cookies.set('prova.browser', [id, ...(other.cookies.get('prova.browser') ?? '').split('.').slice(1)].join('.'))
    assert.deepEqual(seen(await forged.signIn(marta.username, marta.password)), wait)
  })
  await withDatabase('forgotten', async (db) => {
    const { accounts } = siteWith(db), marta = somebody(), home = new Visitor(accounts)
    await home.signUp(marta)
    assert.deepEqual(seen(await home.send('DELETE /api/session')), { status: 200, body: {} })
    assert.deepEqual([...home.cookies], [])
    for (let i = 0; i < 10; i++) await new Visitor(accounts, '203.0.113.5').signIn(marta.username, 'sbagliata')
    assert.deepEqual(seen(await home.signIn(marta.username, marta.password)), wait)
  })
})

test('PA-09: l’accesso vale trenta giorni dall’ultimo uso', async () => {
  await withDatabase('month', async (db) => {
    const { accounts } = siteWith(db), marta = somebody(), home = new Visitor(accounts)
    await home.signUp(marta)
    const left = async () => Math.round(((await db.session.findFirstOrThrow()).expiresAt.getTime() - Date.now()) / 60_000) / (24 * 60)
    assert.equal(await left(), 30)
    // un uso entro l'ora non riscrive niente, e non rimanda il cookie
    assert.deepEqual((await home.send('GET /api/session')).headers.getSetCookie(), [])
    // l'ultimo uso è di dieci giorni fa
    await db.session.updateMany({ data: { expiresAt: new Date(Date.now() + 20 * DAY) } })
    assert.deepEqual(await accounts.playerIn(new Headers({ cookie: home.cookieHeader() })), home.player)
    assert.equal(await left(), 20, 'una pagina che si prepara non può mandare il cookie: non deve allungare niente')
    const [cookie] = (await home.send('GET /api/session')).headers.getSetCookie()
    assert.match(cookie, /^prova\.session_token=[^;]+; Max-Age=2592000; Path=\/; HttpOnly; SameSite=Lax$/)
    assert.equal(await left(), 30)
    // l'ultimo uso è di trenta giorni e un secondo fa
    await db.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1_000) } })
    assert.equal(await accounts.playerIn(new Headers({ cookie: home.cookieHeader() })), null)
    assert.deepEqual(seen(await home.send('GET /api/session')), no(401, { code: 'AUTH_REQUIRED' }))
  })
})

test('PA-09: «Esci dall’account» chiude l’accesso anche sul sito, e solo quello', async () => {
  await withDatabase('leave', async (db) => {
    const { accounts } = siteWith(db), marta = somebody(), home = new Visitor(accounts), work = new Visitor(accounts)
    await home.signUp(marta)
    await work.signIn(marta.username, marta.password)
    const stolen = home.cookieHeader()
    assert.deepEqual(seen(await home.send('DELETE /api/session')), { status: 200, body: {} })
    assert.deepEqual(seen(await home.send('GET /api/session', undefined, { cookie: stolen })), no(401, { code: 'AUTH_REQUIRED' }))
    assert.equal((await work.send('GET /api/session')).status, 200)
    // chi è già fuori riceve la stessa risposta
    assert.deepEqual(seen(await home.send('DELETE /api/session')), { status: 200, body: {} })
    assert.equal(await db.session.count(), 1)
  })
})

test('salvataggi, 4: ogni richiesta parte dalle nostre pagine, e dice per quale account è aperta la pagina', async () => {
  await withDatabase('origin', async (db) => {
    const { accounts } = siteWith(db), marta = somebody(), luca = somebody(), home = new Visitor(accounts)
    for (const origin of [null, 'null', 'http://localhost:4000', 'https://localhost:3999', 'http://localhost:3999.example.com']) {
      for (const line of ['POST /api/account', 'POST /api/session', 'DELETE /api/session'] as const) {
        assert.deepEqual(seen(await home.send(line, marta, { origin })), no(403, { code: 'FOREIGN_ORIGIN' }), `${line} da ${origin}`)
      }
    }
    await home.signUp(marta)
    const { player } = home
    // in un'altra scheda dello stesso browser entra Luca
    await home.signIn(luca.username, (await home.signUp(luca)).status === 200 ? luca.password : '')
    for (const line of ['GET /api/session', 'DELETE /api/session'] as const) {
      assert.deepEqual(seen(await home.send(line, undefined, { 'x-player': player?.id ?? '' })), no(409, { code: 'ACCOUNT_CHANGED' }), line)
      assert.deepEqual(seen(await home.send(line, undefined, { 'x-player': null })), no(400, { code: 'INVALID_INPUT' }), line)
    }
    assert.deepEqual(seen(await home.send('GET /api/session')), { status: 200, body: { player: home.player } })
  })
})

test('salvataggi, 4: nessuna risposta resta per strada o nella memoria del browser', async () => {
  await withDatabase('private', async (db) => {
    const { accounts } = siteWith(db), marta = somebody(), home = new Visitor(accounts)
    const answers = [
      await home.signUp(marta), await home.send('GET /api/session'), await home.send('DELETE /api/session'),
      await home.send('GET /api/session'), await home.signIn(marta.username, marta.password), await home.signIn(marta.username, 'sbagliata'),
    ]
    assert.deepEqual(answers.map(({ status }) => status), [200, 200, 200, 401, 200, 401])
    for (const { headers } of answers) assert.equal(headers.get('cache-control'), 'private, no-store')
  })
})

test('salvataggi, 4: un corpo troppo grande, rotto o con un campo in più non arriva al database', async () => {
  // questo database non esiste: se una richiesta ci arrivasse, la risposta sarebbe 503
  const nowhere = createDatabase('postgresql://nessuno:nessuno@127.0.0.1:1/niente')
  const home = new Visitor(siteWith(nowhere).accounts), { password, username } = somebody()
  for (const line of ['POST /api/account', 'POST /api/session'] as const) {
    assert.deepEqual(seen(await home.send(line, 'x'.repeat(4_097))), no(413, { code: 'PAYLOAD_TOO_LARGE' }))
    for (const broken of ['', '{', 'null', '[]', '"testo"', 'x'.repeat(4_096)]) assert.deepEqual(seen(await home.send(line, broken)), no(400, { code: 'INVALID_INPUT' }), `${line} ${broken.slice(0, 9)}`)
  }
  for (const body of [{ who: username }, { who: username, password, more: 1 }, { who: 'a'.repeat(255), password }, { who: username, password: 'a'.repeat(129) }]) {
    assert.deepEqual(seen(await home.send('POST /api/session', body)), no(400, { code: 'INVALID_INPUT' }))
  }
  await nowhere.$disconnect()
})

test('salvataggi, 7: un account ha al massimo venti accessi aperti, e si chiudono quelli usati meno di recente', async () => {
  await withDatabase('twenty', async (db) => {
    const { accounts } = siteWith(db), marta = somebody(), first = new Visitor(accounts)
    await first.signUp(marta)
    const others = Array.from({ length: 19 }, () => new Visitor(accounts))
    for (const other of others) await other.signIn(marta.username, marta.password)
    // il primo accesso è il più vecchio, ma è stato usato adesso: ne va via un altro
    const [oldest] = await db.session.findMany({ orderBy: { createdAt: 'asc' }, take: 1 })
    await db.session.update({ where: { id: oldest.id }, data: { updatedAt: new Date(Date.now() + 1_000) } })
    const last = new Visitor(accounts)
    await last.signIn(marta.username, marta.password)
    assert.equal(await db.session.count(), 20)
    const inside = await Promise.all([first, others[0], others[1], last].map(async (visitor) => (await visitor.send('GET /api/session')).status))
    assert.deepEqual(inside, [200, 401, 200, 200])
  })
})

test('salvataggi, 7: online i cookie cominciano per __Host-, e un altro sito dello stesso dominio non li può scrivere', async () => {
  await withDatabase('cookies', async (db) => {
    const { accounts } = siteWith(db, quickPasswords(), 'https://gioco.example.com')
    const answer = await new Visitor(accounts, '192.0.2.1', 'https://gioco.example.com').signUp(somebody())
    const cookies = answer.headers.getSetCookie().map((cookie) => cookie.replace(/=[^;]+/, ''))
    assert.deepEqual(cookies, [
      '__Host-prova.session_token; Max-Age=2592000; Path=/; HttpOnly; Secure; SameSite=Lax',
      '__Host-prova.browser; Max-Age=34560000; Path=/; HttpOnly; SameSite=Lax; Secure',
    ])
  })
})

/** Tutto ciò che il sito scrive nei registri mentre `run` lavora. */
async function logsOf(t: TestContext, run: () => Promise<void>): Promise<string[]> {
  const lines: string[] = []
  const calls = (['log', 'info', 'warn', 'error', 'debug'] as const).map((name) => t.mock.method(console, name, (...args: unknown[]) => { lines.push(args.map(String).join(' ')) }))
  const streams = [process.stdout, process.stderr].map((stream) => t.mock.method(stream, 'write', (text: unknown) => { lines.push(String(text)); return true }))
  try { await run() } finally { for (const { mock } of [...calls, ...streams]) mock.restore() }
  return lines
}

test('salvataggi, 9: se il database non risponde si legge un codice, e nei registri solo ora, richiesta, tipo di errore e durata', async (t) => {
  const nowhere = createDatabase('postgresql://nessuno:nessuno@127.0.0.1:1/niente')
  const { accounts } = siteWith(nowhere), home = new Visitor(accounts), marta = somebody()
  home.cookies.set('prova.session_token', await signedCookie())
  const answers: Answer[] = []
  let player: unknown
  const lines = await logsOf(t, async () => {
    answers.push(await home.send('POST /api/account', marta), await home.send('POST /api/session', { who: marta.email, password: marta.password }))
    answers.push(await home.send('GET /api/session', undefined, { 'x-player': 'x' }), await home.send('DELETE /api/session'))
    player = await accounts.playerIn(new Headers({ cookie: home.cookieHeader() }))
  })
  for (const answer of answers) assert.deepEqual([seen(answer), answer.headers.get('retry-after')], [no(503, { code: 'UNAVAILABLE' }), '5'])
  assert.equal(player, 'unreachable')
  const written = lines.map((line) => JSON.parse(line) as Record<string, unknown>)
  assert.deepEqual(written.map(({ request }) => request), ['POST /api/account', 'POST /api/session', 'GET /api/session', 'DELETE /api/session', 'GET /'])
  for (const { at, request, error, ms, ...rest } of written) {
    assert.match(String(at), /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/)
    assert.deepEqual([error, rest], ['P1001', {}], String(request))
    if (request !== 'GET /') assert.equal(typeof ms, 'number')
  }
  await nowhere.$disconnect()
})

/** Un cookie di sessione firmato bene, per una sessione che non c'è: così il sito va a cercarla nel database. */
async function signedCookie(): Promise<string> {
  let value = ''
  await withDatabase('signed', async (db) => {
    const visitor = new Visitor(siteWith(db).accounts)
    await visitor.signUp(somebody())
    value = visitor.cookies.get('prova.session_token') ?? ''
  })
  return value
}

test('salvataggi, 9: password, indirizzo di rete e cookie non finiscono né nei registri né nel database', async (t) => {
  await withDatabase('secrets', async (db: Database) => {
    const { accounts } = siteWith(db), marta = somebody(), home = new Visitor(accounts, '203.0.113.77')
    const lines = await logsOf(t, async () => {
      await home.send('POST /api/account', marta, { 'user-agent': 'x'.repeat(5_000), 'x-forwarded-for': '203.0.113.77', 'x-real-ip': '203.0.113.77' })
      for (let i = 0; i < 12; i++) await new Visitor(accounts, '203.0.113.77').signIn(marta.email, 'un’altra password')
      await home.signIn(marta.username, marta.password)
    })
    assert.deepEqual(lines, [], 'un no previsto non si scrive')
    const [users, sessions, passwords, checks] = [await db.user.findMany(), await db.session.findMany(), await db.account.findMany(), await db.verification.findMany()]
    assert.deepEqual(sessions.map(({ ipAddress, userAgent }) => [ipAddress || null, userAgent?.length]), [[null, 256], [null, 'browser di prova'.length]])
    assert.deepEqual(checks, [])
    const everything = JSON.stringify([users, sessions, passwords])
    for (const secret of [marta.password, '203.0.113.77', 'altra password']) assert.ok(!everything.includes(secret), secret === marta.password ? 'la password' : secret)
  })
})
