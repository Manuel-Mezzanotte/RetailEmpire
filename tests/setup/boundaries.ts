// Il controllo dei confini fra le cartelle, con la tabella di docs/TECNICA.md, 3. Lo usano tests/boundaries.test.ts, che
// guarda i file veri, e le sue prove a caso. Gli import si leggono con il compilatore di TypeScript, non con espressioni
// regolari: così un commento, o un a capo dentro un import, non li nasconde.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

export const ROOT = path.resolve(import.meta.dirname, '../..')
const SRC = path.join(ROOT, 'src')

/** Le porte di una cartella che un'altra può usare, senza estensione. `*`: qualunque file. */
type Doors = readonly string[]
const ANY: Doors = ['*']
const INDEX: Doors = ['index']
const CLIENT: Doors = ['client']
const RULES: Doors = ['index', 'placement/index']
/** L'elenco dei modelli pronti: il gioco lo porta con sé, così sa a che indirizzo chiederne uno. */
const MODELS: Doors = ['models/index.json']

const NODE = /^node:/
const THREE = /^three(\/|$)/
const REACT = /^react(-dom)?(\/|$)/
const NEXT = /^next(\/|$)/
const PARTS = [/^@base-ui\/react(\/|$)/, /^class-variance-authority$/, /^cn$/, /^lucide-react$/]
const DATA = [/^@prisma\//, /^better-auth(\/|$)/, /^zod(\/|$)/, /^pg$/, /^server-only$/]

interface Rights {
  /** Le cartelle che può usare, oltre alla propria, e da quali porte. */
  readonly folders: Readonly<Record<string, Doors>>
  /** I pacchetti che può importare. */
  readonly packages: readonly RegExp[]
}

const EVERY_DOOR = {
  shared: ANY, catalog: INDEX, rules: RULES, runtime: CLIENT, ready: INDEX, world: INDEX, audio: INDEX, ui: INDEX, text: INDEX,
  save: CLIENT, server: INDEX, 'stand-in': ['rules/index', 'world/index', 'server/index'], public: MODELS,
} as const

/** La tabella: una riga per cartella. Una cartella che qui non c'è non può esistere. */
const TABLE: Readonly<Record<string, Rights>> = {
  shared: { folders: {}, packages: [] },
  catalog: { folders: { shared: ANY }, packages: [] },
  rules: { folders: { shared: ANY, catalog: INDEX }, packages: [] },
  runtime: { folders: { shared: ANY, catalog: INDEX, rules: RULES }, packages: [] },
  ready: { folders: { shared: ANY, catalog: INDEX, rules: RULES }, packages: [] },
  // il negozio 3D conosce delle regole solo il controllo della posa
  world: { folders: { shared: ANY, catalog: INDEX, text: INDEX, rules: ['placement/index'], public: MODELS }, packages: [THREE] },
  audio: { folders: { shared: ANY }, packages: [] },
  text: { folders: { shared: ANY, catalog: INDEX }, packages: [] },
  save: { folders: { shared: ANY }, packages: [] },
  ui: {
    folders: { shared: ANY, catalog: INDEX, text: INDEX, runtime: CLIENT, world: INDEX, audio: INDEX, save: CLIENT },
    packages: [REACT, ...PARTS],
  },
  // il sito non sa giocare: non usa mai le regole
  server: { folders: { shared: ANY, generated: ANY }, packages: [NODE, NEXT, ...DATA] },
  app: { folders: { ui: INDEX, server: INDEX, text: INDEX, shared: ANY }, packages: [REACT, NEXT] },
  proxy: { folders: { server: ['security-headers'], shared: ANY }, packages: [NEXT] },
  // una strada sola, quella dei modelli (docs/TECNICA.md, 14), che non ha bisogno né dell'accesso né del database
  pages: { folders: { server: ['models'], shared: ANY }, packages: [NEXT] },
  // Le pagine di sviluppo e le controfigure usano tutto, ma sempre dalle porte; loro non le può usare nessun altro. Le
  // pagine di sviluppo hanno un processo delle regole tutto loro, con dentro le partite pronte e i comandi di sviluppo.
  dev: { folders: { ...EVERY_DOOR, runtime: ['client', 'worker'] }, packages: [REACT, NEXT, THREE, NODE, ...PARTS] },
  'stand-in': { folders: EVERY_DOOR, packages: [REACT, THREE, ...PARTS] },
  // i comandi girano in Node. `catalog/fits`: i controlli del catalogo girano prima che ci sia il file generato, che `catalog/index` importa
  'scripts/rules': {
    folders: { shared: ANY, catalog: ['index', 'fits'], rules: RULES, ready: INDEX, text: INDEX, 'stand-in': ['rules/index'] },
    packages: [NODE],
  },
  'scripts/models': { folders: { shared: ANY }, packages: [NODE] },
  // `app/site`: costruisce il gioco, lo accende per il tempo di una misura e lo spegne; `app/commands`: che cosa fa un comando se lo si ferma
  'scripts/world': {
    folders: { shared: ANY, catalog: INDEX, text: INDEX, rules: ['placement/index'], 'scripts/app': ['site', 'commands'] },
    packages: [NODE, THREE, /^playwright-core$/],
  },
  'scripts/app': { folders: { shared: ANY, server: ANY, generated: ANY }, packages: [NODE, ...DATA, /^playwright-core$/, /^dotenv(\/|$)/] },
  // next.config.ts, che chiede a git la versione del gioco, e prisma.config.ts
  root: { folders: { server: ['security-headers'] }, packages: [NEXT, /^prisma\//, /^dotenv(\/|$)/, /^node:child_process$/] },
}

/** La cartella a cui appartiene un file, e il suo nome là dentro senza estensione. Niente se è fuori dal progetto. */
export function placeOf(file: string): { folder: string; name: string } | null {
  const parts = path.relative(ROOT, file).split(path.sep)
  if (parts[0] === '..' || parts[0] === 'node_modules') return null
  const nameFrom = (from: number) => parts.slice(from).join('/').replace(/\.(dev\.)?[cm]?tsx?$/, '')
  if (parts.length === 1) return { folder: 'root', name: nameFrom(0) }
  if (parts[0] === 'scripts') return { folder: `scripts/${parts[1]}`, name: nameFrom(2) }
  if (parts[0] !== 'src') return { folder: parts[0], name: nameFrom(1) }
  if (parts.length === 2) return { folder: nameFrom(1), name: '' }
  if (parts[1] === 'app' && parts[2] === 'dev') return { folder: 'dev', name: nameFrom(3) }
  return { folder: parts[1], name: nameFrom(2) }
}

export function sourceFiles(dir: string, wanted = /\.[cm]?tsx?$/): string[] {
  if (!existsSync(dir)) return []
  const found: string[] = []
  for (const name of readdirSync(dir).sort()) {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) found.push(...sourceFiles(full, wanted))
    else if (wanted.test(name)) found.push(full)
  }
  return found
}

interface Mentions {
  /** I moduli nominati: import, export … from, import(), require() e new URL(…, import.meta.url). */
  modules: string[]
  /** Le direttive `/// <reference …>`: non se ne usano, perché aprono una porta che gli import non hanno. */
  references: string[]
  /** Gli import il cui nome non è scritto per esteso: non si può sapere che cosa caricano. */
  computedImports: number
}

/**
 * Si legge l'albero del file, non le sue parole: chi legge le parole scambia un'espressione regolare per un commento o per un
 * testo, e da lì in poi non vede più gli import.
 */
export function mentionsOf(source: string, fileName = 'file.ts'): Mentions {
  const tree = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true)
  const references = [...tree.referencedFiles, ...tree.typeReferenceDirectives, ...tree.libReferenceDirectives].map((reference) => reference.fileName)
  const modules = new Set<string>()
  let computedImports = 0
  const name = (node: ts.Node | undefined): void => {
    if (node && ts.isStringLiteralLike(node)) modules.add(node.text)
    else computedImports += 1
  }
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) name(node.moduleSpecifier)
    else if (ts.isExportDeclaration(node) && node.moduleSpecifier) name(node.moduleSpecifier)
    else if (ts.isExternalModuleReference(node)) name(node.expression)
    else if (ts.isImportTypeNode(node)) name(ts.isLiteralTypeNode(node.argument) ? node.argument.literal : undefined)
    else if (ts.isModuleDeclaration(node) && ts.isStringLiteral(node.name)) name(node.name)
    // new URL('./file', import.meta.url) è il modo in cui si nomina il file di un processo separato: conta come un import
    else if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'URL') {
      if (node.arguments?.[1]?.getText(tree) === 'import.meta.url') name(node.arguments[0])
    } else if (ts.isCallExpression(node)) {
      const called = node.expression
      if (called.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(called) && called.text === 'require')) name(node.arguments[0])
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return { modules: [...modules], references, computedImports }
}

