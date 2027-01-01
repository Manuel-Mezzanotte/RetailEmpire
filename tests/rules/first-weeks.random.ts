// Le prime settimane (capitolo 5, SO-71): tre giocatori finti, venti partite ciascuno, tre settimane di gioco con le regole vere. I giorni degli
// acquisti e gli utili non si confrontano più con la tabella del capitolo: con i gruppi del quartiere cambiano, e nella fase 2 non si misurano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STYLES, play } from './player'

const GAMES = 20, DAYS = 21
const NAMES = { expert: 'l’esperto', normal: 'il giocatore normale', calm: 'il tranquillo' } as const

for (const who of ['expert', 'normal', 'calm'] as const) {
  test(`SO-71: ${NAMES[who]} gioca tre settimane senza prestiti: compra scaffali, vende tutti i giorni, e i conti tornano`, () => {
    for (let seed = 1; seed <= GAMES; seed++) {
      const { days, profit, receipts, wrong } = play(STYLES[who], seed, DAYS), name = `partita ${seed}`
      assert.deepEqual(wrong, [], name)
      assert.equal(profit.length, DAYS, name)
      // il secondo scaffale prima di aprire, il terzo prima o poi
      assert.ok(days.second === 0 && days.third !== undefined, `${name}: ${JSON.stringify(days)}`)
      assert.ok(receipts.every((many) => many > 0), `${name}: scontrini ${receipts.join(', ')}`)
    }
  })
}
