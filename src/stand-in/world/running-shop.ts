// Un negozio finto che va da solo, attaccato alla vista senza processo delle regole: per guardare il disegno e per misurarlo.
// Va avanti con i fotogrammi, quindi due volte dallo stesso istante si vedono le stesse cose.
import { STEP } from '../../catalog'
import type { Command } from '../../shared/commands'
import type { NewGame } from '../../shared/envelopes'
import type { Reply } from '../../shared/reasons'
import type { World, WorldEvent } from '../../shared/world'
import { FakeShop } from '../rules'
import type { AnyShop } from './real-shop'

const GAME: NewGame = { shop: 'Bottega di prova', symbol: 0, main: 24, second: 25, avatar: 0, difficulty: 'normal', seed: 1, game: 'stand-in' }

export interface RunningShop {
  /** Da dare a `createWorld` insieme al resto: le regole finte capiscono il clic destro. */
  hear(event: WorldEvent): void
  /** Un ordine, come lo darebbe la pagina: la risposta arriva anche alla vista. */
  apply(command: Command): Reply
  readonly paused: boolean
  pause(on: boolean): void
  close(): void
}

/** `from`: quanti secondi veri sono già passati da quando il negozio ha aperto. `report`: a chi dire ciò che si rompe dopo. */
export async function runShop(world: World, camera: Parameters<World['open']>[1], from: number, report: (error: unknown) => void, shop: AnyShop = new FakeShop(GAME)): Promise<RunningShop> {
  shop.paused = false
  // un passo alla volta, come farebbe il processo vero
  const start = shop.now + Math.round((from * 1000) / STEP) * STEP
  while (shop.now < start) shop.advance(shop.now + STEP)
  shop.takeFrame()
  await world.open({ step: 0, pace: 1, ...shop.snapshot() }, camera)
  let step = 0, last = performance.now(), left = 0, request = 0
  const beat = (now: number): void => {
    request = requestAnimationFrame(beat)
    // dopo una pausa del browser non si recupera
    left = Math.min(left + now - last, 5 * STEP)
    last = now
    for (; left >= STEP; left -= STEP) {
      if (!shop.paused) shop.advance(shop.now + STEP)
      if (!shop.paused || shop.hasNews) world.frame({ step: ++step, pace: 1, ...shop.takeFrame() })
    }
  }
  request = requestAnimationFrame(beat)
  const pause = (on: boolean): void => {
    if (on === shop.paused) return
    shop.apply({ do: 'time.pause', on })
    world.frame({ step: ++step, pace: 1, ...shop.takeFrame() })
  }
  const apply = (command: Command): Reply => {
    const reply = shop.apply(command)
    world.answer(reply)
    return reply
  }
  return {
    apply,
    hear(event) {
      // un pezzo di muro resta in mano: se ne mette un altro (CO-22)
      if (event.is === 'place' && 'piece' in event.what && 'side' in event.at) apply({ do: 'wall.put', piece: event.what.piece, at: event.at, cost: 0, value: 0 })
      if (event.is === 'walkTo') shop.apply({ do: 'owner.go', to: event.cell })
      // nel gioco è la pagina ad aprire una scheda: qui basta vedere che cosa resta scelto
      if (event.is === 'pick') world.select('cell' in event.thing || 'wall' in event.thing ? null : event.thing)
      if (event.is !== 'resync') return
      shop.takeFrame()
      world.open({ step, pace: 1, ...shop.snapshot() }, null).catch(report)
    },
    get paused() { return shop.paused },
    pause,
    close() { cancelAnimationFrame(request) },
  }
}