/**
 * I file importati senza chiederne niente (`import './qualcosa'`). In package.json `sideEffects` promette che nessun file fa
 * qualcosa solo perché lo si importa: chi costruisce il gioco un import così lo salta, e senza dirlo. Restano gli stili, che lì
 * sono scritti, e `server-only`, che è un pacchetto e ferma la costruzione se un file del server finisce nel browser.
 */
export function namelessImports(source: string, fileName = 'file.ts'): string[] {
  const tree = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true)
  return tree.statements.flatMap((node) => {
    if (!ts.isImportDeclaration(node) && !ts.isExportDeclaration(node)) return []
    // `export * from` non ha nomi, ma prende tutto
    const asked = ts.isImportDeclaration(node) ? [node.importClause?.name, node.importClause?.namedBindings] : [node.exportClause ?? node]
    const nothing = asked.every((names) => !names || ((ts.isNamedImports(names) || ts.isNamedExports(names)) && names.elements.length === 0))
    const from = node.moduleSpecifier
    return nothing && from && ts.isStringLiteral(from) && from.text !== 'server-only' && !from.text.endsWith('.css') ? [from.text] : []
  })
}

/** Il file nominato da un import, senza estensione, o il nome di un pacchetto. */
function targetOf(file: string, specifier: string): { file: string } | { package: string } {
  if (specifier.startsWith('.')) return { file: path.resolve(path.dirname(file), specifier) }
  if (specifier.startsWith('@/')) return { file: path.join(SRC, specifier.slice(2)) }
  return { package: specifier }
}

