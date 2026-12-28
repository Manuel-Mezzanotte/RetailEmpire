// Le regole finte in fondo al filo della pagina, al posto del processo vero: stesse buste (docs/tecnica/formati.md, 9), stesso ritmo.
import { STEP } from '../../catalog'
import type { OpenWire } from '../../runtime/client'
import type { Time } from '../../shared/basics'
import type { Command } from '../../shared/commands'
import type { FromRules, PageState, ToRules } from '../../shared/envelopes'
import type { PageRequest } from '../../shared/pages'
import type { Reason } from '../../shared/reasons'
import { readPage, type Show } from './pages'
import { FakeShop, MADE_BY, type FakeGame } from './shop'

/** Quanto ci mette una risposta, in millesimi di secondo: abbastanza perché si veda com'è un pulsante che aspetta. */
const REPLY = 120
/** In quanti battiti si fa un salto: un secondo e mezzo, meno dei cinque di PA-84, ma abbastanza per vedere l'ora che corre. */
const SKIP_BEATS = 15
/** Quanti passi al massimo si recuperano in una volta sola (PA-41). */
const MOST_STEPS = 5

/** Le partite pronte qui non ci sono: qualunque si chieda, si apre questa. */
const START: FakeGame = { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 1, game: 'stand-in' }

/** Una copia è l'inizio e le mosse: il negozio finto rifà sempre le stesse cose, e così si ritrova dov'era. */
interface Copy { readonly madeBy: typeof MADE_BY; readonly start: FakeGame; readonly moves: readonly Move[]; readonly now: Time; readonly page: PageState | null }
interface Move { readonly at: Time; readonly command: Command }

/** La copia dentro un salvataggio. `null` se non l'hanno scritta queste regole. */
function readCopy(bytes: Uint8Array<ArrayBuffer>): Copy | null {
  const text = new TextDecoder().decode(bytes)
  return text.startsWith(`{"madeBy":"${MADE_BY}"`) ? (JSON.parse(text) as Copy) : null
}
function reopen({ start, moves, now }: Copy): FakeShop {
  const shop = new FakeShop(start)
  for (const { at, command } of moves) {
    shop.advance(at)
    shop.apply(command)
  }
  shop.advance(now)
  return shop
}

export interface FakeRules {
  /** Da dare a `connectRules(tell, openWire)`, o in Node a `createClient(tell, openWire)`. */
  readonly openWire: OpenWire
  /** Da qui in poi ogni comando è rifiutato con questo motivo, tranne la pausa; con `null` si torna ad accettarli. */
  refuse(why: Reason | null): void
  /** Che cosa dicono le pagine del tablet: sempre l'esempio pieno, sempre quello vuoto… o, con `null`, il negozio com'è. */
  show(what: Show | null): void
}

