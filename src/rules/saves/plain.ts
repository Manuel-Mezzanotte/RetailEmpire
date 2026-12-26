// Le cose semplici di cui è fatto uno stato (docs/tecnica/regole.md, 3): solo ciò che un file JSON sa scrivere, e che torna uguale.

export type Plain = Readonly<Record<string, unknown>>
/** Un oggetto semplice: non un elenco, e nemmeno una `Map`, che in un file sparirebbe. */
export const isPlain = (value: unknown): value is Plain => typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype

/** Che cosa c'è che non si può scrivere, se il valore non è un elenco né un oggetto semplice; `null` se si può. `NaN` tornerebbe `null`. */
export function unwritable(value: unknown): string | null {
  switch (typeof value) {
    case 'string': case 'boolean': return null
    case 'number': return !Number.isSafeInteger(value) ? `${value}` : value === 0 && 1 / value < 0 ? '−0' : null
    case 'object': return value === null ? null : 'un oggetto che non è semplice'
    default: return typeof value
  }
}

/** Le chiavi, e gli elenchi di nomi, si mettono sempre in fila così. */
export const byName = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)
