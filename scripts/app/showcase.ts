// `npm run showcase`: la vetrina, per chi vuole guardare e provare il gioco mentre si costruisce. Costruisce il gioco con le pagine di
// sviluppo e lo lascia acceso sulla prima porta di questa copia, solo per questo Mac, al posto della vetrina di prima (docs/TECNICA.md, 17).
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, openSync, readFileSync, symlinkSync } from 'node:fs'
import path from 'node:path'
import { endGroup, main, quietly, ROOT, until } from './commands'
import { copyName, copySettings } from './copies'
import { onlyFrom, stopOwn } from './listeners'

/** Il gioco in vetrina lavora qui dentro, non in .next: se no la costruzione dopo cambierebbe i file sotto le mani di chi sta giocando. */
const FOLDER = path.join(ROOT, '.showcase')
/** Il gioco costruito, e ciò che `next start` legge per accenderlo. */
const FILES = ['.next', 'public', 'src', 'next.config.ts', 'package.json', 'tsconfig.json']

const git = (...args: string[]) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
const build = git('rev-parse', '--short=7', 'HEAD'), unsaved = git('status', '--porcelain') ? ', con le modifiche non ancora in un commit' : ''

// gli account di prova finiscono nel database di questa copia, mai in quello di un'altra: porte e indirizzi vengono dalla tabella delle copie,
// qualunque cosa ci sia nel terminale di chi lancia. Dal .env viene il segreto dell'accesso
const settings = copySettings(copyName(ROOT)), port = Number(settings.DEV_PORT), site = `http://localhost:${port}`

await main(async () => {
  // quella di prima resta accesa finché la nuova non è pronta: se qualcosa non riesce, si continua a guardare lei
  onlyFrom(FOLDER, port)
  console.log('Accendo il database di questa copia e costruisco il gioco, con le pagine di sviluppo.')
  await quietly('Preparare questa copia', 'npm', ['run', 'setup'], { ...process.env, ...settings })
  process.loadEnvFile(path.join(ROOT, '.env'))
  const env: NodeJS.ProcessEnv = { ...process.env, ...settings, DEV_PAGES: '1', NEXT_PUBLIC_BUILD: build, NEXT_TELEMETRY_DISABLED: '1' }
  await quietly('Costruire il gioco', 'npm', ['run', 'build:check'], env)

  for (const pid of await stopOwn(FOLDER, port)) console.log(`Fermata la vetrina di prima, il numero ${pid}.`)
  // i file delle vetrine di prima restano, con la loro impronta nel nome: servono a chi ha ancora la pagina aperta
  mkdirSync(FOLDER, { recursive: true })
  await quietly('Copiare il gioco', 'rsync', ['-a', '--exclude=/.next/cache', '--exclude=/.next/dev', ...FILES, `${FOLDER}/`])
  if (!existsSync(path.join(FOLDER, 'node_modules'))) symlinkSync('../node_modules', path.join(FOLDER, 'node_modules'))

  // un programma per conto suo: resta acceso anche quando questo comando finisce e il terminale si chiude
  const log = path.join(FOLDER, 'showcase.log'), out = openSync(log, 'w')
  const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
    cwd: FOLDER, env, detached: true, stdio: ['ignore', out, out],
  })
  next.unref()
  try {
    await until('Accendere la vetrina', () => {
      if (next.exitCode !== null) throw new Error(`La vetrina si è spenta da sola.\n${readFileSync(log, 'utf8')}`)
      return fetch(`http://127.0.0.1:${port}/dev/ui/shop`).then(({ ok }) => ok, () => false)
    })
  } catch (error) {
    await endGroup(next)
    throw error
  }

  console.log(`La vetrina è accesa, con il gioco di ${build}${unsaved}. Risponde solo a questo Mac.
  Il gioco dall'inizio, con l'accesso:   ${site}
  Il primo giorno, con le regole vere:   ${site}/dev/ui/shop?rules=real&world=real
  Il negozio arredato, regole finte:     ${site}/dev/ui/shop?world=real
Il suo numero è ${next.pid}. Resta accesa finché non la fermi, con kill ${next.pid}, o finché non ne accendi un'altra.`)
})
