// Fa le copie della partita aperta senza che nessuno le chieda (PA-88): appena si entra, ogni due minuti di gioco, appena finito un salto
// (PA-83), quando la pagina si nasconde e quando si chiude. Dove finiscono lo sa il processo dei salvataggi (docs/tecnica/salvataggi.md, 5). Senza React.
import { RulesGone } from '@/runtime/client'
import type { ByHand, FreshCopy, Kept, SavesClient } from '@/save/client'
import type { OpenShop } from '../game/open-shop'
import { report } from '../report'

/** Ogni quanto si fa una copia, in millesimi di secondo veri di gioco attivo (PA-88). */
const EVERY = 120_000
/** Ogni quanto si guarda se è ora. */
const TICK = 1_000
/** Quanto si aspetta l'immagine dello slot: poi vale quella di prima. */
const PICTURE = 500
/** Quanto si trattiene la pagina che si chiude. */
const HOLD = 300

/** La partita di cui si fanno le copie. */
export interface KeptGame {
  /** Il numero che le ha dato il processo dei salvataggi quando si è aperta. */
  readonly play: number
  readonly shop: {
    readonly rules: Pick<OpenShop['rules'], 'save' | 'saveTo' | 'changes' | 'visible'>
    readonly world: Pick<OpenShop['world'], 'picture'>
    readonly page: OpenShop['page']
    readonly controls: Pick<OpenShop['controls'], 'now' | 'watch'>
  }
  /** Se la prima copia si fa appena si entra. */
  readonly first: boolean
}
export interface Keeper {
  /** Una copia adesso, per lo slot 1 o dove chiede il giocatore. Risponde quando è al sicuro in questo browser. */
  keep(byHand?: ByHand): Promise<Kept>
  /**
   * La pagina si sta chiudendo. Se c'è qualcosa da salvare la copia parte in quest'istante, dritta dalle regole ai salvataggi, e risponde di sì:
   * è il browser a chiedere se uscire davvero (SC-153). Mentre lo chiede la pagina è ferma, e loro no.
   */
  closing(): boolean
  /**
   * Si sta chiedendo se tornare alla copia dello slot 1: da qui non se ne fanno altre da sole, perché ne prenderebbero il posto, finché non
   * si chiama ciò che restituisce. Chiudendo la pagina una se ne fa lo stesso.
   */
  rest(): () => void
  /** Lo slot 1 è stato eliminato da qui (PA-98): resta vuoto fino al prossimo salvataggio, che si fa anche se non è cambiato niente. */
  erased(): void
  /** Se nello slot 1 c'è già una copia di questa partita. */
  readonly kept: boolean
  /** Se dopo l'ultima copia è cambiato qualcosa. */
  readonly behind: boolean
  end(): void
}

/** La pagina che si chiude si trattiene un attimo: i due processi muoiono con lei, e una copia ha bisogno di questo tempo anche se il browser non chiede niente. */
function holdPage(): void {
  const until = performance.now() + HOLD
  while (performance.now() < until) { /* chi lavora sono i due processi */ }
}

/** `hold`: nelle prove, dove il tempo è finto. */
export function keepSaving(client: Pick<SavesClient, 'copy' | 'copyFrom'>, { play, shop: { rules, world, page, controls }, first }: KeptGame, hold = holdPage): Keeper {
  /** A quanti cambiamenti era arrivata la partita nell'ultima copia dello slot 1; null se non ce n'è ancora una. */
  let kept = first ? null : rules.changes()
  /** L'ultima copia data per lo slot 1, e a quanti cambiamenti era. */
  let latest: { readonly at: number; readonly answer: Promise<Kept> } | null = null
  let picture: FreshCopy['picture'] = null, active = 0, last = performance.now(), resting = false

  const behind = (): boolean => rules.changes() !== kept
  /** Non ferma mai un salvataggio: se tarda, o se non riesce, vale quella di prima. */
  async function look(): Promise<FreshCopy['picture']> {
    const seen = world.picture().then((now) => { picture = now ?? picture }).catch(report)
    await Promise.race([seen, new Promise<void>((next) => { setTimeout(next, PICTURE) })])
    return picture
  }
  /** Dà una copia per lo slot 1. Una che ha aspettato la sua immagine non passa sopra a quella fatta dopo. */
  function give(at: number, copy: () => Promise<Kept>): Promise<Kept> {
    if (latest && at < latest.at) return latest.answer
    const answer = copy().then((answer) => {
      if (answer === 'kept') {
        kept = at
        active = 0
      }
      return answer
    })
    latest = { at, answer }
    return answer
  }
  async function keep(byHand?: ByHand): Promise<Kept> {
    // si conta prima di chiedere: ciò che cambia mentre la copia nasce può non esserci dentro
    const at = rules.changes(), [game, seen] = await Promise.all([rules.save(page()), look()]), copy = () => client.copy(play, { ...game, picture: seen }, byHand)
    return (byHand?.slot ?? 1) === 1 ? give(at, copy) : copy()
  }
  function closing(): boolean {
    if (!behind()) return false
    const { port1, port2 } = new MessageChannel()
    // chi legge la domanda del browser non sta guardando il negozio: il tempo si ferma (PA-46). Se poi resta, la pagina riprende da qui
    rules.visible(false)
    setTimeout(() => rules.visible(!document.hidden && document.hasFocus()), 0)
    rules.saveTo(port1, page())
    give(rules.changes(), () => client.copyFrom(play, port2, picture)).catch(report)
    hold()
    return true
  }
  // se le regole non ci sono più, chi gioca lo sa già per un'altra strada
  const keepAlone = (): void => { keep().catch((error: unknown) => { if (!(error instanceof RulesGone)) report(error) }) }

  // gioco attivo (PA-89): la pagina si vede, e dopo l'ultima copia è cambiato qualcosa, anche in pausa. Se il computer dorme, dorme anche il conto
  const clock = setInterval(() => {
    const now = performance.now(), passed = Math.min(now - last, 2 * TICK)
    last = now
    if (document.hidden || resting || !behind()) return
    active += passed
    if (active < EVERY) return
    active = 0
    keepAlone()
  }, TICK)
  const hide = (): void => { if (document.hidden && !resting && behind()) keepAlone() }
  document.addEventListener('visibilitychange', hide)
  // un salto porta avanti la partita di ore: appena è arrivata si salva
  let skipping = controls.now().skipping !== null
  const unwatch = controls.watch(() => {
    const was = skipping
    skipping = controls.now().skipping !== null
    if (!was || skipping) return
    // finché si chiede se tornare alla copia dello slot 1 niente ne prende il posto: si salva appena ha risposto
    if (resting) active = EVERY
    else keepAlone()
  })
  if (first) keepAlone()
  // una partita riaperta la sua copia ce l'ha: serve l'immagine, se la pagina si chiude prima della prossima
  else look().catch(report)

  function rest(): () => void {
    resting = true
    return () => { resting = false }
  }

  return {
    keep, closing, rest,
    erased: () => { kept = null },
    get kept() { return kept !== null },
    get behind() { return behind() },
    end() {
      clearInterval(clock)
      unwatch()
      document.removeEventListener('visibilitychange', hide)
    },
  }
}
