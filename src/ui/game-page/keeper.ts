// Fa le copie della partita aperta senza che nessuno le chieda (PA-88): appena si entra, ogni due minuti di gioco, e quando la pagina si
// nasconde. Dove finiscono lo sa il processo dei salvataggi (docs/tecnica/salvataggi.md, 5). Senza React.
import { RulesGone } from '@/runtime/client'
import type { ByHand, FreshCopy, Kept, SavesClient } from '@/save/client'
import type { OpenShop } from '../game/open-shop'
import { report } from '../report'

/** Ogni quanto si fa una copia, in millesimi di secondo veri di gioco attivo (PA-88). */
const EVERY = 120_000
/** Ogni quanto si guarda se è ora. */
const TICK = 1_000
/** Quanto si aspetta l'immagine dello slot: poi la copia parte senza. */
const PICTURE = 500

/** La partita di cui si fanno le copie. */
export interface KeptGame {
  /** Il numero che le ha dato il processo dei salvataggi quando si è aperta. */
  readonly play: number
  readonly shop: { readonly rules: Pick<OpenShop['rules'], 'save' | 'changes'>; readonly world: Pick<OpenShop['world'], 'picture'>; readonly page: OpenShop['page'] }
  /** Se la prima copia si fa appena si entra. */
  readonly first: boolean
}
export interface Keeper {
  /** Una copia adesso, per lo slot 1 o dove chiede il giocatore. Risponde quando è al sicuro in questo browser. */
  keep(byHand?: ByHand): Promise<Kept>
  /** Se nello slot 1 c'è già una copia di questa partita. */
  readonly kept: boolean
  /** Se dopo l'ultima copia è cambiato qualcosa. */
  readonly behind: boolean
  end(): void
}

export function keepSaving(client: Pick<SavesClient, 'copy'>, { play, shop: { rules, world, page }, first }: KeptGame): Keeper {
  /** A quanti cambiamenti era arrivata la partita nell'ultima copia dello slot 1; null se non ce n'è ancora una. */
  let kept = first ? null : rules.changes()
  let active = 0, last = performance.now()

  const behind = (): boolean => rules.changes() !== kept
  /** Non ferma mai un salvataggio: se non arriva in tempo, la copia parte senza. */
  function picture(): Promise<FreshCopy['picture']> {
    const seen = world.picture().catch((error: unknown) => {
      report(error)
      return null
    })
    return Promise.race([seen, new Promise<null>((give) => { setTimeout(() => give(null), PICTURE) })])
  }
  async function keep(byHand?: ByHand): Promise<Kept> {
    // si conta prima di chiedere: ciò che cambia mentre la copia nasce può non esserci dentro
    const now = rules.changes(), [game, seen] = await Promise.all([rules.save(page()), picture()]), answer = await client.copy(play, { ...game, picture: seen }, byHand)
    if (answer === 'kept' && (byHand?.slot ?? 1) === 1) {
      kept = Math.max(kept ?? 0, now)
      active = 0
    }
    return answer
  }
  // se le regole non ci sono più, chi gioca lo sa già per un'altra strada
  const keepAlone = (): void => { keep().catch((error: unknown) => { if (!(error instanceof RulesGone)) report(error) }) }

  // gioco attivo (PA-89): la pagina si vede, e dopo l'ultima copia è cambiato qualcosa, anche in pausa. Se il computer dorme, dorme anche il conto
  const clock = setInterval(() => {
    const now = performance.now(), passed = Math.min(now - last, 2 * TICK)
    last = now
    if (document.hidden || !behind()) return
    active += passed
    if (active < EVERY) return
    active = 0
    keepAlone()
  }, TICK)
  const hide = (): void => { if (document.hidden && behind()) keepAlone() }
  document.addEventListener('visibilitychange', hide)
  if (first) keepAlone()

  return {
    keep,
    get kept() { return kept !== null },
    get behind() { return behind() },
    end() {
      clearInterval(clock)
      document.removeEventListener('visibilitychange', hide)
    },
  }
}