/** I confini violati da un file, dato il suo percorso e il suo testo. */
export function boundaryProblems(file: string, source: string): string[] {
  const where = path.relative(ROOT, file)
  const here = placeOf(file)
  const rights = here && TABLE[here.folder]
  if (!here || !rights) return [`${where}: la cartella «${here?.folder ?? where}» non è nella tabella di docs/TECNICA.md, 3`]

  const problems: string[] = []
  const { modules, references, computedImports } = mentionsOf(source, file)
  for (const reference of references) problems.push(`${where}: la direttiva «/// <reference ${reference}>» non è permessa`)
  if (computedImports > 0) problems.push(`${where}: c'è un import il cui nome non è scritto per esteso`)

  for (const specifier of modules) {
    const target = targetOf(file, specifier)
    if ('package' in target) {
      if (!rights.packages.some((allowed) => allowed.test(target.package))) problems.push(`${where}: il pacchetto «${specifier}» non è permesso in ${here.folder}`)
      continue
    }
    const there = placeOf(target.file)
    if (!there) {
      problems.push(`${where}: «${specifier}» esce dal progetto`)
      continue
    }
    if (there.folder === here.folder) continue
    const doors = rights.folders[there.folder]
    if (!doors) problems.push(`${where}: «${specifier}» porta ${here.folder} dentro ${there.folder}, che non può usare`)
    else if (!doors.includes('*') && !doors.includes(there.name) && !doors.includes(there.name === '' ? 'index' : `${there.name}/index`)) {
      problems.push(`${where}: «${specifier}» non passa dalla porta di ${there.folder} (${doors.join(', ')})`)
    }
  }
  return problems
}

