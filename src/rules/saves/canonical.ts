// Lo stato scritto come testo, sempre allo stesso modo: con le chiavi in ordine (docs/tecnica/regole.md, 3). Serve all'impronta.
import { textId } from '../../shared/dice'
import type { State } from '../state'
import { byName, isPlain, unwritable } from './plain'

/**
 * Si ferma, e dice dove, se trova ciò che un file JSON non sa scrivere e che tornerebbe diverso: `Infinity`, `NaN`, `−0`, `undefined`,
 * un numero con la virgola, o un oggetto che non è fatto di cose semplici.
 */
export function canonical(value: unknown, where = 'stato'): string {
  if (Array.isArray(value)) return `[${Array.from(value, (item, index) => canonical(item, `${where}[${index}]`)).join(',')}]`
  if (isPlain(value)) return `{${Object.keys(value).sort(byName).map((key) => `${JSON.stringify(key)}:${canonical(value[key], `${where}.${key}`)}`).join(',')}}`
  const what = unwritable(value)
  if (what !== null) throw new Error(`${where}: ${what} non si può salvare`)
  return JSON.stringify(value)
}

const DIGITS = '0123456789abcdef', BLANK = '00000000'
/** Otto lettere e cifre: due stati uguali danno la stessa. */
export const fingerprint = (state: State): string => (textId(canonical(state)) >>> 0).toString(DIGITS.length).padStart(BLANK.length, '0')
