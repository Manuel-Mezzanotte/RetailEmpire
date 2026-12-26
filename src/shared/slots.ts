// Ciò che si legge su uno slot (PA-87). Viaggia accanto al file della partita, perché il sito non sa aprirlo (docs/tecnica/formati.md, 10).
import type { Cents, Time, Tint } from './basics'

export interface SlotSummary {
  readonly shop: string; readonly symbol: number; readonly main: Tint; readonly second: Tint
  readonly now: Time; readonly balance: Cents; readonly level: number
  readonly format: number          // il formato del file (salvataggi.md, 3)
  readonly build: string           // la versione del gioco che l'ha scritto
}

/** Che giorno è in un istante della partita: il primo è l'1, un lunedì (PA-49). È lo stesso conto delle regole, per chi legge uno slot senza aprirlo. */
export const dayOf = (now: Time): number => Math.floor(now / 1_440_000) + 1
