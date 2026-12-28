// Collega le regole e il negozio che si vede, e alla fine spegne tutto. Senza React: la schermata lo apre quando compare e lo chiude
// quando se ne va.
import { connectRules, RulesGone, type GameToOpen, type Opened, type OpenWire, type RulesClient } from '@/runtime/client'
import type { PerMille } from '@/shared/basics'
import type { PageState } from '@/shared/envelopes'
import type { Snapshot } from '@/shared/snapshot'
import type { Sounds } from '@/shared/sounds'
import type { Studio, World, WorldEvent } from '@/shared/world'
import { createMemory, type Memory } from '../memory'
import { report } from '../report'
import { inTime } from '../site'
import { windowFits } from '../window-size'
import { createControls, type Controls } from './controls'

/** Una partita aperta: a chi chiedere, che cosa far vedere, che cosa si sta facendo. */
export interface OpenShop {
  readonly rules: RulesClient
  readonly world: World
  readonly controls: Controls
  readonly sounds: Sounds
  /** Ciò che il tablet ricorda da un'apertura all'altra (SC-14). */
  readonly memory: Memory
  /** Le miniature. */
  readonly studio: Studio
  /** Il simbolo, che si rivede nell'angolo del tablet (AS-48), e i due colori, che servono alle miniature. */
  readonly company: Pick<Snapshot['shop'], 'symbol' | 'main' | 'second'>
  /** Com'è la vista adesso, per chi salva: l'ultima che il negozio ha detto, o quella con cui la partita si è aperta. `null` se è nuova e non si è mai mossa. */
  page(): PageState | null
}
/** A che punto è: per chi mostra il caricamento (SC-25), e per chi mostra gli avvisi (SC-26). */
export type GameStatus = Readonly<
  | { is: 'loading'; doing: 'download' | 'prepare'; done: PerMille }              // «Scarico i modelli», poi «Preparo il negozio»
  | { is: 'open'; shop: OpenShop }                                                // il negozio si vede, in pausa (PA-48); da qui si può salvare
  | { is: 'cannotOpen'; why: Extract<Opened, { kind: 'cannotOpen' }>['why'] }     // PA-119: lo slot resta com'è
  | { is: 'stopped'; message: string }                                            // le regole o il disegno non vanno più avanti
>

export type CreateWorld = (canvas: HTMLCanvasElement, tell: (event: WorldEvent) => void) => World
export interface OpenHow {
  /** Dove si disegna. */
  readonly place: HTMLElement
  readonly settings: Parameters<World['settings']>[0]
  /** Dove si sente ciò che succede. */
  readonly sounds: Sounds
  readonly tell: (status: GameStatus) => void
  /** Il negozio si vede: da qui si può chiedere e comandare. */
  readonly opened: (shop: OpenShop) => void
  /** Nelle pagine di sviluppo: la mappa piatta con le sue miniature, sempre insieme, al posto del negozio 3D; le regole finte o le partite pronte al posto del processo vero. */
  readonly createWorld?: CreateWorld
  readonly createStudio?: () => Studio
  readonly openWire?: OpenWire
}

/** Quanto si aspetta che la scheda grafica torni, in millesimi di secondo veri (docs/TECNICA.md, 8). */
const GIVE_UP = 10_000

