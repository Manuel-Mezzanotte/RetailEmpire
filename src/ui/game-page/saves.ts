// I salvataggi dell'account che è dentro, finché la pagina resta aperta. Una partita si apre e si chiude, loro restano: una copia può partire
// anche dopo essere tornati al menu.
import { useEffect, useState } from 'react'
import { connectSaves, type SavesClient, type SavesState, type SlotsView } from '@/save/client'
import type { Player } from '@/shared/account'
import { report } from '../report'
import { inTime } from '../site'

/** Nelle pagine di sviluppo, il sito finto al posto di quello vero. */
export type OpenSaves = NonNullable<Parameters<typeof connectSaves>[2]>

export interface Saves {
  readonly client: SavesClient
  /** Che cosa c'è nei tre slot; null se non si sa: il sito non risponde, e in questo browser non aspetta niente. */
  readonly view: SlotsView | null
  /** A che punto sono le copie della partita aperta. */
  readonly state: SavesState
  /** Rilegge i tre slot: intanto si può aver giocato altrove. Ciò che è cambiato arriva da solo. */
  readonly look: () => void
}

/**
 * Collega la pagina ai salvataggi. `show` li riceve appena si sa che cosa c'è negli slot, o che il sito non lo dice; poi a ogni cambiamento.
 * Restituisce ciò che li chiude.
 */
export function followSaves(player: string, show: (saves: Saves) => void, openWire?: OpenSaves): () => void {
  let view: SlotsView | null = null, state: SavesState = { word: 'saved', savedAt: null, failing: false }, ready = false, over = false
  const client = connectSaves(player, (news) => {
    if (news.kind === 'slots') view = news.view
    else state = news.state
    say()
  }, openWire)
  function say(): void {
    const known = view && (view.known || view.slots.some((copy) => copy !== null))
    if (ready && !over) show({ client, view: known ? view : null, state, look })
  }
  function look(): void {
    inTime((stop) => client.look(stop), new AbortController())
      // chi se ne va non aspetta più niente
      .catch((error: unknown) => { if (!over) report(error) })
      .finally(() => {
        ready = true
        say()
      })
  }
  look()
  return () => {
    over = true
    client.close()
  }
}

/** Null quando non è dentro nessuno, e finché non si sa che cosa c'è negli slot. */
export function useSaves(player: Player | null, openWire?: OpenSaves): Saves | null {
  const [saves, setSaves] = useState<Saves | null>(null), id = player?.id
  useEffect(() => {
    if (id === undefined) return
    const close = followSaves(id, setSaves, openWire)
    return () => {
      setSaves(null)
      close()
    }
  }, [id, openWire])
  return saves
}
