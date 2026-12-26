// Le frasi come sono scritte nei capitoli: se una cambia lì e non nel gioco, o il contrario, la prova si ferma.
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const FOLDER = path.resolve(import.meta.dirname, '../../docs/progetto')
const LINES = readdirSync(FOLDER).filter((name) => name.endsWith('.md')).sort()
  .flatMap((name) => readFileSync(path.join(FOLDER, name), 'utf8').split('\n'))

/** Una regola con tutto ciò che ha sotto, fino alla regola dopo o alla fine del suo pezzo. */
function linesOf(rule: string): readonly string[] {
  const starts = LINES.flatMap((line, at) => (line.startsWith(`**${rule} ·`) ? [at] : []))
  if (starts.length !== 1) throw new Error(`nei capitoli ${rule} comincia ${starts.length} volte, doveva essere una`)
  const rest = LINES.slice(starts[0] + 1)
  return [LINES[starts[0]], ...rest.slice(0, rest.findIndex((line) => /^(\*\*[A-Z]{2}-\d+ ·|---|#)/.test(line)))]
}

const quotes = (text: string): string[] => [...text.matchAll(/«([^»]*)»/g)].map((match) => match[1])

/** Le frasi fra «» di una regola. */
export const quotesOf = (rule: string): readonly string[] => linesOf(rule).flatMap(quotes)

/** Le righe della tabella di una regola, senza l'intestazione, divise in caselle. */
export const rowsOf = (rule: string): readonly (readonly string[])[] =>
  linesOf(rule).filter((line) => line.startsWith('|')).slice(2).map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()))

export { quotes }

/** I capitoli usano la tastiera: l'apostrofo dritto e lo spazio normale prima di «€». Sullo schermo ci sono ’ e lo spazio che non va a capo. */
export const asInChapters = (sentence: string): string => sentence.replaceAll('’', "'").replaceAll('\u00a0', ' ').replaceAll('\u2060', '')
