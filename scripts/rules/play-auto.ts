// `npm run play:auto`: i giocatori finti di docs/tecnica/partite-automatiche.md, che giocano una partita intera al posto di una persona.
// Per ora ce n'è uno solo, che per una settimana non tocca niente: dice se il tempo che passa rompe qualcosa. Gli altri arrivano con il
// giro 4, quando c'è un negozio da mandare avanti.
import { DAY, WEEK_DAYS } from '../../src/catalog'
import { openReady, READY } from '../../src/ready'
import { advance, check, fingerprint } from '../../src/rules'
import { when } from './play/tell'

let broken = 0
for (const { name } of READY) {
  // la stessa settimana, un giorno alla volta e tutta in una volta: deve finire uguale (docs/tecnica/regole.md, 2)
  const byDay = openReady(name), atOnce = openReady(name), start = byDay.now, end = start + WEEK_DAYS * DAY
  const wrong = Array.from({ length: WEEK_DAYS }, (_, day) => {
    advance(byDay, start + (day + 1) * DAY)
    return check(byDay).map(({ rule, says }) => `${when(byDay.now)}: ${rule}, ${says}`)
  }).flat()
  advance(atOnce, end)
  if (fingerprint(byDay) !== fingerprint(atOnce)) wrong.push('un giorno alla volta e tutta in una volta non danno la stessa partita')
  broken += wrong.length
  console.log(`${name}, una settimana senza toccare niente: ${wrong.length ? `\n${wrong.map((text) => `  ${text}`).join('\n')}` : 'tutto torna'}`)
}
console.log('\nMancano i quattro giocatori finti di docs/tecnica/partite-automatiche.md: arrivano con il giro 4 della fase 1, e con loro --early e --full.')
process.exitCode = broken ? 1 : 0
