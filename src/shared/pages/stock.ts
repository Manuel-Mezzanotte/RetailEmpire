// La scorta di un prodotto (SC-80, SC-84, SC-224): la stessa in «Magazzino», nella sua scheda e in «Ordina».
import type { Cents } from '../basics'

/**
 * C'è solo se c'è una scorta da tenere d'occhio: non per un prodotto senza né un modulo né un ripiano, non per uno che oggi non si può ordinare
 * (decisione 83), e nemmeno per le buste (ME-111).
 */
export interface Stock {
  readonly have: number        // in magazzino, allo scarico e in viaggio; senza un modulo anche esposti e in mano (ME-70)
  readonly min: number; readonly max: number   // ME-67
  readonly space: number       // dove finisce la barra, e fin dove può arrivare il massimo: quanto ci sta nei suoi moduli o, se non ne ha, il suo posto in vendita
  readonly module: boolean     // ha un modulo assegnato. Se no si legge «Nessun modulo», e i due numeri non si scelgono (ME-105)
  readonly crates: number      // quanti colli servono (ME-71). Da 1 in su il prodotto è «Da riordinare»; 0: per ora basta
}

/** Quanto è costata la merce che c'è, divisa fra sala e retro (SO-32): ciò che è in viaggio non c'è ancora. */
export interface Worth {
  readonly shop: Cents         // sui ripiani, e con i clienti che non hanno ancora pagato
  readonly back: Cents         // in magazzino, allo scarico, e in mano a chi la porta
}
/** Che cosa si legge cliccando «Scorta» (SC-80). */
export interface Reserve {
  readonly worth: Worth
  readonly days: number | null // per quanti giorni basta, per difetto: 0 è meno di uno. null: in una settimana non se n'è venduto nessuno, «–» (SO-33)
  readonly income: Cents       // quanto si incassa in media al giorno con questo prodotto: nei giorni finiti dell'ultima settimana
}