/** Apre una partita. Restituisce ciò che la chiude: da lì in poi non resta acceso niente, e non si dice più niente a nessuno. */
export function openShop(game: GameToOpen, { place, settings, sounds, tell, opened, createWorld, createStudio, openWire }: OpenHow): () => void {
  // una tela nuova ogni volta: quella di prima ha già lasciato la scheda grafica, e non la riprende più
  const canvas = document.createElement('canvas')
  canvas.className = 'block size-full'
  place.append(canvas)
  let turnOff = (): void => {}
  let shown = false, blind: ReturnType<typeof setTimeout> | null = null, seen: PageState | null = null
  /** Chiusa da chi gioca, o ferma da sola: da lì in poi non cambia più niente, nemmeno se intanto finisce di aprirsi. */
  let over: 'closed' | 'stopped' | null = null

  const say = (status: GameStatus): void => { if (!over) tell(status) }
  const halt = (message: string): void => {
    sounds.hush('shop')
    say({ is: 'stopped', message })
    over ??= 'stopped'
  }
  const stop = (error: unknown): void => {
    // chi ha chiuso la partita mentre si apriva non aspetta più nessuna risposta; se le regole si fermano, il motivo è già arrivato con `stopped`
    if (over === 'closed' || error instanceof RulesGone) return
    report(error)
    halt(error instanceof Error ? error.message : String(error))
  }

  /** La scheda grafica si è fermata, e intanto non si vede niente. Di solito torna subito da sola. */
  function wait(): void {
    // a pagina nascosta il browser può tenersela finché non la si guarda di nuovo: allora si aspetta ancora
    blind ??= setTimeout(() => {
      blind = null
      if (document.hidden) wait()
      else stop(new Error('la scheda grafica si è fermata e non è tornata'))
    }, GIVE_UP)
  }
  function see(): void {
    if (blind) clearTimeout(blind)
    blind = null
  }

  /**
   * Il salto è finito. Il negozio 3D riparte da com'è adesso, in silenzio: se intanto ha aperto, il suono dell'apertura lo chiede la pagina
   * (AS-116). Senza dire dov'è, e così si sente anche se il gioco era in pausa, e ci resta (PA-83). Che cosa tace dopo, lo dice la schermata.
   */
  function landed({ shop }: Snapshot): void {
    if (document.hidden) return
    sounds.hush('shop')
    if (shop.state === 'open') sounds.play('shopOpen')
  }

  async function open(): Promise<void> {
    say({ is: 'loading', doing: 'download', done: 0 })
    const make = createWorld && createStudio ? { createWorld, createStudio } : await downloadWorld()
    if (over) return
    const rules = connectRules((news) => {
      switch (news.kind) {
        case 'frame': return world.frame(news.frame)
        case 'snapshot':
          world.open(news.snapshot, null).catch(stop)
          if (controls.now().skipping) landed(news.snapshot)
          return controls.skipped()
        case 'skipping': return controls.skipping(news.now, news.until)
        case 'stopped': return stop(news.message)
      }
    }, openWire)
    const world = make.createWorld(canvas, (event) => {
      switch (event.is) {
        case 'loading': return say(event)
        case 'spare': return rules.spare(event.segments)
        case 'resync': return rules.resync()
        case 'sound': return sounds.play(event.name, event.near, event.side)
        case 'ears': return sounds.ears(event.distance, event.customers)
        // il negozio 3D l'ha già segnalato lui
        case 'broken': return halt(event.message)
        case 'lost':
          // il tempo non va avanti su un negozio che non si vede. Quando torna resta in pausa: lo fa ripartire chi gioca
          if (shown) controls.pause(true)
          return wait()
        case 'back': return see()
        case 'camera':
          seen = { camera: event.camera }
          return
        default: return controls.hear(event)
      }
    })
    const memory = createMemory(), controls = createControls(rules, world, memory, sounds, stop), studio = make.createStudio(), free = pauseWhenSmall(rules)
    turnOff = () => {
      // nel menu il negozio non si sente più
      sounds.hush('shop')
      see()
      free()
      controls.end()
      studio.close()
      world.close()
      rules.close()
    }
    world.settings(settings)
    const answer = await rules.open(game)
    if (answer.kind === 'cannotOpen') return say({ is: 'cannotOpen', why: answer.why })
    seen = answer.page
    await world.open(answer.snapshot, answer.page?.camera ?? null)
    if (over) return
    shown = true
    const shop: OpenShop = { rules, world, controls, sounds, studio, memory, company: answer.snapshot.shop, page: () => seen }
    opened(shop)
    say({ is: 'open', shop })
  }
  open().catch(stop)

  return () => {
    over = 'closed'
    turnOff()
    // La scheda grafica si restituisce subito. Togliere la tela non basta: il browser se la riprende quando vuole, e ne concede sedici.
    canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
    canvas.remove()
  }
}

/**
 * Chi disegna il negozio e chi fa le miniature. Chi si registra non li scarica ancora: arrivano con la prima partita, e come ogni altra cosa
 * chiesta al sito si aspettano dieci secondi (SC-12, SC-25). Ciò che è già arrivato resta nel browser.
 */
async function downloadWorld(): Promise<typeof import('@/world')> {
  try {
    return await inTime(() => import('@/world'), new AbortController())
  } catch (error) {
    // Una richiesta senza risposta si lascia perdere. Se resta aperta il browser non ne fa un'altra uguale, e «Riprova» aspetterebbe ancora lei
    window.stop()
    throw error
  }
}

/**
 * Con la finestra troppo piccola la partita è ferma, come quando non la si guarda (SC-169): chi era in pausa ci resta (PA-47), e
 * allargandola si riprende dallo stesso istante. Se la si guarda lo dice già `connectRules`; quanto è grande lo si aggiunge qui, dopo di lui.
 */
function pauseWhenSmall(rules: RulesClient): () => void {
  let small = false
  const look = (): void => {
    const before = small
    small = !windowFits()
    if (small) rules.visible(false)
    else if (before) rules.visible(!document.hidden && document.hasFocus())
  }
  window.addEventListener('resize', look)
  window.addEventListener('focus', look)
  document.addEventListener('visibilitychange', look)
  look()
  return () => {
    window.removeEventListener('resize', look)
    window.removeEventListener('focus', look)
    document.removeEventListener('visibilitychange', look)
  }
}
