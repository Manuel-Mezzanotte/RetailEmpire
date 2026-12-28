// Chi decide se un suono si sente, e quanto (AS-110…117): conti puri, senza browser. Chi suona davvero è `speaker.ts`, che gli dice l'ora.
import type { PerMille } from '../shared/basics'
import type { SoundName, Sounds, Volumes } from '../shared/sounds'
import type { Luck } from './synth'
import { FIRST_VOLUMES, VOLUME_OF } from './volumes'

export type Hush = Parameters<Sounds['hush']>[0]

/**
 * Da dove viene un suono, e quindi quando si abbassa.
 * `feet`: i passi. Solo da molto vicino, e solo finché in vista c'è poca gente (AS-112). `close`: un pezzo, un bip. Solo vicino al centro della vista, e dalla distanza normale in su niente (AS-111).
 * `kept`: incasso, porta, arredo pronto. Dalla distanza normale in su restano, piano. `outside`: il camion, uno dei suoni di fuori.
 * `shop`: il negozio intero, che apre e chiude. `gesture`: la risposta a un clic del giocatore sul negozio; resta anche in pausa, dove si costruisce lo stesso.
 * `page`: pulsanti e tablet. `notice`: gli avvisi.
 */
type Kind = 'feet' | 'close' | 'kept' | 'outside' | 'shop' | 'gesture' | 'page' | 'notice'
interface Way {
  readonly kind: Kind
  /** Quante varianti si preparano. */
  readonly takes: number
  /** Quanto cambia l'altezza da una volta all'altra: 0,01 è un centesimo in su o in giù. Un passo può cambiare molto, una nota no: stonerebbe. */
  readonly shake: number
}
/** Come si sente ogni suono di AS-119. Il brusio non c'è: è un suono solo che non smette, e lo regola `ears`. */
export const WAYS: Readonly<Record<Exclude<SoundName, 'chatter'>, Way>> = {
  button: { kind: 'page', takes: 3, shake: 0.03 }, tablet: { kind: 'page', takes: 2, shake: 0.03 },
  place: { kind: 'gesture', takes: 3, shake: 0.03 }, denied: { kind: 'gesture', takes: 2, shake: 0.02 }, construction: { kind: 'gesture', takes: 4, shake: 0.05 },
  truck: { kind: 'outside', takes: 1, shake: 0.03 },
  crate: { kind: 'close', takes: 4, shake: 0.06 }, build: { kind: 'close', takes: 4, shake: 0.05 }, shelf: { kind: 'close', takes: 6, shake: 0.06 },
  coolerDoor: { kind: 'close', takes: 3, shake: 0.05 }, steps: { kind: 'feet', takes: 8, shake: 0.07 }, scanner: { kind: 'close', takes: 3, shake: 0.012 },
  ready: { kind: 'kept', takes: 3, shake: 0.02 }, entranceDoor: { kind: 'kept', takes: 4, shake: 0.004 }, sale: { kind: 'kept', takes: 5, shake: 0.008 },
  shopOpen: { kind: 'shop', takes: 1, shake: 0.004 }, shopClose: { kind: 'shop', takes: 1, shake: 0.004 },
  warning: { kind: 'notice', takes: 1, shake: 0.004 }, urgent: { kind: 'notice', takes: 1, shake: 0.004 }, levelUp: { kind: 'notice', takes: 1, shake: 0.004 },
}
export type Voiced = keyof typeof WAYS

/** Quanti suoni insieme, e quanti uguali (AS-112). Il brusio, quando si sente, è uno dei dodici. */
export const TOGETHER = 12
export const SAME = 3
/** Secondi veri fra due suoni d'avviso (AS-115). */
export const APART = 4
/** Gli avvisi che arrivano insieme si aspettano un attimo, per suonare solo il più grave. */
export const GATHER = 0.08
/** I metri dalla telecamera a ciò che si guarda: da più vicino non si va; dalla distanza normale in su i suoni piccoli non si sentono (AS-111). */
const NEAREST = 4
export const NORMAL = 28
/** I passi si sentono solo da più vicino di così, in metri. Il negozio 3D non li manda nemmeno, da più lontano: una prova guarda che il numero sia lo stesso. */
export const STEPS_WITHIN = 16
/** Fino a tante persone in vista i passi si sentono interi; poi si abbassano, e da tante in su resta solo il brusio. */
const A_STROLL = 4, A_THRONG = 12
/** Quanto si abbassano, salendo, i suoni che restano: dopo tanti metri, contati dal punto più vicino, sono a metà. */
const HALVES: Readonly<Record<Exclude<Kind, 'feet' | 'close'>, number>> = { kept: 14, outside: 28, gesture: 64, shop: Infinity, page: Infinity, notice: Infinity }
/** Quanto si sente ciò che succede sul bordo dello schermo, o fuori. */
const ASIDE: Readonly<Record<Kind, number>> = { feet: 0, close: 0, kept: 0.25, outside: 0.4, gesture: 1, shop: 1, page: 1, notice: 1 }
/** Quanto cambia la forza da una volta all'altra. */
const FORCE = 0.12
/** Sotto questo non vale la pena di suonare. */
const FAINT = 0.02

