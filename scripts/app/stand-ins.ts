// Le controfigure e le pagine di sviluppo non finiscono nel gioco per il sito (docs/TECNICA.md, 11 e 12). Nel gioco costruito
// si cercano in due modi, perché nessuno dei due basta da solo:
// - la parola STAND_IN, che ogni controfigura porta in un suo testo. Non c'è se ne è entrato solo un pezzo che non la porta;
// - i nomi dei file sorgente, che Next scrive accanto al programma del sito. Non ci sono per i processi separati (src/runtime),
//   che girano solo nel browser.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

interface SourceMap {
  readonly sources?: readonly string[]
  readonly sections?: ReadonlyArray<{ readonly map: SourceMap }>
}

const sourcesOf = (map: SourceMap): string[] => [...(map.sources ?? []).map(decodeURIComponent), ...(map.sections ?? []).flatMap((section) => sourcesOf(section.map))]

function filesIn(folder: string, name: RegExp): string[] {
  if (!existsSync(folder)) return []
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && name.test(entry.name))
    .map((entry) => path.join(entry.parentPath, entry.name))
}

/** Ciò che nel gioco costruito viene da una controfigura o da una pagina di sviluppo: i file con la parola, e i sorgenti. */
export function findStandIns(built: string): { words: string[]; sources: string[] } {
  const code = [path.join(built, 'static'), path.join(built, 'server')].flatMap((folder) => filesIn(folder, /\.(js|css|html|json|rsc)$/))
  const words = code.filter((file) => readFileSync(file, 'utf8').includes('STAND_IN'))

  const all = filesIn(path.join(built, 'server'), /\.map$/).flatMap((file) => sourcesOf(JSON.parse(readFileSync(file, 'utf8')) as SourceMap))
  // se non c'è nemmeno la prima pagina, Next ha cambiato il modo di scriverli e questo controllo non vede più niente
  if (!all.some((source) => source.endsWith('src/app/page.tsx'))) throw new Error(`In ${built}/server non trovo i nomi dei file sorgente: il controllo delle controfigure va rifatto (scripts/app/stand-ins.ts).`)
  const sources = all.flatMap((source) => /src\/(?:stand-in|app\/dev)\/[\w./[\]-]+/.exec(source)?.[0] ?? [])
  return { words, sources: [...new Set(sources)].sort() }
}
