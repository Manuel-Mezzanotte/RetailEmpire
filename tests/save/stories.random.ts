// Ventimila storie a caso (docs/tecnica/salvataggi.md, 8), divise fra più processi. La soglia è zero danni, senza eccezioni.
import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { test } from 'node:test'
import type { Part } from './some-stories'
import { KINDS } from './story'

const PROCESSES = Math.max(2, availableParallelism() - 3)

const parts = Promise.all(Array.from({ length: PROCESSES }, (_, i) => new Promise<readonly Part[]>((resolve, reject) => {
  const some = fork(new URL('./some-stories.ts', import.meta.url), [String(i), String(PROCESSES)])
  some.once('message', (message) => resolve(message as readonly Part[]))
  some.once('exit', (code) => reject(new Error(`le storie si sono fermate (${code})`)))
})))

/** Ciò che deve succedere tante volte, perché la prova valga qualcosa. */
const HAPPENS = ['nuova partita', 'carica lo slot 1', 'carica lo slot 2', 'carica lo slot 3', 'salva qui', 'conservata', 'conservata in uno slot pieno', 'notKept', 'changed',
  'due copie', 'rimetterla lì?', 'domanda rifatta', 'conferma rifatta', 'chiusa di colpo', 'uscita', 'esci lo stesso', 'eliminato', 'senza risposta',
  'elsewhere', 'riprendila qui: ready', 'riprendila qui: changed', 'conserva questa copia', 'elimina: done', 'elimina: changed']

for (const [i, { what, stories, weather }] of KINDS.entries()) {
  test(`PA-91, PA-93, PA-97, PA-98, PA-103, PA-106, PA-107, PA-109, PA-118, PA-122: ${stories} storie a caso, nessuna partita persa: ${what}`, async (context) => {
    const mine = (await parts).map((all) => all[i]), notes: Record<string, number> = {}
    for (const part of mine) for (const [name, times] of Object.entries(part.notes)) notes[name] = (notes[name] ?? 0) + times
    context.diagnostic(JSON.stringify(notes))
    const damages = mine.flatMap((part) => part.damages)
    assert.equal(damages.length, 0, `${damages.length} danni. I primi: ${damages.slice(0, 5).join(' · ')}`)
    for (const name of weather.signedOut ? [...HAPPENS, 'accesso finito'] : HAPPENS) assert.ok(notes[name] >= stories / 50, `«${name}» è successo ${notes[name] ?? 0} volte: troppo poche`)
  })
}
