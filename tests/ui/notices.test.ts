// Dove porta un avviso (capitolo 8, SC-127, SC-131), quando diventa letto (SC-126), e come si legge la sua ora (SC-124, SC-130). Come si
// vede lo guarda notices.game.ts; quando nasce e quando finisce lo sanno le regole.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Notice } from '@/shared/notices'
import { bell } from '@/text'
import { goalOf } from '@/ui/notices/goal'
import { readHere, withOwn } from '@/ui/notices/own'

/** Le 11:24 del giorno 34, che è un sabato. */
const MINUTE = 1_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR, now = 33 * DAY + 11 * HOUR + 24 * MINUTE

test('SC-127: un avviso porta alla scheda di un arredo o dello scarico, alla pagina di un prodotto, al magazzino, al conto di un giorno, a Costruisci o alle impostazioni', () => {
  const ways: readonly (readonly [Notice['goTo'], unknown])[] = [
    [{ furniture: 7 }, { to: 'card', of: 7 }],
    [{ cell: { col: 60, row: 70, floor: 0 }, page: { page: 'dock' } }, { to: 'card', of: 'dock' }],
    [{ page: { page: 'product', of: 'paper-bags' } }, { to: 'products', at: { page: { of: 'paper-bags' } } }],
    [{ page: { page: 'stockroom' } }, { to: 'products', at: { page: 'stockroom' } }],
    // di «Prezzi» si apre la riga di quel prodotto (SC-161)
    [{ page: { page: 'prices', of: 'rice' } }, { to: 'products', at: { page: 'prices', price: 'rice' } }],
    // Costruisci si apre sull'elenco intero, non sulla pagina di un arredo o su una ricerca rimasta lì
    [{ page: { page: 'build' } }, { to: 'build', at: { category: 'all', search: '', first: 0, of: null } }],
    [{ page: { page: 'settings' } }, { to: 'settings' }], [{ page: { page: 'settings', show: 'general' } }, { to: 'settings', page: 'general' }],
    // senza un giorno, il conto è quello di oggi
    [{ page: { page: 'account', of: 33 } }, { to: 'finance', at: { page: 'account', day: 33 } }], [{ page: { page: 'account' } }, { to: 'finance', at: { page: 'account', day: null } }],
    // un arredo che non c'è più, e una pagina che arriva più avanti
    [{}, null], [{ page: { page: 'marketing' } }, null],
  ]
  for (const [goTo, goal] of ways) assert.deepEqual(goalOf(goTo), goal, JSON.stringify(goTo))
})

test('SC-124, SC-130: l’ora di un avviso; di un altro giorno anche quale, e di uno finito quando è cominciato e quando è finito', () => {
  const { when, solved } = bell.it.words
  assert.deepEqual([now - 44 * MINUTE, now - DAY, now - 6 * DAY, now - 7 * DAY].map((since) => when({ since, now })), ['10:40', 'venerdì 11:24', 'domenica 11:24', 'giorno 27, 11:24'])
  assert.deepEqual([
    solved({ since: 33 * DAY + 10 * HOUR, until: 33 * DAY + 10 * HOUR + 20 * MINUTE, now }), solved({ since: 28 * DAY + 9 * HOUR, until: 28 * DAY + 10 * HOUR, now }),
    solved({ since: 32 * DAY + 23 * HOUR, until: 33 * DAY + 5 * MINUTE, now }),
  ], ['10:00–10:20', 'lunedì 09:00–10:00', 'venerdì 23:00 – sabato 00:05'])
  assert.deepEqual([bell.en.words.when({ since: now - DAY, now }), bell.en.words.when({ since: now - 7 * DAY, now })], ['Friday 11:24', 'day 27, 11:24'])
})

test('SC-124: un avviso che aggiunge la pagina è fra quelli da leggere finché non si legge, e il più grave finché dura; se finisce e ricomincia è di nuovo da leggere', () => {
  const failing: Notice = { id: -1, code: 'save.failing', level: 'urgent', about: null, data: {}, since: 500, until: null, read: false, goTo: { page: { page: 'settings' } } }
  const rules = { unread: 2, worst: 'warning', fresh: [] } as const, count = (own: readonly Notice[], read = {}): unknown[] => {
    const { unread, worst } = withOwn(rules, readHere(own, read))
    return [unread, worst]
  }
  assert.deepEqual([count([]), count([failing]), count([failing], { [-1]: 500 }), count([{ ...failing, since: 900 }], { [-1]: 500 })], [[2, 'warning'], [3, 'urgent'], [2, 'urgent'], [3, 'urgent']])
  // uno che informa e basta non copre un problema
  assert.deepEqual(count([{ ...failing, level: 'info' }]), [3, 'warning'])
  assert.deepEqual(withOwn({ unread: 0, worst: null, fresh: [] }, []), { unread: 0, worst: null, fresh: [] })
})
