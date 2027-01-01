// Il proprietario interrotto in ogni istante: di ogni lavoro si prova ogni minuto, e in quel minuto gli se ne dà un altro, di tutti gli altri;
// oppure gli si toglie da sotto l'arredo dove sta andando, o quello da cui prende. Le stesse mosse le rifà il quaderno: la merce che ha in
// mano finisce dove dicono i capitoli, e mai in due posti.
import { test } from 'node:test'
import type { Id } from '../../src/shared/basics'
import type { Spot } from './by-hand'
import { everyMinute, shop, worksIn, type Move } from './corner-shop'
import type { TwoGames } from './two-games'

test('ME-04, ME-06, ME-07, ME-65: a ogni minuto di ogni lavoro, un altro lavoro qualunque; la merce che ha in mano finisce dove dicono le regole', (context) => {
  const works = worksIn(shop()), lines: string[] = []
  for (const doing of Object.keys(works)) {
    const { times, inHand } = everyMinute(doing, () => ({
      ...Object.fromEntries(Object.entries(works).filter(([what]) => what !== doing).map(([what, work]) => [what, (game: TwoGames) => game.work(work)])),
      'rimette a posto': (game) => game.work({ kind: 'putBack' }),
      'va da un’altra parte, e poi rimette a posto': (game) => { game.go([10, 12]); game.finish(); game.work({ kind: 'putBack' }) },
      'si ferma, e poi riprende': (game) => { game.stop(); game.finish(); game.work(works[doing]) },
    }))
    lines.push(`${doing}: ${times} volte, ${inHand} con la merce in mano`)
  }
  context.diagnostic(lines.join('; '))
})

test('ME-06, ME-51, ME-64, ME-66, CO-64, CO-72: a ogni minuto di ogni lavoro, qualcosa gli cambia da sotto: venduto, spostato, di un altro prodotto, comprato dai clienti', (context) => {
  const works = worksIn(shop()), lines: string[] = [], answers: Record<string, number> = {}
  const note = (game: TwoGames): void => { for (const [what, times] of Object.entries(game.tally)) answers[what] = (answers[what] ?? 0) + times }
  for (const doing of Object.keys(works)) {
    const { times, inHand } = everyMinute(doing, ({ wall, gondola, other, fridge, till, rack, cold, parcel }) => {
      const spots: readonly (readonly [Id, Spot])[] = [[wall, [2, 12, 1]], [gondola, [10, 3, 1]], [fridge, [12, 7, 3]], [till, [9, 9, 1]], [rack, [14, 5, 1]], [cold, [16, 6, 0]], [parcel, [6, 9, 0]]]
      const names = new Map([[wall, 'lo scaffale'], [gondola, 'la gondola'], [other, 'l’altro scaffale'], [fridge, 'il frigo'], [till, 'la cassa'], [rack, 'il magazzino'], [cold, 'la cella'], [parcel, 'il pacco']])
      const labels: readonly (readonly [Id, readonly number[], string | null])[] = [
        [wall, [1], 'penne'], [wall, [1], 'rice'], [wall, [1], null], [gondola, [1, 2], 'spaghetti'], [gondola, [2], 'couscous'], [gondola, [2], null],
        [fridge, [1], 'yogurt'], [fridge, [1, 2, 3, 4, 5], 'fresh-milk'], [fridge, [3, 5], null], [rack, [1, 2], 'rice'], [rack, [2], 'spaghetti'], [cold, [2], 'fresh-milk'], [cold, [1, 2], 'yogurt'],
      ]
      /** Un cliente prende tutto, o tutto tranne un pezzo. */
      const buys = (id: Id, shelf: number, left: number) => (game: TwoGames): void => {
        const { units } = game.book.there(`${id}.${shelf}`)
        if (units > left) game.customer(id, shelf, units - left)
      }
      return Object.fromEntries<Move>([
        ...[...names].map(([id, name]): [string, Move] => [`si vende ${name}`, (game) => { game.sell(id); note(game) }]),
        ...spots.map(([id, spot]): [string, Move] => [`si sposta ${names.get(id)}`, (game) => { game.move(id, spot); note(game) }]),
        ...labels.map(([id, shelves, product]): [string, Move] => [`${names.get(id)} ${shelves.join(' ')} passa a ${product}`, (game) => { game.label(id, shelves, product); note(game) }]),
        ...([[wall, 1], [gondola, 2], [fridge, 1], [fridge, 3], [fridge, 4]] as const).flatMap(([id, shelf]): [string, Move][] =>
          [0, 1].map((left) => [`i clienti lasciano ${left} pezzi in ${names.get(id)} ${shelf}`, buys(id, shelf, left)])),
        // tutto insieme, nello stesso istante
        ['si vendono lo scaffale e il magazzino, e il frigo si sposta', (game) => { game.sell(wall); game.sell(rack); game.move(fridge, [12, 7, 3]) }],
      ])
    })
    lines.push(`${doing}: ${times} volte, ${inHand} con la merce in mano`)
  }
  context.diagnostic(`${lines.join('; ')}. ${JSON.stringify(answers)}`)
})
