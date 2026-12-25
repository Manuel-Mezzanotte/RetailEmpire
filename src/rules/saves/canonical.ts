// Lo stato scritto come testo, sempre allo stesso modo: con le chiavi in ordine (docs/tecnica/regole.md, 3). Serve all'impronta.
import { textId } from '../../shared/dice'
import type { State } from '../state'

const byName = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/**
 * Si ferma, e dice dove, se trova ciò che un file JSON non sa scrivere e che tornerebbe diverso: `Infinity`, `NaN`, `−0`, `undefined`,
 * un numero con la virgola, o un oggetto che non è fatto di cose semplici.
 */
export function canonical(value: unknown, where = 'stato'): string {
  const fail = (what: string): never => { throw new Error(`${where}: ${what} non si può salvare`) }
  switch (typeof value) {
    case 'string': case 'boolean': return JSON.stringify(value)
    case 'number': {
      if (!Number.isSafeInteger(value)) return fail(`${value}`)
      if (value === 0 && 1 / value < 0) return fail('−0')
      return String(value)
    }
    case 'object': {
      if (value === null) return 'null'
      if (Array.isArray(value)) return `[${Array.from(value, (item, index) => canonical(item, `${where}[${index}]`)).join(',')}]`
      if (Object.getPrototypeOf(value) !== Object.prototype) return fail('un oggetto che non è semplice')
      const parts = value as Readonly<Record<string, unknown>>
      return `{${Object.keys(parts).sort(byName).map((key) => `${JSON.stringify(key)}:${canonical(parts[key], `${where}.${key}`)}`).join(',')}}`
    }
    default: return fail(typeof value)
  }
}

const DIGITS = '0123456789abcdef', BLANK = '00000000'
/** Otto lettere e cifre: due stati uguali danno la stessa. */
export const fingerprint = (state: State): string => (textId(canonical(state)) >>> 0).toString(DIGITS.length).padStart(BLANK.length, '0')
