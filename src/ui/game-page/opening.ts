// Riaprire la copia di uno slot (PA-96), da «Continua» e da «Carica». Se si perde la partita dello slot 1, prima si chiede (PA-97).
import { useState } from 'react'
import type { GameToOpen } from '@/runtime/client'
import type { Opening, Room, ShownCopy } from '@/save/client'
import type { SlotNumber, Uuid } from '@/shared/saves'
import { useSite } from '../site'
import { copyIn, lostBy } from './copies'
import type { Saves } from './saves'

/** Una partita da giocare: il processo dei salvataggi le ha dato il numero `play`, e aspetta le sue copie. */
export interface OpenedGame {
  readonly play: number
  readonly game: GameToOpen
  /** La copia da cui viene; null se è nuova. */
  readonly from: Uuid | null
  /** Se la sua prima copia si fa appena si entra: è nuova (PA-30), o viene dallo slot 2 o 3 (PA-96). */
  readonly first: boolean
}
/** Perché una copia non si apre (PA-119): non si riesce a convertirla, o l'ha scritta un gioco più nuovo. */
export type WhyShut = 'convert' | 'newer'

export interface OpeningCopy {
  /** Lo slot che si è chiesto di aprire; null se non se n'è chiesto nessuno. */
  readonly slot: SlotNumber | null
  /** Se si aspetta che si apra. */
  readonly waiting: boolean
  /** Da chiedere prima: quale copia si apre, quale partita si perde, e la risposta già data, se si sta aspettando. */
  readonly question: { readonly slot: SlotNumber; readonly coming: ShownCopy; readonly there: ShownCopy; readonly given: Room | null } | null
  /** L'ultima volta è andata male: il sito non risponde, non ha potuto conservare la partita (PA-118), oppure quella copia non c'è più. */
  readonly problem: 'silent' | 'notKept' | 'gone' | null
  load(slot: SlotNumber): void
  answer(room: Room): void
  /** Non cambia niente. */
  cancel(): void
}

export function useOpening({ client, view }: Saves, onReady: (opened: OpenedGame) => void, onShut: (save: Uuid, why: WhyShut) => void): OpeningCopy {
  const site = useSite(), [refused, setRefused] = useState<'notKept' | 'gone' | null>(null)
  const [asked, setAsked] = useState<{ readonly slot: SlotNumber; readonly save: Uuid; readonly given: Room | null } | null>(null)
  const coming = asked && copyIn(view, asked.slot), there = asked && asked.slot !== 1 ? lostBy(view, coming) : null

  function open(slot: SlotNumber, save: Uuid, given: Room | null): void {
    setRefused(null)
    setAsked({ slot, save, given })
    site.ask((stop) => client.open(slot, save, given, stop), (opening: Opening) => {
      switch (opening.is) {
        case 'ready': return opening.saved ? onReady({ play: opening.play, game: { saved: opening.saved }, from: save, first: slot !== 1 }) : undefined
        case 'broken': return onShut(save, 'convert')
        case 'notKept': return setRefused('notKept')
        case 'changed': {
          // intanto gli slot sono cambiati, e lo si sa già: se la copia c'è ancora la domanda si rifà da sola
          const now = copyIn(opening.view, slot)
          if (now?.save !== save) setRefused('gone')
          else if (slot === 1 || !lostBy(opening.view, now)) open(slot, save, null)
        }
      }
    })
  }
  return {
    slot: asked && asked.slot,
    waiting: site.waiting,
    question: asked && coming?.save === asked.save && there ? { slot: asked.slot, coming, there, given: site.waiting ? asked.given : null } : null,
    problem: site.silent ? (asked?.given?.keepIn ? 'notKept' : 'silent') : refused,
    load(slot) {
      const copy = copyIn(view, slot)
      if (!copy) return
      if (slot === 1 || !lostBy(view, copy)) return open(slot, copy.save, null)
      setRefused(null)
      setAsked({ slot, save: copy.save, given: null })
    },
    // Invio arriva anche mentre si aspetta: la risposta già data non cambia
    answer: (room) => { if (asked && !site.waiting) open(asked.slot, asked.save, room) },
    cancel() {
      setRefused(null)
      setAsked(null)
    },
  }
}
