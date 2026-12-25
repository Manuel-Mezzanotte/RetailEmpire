// Collega le regole e il negozio che si vede, e alla fine spegne tutto. Senza React: la schermata lo apre quando compare e lo chiude
// quando se ne va.
import { connectRules, RulesGone, type GameToOpen, type Opened, type OpenWire, type RulesClient } from '@/runtime/client'
import type { PerMille } from '@/shared/basics'
import type { World, WorldEvent } from '@/shared/world'
import { report } from '../report'

/** Una partita aperta: a chi chiedere, e che cosa far vedere. */
export interface OpenShop {
  readonly rules: RulesClient
  readonly world: World
}
/** A che punto è: per chi mostra il caricamento (SC-25), e per chi mostra gli avvisi (SC-26). */
export type GameStatus = Readonly<
  | { is: 'loading'; doing: 'download' | 'prepare'; done: PerMille }              // «Scarico i modelli», poi «Preparo il negozio»
  | { is: 'open' }                                                                // il negozio si vede, in pausa (PA-48)
  | { is: 'cannotOpen'; why: Extract<Opened, { kind: 'cannotOpen' }>['why'] }     // PA-119: lo slot resta com'è
  | { is: 'stopped'; message: string }                                            // le regole o il disegno non vanno più avanti
>

export type CreateWorld = (canvas: HTMLCanvasElement, tell: (event: WorldEvent) => void) => World
export interface OpenHow {
  /** Dove si disegna. */
  readonly place: HTMLElement
  readonly settings: Parameters<World['settings']>[0]
  readonly tell: (status: GameStatus) => void
  /** Il negozio si vede: da qui si può chiedere e comandare. */
  readonly opened: (shop: OpenShop) => void
  /** Nelle pagine di sviluppo: la mappa piatta al posto del negozio 3D, le regole finte o le partite pronte al posto del processo vero. */
  readonly createWorld?: CreateWorld
  readonly openWire?: OpenWire
}

/** Apre una partita. Restituisce ciò che la chiude: da lì in poi non resta acceso niente, e non si dice più niente a nessuno. */
export function openShop(game: GameToOpen, { place, settings, tell, opened, createWorld, openWire }: OpenHow): () => void {
  // una tela nuova ogni volta: quella di prima ha già lasciato la scheda grafica, e non la riprende più
  const canvas = document.createElement('canvas')
  canvas.className = 'block size-full'
  place.append(canvas)
  let shop: OpenShop | null = null
  /** Chiusa da chi gioca, o ferma da sola: da lì in poi non cambia più niente, nemmeno se intanto finisce di aprirsi. */
  let over: 'closed' | 'stopped' | null = null

  const say = (status: GameStatus): void => { if (!over) tell(status) }
  const stop = (error: unknown): void => {
    // chi ha chiuso la partita mentre si apriva non aspetta più nessuna risposta; se le regole si fermano, il motivo è già arrivato con `stopped`
    if (over === 'closed' || error instanceof RulesGone) return
    report(error)
    say({ is: 'stopped', message: error instanceof Error ? error.message : String(error) })
    over = 'stopped'
  }

  async function open(): Promise<void> {
    say({ is: 'loading', doing: 'download', done: 0 })
    // chi si registra non scarica ancora il negozio 3D: arriva con la prima partita
    const create = createWorld ?? (await import('@/world')).createWorld
    if (over) return
    const rules = connectRules((news) => {
      switch (news.kind) {
        case 'frame': return world.frame(news.frame)
        case 'snapshot':
          world.open(news.snapshot, null).catch(stop)
          return
        case 'stopped': return stop(news.message)
      }
    }, openWire)
    const world = create(canvas, (event) => {
      switch (event.is) {
        case 'loading': return say(event)
        case 'spare': return rules.spare(event.segments)
        case 'resync': return rules.resync()
        case 'broken': return stop(event.message)
      }
    })
    shop = { rules, world }
    world.settings(settings)
    const answer = await rules.open(game)
    if (answer.kind === 'cannotOpen') return say({ is: 'cannotOpen', why: answer.why })
    await world.open(answer.snapshot, answer.page?.camera ?? null)
    if (over) return
    opened(shop)
    say({ is: 'open' })
  }
  open().catch(stop)

  return () => {
    over = 'closed'
    shop?.world.close()
    shop?.rules.close()
    // La scheda grafica si restituisce subito. Togliere la tela non basta: il browser se la riprende quando vuole, e ne concede sedici.
    canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
    canvas.remove()
  }
}