// Nomi che nelle regole non devono comparire: portano dentro il caso, l'orologio, la rete o le abitudini del computer. Ne
// basterebbe uno perché stesso inizio e stesse mosse non diano più la stessa partita.
const FORBIDDEN_NAMES = new Set([
  'Date', 'performance', 'Intl', 'crypto', 'Temporal',
  'setTimeout', 'setInterval', 'setImmediate', 'requestAnimationFrame', 'requestIdleCallback', 'queueMicrotask',
  'navigator', 'window', 'self', 'document', 'globalThis', 'global', 'process', 'localStorage', 'sessionStorage', 'indexedDB',
  'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'BroadcastChannel', 'Worker', 'require', 'eval', 'Function',
])
/** Le sole funzioni di Math che ogni browser calcola uguali (docs/tecnica/regole.md, 5). */
const ALLOWED_MATH = new Set(['floor', 'ceil', 'trunc', 'round', 'abs', 'sign', 'min', 'max', 'imul'])
/** Parole che dipendono dalla lingua del computer, o che arrotondano a modo loro. */
const FORBIDDEN_METHOD = /^(toLocale.*|localeCompare|toFixed)$/


/** Ciò che in regole, catalogo e formati comuni non può stare (docs/TECNICA.md, 3). */
export function impurities(source: string): string[] {
  const found: string[] = []
  const tree = ts.createSourceFile('rules.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const report = (node: ts.Node, what: string) => found.push(`riga ${tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1}: ${what}`)

  /** Subito dopo c'è `.sort(confronto)`: allora l'ordine delle chiavi non conta più. */
  const sortedAtOnce = (call: ts.CallExpression): boolean => {
    const access = call.parent
    if (!ts.isPropertyAccessExpression(access) || access.expression !== call || !/^(sort|toSorted)$/.test(access.name.text)) return false
    return ts.isCallExpression(access.parent) && access.parent.arguments.length > 0
  }

  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node)) {
      const parent = node.parent
      const isPropertyName =
        (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
        (ts.isQualifiedName(parent) && parent.right === node) ||
        ((ts.isPropertyAssignment(parent) || ts.isPropertySignature(parent) || ts.isPropertyDeclaration(parent) || ts.isMethodSignature(parent)) && parent.name === node)
      if (!isPropertyName && FORBIDDEN_NAMES.has(node.text)) report(node, node.text)
      if (!isPropertyName && node.text === 'Math') {
        // Math va bene solo come «Math.qualcosa», e solo per ciò che ogni browser calcola uguale
        if (!(ts.isPropertyAccessExpression(parent) && parent.expression === node)) report(node, 'Math usato come valore')
        else if (!ALLOWED_MATH.has(parent.name.text)) report(node, `Math.${parent.name.text}`)
      }
      if (isPropertyName && ts.isPropertyAccessExpression(parent) && FORBIDDEN_METHOD.test(node.text)) report(node, node.text)
    }
    if (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression) && FORBIDDEN_METHOD.test(node.argumentExpression.text)) {
      report(node, node.argumentExpression.text)
    }
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.AsteriskAsteriskToken, ts.SyntaxKind.AsteriskAsteriskEqualsToken].includes(node.operatorToken.kind)) report(node, 'l’operatore **')
    if (ts.isForInStatement(node)) report(node, 'for…in')
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const { expression: of, name } = node.expression
      if (ts.isIdentifier(of) && of.text === 'Object' && /^(keys|values|entries|getOwnPropertyNames)$/.test(name.text) && !sortedAtOnce(node)) {
        report(node, `Object.${name.text} senza un sort accanto`)
      }
      if (/^(sort|toSorted)$/.test(name.text) && node.arguments.length === 0) report(node, `${name.text}() senza un confronto`)
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return found
}

