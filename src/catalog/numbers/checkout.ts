// I numeri della fila di una cassa (CL-91; docs/tecnica/regole.md, 9).

/** Quante caselle dritte ha ogni fila, dopo quella di chi paga, prima che le file si allunghino a turno. */
export const LINE_STRAIGHT = 4
/** Quante ne può avere in tutto, con quella di chi paga. Chi arriva dopo aspetta dov'è. */
export const LINE_LONGEST = 22
/** A meno di tante caselle da una porta, contate in righe più colonne, si allunga solo se non c'è altro posto. */
export const LINE_FROM_DOOR = 4
/** Se la fila è più lunga delle sue caselle ci si entra da quando mancano tanti passi all'ultima. */
export const LINE_JOINS_FROM = 3
