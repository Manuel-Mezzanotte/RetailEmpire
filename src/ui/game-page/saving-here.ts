// «Salva qui» (SC-152): prima si legge quale copia si perde, e negli slot 2 e 3 si scrive un nome. Il sito non si aspetta (SC-221).
import { useState, type RefObject } from 'react'
import type { SlotNumber } from '@/shared/saves'
import { tidyCopyName } from '@/shared/slots'
import { useSite } from '../site'
import { copyIn } from './copies'
import type { Keeper } from './keeper'
import type { Saves } from './saves'

export interface SavingHere {
  /** Lo slot in cui si vuole salvare; null se non si è chiesto niente. */
  readonly slot: SlotNumber | null
  /** Se prima c'è una domanda: la copia che si perde, il nome da scrivere. */
  readonly asks: boolean
  /** Il nome scritto finora. */
  readonly name: string
  /** Se la copia sta nascendo. */
  readonly waiting: boolean
  /** L'ultima non è nata: la partita non è salvata. */
  readonly failed: boolean
  ask(slot: SlotNumber): void
  write(name: string): void
  save(): void
  cancel(): void
}

export function useSavingHere({ view }: Pick<Saves, 'view'>, keeper: RefObject<Keeper | null>): SavingHere {
  const site = useSite(), [asked, setAsked] = useState<Pick<SavingHere, 'asks' | 'name'> & { readonly slot: SlotNumber } | null>(null)
  function save(slot: SlotNumber, name: string): void {
    const saw = copyIn(view, slot)?.save ?? null
    site.ask(async () => {
      if (!keeper.current) throw new Error('nessuno fa le copie di questa partita')
      return keeper.current.keep({ slot, name: tidyCopyName(name) || null, saw })
    }, (kept) => {
      // se intanto lì è arrivata un'altra copia la domanda resta, e adesso mostra quella
      if (kept !== 'changed') setAsked(null)
    })
  }
  return {
    slot: asked && asked.slot, asks: !!asked?.asks, name: asked?.name ?? '', waiting: site.waiting, failed: site.silent,
    ask(slot) {
      // nello slot 1 può esserci già la partita com'è adesso: allora non si perde niente
      const asks = slot !== 1 || keeper.current?.behind !== false
      setAsked({ slot, asks, name: '' })
      if (!asks) save(slot, '')
    },
    write: (name) => setAsked(asked && { ...asked, name }),
    // Invio arriva anche mentre la copia nasce
    save: () => { if (asked && !site.waiting) save(asked.slot, asked.name) },
    cancel: () => setAsked(null),
  }
}
