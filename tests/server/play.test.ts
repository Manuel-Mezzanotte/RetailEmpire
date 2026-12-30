// Chi sta giocando, e come si elimina, sul sito vero con il database vero (PA-98, PA-105…107, PA-11, PA-12; docs/tecnica/salvataggi.md, 4, 6 e 7).
// Le risposte e i tempi sono riscritti qui a mano. Che il sito finto risponda allo stesso modo lo guarda same-answers.test.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Database } from '../../src/server/db/create'
import { withDatabase } from '../setup/database'
import { type Answer, ask, code, envelope, no, ok, type RealSite, VIA_ROMA, WINDOW, withSite } from './real-site'
import { somebody } from './somebody'
import { quickPasswords, siteWith, Visitor } from './visitor'

const OTHER = code(801)
const at = (time: string) => `2026-12-25T${time}.000Z`
async function open(site: RealSite) {
  const visitor = await site.newcomer(), send = site.fetchOf(visitor), id = visitor.player?.id ?? assert.fail('non è entrato')
  const asks = (line: string, body?: object) => ask(send, id, line, body)
  return { visitor, id, ask: asks, plays: (window: string, take = false): Promise<Answer> => asks('POST /api/play', { window, ...(take && { take }) }), slots: async () => ((await asks('GET /api/saves')).body as { slots: ({ save: string } | null)[] }).slots.map((copy) => copy?.save ?? null) }
}
const YES = ok({ build: 'a1b2c3d' }), elsewhere = (savedAt: string | null) => no(409, { code: 'PLAYING_ELSEWHERE', savedAt })

test('PA-105: un account gioca in una finestra alla volta; dopo due minuti senza segnali non conta più, e un altro account non c’entra', async () => {
  await withSite('one_window', async (site) => {
    const marta = await open(site), luca = await open(site)
    assert.deepEqual(await marta.plays(WINDOW), YES)
    assert.deepEqual([await marta.plays(OTHER), await luca.plays(OTHER)], [elsewhere(null), YES])
    // la stessa finestra tiene il posto, un segnale ogni trenta secondi
    for (let i = 0; i < 10; i++) {
      site.clock.now += 30_000
      assert.deepEqual([await marta.plays(WINDOW), await marta.plays(OTHER)], [YES, elsewhere(null)])
    }
    site.clock.now += 120_000
    assert.deepEqual(await marta.plays(OTHER), elsewhere(null), 'due minuti giusti')
    site.clock.now += 1
    assert.deepEqual([await marta.plays(OTHER), await marta.plays(WINDOW)], [YES, elsewhere(null)])
    // chi chiude libera il posto; chi l'ha già perso non lo toglie all'altra
    assert.deepEqual([await marta.ask('DELETE /api/play', { window: WINDOW }), await marta.plays(WINDOW)], [ok({}), elsewhere(null)])
    assert.deepEqual([await marta.ask('DELETE /api/play', { window: OTHER }), await marta.plays(WINDOW)], [ok({}), YES])
  })
})

test('PA-105: di dieci finestre aperte nello stesso istante ne gioca una', async () => {
  await withSite('ten_windows', async (site) => {
    const marta = await open(site), answers = await Promise.all(Array.from({ length: 10 }, (_, i) => marta.plays(code(810 + i))))
    assert.deepEqual(answers.map(({ status }) => status).toSorted(), [200, ...Array<number>(9).fill(409)])
  })
})

test('PA-106, PA-107: con «Continua qui» il sito rifiuta subito l’altra finestra nello slot 1, e dice quando si è salvato; negli slot a mano può scrivere ancora', async () => {
  await withSite('continue_here', async (site) => {
    const marta = await open(site)
    await marta.plays(WINDOW)
    await marta.ask('PUT /api/saves/1', envelope(1))
    site.clock.now += 60_000
    assert.deepEqual(await marta.plays(OTHER), elsewhere(at('14:00:00')))
    assert.deepEqual(await marta.plays(OTHER, true), YES)
    assert.deepEqual([await marta.ask('PUT /api/saves/1', envelope(2, { after: code(1) })), await marta.plays(WINDOW)], [elsewhere(at('14:00:00')), elsewhere(at('14:00:00'))])
    assert.deepEqual(await marta.ask('PUT /api/saves/2', envelope(3)), ok({ now: code(3), savedAt: at('14:01:00') }))
    // e la prima se la può riprendere
    assert.deepEqual([await marta.plays(WINDOW, true), await marta.plays(OTHER)], [YES, elsewhere(at('14:00:00'))])
    assert.deepEqual(await marta.ask('PUT /api/saves/1', envelope(2, { after: code(1) })), ok({ now: code(2), savedAt: at('14:01:00') }))
  })
})

