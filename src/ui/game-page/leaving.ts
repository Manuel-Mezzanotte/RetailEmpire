// «Esci» (PA-99): si salva nello slot 1 e si aspetta che il sito confermi. Fra i salvataggi è l'unico che lo aspetta (SC-221).
import { useState, type RefObject } from 'react'
import { useShop } from '../game/shop'
import { report } from '../report'
import { useSite } from '../site'
import type { Keeper } from './keeper'
import type { Saves } from './saves'

/** Quanto si aspetta la copia di chi esce lo stesso, in millesimi di secondo: di solito ne bastano trecento. */
const ENOUGH = 3_000

export interface Leaving {
  readonly waiting: boolean
  /** Il sito non ha confermato: si può riprovare, o uscire lo stesso (PA-100). */
  readonly stuck: boolean
  leave(): void
  /** «Esci lo stesso»: la copia resta in questo browser, e parte la prossima volta. Esce anche se una copia non riesce più a nascere. */
  anyway(): void
}

export function useLeaving({ client, state }: Saves, keeper: RefObject<Keeper | null>, onLeave: () => void): Leaving {
  const { controls } = useShop(), site = useSite(), [kept, setKept] = useState(false)
  /** Se non è cambiato niente la copia c'è già. */
  const keep = async (): Promise<unknown> => (keeper.current?.behind ? keeper.current.keep() : null)
  return {
    waiting: site.waiting,
    // la copia riprova anche da sola: se intanto è arrivata non c'è più niente da scegliere
    stuck: site.silent && !(kept && state.word === 'saved'),
    leave() {
      // chi esce ha finito di giocare: mentre si aspetta non cambia più niente
      controls.pause(true)
      setKept(false)
      site.ask(async (stop) => {
        await keep()
        setKept(true)
        if (!(await client.send(stop))) throw new Error('uscendo, il sito non ha confermato la copia')
      }, onLeave)
    },
    anyway: () => site.ask(() => Promise.race([keep().catch(report), new Promise((next) => { setTimeout(next, ENOUGH) })]), onLeave),
  }
}
