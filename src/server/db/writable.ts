/**
 * Un testo com'è scritto nel database, che non sa scrivere il carattere zero né mezzo carattere: al loro posto c'è «�». *Perché non si
 * lascia l'errore a lui:* sembrerebbe un guasto del sito, e chi prova password a caso non verrebbe mai fermato.
 */
export const writable = (text: string): string => text.toWellFormed().replaceAll('\0', '\ufffd')
