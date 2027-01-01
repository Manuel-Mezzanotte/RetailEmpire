// Una partita vera e affollata, scritta dalle regole e riletta dalla vista: duemila messaggi, più di tre minuti di gioco. Se la vista perde
// un pezzo, da lì in poi mostra un altro negozio (docs/tecnica/formati.md, 4 e 5).
import assert from 'node:assert/strict'
import test from 'node:test'
import { ACTION } from '@/shared/frame'
import type { Snapshot } from '@/shared/snapshot'
import { snapshot, takeFrame } from '../../src/rules'
import { Playback } from '../../src/world/playback'
import { BusyShop } from '../rules/busy'
import { newShop } from '../rules/shop'

const MESSAGES = 2_000, EVERY = 50

for (const seed of [3, 20_261_225]) {
  test(`formati, 4 e 5: dopo duemila messaggi la vista mostra lo stesso negozio delle regole (seme ${seed})`, () => {
    const busy = new BusyShop(newShop({ seed }), seed), { state } = busy
    const all = (step: number): Snapshot => ({ step, pace: 1, ...snapshot(state) })
    const view = new Playback(all(0))
    let step = 0, most = 0, left = 0
    for (let i = 1; i <= MESSAGES; i++) {
      busy.step()
      assert.equal(view.receive({ step: ++step, pace: 1, ...takeFrame(state) }), true, `messaggio ${i}`)
      view.tick(0.1, (change) => { if (change.is === 'leave') left++ })
      assert.equal(view.broken, false, `messaggio ${i}`)
      most = Math.max(most, view.rows.size)
      if (i % EVERY) continue
      // in pausa la vista raggiunge le regole: lì le due copie devono essere uguali
      assert.equal(view.receive({ step: ++step, pace: 1, ...takeFrame(state), paused: true }), true)
      for (let j = 0; j < 30; j++) view.tick(0.1)
      assert.equal(view.broken, false)
      const now = new Playback(all(step))
      now.tick(0)
      // le regole mandano la strada che resta, la vista tiene quella intera e conta le caselle passate: si confronta ciò che resta
      assert.deepEqual({ ...view.shop, path: [] }, { ...now.shop, path: [] }, `la copia del negozio, dopo ${i} messaggi`)
      assert.deepEqual(view.ahead, now.ahead, `la strada del proprietario, dopo ${i} messaggi`)
      assert.deepEqual([...view.rows.keys()].sort(), [...now.rows.keys()].sort(), `chi è in vista, dopo ${i} messaggi`)
      for (const [who, row] of view.rows) {
        // chi in pausa è stato spostato da una posa la vista lo mostra già arrivato; uno stato completo lo dà ancora in cammino (CO-124)
        const other = now.rows.get(who) ?? -1, moved = view.motion.action(row) === ACTION.idle && now.motion.action(other) === ACTION.walk, x = moved ? now.motion.restX(other) : now.motion.x[other], z = moved ? now.motion.restZ(other) : now.motion.z[other]
        const far = Math.hypot(view.motion.x[row] - x, view.motion.z[row] - z)
        assert.ok(far < 0.02, `la persona ${who} è a ${far.toFixed(2)} metri da dove la mettono le regole, dopo ${i} messaggi`)
      }
    }
    // la prova vale solo se in quel tempo è successo davvero qualcosa
    assert.ok(most >= 5 && left >= 5, `al massimo ${most} persone, ${left} uscite`)
    assert.equal(view.motion.lost, 0)
  })
}