/** `bags`: quante buste restano nella prima cassa. Con poche si vede in fretta che cosa succede quando finiscono. */
export function createFakeRules(bags?: number): FakeRules {
  let refusal: Reason | null = null
  let shown: Show | null = null

  const openWire: OpenWire = (hear, broken) => {
    const watched = new Map<string, { readonly page: PageRequest; last: string }>()
    const spares: ArrayBuffer[] = []
    let shop: FakeShop | null = null, start = START, moves: Move[] = []
    // `visible` può arrivare prima che si apra la partita
    let visible = true, step = 0, due = 0, told = true, closed = false

    // come con un processo vero, chi riceve ha la sua copia…
    const say = (message: FromRules, give: ArrayBuffer[] = []): void => hear(structuredClone(message, { transfer: give }))
    // …e un errore ferma tutto, si dice alla pagina e si legge nella console
    const guard = (run: () => void) => (): void => {
      if (closed) return
      try {
        run()
      } catch (error) {
        close()
        broken(String(error))
        throw error
      }
    }
    const opened = (): FakeShop => {
      if (!shop) throw new Error(`${MADE_BY}: prima si apre una partita`)
      return shop
    }
    /** Lo stato completo ha già dentro le novità che aspettavano: dirle ancora farebbe entrare due volte la stessa persona. */
    const everything = (now: FakeShop) => {
      now.takeFrame()
      told = now.still
      return { step, pace: 1, ...now.snapshot() }
    }
    function sendPages(now: FakeShop): void {
      for (const [key, asked] of watched) {
        const page = readPage(now, asked.page, shown), text = JSON.stringify({ ...page, at: 0 })
        if (text === asked.last) continue
        asked.last = text
        say({ kind: 'page', key, page })
      }
    }

    function answer(message: ToRules): void {
      switch (message.kind) {
        case 'open': {
          const copy = message.saved && readCopy(message.saved)
          if (message.saved && !copy) return say({ kind: 'cannotOpen', why: 'broken' })
          start = copy?.start ?? { ...(message.start ?? START), ...(bags === undefined ? {} : { bags }) }
          moves = [...(copy?.moves ?? [])]
          shop = copy ? reopen(copy) : new FakeShop(start)
          Object.assign(shop, { paused: true, visible })
          return say({ kind: 'opened', snapshot: everything(shop), page: copy?.page ?? null })
        }
        case 'command': {
          const now = opened(), { n, command } = message
          // un salto non si ferma a metà (PA-84)
          if (now.skip) return say({ kind: 'reply', n, reply: { ok: false, why: { code: 'impossible' } } })
          if (refusal && command.do !== 'time.pause') return say({ kind: 'reply', n, reply: { ok: false, why: refusal } })
          const reply = now.apply(command)
          if (reply.ok && command.do !== 'time.pause') moves.push({ at: now.now, command })
          return say({ kind: 'reply', n, reply })
        }
        case 'watch':
          watched.set(message.key, { page: message.page, last: '' })
          return sendPages(opened())
        case 'unwatch':
          watched.delete(message.key)
          return
        case 'visible':
          visible = message.on
          if (shop) shop.visible = visible
          return
        case 'resync':
          return say({ kind: 'snapshot', snapshot: everything(opened()) })
        case 'save':
        case 'saveTo': {
          const now = opened(), { shop: name, symbol, main, second } = start
          const copy: Copy = { madeBy: MADE_BY, start, moves, now: now.now, page: message.page }, bytes = new TextEncoder().encode(JSON.stringify(copy))
          const made = { bytes, summary: { shop: name, symbol, main, second, now: now.now, balance: now.balance, level: 1, format: 1, build: MADE_BY } }
          return message.kind === 'save' ? say({ kind: 'saved', n: message.n, ...made }) : message.to.postMessage(made, [bytes.buffer])
        }
        case 'spare':
          spares.push(message.segments)
      }
    }

    /** Un passo ogni decimo di secondo vero, e un messaggio con le novità. In pausa parte solo se c'è qualcosa di nuovo. */
    function beat(): void {
      if (!shop) return
      const clock = Date.now(), { still, skip } = shop
      if (skip) {
        shop.advance(Math.min(skip.until, shop.now + Math.ceil((skip.until - skip.from) / SKIP_BEATS / STEP) * STEP))
        due = clock + STEP
        // finché corre si legge solo a che ora è; poi arriva il negozio com'è adesso
        if (shop.skip) return say({ kind: 'skipping', now: shop.now, until: skip.until })
        say({ kind: 'snapshot', snapshot: everything(shop) })
        return sendPages(shop)
      }
      due = still ? clock + STEP : Math.max(due, clock - (MOST_STEPS - 1) * STEP)
      for (; due <= clock; due += STEP) shop.advance(shop.now + STEP)
      if (shop.hasNews || !still || still !== told) {
        told = still
        const news = shop.takeFrame(spares.pop())
        say({ kind: 'frame', frame: { step: ++step, pace: 1, ...news } }, [news.segments])
      }
      sendPages(shop)
    }

    // un passo sono 100 millesimi di minuto di gioco, cioè 100 millesimi di secondo veri
    const timer = setInterval(guard(beat), STEP)
    function close(): void {
      closed = true
      clearInterval(timer)
    }
    return {
      post(message, give) {
        const received = structuredClone(message, { transfer: give })
        setTimeout(guard(() => answer(received)), message.kind === 'command' ? REPLY : 0)
      },
      close,
    }
  }
  return { openWire, refuse: (why) => { refusal = why }, show: (what) => { shown = what } }
}

/** Un negozio finto che accetta tutto: `connectRules(tell, fakeRules)`. */
export const fakeRules: OpenWire = createFakeRules().openWire
