// Una partita salvata prima di un aggiornamento del gioco. Prezzi e minuti del catalogo si cambiano quando si vuole, senza una conversione
// (docs/tecnica/salvataggi.md, 3): chi ha salvato a metà di un gesto, o con un arredo in viaggio, il giorno dopo deve poterla riaprire.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, pack, unpack, type State } from '../../src/rules'
import { MODELS } from './by-hand'
import { shop, worksIn } from './corner-shop'

/** Il proprietario sta prendendo della merce, un frigo è in viaggio, e c'è un pacco che aspetta di essere montato. */
function halfway(): { readonly state: State; readonly parcel: number } {
  const start = shop(), { game, parcel } = start
  assert.equal(game.buy('fridge-single-door', [12, 7, 3]), null)
  assert.equal(game.work(worksIn(start)['riempie lo scaffale']), null)
  while (game.book.gesture === null) game.pass(100)
  return { state: game.state, parcel }
}

test('salvataggi, 3 e PA-119: se in un aggiornamento un gesto, una consegna o un montaggio diventano più svelti, le partite di prima si aprono ancora', { todo: 'prova-giro-2-a, 1: non si aprono più' }, () => {
  const { state, parcel } = halfway(), refused: string[] = []
  // com'era scritta da un gioco in cui quella cosa durava di più: tutto il resto è uguale
  for (const [what, slower] of Object.entries<(old: State) => void>({
    'non è cambiato niente': () => undefined,
    'prendere la merce durava un minuto di più': ({ people }) => { people[0].wake! += 1_000 },
    'la consegna di un arredo durava un’ora di più': ({ furniture }) => { furniture.find((piece) => piece.state === 'ghost')!.wake! += 60_000 },
    'il montaggio durava di più, e ne aveva già fatto quanto basta oggi': ({ furniture }) => { furniture.find(({ id }) => id === parcel)!.built = MODELS['wall-shelf-small'].build * 1_000 },
  })) {
    const old = structuredClone(state)
    slower(old)
    try { advance(unpack(JSON.parse(JSON.stringify(pack(old))) as ReturnType<typeof pack>), old.now + 600_000) } catch (error) { refused.push(`${what}: ${String(error)}`) }
  }
  assert.deepEqual(refused, [])
})
