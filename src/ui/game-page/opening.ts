// Riaprire la copia di uno slot (PA-96), da «Continua» e da «Carica». Se si perde una partita, prima si chiede (PA-97).
import { useEffect, useState, type RefObject } from 'react'
import type { GameToOpen } from '@/runtime/client'
import type { Opening, Room, ShownCopy, SlotsView } from '@/save/client'
import type { SlotNumber, Uuid } from '@/shared/saves'
import type { SlotSummary } from '@/shared/slots'
import { useSite } from '../site'
import { copyIn, lostBy } from './copies'
import type { Keeper } from './keeper'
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

/** La partita che si sta giocando, per chi ne apre un'altra senza uscire: è quella che si perde. */
export interface Played {
  readonly keeper: RefObject<Keeper | null>
  /** Che ora è e quanti soldi ci sono, adesso; null finché la barra non è arrivata. */
  readonly now: Pick<SlotSummary, 'now' | 'balance'> | null
}

export interface OpeningCopy {
  /** Lo slot che si è chiesto di aprire; null se non se n'è chiesto nessuno. */
  readonly slot: SlotNumber | null
  /** Se si aspetta che si apra. */
  readonly waiting: boolean
  /** Da chiedere prima: quale copia si apre, quale partita si perde, e la risposta già data, se si sta aspettando. */
  readonly question: { readonly slot: SlotNumber; readonly coming: ShownCopy; readonly there: ShownCopy; readonly given: Room | null } | null
  /** L'ultima volta è andata male: il sito non risponde, non ha potuto conservare la partita (PA-118), oppure quella copia non c'è più. */
  readonly problem: 'silent' | 'notKept' | 'gone' | null
  /** Si sta giocando in un'altra finestra, che nello slot 1 ha salvato l'ultima volta allora (PA-106): «Continua qui» è `take`, «Annulla» è `cancel`. */
  readonly elsewhere: { readonly savedAt: string | null } | null
  take(): void
  load(slot: SlotNumber): void
  answer(room: Room): void
  /** Non cambia niente. */
  cancel(): void
}

export function useOpening({ client, view, latest }: Saves, onReady: (opened: OpenedGame) => void, onShut: (save: Uuid, why: WhyShut) => void, played?: Played): OpeningCopy {
  const site = useSite(), [refused, setRefused] = useState<'notKept' | 'gone' | null>(null), keeper = played?.keeper, [elsewhere, setElsewhere] = useState<OpeningCopy['elsewhere']>(null)
  /** `asks`: se prima di aprirla c'è una domanda; `take`: ha già risposto «Continua qui», e vale finché non l'ha aperta. */
  const [asked, setAsked] = useState<{ readonly slot: SlotNumber; readonly save: Uuid; readonly asks: boolean; readonly given: Room | null; readonly take: boolean } | null>(null)
  const coming = asked && copyIn(view, asked.slot), there = played ? asItIs(copyIn(view, 1), played) : lostBy(view, coming)
  const question = asked?.asks && coming?.save === asked.save && there ? { slot: asked.slot, coming, there, given: site.waiting ? asked.given : null } : null

  // finché si decide se tornare alla copia dello slot 1 nessun'altra ne prende il posto
  const backToFirst = asked?.slot === 1 && (site.waiting || question !== null)
  useEffect(() => (backToFirst ? keeper?.current?.rest() : undefined), [backToFirst, keeper])

  /** Se aprendola si perde qualcosa. Mentre si gioca si perde anche ciò che è cambiato dopo l'ultima copia. */
  const loses = (now: SlotsView | null, slot: SlotNumber): boolean => !!keeper?.current?.behind || (slot !== 1 && lostBy(now, copyIn(now, slot)) !== null)

  function ask(slot: SlotNumber, save: Uuid, take = false): void {
    setRefused(null)
    setAsked({ slot, save, asks: true, given: null, take })
  }
  function open(slot: SlotNumber, save: Uuid, given: Room | null, take = false): void {
    setRefused(null)
    setAsked({ slot, save, asks: given !== null, given, take })
    site.ask(async (stop) => client.open(slot, save, slot === 1 ? null : given && await asNow(given), stop, take), (opening: Opening) => {
      setElsewhere(opening.is === 'elsewhere' ? { savedAt: opening.savedAt } : null)
      switch (opening.is) {
        // «Continua qui» può aver aperto una copia più nuova di quella che si vedeva
        case 'ready': return opening.saved ? onReady({ play: opening.play, game: { saved: opening.saved }, from: opening.save ?? save, first: slot !== 1 }) : undefined
        case 'broken':
          // al posto di «Carica» si legge perché: non c'è più niente da chiedere
          setAsked(null)
          return onShut(save, 'convert')
        case 'notKept': return setRefused('notKept')
        case 'changed':
          // intanto gli slot sono cambiati, e lo si sa già: se la copia c'è ancora la domanda si rifà
          if (copyIn(opening.view, slot)?.save !== save) setRefused('gone')
          else if (loses(opening.view, slot)) ask(slot, save, take)
          else open(slot, save, null, take)
      }
    })
  }
  /** PA-96: chi sta giocando prima salva com'è adesso. La si può ancora conservare, e se l'altra poi non si apre la si ritrova. */
  async function asNow(given: Room): Promise<Room> {
    if (!keeper?.current) return given
    if (keeper.current.behind) await keeper.current.keep()
    return { ...given, saw: copyIn(latest(), 1)?.save ?? given.saw }
  }

  return {
    slot: asked && asked.slot,
    waiting: site.waiting,
    question,
    elsewhere,
    problem: site.silent ? (asked?.given?.keepIn ? 'notKept' : 'silent') : refused,
    take: () => { if (asked && !site.waiting) open(asked.slot, asked.save, asked.given, true) },
    load(slot) {
      const copy = copyIn(view, slot)
      if (!copy) return
      if (loses(view, slot)) ask(slot, copy.save)
      else open(slot, copy.save, null)
    },
    // Invio arriva anche mentre si aspetta: la risposta già data non cambia
    answer: (room) => { if (asked && !site.waiting) open(asked.slot, asked.save, room, asked.take) },
    cancel() {
      setRefused(null)
      setElsewhere(null)
      setAsked(null)
    },
  }
}

/** La partita che si sta giocando com'è in quest'istante: nello slot 1 c'è la sua ultima copia, un poco più vecchia. */
const asItIs = (copy: ShownCopy | null, { now }: Played): ShownCopy | null => copy && { ...copy, name: null, summary: { ...copy.summary, ...now } }
