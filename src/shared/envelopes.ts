// Le buste fra la pagina e le regole (docs/tecnica/formati.md, 9).
import type { Time, Tint } from './basics'
import type { Command } from './commands'
import type { Frame } from './frame'
import type { PageBase, PageRequest } from './pages'
import type { Reply } from './reasons'
import type { SlotSummary } from './slots'
import type { Snapshot } from './snapshot'

export type ToRules = Readonly<
  | { kind: 'open'; saved: Uint8Array<ArrayBuffer> | null; start: NewGame | null; ready?: string }   // saved: il testo del file, mai compresso; ready: solo nelle pagine di sviluppo
  | { kind: 'command'; n: number; command: Command }
  | { kind: 'watch'; key: string; page: PageRequest } | { kind: 'unwatch'; key: string }
  | { kind: 'visible'; on: boolean }                                                    // PA-46: no se si cambia scheda o applicazione
  | { kind: 'resync' }                                                                  // la vista vuole lo stato completo
  | { kind: 'save'; n: number; page: PageState | null }                                 // null: il negozio non si è ancora visto. Riaprendola si vede tutto il negozio
  | { kind: 'saveTo'; to: CopyPort; page: PageState | null }                            // la copia va dritta ai salvataggi: la pagina si sta chiudendo (SC-153)
  | { kind: 'spare'; segments: ArrayBuffer }                                            // un blocco vuoto da riempire di nuovo
>

export type FromRules = Readonly<
  | { kind: 'opened'; snapshot: Snapshot; page: PageState | null }
  | { kind: 'cannotOpen'; why: 'newer' | 'convert' | 'broken' }                          // PA-119: lo slot resta com'è
  | { kind: 'frame'; frame: Frame } | { kind: 'snapshot'; snapshot: Snapshot }
  | { kind: 'reply'; n: number; reply: Reply }
  | { kind: 'page'; key: string; page: PageBase | null }                                // null: la cosa non c'è più
  | { kind: 'skipping'; now: Time; until: Time }                                        // SC-137
  | { kind: 'saved'; n: number } & GameCopy                                             // da mandare al processo dei salvataggi
  | { kind: 'stopped'; code: string; step: number; message: string                      // le regole si sono rotte
      moves: readonly Readonly<{ at: Time; command: Command }>[] }                      // le mosse dall'ultima copia: con quella rifanno l'errore (TECNICA.md, 8)
  | { kind: 'checkFailed'; code: string; day: number }                                  // a mezzanotte un conto non torna: la regola, come 'ME-02', e il giorno che si è chiuso (regole.md, 12)
>

/** Una copia della partita: il testo del file, mai compresso, e ciò che si legge sul suo slot. */
export interface GameCopy { readonly bytes: Uint8Array<ArrayBuffer>; readonly summary: SlotSummary }
/** Il capo di un canale che finisce nel processo dei salvataggi: nel browser è una `MessagePort`. */
export interface CopyPort { postMessage(copy: GameCopy, give: readonly object[]): void }

export interface NewGame { readonly shop: string; readonly symbol: number; readonly main: Tint; readonly second: Tint
  readonly avatar: 0 | 1; readonly difficulty: 'easy' | 'normal' | 'hard'; readonly seed: number; readonly game: string }
/** Ciò che si salva con la partita ma non è della partita (AS-59). */
export interface PageState {
  readonly camera: {
    readonly x: number; readonly z: number; readonly floor: number   // il punto guardato
    readonly distance: number
    readonly turn: number                                            // in radianti; con 0 la telecamera sta a sud del punto guardato, con π/2 a est
  }
}
