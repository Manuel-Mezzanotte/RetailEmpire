// «Elimina» (PA-98): da «Carica partita» e da «Partita». Prima si vede tutto ciò che si perde, poi si conferma.
import { useState, type RefObject } from 'react'
import type { SlotNumber } from '@/shared/saves'
import { useSite } from '../site'
import { allIn, seenIn } from './copies'
import type { Keeper } from './keeper'
import type { Saves } from './saves'

export interface ErasingSlot {
  /** Lo slot che si vuole eliminare; null se non si è chiesto niente. */
  readonly slot: SlotNumber | null
  readonly waiting: boolean
  /** L'ultima volta il sito non ha risposto. */
  readonly silent: boolean
  ask(slot: SlotNumber): void
  confirm(): void
  cancel(): void
}

/** `keeper`: chi fa le copie della partita che si sta giocando, se se ne sta giocando una. */
export function useErasing({ client, view }: Pick<Saves, 'client' | 'view'>, keeper?: RefObject<Keeper | null>): ErasingSlot {
  const site = useSite(), [asked, setAsked] = useState<SlotNumber | null>(null)
  // se intanto se ne sono andate tutte non c'è più niente da chiedere
  const slot = asked && allIn(view, asked).length ? asked : null
  return {
    slot, waiting: site.waiting, silent: site.silent,
    ask: setAsked,
    confirm() {
      if (!slot || site.waiting) return
      site.ask((stop) => client.erase(seenIn(view, slot), stop), (answer) => {
        // sul sito intanto ne è arrivata un'altra: non si è eliminato niente, e la conferma adesso mostra anche quella
        if (answer === 'changed') return
        // lo slot 1 resta vuoto fino al prossimo salvataggio, che si fa anche se non è cambiato niente
        if (slot === 1) keeper?.current?.erased()
        setAsked(null)
      })
    },
    cancel: () => setAsked(null),
  }
}