/** Un suono da far partire. */
export interface Voice {
  readonly id: number
  readonly name: Voiced
  readonly take: number
  readonly loud: number
  readonly speed: number
  readonly side: number
  /** L'ha chiesto la pagina, o l'ha fatto un clic: non tace con il negozio (AS-116). */
  readonly stays: boolean
}
interface Playing extends Voice { readonly rank: number; readonly until: number }
/** Che cosa fare adesso: un suono che comincia, e quello a cui prende il posto. */
export interface Turn { readonly start: Voice; readonly stop: Voice | null }

/** Gli avvisi che suonano, dal meno grave. «Informazione» non c'è: è muta. */
const GRAVE: Partial<Record<Voiced, number>> = { warning: 1, urgent: 2 }

export class Mixer {
  private playing: readonly Playing[] = []
  private distance = NORMAL
  private hushed: Hush = 'none'
  private customers = 0
  private volumes = FIRST_VOLUMES
  private next = 1
  /** L'ultima variante di ogni suono, con quanto era alta e quanto forte: la prossima è un'altra. */
  private readonly before = new Map<Voiced, { readonly take: number; readonly pitch: number; readonly force: number }>()
  private waiting: { readonly name: Voiced; readonly at: number } | null = null
  private told: { readonly grave: number; readonly at: number } | null = null

  /** `lasts` dice quanti secondi dura una variante già pronta, `null` se non lo è ancora: allora il suono si salta. */
  constructor(private readonly luck: Luck, private readonly lasts: (name: Voiced, take: number) => number | null) {}

  /** `ears`: a che distanza si guarda, e quanti clienti si vedono: se ce n'è, il brusio si sente. */
  ears(distance: number, customers: number): void { this.distance = distance; this.customers = customers }
  turn(volumes: Volumes): void { this.volumes = volumes }

  /** Un suono chiesto adesso. Senza `near` lo chiede la pagina: è un pulsante o un avviso. */
  play(name: Voiced, near: PerMille | undefined, side: number, now: number): Turn | null {
    if (GRAVE[name] && near === undefined) { this.gather(name, now); return null }
    return this.begin(name, near, side, now)
  }

  /** La prova di un volume (SC-155): si sente anche in pausa, e un avviso non aspetta. */
  sample(name: Voiced, now: number): Turn | null { return this.begin(name, undefined, 0, now, true) }

