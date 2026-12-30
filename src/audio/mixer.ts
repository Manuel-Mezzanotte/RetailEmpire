// Chi decide se un suono si sente, e quanto (AS-110…117): conti puri, senza browser. Chi suona davvero è `speaker.ts`, che gli dice l'ora.
import { nearness, type Ears, type SoundName, type Sounds, type Spot, type Volumes } from '../shared/sounds'
import { FIRST_VOLUMES, VOLUME_OF } from './volumes'

export type Hush = Parameters<Sounds['hush']>[0]
/** Un numero a caso, da 0 a 1. */
type Luck = () => number

/**
 * Da dove viene un suono, e quindi quando si abbassa.
 * `spot`: nasce in un punto del negozio. Si sente solo da vicino, e dalla distanza normale in su niente (AS-111).
 * `gesture`: la risposta a un clic del giocatore sul negozio. Si sente anche dall'alto, piano, e anche in pausa, dove si costruisce lo stesso.
 * `shop`: il negozio intero, che apre e chiude: sempre. `notice`: gli avvisi, da ovunque si guardi; in pausa no.
 */
type Kind = 'spot' | 'gesture' | 'shop' | 'notice'
interface Way {
  readonly kind: Kind
  /** Quante varianti ci sono. */
  readonly takes: number
  /** Quanto si abbassa rispetto al file. */
  readonly trim?: number
  /** Dura tanto: mentre suona segue la telecamera, e parte anche se in quel momento è lontana. */
  readonly follows?: true
}
/**
 * Come si sente ogni suono di AS-119. I file si sentono come Manuel li ha scelti: altezza e forza non cambiano mai. Solo il furgone si abbassa: era il più forte di tutti, 4
 * decibel sopra l'incasso, e qui sta circa 5 sotto.
 */
const VAN = { kind: 'spot', takes: 1, trim: 0.35, follows: true } as const
export const WAYS: Readonly<Record<SoundName, Way>> = {
  shopOpen: { kind: 'shop', takes: 1 }, shopClose: { kind: 'shop', takes: 1 },
  entranceDoor: { kind: 'spot', takes: 3 }, scanner: { kind: 'spot', takes: 3 }, sale: { kind: 'spot', takes: 5 },
  warning: { kind: 'notice', takes: 1 }, urgent: { kind: 'notice', takes: 1 }, levelUp: { kind: 'notice', takes: 1 },
  truckArrive: VAN, truckLeave: VAN,
  place: { kind: 'gesture', takes: 3 }, denied: { kind: 'gesture', takes: 2 },
  build: { kind: 'spot', takes: 6 }, ready: { kind: 'spot', takes: 3 },
}

/** Quanti suoni insieme, e quanti uguali (AS-112). */
export const TOGETHER = 12
export const SAME = 3
/** Secondi veri fra due suoni d'avviso (AS-115). */
export const APART = 4
/** Gli avvisi che arrivano insieme si aspettano un attimo, per suonare solo il più grave. */
export const GATHER = 0.08
/** Sotto questo non vale la pena di suonare. */
const FAINT = 0.02
/** Dopo tanti metri di salita la risposta a un clic si sente la metà. */
const HALF = 40
/** Con la telecamera a questi metri si è a un passo: più vicino non si va. */
const CLOSEST = 4
/** Dopo tanti metri di lato un suono viene tutto da quella parte. */
const BESIDE = 10

/** Un suono da far partire. */
export interface Voice {
  readonly id: number
  readonly name: SoundName
  readonly take: number
  readonly loud: number
  /** Da che parte viene, da −1 a sinistra a 1 a destra. */
  readonly side: number
  /** Da che secondo del suono si comincia. */
  readonly from: number
  /** Riguarda chi gioca, o tutto il negozio: non tace in pausa (AS-116). */
  readonly stays: boolean
}
interface Playing extends Voice { readonly at: Spot | null; readonly rank: number; readonly until: number }
/** Che cosa fare adesso: un suono che comincia, e quello a cui prende il posto. */
export interface Turn { readonly start: Voice; readonly stop: Voice | null }

/** Gli avvisi che suonano, dal meno grave. «Informazione» non c'è: è muta. */
const GRAVE: Partial<Record<SoundName, number>> = { warning: 1, urgent: 2 }

export class Mixer {
  private playing: readonly Playing[] = []
  /** Finché non si sa da dove si guarda, i suoni di un punto non si sentono. */
  private from: Ears = { x: 0, z: 0, distance: Infinity, turn: 0, people: 0 }
  private hushed: Hush = 'none'
  private volumes = FIRST_VOLUMES
  private next = 1
  /** L'ultima variante di ogni suono: la prossima è un'altra. */
  private readonly before = new Map<SoundName, number>()
  private waiting: { readonly name: SoundName; readonly at: number } | null = null
  private told: { readonly grave: number; readonly at: number } | null = null

  /** `lasts` dice quanti secondi dura una variante già pronta, `null` se non lo è ancora: allora il suono si salta. */
  constructor(private readonly luck: Luck, private readonly lasts: (name: SoundName, take: number) => number | null) {}

  /** Da dove si guarda adesso. Restituisce i suoni lunghi che stanno suonando, con quanto e da che parte si sentono da qui. */
  ears(ears: Ears, now: number): readonly Voice[] {
    this.from = ears
    this.playing = this.alive(now).map((voice) => (voice.at && WAYS[voice.name].follows ? { ...voice, ...this.heardFrom(voice.name, voice.at) } : voice))
    return this.playing.filter(({ name }) => WAYS[name].follows)
  }
  turn(volumes: Volumes): void { this.volumes = volumes }

