// Una partita nel terminale: una riga per volta, e la risposta a parole. Il tempo passa solo quando lo si chiede.
import { DAY, HOUR, MINUTE } from '../../../src/catalog'
import type { Time } from '../../../src/shared/basics'
import type { Command } from '../../../src/shared/commands'
import type { PageRequest } from '../../../src/shared/pages'
import { format, sayReason } from '../../../src/text'
import type { Played } from './game'
import { describe, Teller, when } from './tell'
import { NotClear, readCommand, USAGES } from './words'

/** Quante novità si leggono dopo un salto lungo: di più nessuno le legge. */
const MOST_NEWS = 60
/** Ogni quanto si rifanno i conti mentre il tempo passa: a ogni minuto, un giorno durerebbe quattro secondi. */
const CHECK_EVERY = 10 * MINUTE

const HELP = [
  '+10            passano 10 minuti; +2h, due ore', 'fino 08:00     il tempo passa fino a quell’ora', 'stato          che cosa c’è nel negozio',
  'pagina bar     una pagina del tablet, com’è nei formati; si può aggiungere of=… e show=…', 'esci           si chiude tutto',
  'Le caselle si contano dall’angolo del lotto di partenza, come nei capitoli. I soldi sono in euro. I comandi sono quelli del tablet:', ...USAGES.map((usage) => `  ${usage}`),
]

export class Session {
  private readonly teller: Teller

  constructor(private readonly game: Played, private readonly write: (text: string) => void) {
    const all = game.everything()
    this.teller = new Teller(all)
    // ciò che aspettava la vista è già tutto lì dentro: dirlo ancora farebbe entrare due volte la stessa persona
    game.news()
    this.write(describe(all).join('\n'))
  }

  /** Una riga di chi gioca. `false` quando vuole uscire. */
  line(text: string): boolean {
    const [word, ...rest] = text.trim().split(/\s+/)
    try {
      if (word === 'esci') return false
      if (word === 'aiuto') this.write(HELP.join('\n'))
      else if (word === 'stato') this.write(describe(this.game.everything()).join('\n'))
      else if (word === 'pagina') this.page(pageRequest(rest))
      else if (/^\+/.test(word)) this.pass(this.now + lengthOf(word))
      else if (word === 'fino') this.pass(this.next(rest[0] ?? ''))
      else if (word) this.send(readCommand(text))
    } catch (error) {
      // una riga sbagliata si corregge e si riprova; ogni altro errore è un difetto delle regole, e ferma tutto
      if (!(error instanceof NotClear)) throw error
      this.write(error.message)
    }
    return true
  }

  get now(): Time { return this.game.everything().now }

  /** Una pagina guarda e basta: se si rompe lo si legge, e la partita va avanti (docs/TECNICA.md, 8). */
  private page(request: PageRequest): void {
    try {
      this.write(JSON.stringify(this.game.page(request), null, 2))
    } catch (error) {
      this.write(String(error))
    }
  }

  /** Un comando, con la sua risposta. Un salto si fa subito tutto: finché non è arrivato non si potrebbe scrivere altro. */
  send(command: Command): void {
    const reply = this.game.apply(command)
    this.write(reply.ok ? `fatto${reply.made === undefined ? '' : `: #${reply.made}`}` : reply.why.code === 'impossible' ? 'no: impossible, un comando che il tablet non manderebbe mai' : `no: ${sayReason(reply.why, 'it')}`)
    this.tell(this.game.news().flatMap((change) => this.teller.say(change) ?? []))
    const until = this.game.skipping()
    if (until !== null) this.pass(until)
  }

  /** Il tempo passa un minuto alla volta, e ogni dieci si rifanno i conti che devono sempre tornare. */
  pass(until: Time): void {
    if (until < this.now) throw new Error(`${when(until)} è già passato: adesso è ${when(this.now)}`)
    const lines: string[] = []
    for (let now = this.now; now < until;) {
      now = Math.min(until, (Math.floor(now / MINUTE) + 1) * MINUTE)
      this.game.advance(now)
      for (const change of this.game.news()) { const says = this.teller.say(change); if (says) lines.push(`${format.it.hour(change.at)}  ${says}`) }
      const [wrong] = now % CHECK_EVERY === 0 || now === until ? this.game.wrong() : []
      if (wrong) throw new Error(`${when(now)}: un conto non torna. ${wrong}`)
    }
    this.tell(lines)
    this.write(when(until))
  }
  private tell(lines: readonly string[]): void {
    if (lines.length) this.write([...lines.slice(0, MOST_NEWS), ...(lines.length > MOST_NEWS ? [`… e altre ${lines.length - MOST_NEWS} cose`] : [])].join('\n'))
  }

  /** La prossima volta che è quell'ora. */
  private next(hour: string): Time {
    const [, hours, minutes] = /^(\d{1,2}):(\d\d)$/.exec(hour) ?? []
    if (hours === undefined || Number(hours) > 23 || Number(minutes) > 59) throw new NotClear('si scrive così: fino 08:00')
    const today = Math.floor(this.now / DAY) * DAY + Number(hours) * HOUR + Number(minutes) * MINUTE
    return today > this.now ? today : today + DAY
  }
}

function lengthOf(word: string): Time {
  const [, count, unit] = /^\+(\d+)(h|m)?$/.exec(word) ?? []
  if (!count) throw new NotClear('si scrive così: +10 per dieci minuti, +2h per due ore')
  return Number(count) * (unit === 'h' ? HOUR : MINUTE)
}
function pageRequest([page, ...rest]: readonly string[]): PageRequest {
  if (!page) throw new NotClear('si scrive così: pagina bar')
  const of = rest.find((word) => word.startsWith('of='))?.slice(3), show = rest.find((word) => word.startsWith('show='))?.slice(5)
  return { page, ...(of === undefined ? {} : { of: /^\d+$/.test(of) ? Number(of) : of }), ...(show === undefined ? {} : { show }) }
}
