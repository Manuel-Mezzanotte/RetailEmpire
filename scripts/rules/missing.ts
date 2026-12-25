// Quali regole di una fase non hanno ancora una prova (docs/TECNICA.md, 9). Qui c'è solo il conto, fatto su testi già letti: i file li
// apre rules-missing.ts.

export interface TextFile { readonly name: string; readonly text: string }
export interface Sources {
  /** I capitoli di docs/progetto e docs/CATALOGO.md. */
  readonly chapters: readonly TextFile[]
  /** Chi costruisce ogni regola e in quale giro: docs/fasi/fase-N-regole.csv, uno per fase, dalla 1 a quella chiesta. */
  readonly plans: readonly TextFile[]
  readonly tests: readonly TextFile[]
  /** Le regole che si giudicano solo guardando, e gli esempi che aspettano una fase dopo: uno per cartella di prove. */
  readonly byEye: readonly TextFile[]
  readonly later: readonly TextFile[]
}
export interface Missing { readonly code: string; readonly round: string; readonly workshop: string }
export interface Count {
  /** Ciò che non torna fra i documenti, o fra i documenti e le prove. Se c'è qualcosa ci si ferma sempre. */
  readonly wrong: readonly string[]
  /** Quante regole ha la fase, senza quelle che non danno lavoro. */
  readonly rules: number
  readonly missing: readonly Missing[]
  readonly examples: readonly string[]
  readonly byEye: readonly { readonly code: string; readonly why: string }[]
}

const WORKSHOPS = ['Basi', 'Regole', 'Modelli', 'Negozio 3D', 'Sito e tablet', 'Account e server', 'Barre e tablet', 'nessuno']
const ROUNDS = /^(basi|sosta|\d|nessuno)$/
const NOBODY = 'nessuno'
const HEADER = 'codice;giro;officina;anche'

/** Da quale fase c'è una regola. Un esempio non lo dice, e una regola che non lo dice è uno sbaglio. */
type Rules = ReadonlyMap<string, number | 'example' | 'unknown'>

const RULE = /^\*\*([A-Z]{2}-(E?)\d+) · /, PHASE = /`fase (\d)[ ·`]/
const lines = (text: string): string[] => text.split(/\r?\n/)

/** Una regola comincia una riga, con il codice in grassetto; la sua fase è alla fine della stessa riga. */
function readChapters(files: readonly TextFile[], wrong: string[]): Rules {
  const rules = new Map<string, number | 'example' | 'unknown'>()
  for (const { name, text } of files) for (const [i, line] of lines(text).entries()) {
    const [, code, example] = RULE.exec(line) ?? []
    if (!code) continue
    const phase = PHASE.exec(line)?.[1]
    if (rules.has(code)) wrong.push(`${name}, riga ${i + 1}: ${code} c'è già`)
    if (!example && !phase) wrong.push(`${name}, riga ${i + 1}: ${code} non dice da quale fase c'è`)
    rules.set(code, example ? 'example' : phase ? Number(phase) : 'unknown')
  }
  return rules
}

/** Di ogni regola di una fase, il giro e l'officina. Ci devono essere le stesse dei capitoli, né una di più né una di meno. */
function readPlan({ name, text }: TextFile, phase: number, rules: Rules, wrong: string[]): Missing[] {
  const [header, ...rows] = lines(text)
  if (header !== HEADER) wrong.push(`${name}: la prima riga dev'essere «${HEADER}»`)
  const plan = new Map<string, Missing>()
  for (const [i, row] of rows.entries()) {
    if (!row) continue
    const [code, round = '', workshop = ''] = row.split(';'), where = `${name}, riga ${i + 2}`, from = rules.get(code)
    if (plan.has(code)) wrong.push(`${where}: ${code} c'è già`)
    if (from === undefined || from === 'example') wrong.push(`${where}: nei capitoli ${code} non c'è`)
    else if (from !== phase && from !== 'unknown') wrong.push(`${where}: nei capitoli ${code} è della fase ${from}`)
    if (!WORKSHOPS.includes(workshop)) wrong.push(`${where}: «${workshop}» non è un'officina`)
    if (!ROUNDS.test(round)) wrong.push(`${where}: «${round}» non è un giro`)
    plan.set(code, { code, round, workshop })
  }
  for (const [code, from] of rules) if (from === phase && !plan.has(code)) wrong.push(`${name}: manca ${code}, che nei capitoli è della fase ${phase}`)
  return [...plan.values()]
}