test('PA-98: si elimina la copia che si è vista, e gli altri slot restano; se intanto ne è arrivata un’altra non si tocca niente', async () => {
  await withSite('erase', async (site) => {
    const marta = await open(site), luca = await open(site)
    for (const slot of [1, 2, 3]) await marta.ask(`PUT /api/saves/${slot}`, envelope(slot))
    await luca.ask('PUT /api/saves/2', envelope(2))
    await marta.ask('PUT /api/saves/2', envelope(4, { after: code(2) }))
    const newer = await marta.ask('DELETE /api/saves/2', { erase: code(20), saw: code(2), copies: [] })
    assert.deepEqual(newer, no(409, { code: 'NEWER_COPY', slot: 2, now: { save: code(4), base: null, name: null, summary: VIA_ROMA, savedAt: at('14:00:00'), picture: true }, knew: true }))
    assert.deepEqual(await marta.slots(), [code(1), code(4), code(3)])

    // una copia di questo browser è partita e non ha ancora avuto risposta
    const asked = { erase: code(21), saw: code(4), copies: [code(5)] }
    assert.deepEqual(await marta.ask('DELETE /api/saves/2', asked), ok({ now: null, savedAt: null }))
    assert.deepEqual([await marta.slots(), await luca.slots()], [[code(1), null, code(3)], [null, code(2), null]])
    const row = await site.db.slot.findUniqueOrThrow({ where: { userId_number: { userId: marta.id, number: 2 } } })
    assert.deepEqual([row.past.slice(0, 4), row.file, row.picture, row.summary, row.name, row.savedAt], [[code(21), code(4), code(5), code(2)], null, null, null, null, null])
    // arriva adesso: non torna
    assert.deepEqual(await marta.ask('PUT /api/saves/2', envelope(5, { after: code(4) })), ok({ now: null, savedAt: null }))
    // la risposta si era persa, e intanto lì è nata un'altra partita: la stessa richiesta non la tocca
    await marta.ask('PUT /api/saves/2', envelope(6, { game: code(901) }))
    assert.deepEqual([await marta.ask('DELETE /api/saves/2', asked), await marta.slots()], [ok({ now: code(6), savedAt: at('14:00:00') }), [code(1), code(6), code(3)]])
    // un altro computer lo elimina prima: va bene lo stesso
    await marta.ask('DELETE /api/saves/2', { erase: code(22), saw: code(6), copies: [] })
    assert.deepEqual(await marta.ask('DELETE /api/saves/2', { erase: code(23), saw: code(6), copies: [code(7)] }), ok({ now: null, savedAt: null }))
    assert.deepEqual(await marta.ask('DELETE /api/saves/4', { erase: code(24), saw: null, copies: [] }), no(404, { code: 'NOT_FOUND' }))
  })
})

const everything = async (db: Database): Promise<readonly number[]> => Promise.all([db.user.count(), db.account.count(), db.session.count(), db.slot.count(), db.play.count(), db.keptSave.count()])

test('PA-11, PA-12: con la password riscritta l’account sparisce con partite, finestra e accessi; nome ed email tornano liberi, e gli altri restano', async () => {
  await withSite('remove', async (site) => {
    const luca = await open(site), before = await everything(site.db), person = somebody(), marta = new Visitor(luca.visitor.accounts), away = new Visitor(luca.visitor.accounts)
    await marta.signUp(person)
    await away.signIn(person.email, person.password)
    const id = marta.player?.id ?? assert.fail('non è entrata'), send = site.fetchOf(marta)
    await ask(send, id, 'PUT /api/saves/1', envelope(1))
    await ask(send, id, 'POST /api/play', { window: WINDOW })

    const removed = await marta.send('DELETE /api/account', { password: person.password })
    assert.deepEqual([removed.status, removed.body, removed.headers.get('cache-control'), marta.cookies.size], [200, {}, 'private, no-store', 0])
    assert.deepEqual(await everything(site.db), before)
    // l'altro computer è fuori, e ciò che era in viaggio non trova più nessuno
    assert.equal((await away.send('GET /api/session')).status, 401)
    assert.deepEqual(await ask(send, id, 'PUT /api/saves/1', envelope(2, { after: code(1) })), no(401, { code: 'AUTH_REQUIRED' }))
    assert.equal((await new Visitor(luca.visitor.accounts).signIn(person.username, person.password)).status, 401)
    assert.equal((await new Visitor(luca.visitor.accounts).signUp({ ...somebody(), username: person.username, email: person.email })).status, 200)
  })
})

test('PA-12, PA-08: senza la password giusta non sparisce niente, e gli errori contano come quelli di chi entra', async () => {
  await withDatabase('remove_wrong', async (db) => {
    const { accounts, clock } = siteWith(db, quickPasswords()), person = somebody(), marta = new Visitor(accounts)
    await marta.signUp(person)
    const remove = async (body: object, extra?: Record<string, string | null>) => {
      const { status, body: said } = await marta.send('DELETE /api/account', body, extra)
      return [status, (said as { error?: { code: string } }).error?.code]
    }
    for (const body of [{}, { password: person.password, more: 1 }, { password: 'a'.repeat(129) }]) assert.deepEqual(await remove(body), [400, 'INVALID_INPUT'])
    assert.deepEqual(await remove({ password: person.password }, { origin: 'https://un-altro-sito.example' }), [403, 'FOREIGN_ORIGIN'])
    assert.deepEqual(await remove({ password: person.password }, { 'x-player': 'un-altro' }), [409, 'ACCOUNT_CHANGED'])
    for (let i = 0; i < 10; i++) assert.deepEqual(await remove({ password: `${person.password}!` }), [401, 'WRONG_CREDENTIALS'])
    assert.deepEqual([await remove({ password: person.password }), await db.user.count()], [[429, 'TOO_MANY_REQUESTS'], 1])
    clock.now += 15 * 60_000
    marta.cookies.delete('prova.session_token')
    assert.deepEqual(await remove({ password: person.password }), [401, 'AUTH_REQUIRED'])
    await marta.signIn(person.username, person.password)
    assert.deepEqual([await remove({ password: person.password }), await db.user.count()], [[200, undefined], 0])
  })
})
