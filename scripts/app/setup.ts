// `npm run setup`: prepara questa copia del progetto, dopo `npm ci`. Crea il .env, controlla il Chromium delle prove, accende
// il database e lo mette in pari. Rifarlo non rompe niente: fa solo ciò che manca. Serve anche per riaccendere il database
// dopo aver spento il Mac, e dopo un'unione che porta una migrazione (docs/TECNICA.md, 13 e 17).
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'
import pg from 'pg'
import { chromium } from 'playwright-core'
import { copyName, copySettings, fillEnv, otherFolder, otherValues } from './copies'

const ROOT = path.resolve(import.meta.dirname, '../..')
process.chdir(ROOT)

function stopHere(why: string): never {
  console.error(`\nMi fermo qui: ${why}`)
  process.exit(1)
}

function step(what: string, command: string, args: string[], hint = ''): void {
  console.log(`\n${what}`)
  // niente avvisi di versioni nuove: qui i pacchetti hanno la versione esatta (docs/TECNICA.md, 2)
  const { status } = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, CHECKPOINT_DISABLE: '1', PRISMA_HIDE_UPDATE_MESSAGE: '1' } })
  if (status !== 0) stopHere(`${what.toLowerCase()} non è riuscito.${hint && ` ${hint}`}`)
}

/** Ciò che Docker elenca, una riga per cosa. */
function docker(...args: string[]): string[] {
  const { status, stdout } = spawnSync('docker', args, { encoding: 'utf8' })
  return status === 0 ? stdout.split('\n').filter(Boolean) : stopHere('Docker non risponde. Aprilo e riprova.')
}

const copy = copyName(ROOT), settings = copySettings(copy)
const existing = existsSync('.env') ? readFileSync('.env', 'utf8') : null
const { text, added } = fillEnv(readFileSync('.env.example', 'utf8'), existing, settings, randomBytes(32).toString('base64url'))
const others = otherValues(text, settings)
if (others.length) console.log(`Nel .env questi valori non sono quelli di questa copia, «${copy}»: ${others.join(', ')}. Se non li hai cambiati tu, cancella il .env e rilancia.`)

// Una copia scaricata altrove ha il nome e le porte della cartella principale: userebbe le sue partite, e chi poi la pulisce le cancellerebbe.
// Si guarda prima di scrivere il .env, perché chi ce l'ha già quel database lo usa
const name = parseEnv(text).COMPOSE_PROJECT_NAME, ofThisName = ['--filter', `label=com.docker.compose.project=${name}`]
const folders = docker('ps', '--all', ...ofThisName, '--format', '{{.Label "com.docker.compose.project.working_dir"}}')
const owner = otherFolder(folders, ROOT), apart = 'dai a questa cartella un nome e delle porte sue, nel .env (docs/TECNICA.md, 17).'
if (owner) stopHere(`il database «${name}» è della cartella ${owner}. Da qui useresti le sue partite, e pulendo le cancelleresti.\nPer tenerne due, ${apart}`)
if (existing === null && !folders.length && docker('volume', 'ls', '--quiet', ...ofThisName).length) {
  stopHere(`c'è già un database «${name}», e questa cartella non lo ha mai usato: può avere dentro le partite di un'altra.\nSe è il suo, crea un .env vuoto e rilancia. Se no, ${apart}`)
}

if (text !== existing) writeFileSync('.env', text, { mode: 0o600 })
if (existing === null) console.log(`Creato il .env di questa copia, «${copy}».`)
else console.log(added.length ? `Aggiunte al .env: ${added.join(', ')}.` : 'Il .env c’è già.')
process.loadEnvFile('.env')

// quella cartella è comune a tutti i progetti del Mac, e un altro può averla cambiata
if (existsSync(chromium.executablePath())) console.log('Il Chromium delle prove c’è.')
else console.log('Manca il Chromium delle prove. Si scarica con: npx playwright-core install chromium')

// spostata la cartella, Docker si ricorda ancora quella di prima: il contenitore si rifà, e i dati restano
const moved = folders.some((folder) => !existsSync(folder))
step('Accendo il database', 'docker', ['compose', 'up', '--detach', '--wait', ...(moved ? ['--force-recreate'] : []), 'postgres'], 'Se in questa copia c’è un altro npm run setup in corso, aspetta che finisca e rilancia.')

// le prove del server hanno un database loro: così non toccano mai la partita di chi sviluppa
const testDatabase = new URL(process.env.TEST_DATABASE_URL ?? '').pathname.slice(1)
const server = new pg.Client({ connectionString: process.env.DATABASE_URL })
await server.connect()
const { rowCount } = await server.query('SELECT 1 FROM pg_database WHERE datname = $1', [testDatabase])
if (!rowCount) await server.query(`CREATE DATABASE ${server.escapeIdentifier(testDatabase)}`)
await server.end()

const prisma = 'node_modules/.bin/prisma'
step('Metto in pari le tabelle', prisma, ['migrate', 'deploy'])
step('Rifaccio il client del database', prisma, ['generate', '--no-hints'])

console.log(`\nPronto. Il gioco si apre con npm run dev, su http://localhost:${process.env.DEV_PORT}`)