  /** Quando suona l'avviso che aspetta, in secondi; `null` se non ce n'è. A quell'ora si chiama `notice`. */
  get due(): number | null { return this.waiting?.at ?? null }
  notice(now: number): Turn | null {
    const { waiting } = this
    if (!waiting || now < waiting.at) return null
    this.waiting = null
    this.told = { grave: GRAVE[waiting.name] ?? 0, at: now }
    return this.begin(waiting.name, undefined, 0, now)
  }
  /**
   * Insieme suona solo il più grave. Dopo un avviso, per quattro secondi quelli non più gravi si saltano; uno più grave aspetta che passino.
   * *Perché:* «Urgente» un secondo dopo «Attenzione» non va perso, e tre «Attenzione» arrivate con un «Urgente» non devono suonare dopo (AS-E10).
   */
  private gather(name: Voiced, now: number): void {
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

  private begin(name: Voiced, near: PerMille | undefined, side: number, now: number, trying = false): Turn | null {
    const way = WAYS[name], { kind } = way, stays = trying || kind === 'page' || kind === 'gesture' || (near === undefined && kind !== 'notice')
    const loud = near === undefined ? 1 : volumeOf(kind, near, this.distance) * (kind === 'feet' ? stepsAmong(this.customers) : 1)
    // ciò che è a zero non prende il posto di nessuno
    if (this.silent(stays) || loud < FAINT || !this.volumes.all || !this.volumes[VOLUME_OF[name]]) return null
    const { take, pitch, force } = this.another(name), speed = 1 + way.shake * pitch, seconds = this.lasts(name, take)
    if (seconds === null) return null
    // ciò che dice la pagina passa davanti a ciò che si vede; fra ciò che si vede conta la vicinanza
    const rank = near ?? 1001, playing = this.alive(now), same = playing.filter((voice) => voice.name === name)
    const stop = same.length >= SAME ? farthest(same) : playing.length >= TOGETHER - (this.customers && this.volumes.voices ? 1 : 0) ? farthest(playing) : null
    if (stop && stop.rank > rank) return null
    this.before.set(name, { take, pitch, force })
    const start: Playing = { id: this.next++, name, take, loud: loud * (1 - FORCE + FORCE * force), speed, side, stays, rank, until: now + seconds / speed }
    this.playing = [...playing.filter((voice) => voice !== stop), start]
    return { start, stop }
  }

  /** Mai due volte uguale (AS-114): un'altra variante, un'altra altezza e un'altra forza, da −1 a 1, abbastanza lontane da quelle di prima. */
  private another(name: Voiced): { readonly take: number; readonly pitch: number; readonly force: number } {
    const { takes } = WAYS[name], before = this.before.get(name), apart = (last: number | undefined): number => {
      const drawn = 2 * this.luck() - 1
      if (last === undefined || Math.abs(drawn - last) >= 0.25) return drawn
      return last > 0 ? last - 0.25 - 0.5 * this.luck() : last + 0.25 + 0.5 * this.luck()
    }
    const other = Math.floor(this.luck() * (before ? takes - 1 : takes))
    return { take: before && takes > 1 && other >= before.take ? other + 1 : Math.min(other, takes - 1), pitch: apart(before?.pitch), force: apart(before?.force) }
  }
}

/** Il più lontano; fra due uguali, quello che suona da più tempo. */
const farthest = (voices: readonly Playing[]): Playing => voices.reduce((far, voice) => (voice.rank < far.rank ? voice : far))

/** Quanto si sente un suono del negozio, da 0 a 1: più vicino al centro più forte, più si sale più piano (AS-111). */
export function volumeOf(kind: Kind, near: PerMille, distance: number): number {
  const middle = ASIDE[kind] + (1 - ASIDE[kind]) * near / 1000, up = Math.max(0, distance - NEAREST)
  if (kind === 'close' || kind === 'feet') return middle * Math.max(0, 1 - up / ((kind === 'feet' ? STEPS_WITHIN : NORMAL) - NEAREST))
  return middle * (HALVES[kind] === Infinity ? 1 : HALVES[kind] / (HALVES[kind] + up))
}

/** Quanto si sentono i passi con tanti clienti in vista, da 0 a 1: più gente c'è, meno si distinguono, come in un negozio vero (AS-112). */
export const stepsAmong = (customers: number): number => Math.min(1, Math.max(0, (A_THRONG - customers) / (A_THRONG - A_STROLL)))

/** Il brusio più forte: un sabato di fine gioco, con tutti in vista. */
const EVERYONE = 400
/** Fino a tanti clienti in vista si sentono poche voci; poi, piano piano, tante che diventano una sola. */
const A_FEW = 4, A_LOT = 30
/** Quanto si sentono i due giri del brusio (AS-112): crescono insieme con i clienti in vista, ma sempre meno, come fa una folla vera. */
export function crowdOf(customers: number, distance: number): { readonly few: number; readonly many: number } {
  const loud = Math.log(1 + Math.min(customers, EVERYONE)) / Math.log(1 + EVERYONE) * 40 / (40 + Math.max(0, distance - NEAREST))
  const mixed = Math.PI / 2 * Math.min(1, Math.max(0, (customers - A_FEW) / (A_LOT - A_FEW)))
  return { few: loud * Math.cos(mixed), many: loud * Math.sin(mixed) }
}

/** Quanto passa, da 0 a 1, da «Generale», dal negozio e dal brusio (AS-110), con ciò che tace (AS-116). `trying`: si sta provando il volume delle voci, e si sente anche in pausa. */
export function levels({ all, voices }: Volumes, hush: Hush, trying = false): { readonly all: number; readonly shop: number; readonly crowd: number } {
  const shop = { none: 1, half: 0.5, shop: 0, all: 0 }[hush]
  return { all: hush === 'all' ? 0 : all / 100, shop, crowd: voices / 100 * (trying ? 1 : shop) }
}
