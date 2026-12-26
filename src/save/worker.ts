// Il processo dei salvataggi: gira accanto alla pagina, e il gioco non lo aspetta mai (docs/TECNICA.md, 1). Qui si collegano le parti vere:
// la memoria del browser, la rete, l'orologio, e il lucchetto che dice alle altre finestre che questa è aperta.
import { after } from './clock'
import { files } from './file'
import { IndexedDisk } from './indexed-db'
import type { FromSaves, ToSaves } from './messages'
import { SavesProcess } from './process'
import { report } from './report'
import { createSiteLink } from './site'

/** Ciò che un processo separato ha del browser. TypeScript qui conosce solo la pagina, che si parla in un altro modo. */
interface Here {
  onmessage: ((event: MessageEvent<ToSaves>) => void) | null
  postMessage(message: FromSaves, give: ArrayBuffer[]): void
}
const here = self as unknown as Here

const window = crypto.randomUUID()
const LOCK = 'retail-empire/window/'

/** Il lucchetto è di questa finestra finché il processo è acceso: quando la scheda muore si libera da solo (salvataggi.md, 5). */
const locked = new Promise<void>((held) => {
  navigator.locks.request(LOCK + window, () => {
    held()
    return new Promise<never>(() => {})
  }).catch(report)
})
async function windows(): Promise<ReadonlySet<string>> {
  const { held = [] } = await navigator.locks.query()
  return new Set(held.flatMap(({ name }) => (name?.startsWith(LOCK) ? name.slice(LOCK.length) : [])))
}

let saves: SavesProcess | null = null
here.onmessage = ({ data }) => {
  // prima di toccare le copie bisogna farsi vedere dalle altre finestre: i messaggi arrivano in ordine lo stesso
  locked.then(() => {
    if (data.kind !== 'start') return saves?.hear(data)
    saves = new SavesProcess({
      player: data.player, window, files, report, windows, after, disk: new IndexedDisk(), site: createSiteLink(data.player, fetch, report),
      now: Date.now, uuid: () => crypto.randomUUID(), post: (message, give) => here.postMessage(message, give),
    })
  }).catch(report)
}
// è tornata la rete: ciò che aspetta parte subito
self.addEventListener('online', () => saves?.hear({ kind: 'send' }))