const TEST_NAME = /(?<![\w.])test\(\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`)/g
const STARTS_WITH_CODE = /^[A-Z]{2}-E?\d/, CODES = /^[A-Z]{2}-E?\d+(?:(?:, | e )[A-Z]{2}-E?\d+)*(?=: )/

/** I codici con cui comincia il nome di una prova. Un nome scritto male si dice: se no quella regola sembrerebbe senza prova. */
function readTests(files: readonly TextFile[], rules: Rules, wrong: string[]): ReadonlySet<string> {
  const tested = new Set<string>()
  for (const { name, text } of files) {
    // le righe di commento non sono prove; `test.skip` e `test.todo` non le prende il disegno qui sopra
    const code = lines(text).filter((line) => !line.trimStart().startsWith('//')).join('\n')
    for (const [, single, double, back] of code.matchAll(TEST_NAME)) {
      const title = single ?? double ?? back
      if (!STARTS_WITH_CODE.test(title)) continue
      const codes = CODES.exec(title)?.[0].split(/, | e /)
      if (!codes) wrong.push(`${name}: «${title}»: prima dei due punti vanno solo i codici, uno per uno, con «, » o « e » in mezzo`)
      for (const one of codes ?? []) {
        if (!rules.has(one)) wrong.push(`${name}: «${title}»: nei capitoli ${one} non c'è`)
        tested.add(one)
      }
    }
  }
  return tested
}

function readJson(files: readonly TextFile[], wrong: string[]): [file: string, code: string, value: unknown][] {
  return files.flatMap(({ name, text }) => {
    let value: unknown
    try {
      value = JSON.parse(text)
    } catch (error) {
      wrong.push(`${name}: non si legge (${String(error)})`)
    }
    return Object.entries(value ?? {}).map(([code, about]): [string, string, unknown] => [name, code, about])
  })
}

export function countMissing({ chapters, plans, tests, byEye, later }: Sources): Count {
  const wrong: string[] = [], rules = readChapters(chapters, wrong)
  const plan = plans.flatMap((file, i) => readPlan(file, i + 1, rules, wrong)).filter(({ workshop }) => workshop !== NOBODY)
  const tested = readTests(tests, rules, wrong)

  const looked: { code: string; why: string }[] = []
  for (const [file, code, why] of readJson(byEye, wrong)) {
    if (typeof rules.get(code) !== 'number') wrong.push(`${file}: ${code} non è una regola dei capitoli`)
    else if (typeof why !== 'string' || !why) wrong.push(`${file}: di ${code} manca il perché`)
    else looked.push({ code, why })
  }
  const waiting = new Set<string>()
  for (const [file, code, about] of readJson(later, wrong)) {
    const { from, why } = (about ?? {}) as { from?: unknown; why?: unknown }
    if (rules.get(code) !== 'example') wrong.push(`${file}: ${code} non è un esempio dei capitoli`)
    else if (typeof from !== 'number' || typeof why !== 'string' || !why) wrong.push(`${file}: di ${code} servono «from», la fase da cui vale, e «why», il perché`)
    else if (from > plans.length) waiting.add(code)
  }

  const seen = new Set([...tested, ...looked.map(({ code }) => code)])
  return {
    wrong, rules: plan.length, byEye: looked,
    missing: plan.filter(({ code }) => !seen.has(code)),
    examples: [...rules].filter(([code, from]) => from === 'example' && !tested.has(code) && !waiting.has(code)).map(([code]) => code),
  }
}

/** In che ordine si fanno i giri. */
const orderOf = (round: string): number => ['basi', 'sosta', '1', '2', '3', '4'].indexOf(round)
/** Un elenco in righe non troppo lunghe. */
function wrap(words: readonly string[], width = 116): string[] {
  const rows: string[] = []
  for (const word of words) {
    const last = rows.at(-1)
    if (last !== undefined && last.length + word.length < width) rows[rows.length - 1] = `${last} ${word}`
    else rows.push(`  ${word}`)
  }
  return rows
}

/** Che cosa resta da fare, giro per giro e officina per officina. */
function show({ rules, missing, examples, byEye }: Count, phase: number): string[] {
  const groups = new Map<string, Missing[]>()
  for (const one of missing) {
    const key = `${/^\d$/.test(one.round) ? `giro ${one.round}` : one.round} · ${one.workshop}`
    groups.set(key, [...(groups.get(key) ?? []), one])
  }
  const sorted = [...groups].sort(([, [a]], [, [b]]) => orderOf(a.round) - orderOf(b.round))
  return [
    `Fase ${phase}: ${rules} regole da costruire, ${missing.length ? `${missing.length} senza prova` : 'tutte con la loro prova'}.`,
    ...sorted.flatMap(([title, group]) => [`${title} (${group.length})`, ...wrap(group.map(({ code }) => code))]),
    ...(examples.length ? [`Esempi che devono tornare, senza prova (${examples.length})`, ...wrap(examples)] : []),
    ...(byEye.length ? [`Da guardare a occhio (${byEye.length})`, ...byEye.map(({ code, why }) => `  ${code}: ${why}`)] : []),
  ]
}

/** Ciò che il comando scrive, e se finisce con un errore: sempre se i documenti non vanno d'accordo, con `--all` se resta qualcosa. */
export function answer(count: Count, phase: number, all: boolean): { readonly text: string; readonly stop: boolean } {
  if (count.wrong.length) return { text: ['Le regole non tornano:', ...count.wrong.map((one) => `  ${one}`)].join('\n'), stop: true }
  const stop = all && count.missing.length + count.examples.length > 0
  const end = stop ? [`La fase ${phase} non è finita: mancano le prove di ${count.missing.length} regole e di ${count.examples.length} esempi.`] : []
  return { text: [...show(count, phase), ...end].join('\n'), stop }
}