  /** Un suono chiesto adesso. Senza `at` si sente uguale da ovunque. `from`: da che secondo del suono si comincia. */
  play(name: SoundName, at: Spot | null, now: number, from = 0): Turn | null {
    if (GRAVE[name]) { this.gather(name, now); return null }
    return this.begin(name, at, now, from)
  }

  /** La prova di un volume (SC-155): si sente anche in pausa, e un avviso non aspetta. */
  sample(name: SoundName, now: number, from = 0): Turn | null { return this.begin(name, null, now, from, true) }

  /** Quando suona l'avviso che aspetta, in secondi; `null` se non ce n'è. A quell'ora si chiama `notice`. */
  get due(): number | null { return this.waiting?.at ?? null }
  notice(now: number): Turn | null {
    const { waiting } = this
    if (!waiting || now < waiting.at) return null
    this.waiting = null
    this.told = { grave: GRAVE[waiting.name] ?? 0, at: now }
    return this.begin(waiting.name, null, now, 0)
  }
  /**
   * Insieme suona solo il più grave. Dopo un avviso, per quattro secondi quelli non più gravi si saltano; uno più grave aspetta che passino.
   * *Perché:* «Urgente» un secondo dopo «Attenzione» non va perso, e tre «Attenzione» arrivate con un «Urgente» non devono suonare dopo (AS-E10).
   */
  private gather(name: SoundName, now: number): void {
    const { told, waiting } = this, grave = GRAVE[name] ?? 0, soon = told !== null && now < told.at + APART
    if (this.silent(false) || (soon && told && grave <= told.grave) || (waiting && grave <= (GRAVE[waiting.name] ?? 0))) return
    this.waiting = { name, at: waiting?.at ?? Math.max(now + GATHER, soon && told ? told.at + APART : 0) }
  }

  /** Che cosa tace (AS-116). Restituisce ciò che va fermato subito. */
  hush(what: Hush, now: number): readonly Voice[] {
    this.hushed = what
    const stop = this.alive(now).filter(({ stays }) => this.silent(stays))
    this.playing = this.playing.filter((voice) => !stop.includes(voice))
    if (this.silent(false)) this.waiting = null
    return stop
  }
  private silent(stays: boolean): boolean { return this.hushed === 'all' || (this.hushed === 'shop' && !stays) }

  private alive(now: number): readonly Playing[] { return this.playing = this.playing.filter(({ until }) => until > now) }

  /** Quanto si sente da qui, e da che parte: destra e sinistra girano con la vista. */
  private heardFrom(name: SoundName, at: Spot | null): { readonly loud: number; readonly side: number; readonly rank: number } {
    const { kind, trim = 1 } = WAYS[name], { x, z, distance, turn } = this.from
    if (!at) return { loud: trim, side: 0, rank: 2 }
    const near = kind === 'spot' ? nearness(at, this.from) : HALF / (HALF + Math.max(0, distance - CLOSEST))
    return { loud: near * trim, side: Math.max(-1, Math.min(1, ((at.x - x) * Math.cos(turn) - (at.z - z) * Math.sin(turn)) / BESIDE)), rank: kind === 'spot' ? near : 2 }
  }

  private begin(name: SoundName, at: Spot | null, now: number, from: number, trying = false): Turn | null {
    const way = WAYS[name], stays = trying || way.kind === 'gesture' || way.kind === 'shop', here = this.heardFrom(name, at)
    // ciò che è a zero non prende il posto di nessuno
    if (this.silent(stays) || (here.loud < FAINT && !way.follows) || !this.volumes.all || !this.volumes[VOLUME_OF[name]]) return null
    const take = this.another(name), seconds = this.lasts(name, take)
    if (seconds === null || from >= seconds) return null
    // ciò che dice la pagina passa davanti a ciò che si vede; fra ciò che si vede conta la vicinanza
    const playing = this.alive(now), same = playing.filter((voice) => voice.name === name)
    const stop = same.length >= SAME ? farthest(same) : playing.length >= TOGETHER ? farthest(playing) : null
    if (stop && stop.rank > here.rank) return null
    this.before.set(name, take)
    const start: Playing = { id: this.next++, name, take, ...here, at, from, stays, until: now + seconds - from }
    this.playing = [...playing.filter((voice) => voice !== stop), start]
    return { start, stop }
  }

  /** Una variante a caso, mai due volte di fila la stessa (AS-114). */
  private another(name: SoundName): number {
    const { takes } = WAYS[name], before = this.before.get(name)
    if (before === undefined || takes === 1) return Math.floor(this.luck() * takes)
    const other = Math.floor(this.luck() * (takes - 1))
    return other >= before ? other + 1 : other
  }
}

/** Il più lontano; fra due uguali, quello che suona da più tempo. */
const farthest = (voices: readonly Playing[]): Playing => voices.reduce((far, voice) => (voice.rank < far.rank ? voice : far))

/** Quanto passa, da 0 a 1, da «Generale» (AS-110) e dal negozio, con ciò che tace (AS-116). */
export const levels = ({ all }: Volumes, hush: Hush): { readonly all: number; readonly shop: number } =>
  ({ all: hush === 'all' ? 0 : all / 100, shop: { none: 1, half: 0.5, shop: 0, all: 0 }[hush] })
