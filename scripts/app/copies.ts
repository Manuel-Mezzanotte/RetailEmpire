// Le copie di lavoro e le loro porte: la tabella di docs/TECNICA.md, 17. Così tutti provano nello stesso momento.
import { statSync } from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'

interface Ports {
  /** Il sito in sviluppo, `npm run dev`. */
  readonly dev: number
  /** Il sito costruito, `npm start`: lo accendono anche le prove. */
  readonly start: number
  readonly database: number
}

export const COPIES: Readonly<Record<string, Ports>> = {
  main: { dev: 3010, start: 3011, database: 55439 },
  rules: { dev: 3020, start: 3021, database: 55440 },
  models: { dev: 3030, start: 3031, database: 55441 },
  world: { dev: 3040, start: 3041, database: 55442 },
  app: { dev: 3050, start: 3051, database: 55443 },
  merge: { dev: 3060, start: 3061, database: 55444 },
  account: { dev: 3070, start: 3071, database: 55445 },
  core: { dev: 3080, start: 3081, database: 55446 },
  'test-a': { dev: 3090, start: 3091, database: 55447 },
  'test-b': { dev: 3100, start: 3101, database: 55448 },
  scene: { dev: 3110, start: 3111, database: 55449 },
  sounds: { dev: 3120, start: 3121, database: 55450 },
  cards: { dev: 3140, start: 3141, database: 55452 },
}

/** Il nome della copia dal suo percorso: `.worktrees/rules` è `rules`, ogni altra cartella è quella principale. */
export function copyName(folder: string): string {
  return path.basename(path.dirname(folder)) === '.worktrees' ? path.basename(folder) : 'main'
}

/** Ciò che nel .env cambia da una copia all'altra. Il resto è uguale per tutte, in .env.example. */
export function copySettings(copy: string): Record<string, string> {
  if (!Object.hasOwn(COPIES, copy)) throw new Error(`La copia «${copy}» non ha le sue porte: si aggiungono alla tabella di docs/TECNICA.md, 17, e a scripts/app/copies.ts.`)
  const { dev, start, database } = COPIES[copy]
  const server = `postgresql://retail_empire:retail_empire@127.0.0.1:${database}`
  return {
    COMPOSE_PROJECT_NAME: `retail-empire-${copy}`,
    DEV_PORT: String(dev),
    START_PORT: String(start),
    DATABASE_PORT: String(database),
    DATABASE_URL: `${server}/retail_empire`,
    TEST_DATABASE_URL: `${server}/retail_empire_test`,
    BETTER_AUTH_URL: `http://localhost:${dev}`,
    COOKIE_PREFIX: `retail-empire-${copy}`,
  }
}

const SECRET_PLACEHOLDER = 'replace_with_random_auth_secret'
const settingName = (line: string) => /^([A-Z][A-Z0-9_]*)=/.exec(line)?.[1]

/**
 * Il .env di una copia. Se non c'è nasce da .env.example; se c'è si aggiunge solo ciò che manca, senza toccare il resto:
 * chi ha cambiato un valore a mano lo ritrova. `added` sono i nomi aggiunti, mai i valori: lì dentro c'è un segreto.
 */
export function fillEnv(example: string, current: string | null, settings: Readonly<Record<string, string>>, secret: string): { text: string; added: string[] } {
  const wanted = example.split('\n').map((line) => {
    const name = settingName(line)
    return name && Object.hasOwn(settings, name) ? `${name}=${settings[name]}` : line
  })
  if (current === null) return { text: wanted.join('\n').replace(SECRET_PLACEHOLDER, secret), added: wanted.flatMap((line) => settingName(line) ?? []) }
  const known = new Set(current.split('\n').map(settingName))
  const missing = wanted.filter((line) => settingName(line) && !known.has(settingName(line)))
  const text = missing.length ? `${current.replace(/\n*$/, '\n')}${missing.join('\n')}\n` : current
  return { text: text.replace(SECRET_PLACEHOLDER, secret), added: missing.flatMap((line) => settingName(line) ?? []) }
}

/** I valori del .env che non sono quelli di questa copia: di solito perché è .env.example copiato a mano, con le porte della cartella principale. */
export function otherValues(env: string, settings: Readonly<Record<string, string>>): string[] {
  const written = parseEnv(env)
  return Object.keys(settings).filter((name) => Object.hasOwn(written, name) && written[name] !== settings[name])
}

/** Un'altra cartella, fra queste. Una che non c'è più non conta: vuol dire che la copia è stata spostata. */
export function otherFolder(folders: readonly string[], root: string): string | undefined {
  // si guarda la cartella e non come è scritta: sul Mac la stessa si può scrivere in più modi
  const here = statSync(root)
  return folders.find((folder) => {
    const there = statSync(folder, { throwIfNoEntry: false })
    return there && (there.ino !== here.ino || there.dev !== here.dev)
  })
}
