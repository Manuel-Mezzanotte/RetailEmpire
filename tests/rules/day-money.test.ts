// La decisione 95 nelle partite già cominciate: il conto dei giorni passati, e l'avviso «Il conto di sabato è pronto», che nel formato 4
// diceva l'utile (docs/tecnica/salvataggi.md, 3). Le partite sono quelle messe da parte, di tutti i formati.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { readPage, unpack, type SavedGame, type State } from '../../src/rules'
import { withMoneyOfTheDay } from '../../src/rules/saves/from-4-to-5-money'
import type { Plain } from '../../src/rules/saves/plain'
import type { AccountPage } from '../../src/shared/pages/account'

const FOLDER = path.resolve(import.meta.dirname, '../saves')
const games = readdirSync(FOLDER).filter((file) => !file.startsWith('catalog')).map((file) => ({ file, state: unpack(JSON.parse(readFileSync(path.join(FOLDER, file), 'utf8')) as SavedGame) }))
const convert = (state: State): State => withMoneyOfTheDay(state as unknown as Plain) as unknown as State
/** Ciò che dicono gli avvisi: il giorno, e i suoi soldi. */
const said = (state: State): readonly unknown[] => state.notices.flatMap(({ code, data }) => (code === 'day.closed' ? [data] : []))

test('SO-34: in ogni partita vecchia, appena aperta, il capitale più i soldi di tutti i giorni fa il saldo, e gli avvisi dicono gli stessi soldi', () => {
  let told = 0
  for (const { file, state } of games) {
    const { start, balance, days } = state.money
    const totals = new Map(days.map(({ day }) => {
      const { rows } = readPage(state, { page: 'account', of: day }) as AccountPage, amounts = rows.map(({ amount }) => amount), total = amounts.pop()!
      assert.equal(amounts.reduce((sum, amount) => sum + amount, 0), total, `${file}, giorno ${day}: le caselle`)
      return [day, total]
    }))
    assert.equal([...totals.values()].reduce((sum, total) => sum + total, start), balance, file)
    const after = convert(state)
    for (const one of said(after) as readonly { readonly day: number; readonly profit: number }[]) {
      assert.equal(one.profit, totals.get(one.day), `${file}, giorno ${one.day}: l’avviso`)
      told++
    }
    // tutto il resto è com'era
    assert.deepEqual({ ...after, notices: after.notices.filter(({ code }) => code !== 'day.closed') }, { ...state, notices: state.notices.filter(({ code }) => code !== 'day.closed') }, file)
  }
  assert.ok(games.length >= 60 && told > 0, `${games.length} partite, ${told} avvisi`)
})

test('salvataggi, 3: dal formato 4 al 5 l’avviso del conto passa dall’utile ai soldi di quel giorno, e resta letto o da leggere com’era', () => {
  const notice = (id: number, day: number, profit: number, read: boolean) => ({ id, code: 'day.closed', about: null, data: { day, profit }, since: day * 1_440_000, until: read ? day * 1_440_000 : null, read })
  const other = { id: 9, code: 'truck.holding', about: null, data: { crates: 2 }, since: 0, until: null, read: false }
  const days = [
    { day: 1, kinds: [{ kind: 'furniture', amount: -90_000 }, { kind: 'goods', amount: -8_100 }], profit: { income: 0, goods: 0, bags: 0, transport: -400 } },
    { day: 2, kinds: [{ kind: 'sale', amount: 760 }], profit: { income: 760, goods: -460, bags: -5, transport: 0 } },
    { day: 3, kinds: [], profit: { income: 0, goods: 0, bags: 0, transport: 0 } },
  ]
  const old = { money: { days }, notices: [notice(3, 1, -400, true), other, notice(5, 2, 295, false)] }
  assert.deepEqual(withMoneyOfTheDay(old), { money: { days }, notices: [notice(3, 1, -98_100, true), other, notice(5, 2, 760, false)] })
})