/** I numeri scritti a mano dentro una regola: si accettano solo 0, 1, 2 e −1. Il resto viene dal catalogo. */
export function handWrittenNumbers(source: string): string[] {
  const found: string[] = []
  const tree = ts.createSourceFile('rules.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const visit = (node: ts.Node): void => {
    if (ts.isNumericLiteral(node) || ts.isBigIntLiteral(node)) {
      const minus = ts.isPrefixUnaryExpression(node.parent) && node.parent.operator === ts.SyntaxKind.MinusToken
      const value = Number(node.text.replace(/n$/, '')) * (minus ? -1 : 1)
      if (!(value === 0 && !minus) && value !== 1 && value !== 2 && value !== -1) {
        found.push(`riga ${tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1}: ${minus ? '−' : ''}${node.getText(tree)}`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return found
}

/** I punti in cui un errore viene preso e non viene né rilanciato, né dato a chi aspetta, né passato a report() (docs/TECNICA.md, 8). */
export function swallowedErrors(source: string): string[] {
  const found: string[] = []
  const tree = ts.createSourceFile('file.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)

  /** Le funzioni di questo file, per nome: chi prende un errore può darlo a una di loro, che poi lo passa a report(). */
  const local = new Map<string, ts.Node>()
  const collect = (node: ts.Node): void => {
    if (ts.isFunctionDeclaration(node) && node.name && node.body) local.set(node.name.text, node.body)
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) {
      local.set(node.name.text, node.initializer.body)
    }
    ts.forEachChild(node, collect)
  }
  collect(tree)

  /** Il secondo nome di `new Promise((resolve, reject) => …)`: chi lo chiama, o lo passa, manda l'errore a chi aspetta. */
  const isReject = (node: ts.Identifier): boolean => {
    for (let up: ts.Node = node.parent; up; up = up.parent) {
      if (!(ts.isArrowFunction(up) || ts.isFunctionExpression(up)) || !ts.isNewExpression(up.parent) || up.parent.expression.getText(tree) !== 'Promise') continue
      if (up.parameters[1]?.name.getText(tree) === node.text) return true
    }
    return false
  }
  const following = new Set<string>()
  /** Una funzione che, ricevuto l'errore, non lo perde. */
  const keeps = (node: ts.Node): boolean => {
    if (ts.isPropertyAccessExpression(node)) return node.name.text === 'report'
    if (!ts.isIdentifier(node)) return ts.isArrowFunction(node) || ts.isFunctionExpression(node) ? answers(node.body) : false
    if (node.text === 'report' || isReject(node)) return true
    const body = local.get(node.text)
    if (!body || following.has(node.text)) return false
    following.add(node.text)
    const kept = answers(body)
    following.delete(node.text)
    return kept
  }
  const answers = (node: ts.Node): boolean =>
    ts.isThrowStatement(node) || (ts.isCallExpression(node) && node.arguments.length > 0 && keeps(node.expression)) || (ts.forEachChild(node, (child) => answers(child) || undefined) ?? false)

  const flag = (node: ts.Node) => found.push(`riga ${tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1}`)
  const visit = (node: ts.Node): void => {
    if (ts.isCatchClause(node) && !answers(node.block)) flag(node)
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      // promessa.catch(gestore) e promessa.then(poi, gestore)
      const handler = node.expression.name.text === 'catch' ? node.arguments[0] : node.expression.name.text === 'then' ? node.arguments[1] : undefined
      if (handler && !keeps(handler)) flag(node.expression.name)
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return found
}

/** I testi scritti in un file: quelli fra apici, e i pezzi fissi di quelli con dentro un calcolo. Non i commenti. */
export function textsOf(source: string): string[] {
  const texts: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node) || ts.isJsxText(node)) texts.push(node.text)
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile('file.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX))
  return texts
}

export const read = (file: string): string => readFileSync(file, 'utf8')
