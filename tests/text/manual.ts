// Il controllo delle voci del manuale (SC-158, SC-175; docs/TECNICA.md, 6): qui i tipi non bastano, perché sono un elenco.
import type { Language, ManualEntry } from '@/text'
import { problemsOf } from './check'

/** «Primi passi» è l'unica voce con dieci righe, e senza «Portami lì». */
const FIRST_STEPS = 'first-steps'

export function manualProblems({ it, en }: Readonly<Record<Language, readonly ManualEntry[]>>): string[] {
  const ids = it.map(({ id }) => id)
  if (ids.join(' ') !== en.map(({ id }) => id).join(' ')) return [`le voci non sono le stesse, o non nello stesso ordine: ${ids.join(' ')} | ${en.map(({ id }) => id).join(' ')}`]
  const twice = ids.filter((id, at) => ids.indexOf(id) !== at).map((id) => `${id}: c'è due volte`)
  return [...twice, ...it.flatMap((voice, at) => {
    const other = en[at], { id, lines, picture } = voice
    if (lines.length !== other.lines.length) return [`${id}: nelle due lingue non è uguale quante righe ha`]
    const problems = problemsOf(`${id}, la domanda`, 'words', { it: voice.question, en: other.question })
    if (picture !== other.picture) problems.push(`${id}: l'immagine non è la stessa`)
    if (id === FIRST_STEPS ? lines.length !== 10 : lines.length > 4) problems.push(`${id}: ha ${lines.length} righe; una voce ne ha al massimo quattro righe, «Primi passi» dieci`)
    return [...problems, ...lines.flatMap(({ text, goTo }, row) => {
      const where = `${id}, riga ${row + 1}`, found = problemsOf(where, 'words', { it: text, en: other.lines[row].text })
      if ((goTo === undefined) !== (id === FIRST_STEPS)) found.push(`${where}: «Portami lì» c'è in ogni voce, tranne in «Primi passi»`)
      if (JSON.stringify(goTo) !== JSON.stringify(other.lines[row].goTo)) found.push(`${where}: l'inglese non porta allo stesso posto`)
      return found
    })]
  })]
}
