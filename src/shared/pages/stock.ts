// La scorta di un prodotto (SC-80, SC-84, SC-224): la stessa in «Magazzino», nella sua scheda e in «Ordina».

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
