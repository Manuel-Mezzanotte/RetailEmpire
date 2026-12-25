// `npm run setup`: prepara questa copia del progetto, dopo `npm ci`. Crea il .env, controlla il Chromium delle prove, accende
// il database e lo mette in pari. Rifarlo non rompe niente: fa solo ciò che manca. Serve anche per riaccendere il database
// dopo aver spento il Mac, e dopo un'unione che porta una migrazione (docs/TECNICA.md, 13 e 17).
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import pg from 'pg'
import { chromium } from 'playwright-core'
import { copyName, copySettings, fillEnv } from './copies'

const ROOT = path.resolve(import.meta.dirname, '../..')
process.chdir(ROOT)

function step(what: string, command: string, args: string[], hint = ''): void {
  console.log(`\n${what}`)
  // niente avvisi di versioni nuove: qui i pacchetti hanno la versione esatta (docs/TECNICA.md, 2)
  const { status } = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, CHECKPOINT_DISABLE: '1', PRISMA_HIDE_UPDATE_MESSAGE: '1' } })
  if (status === 0) return
  console.error(`\nMi fermo qui: ${what.toLowerCase()} non è riuscito.${hint && ` ${hint}`}`)
  process.exit(1)
}

const copy = copyName(ROOT)
const existing = existsSync('.env') ? readFileSync('.env', 'utf8') : null
const { text, added } = fillEnv(readFileSync('.env.example', 'utf8'), existing, copySettings(copy), randomBytes(32).toString('base64url'))
if (text !== existing) writeFileSync('.env', text, { mode: 0o600 })
if (existing === null) console.log(`Creato il .env di questa copia, «${copy}».`)
else console.log(added.length ? `Aggiunte al .env: ${added.join(', ')}.` : 'Il .env c’è già.')
process.loadEnvFile('.env')

// quella cartella è comune a tutti i progetti del Mac, e un altro può averla cambiata
if (existsSync(chromium.executablePath())) console.log('Il Chromium delle prove c’è.')
else console.log('Manca il Chromium delle prove. Si scarica con: npx playwright-core install chromium')

step('Accendo il database', 'docker', ['compose', 'up', '--detach', '--wait', 'postgres'], 'Docker è acceso?')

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
