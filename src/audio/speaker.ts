// Chi suona davvero, con Web Audio. Che cosa si sente, e quanto, lo decidono `mixer.ts` e `murmur.ts`; qui ci sono solo i fili:
// ogni suono, con il suo volume → il negozio, che può tacere, o ciò che resta anche in pausa → generale → un freno → le casse.
import type { Ears, SoundName, Sounds } from '../shared/sounds'
import { createCrowd, type Crowd } from './crowd'
import { beginsAt, fileOf, loadSound } from './files'
import { levels, Mixer, WAYS, type Hush, type Turn, type Voice } from './mixer'
import { feltAfter, murmurOf } from './murmur'
import { report } from './report'
import { FIRST_VOLUMES, SAMPLES, VOLUME_OF } from './volumes'

export interface SoundsHow {
  /** Un suono è partito davvero. */
  readonly heard?: (name: SoundName) => void
}
/** I suoni del gioco, e una cosa in più per la pagina: preparare tutto prima del primo clic. */
export interface Speaker extends Sounds {
  /**
   * Costruisce il motore, che resta fermo, e scarica i suoni, tranne il brusio. *Perché:* costruirlo blocca la pagina per due decimi di secondo o
   * più, e fatto al primo clic si vedrebbe. Chi non la chiama non perde niente: ci pensa `wake`.
   */
  readonly warmUp: () => void
}
/** In quanti secondi si spegne un suono fermato, uno che lascia il posto a un altro, in quanti cambia un volume, e in quanti un suono lungo segue la telecamera. */
const QUIET = 0.12, GIVE_WAY = 0.025, TURN = 0.03, FOLLOW = 0.15
/** In quanti secondi si accende un suono che non comincia dal suo inizio: di colpo farebbe «tac». Se è a metà di uno lungo, più piano. */
const OPENS = 0.004, JOINS = 0.15
/** Un suono con un canale solo, messo in mezzo, il browser lo abbassa di 3 decibel; uno con due canali no. Così restano pari. */
const ONE_CHANNEL = Math.SQRT2
/** La prova di «Fuori» è la frenata: l'arrivo intero dura dieci secondi. */
const BRAKING = 6

interface Wires {
  readonly context: AudioContext
  readonly groups: Readonly<Record<'all' | 'shop' | 'stays' | 'people', GainNode>>
  readonly crowd: Crowd
}
interface Sounding { readonly source: AudioBufferSourceNode; readonly gain: GainNode; readonly pan: StereoPannerNode; voice: Voice }

export function createSpeaker({ heard }: SoundsHow): Speaker {
  const buffers = new Map<string, AudioBuffer>(), sounding = new Map<number, Sounding>()
  const seconds = (): number => performance.now() / 1000
  const mixer = new Mixer(Math.random, (name, take) => { const buffer = buffers.get(fileOf(name, take)); return buffer ? buffer.duration - beginsAt(name, take) : null })
  let wires: Wires | null = null, awake = false, volumes = FIRST_VOLUMES, hush: Hush = 'none', timer: ReturnType<typeof setTimeout> | undefined
  /** Quante persone si sentono adesso, e quando lo si è guardato l'ultima volta. */
  let felt = 0, looked = 0

  const loudOf = ({ name, loud }: Voice): number => loud * volumes[VOLUME_OF[name]] / 100
  /** I volumi si spostano in un attimo e non di colpo: un salto si sentirebbe come un «tac». */
  function turnKnobs(): void {
    if (!wires) return
    const { context, groups } = wires, now = context.currentTime, wanted = { ...levels(volumes, hush), people: volumes.people / 100 }
    for (const [name, level] of Object.entries(wanted) as [keyof typeof wanted, number][]) groups[name].gain.setTargetAtTime(level, now, TURN)
    for (const { gain, voice } of sounding.values()) gain.gain.setTargetAtTime(loudOf(voice), now, TURN)
  }
  function connect(): Wires {
    const context = new AudioContext({ latencyHint: 'interactive' }), group = (gain = 0): GainNode => new GainNode(context, { gain })
    const groups = { all: group(), shop: group(), stays: group(1), people: group() }
    // il freno lavora solo se tanti suoni forti cadono insieme: tiene le casse sotto il massimo
    const brake = new DynamicsCompressorNode(context, { threshold: -6, knee: 6, ratio: 12, attack: 0.003, release: 0.15 })
    groups.people.connect(groups.shop).connect(groups.all)
    groups.stays.connect(groups.all).connect(brake).connect(context.destination)
    return { context, groups, crowd: createCrowd(context, groups.people, (name) => loadSound(context, name)) }
  }
  function warmUp(): void {
    if (wires) return
    wires = connect()
    const { context } = wires
    // dove il browser lo lascerebbe partire da solo resta fermo lo stesso: si accende solo con un gesto (AS-117)
    if (!awake) context.suspend().catch(report)
    for (const [name, { takes }] of Object.entries(WAYS) as [SoundName, (typeof WAYS)[SoundName]][]) for (let take = 0; take < takes; take++) {
      const file = fileOf(name, take)
      loadSound(context, file).then((buffer) => { buffers.set(file, buffer) }).catch(report)
    }
    turnKnobs()
  }

  function start(voice: Voice): void {
    const { id, name, take, side, stays, from } = voice, buffer = buffers.get(fileOf(name, take))
    if (!wires || !buffer) return
    const { context, groups } = wires, now = context.currentTime, begins = beginsAt(name, take) + from, loud = loudOf(voice)
    const source = new AudioBufferSourceNode(context, { buffer }), gain = new GainNode(context, { gain: loud }), pan = new StereoPannerNode(context, { pan: side * 0.7 })
    if (begins > 0) {
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(loud, now + (from > 0 ? JOINS : OPENS))
    }
    const level = new GainNode(context, { gain: buffer.numberOfChannels === 1 ? ONE_CHANNEL : 1 })
    source.connect(gain).connect(level).connect(pan).connect(WAYS[name].kind === 'notice' ? groups.all : stays ? groups.stays : groups.shop)
    source.onended = () => sounding.delete(id)
    source.start(0, begins)
    sounding.set(id, { source, gain, pan, voice })
    heard?.(name)
  }
  function stop({ id }: Voice, within: number): void {
    const voice = sounding.get(id)
    if (!wires || !voice) return
    const now = wires.context.currentTime
    sounding.delete(id)
    voice.gain.gain.cancelScheduledValues(now)
    voice.gain.gain.setTargetAtTime(0, now, within / 4)
    voice.source.stop(now + within)
  }
  function act(turn: Turn | null): void {
    if (turn?.stop) stop(turn.stop, GIVE_WAY)
    if (turn) start(turn.start)
  }
  /** Un avviso che aspetta suona alla sua ora. */
  function later(): void {
    clearTimeout(timer)
    const { due } = mixer
    if (due !== null) timer = setTimeout(() => { act(mixer.notice(seconds())); later() }, Math.max(0, (due - seconds()) * 1000) + 1)
  }
  /** Il brusio cresce e cala un poco a ogni sguardo. In pausa, a pagina nascosta e in un salto tace, e poi riparte da zero (AS-116). */
  function murmur({ distance, people }: Ears): void {
    const now = seconds(), passed = Math.min(1, now - looked)
    looked = now
    if (!wires || !awake || hush === 'shop' || hush === 'all') { felt = 0; return }
    felt = feltAfter(felt, people, passed)
    wires.crowd.set(volumes.all && volumes.people ? murmurOf(felt, distance) : { crowdFew: 0, crowdMany: 0 })
  }

  let tried: Voice | null = null
  return {
    warmUp,
    wake() {
      awake = true
      warmUp()
      if (hush !== 'all' && wires && wires.context.state !== 'running') wires.context.resume().catch(report)
    },
    play(name, at = null, from = 0) {
      // prima del primo clic il gioco è muto, e ciò che succede si salta (AS-117)
      if (!awake) return
      act(mixer.play(name, at, seconds(), from))
      later()
    },
    ears(ears) {
      for (const voice of mixer.ears(ears, seconds())) {
        const one = sounding.get(voice.id)
        if (!wires || !one) continue
        const now = wires.context.currentTime
        one.voice = voice
        one.gain.gain.setTargetAtTime(loudOf(voice), now, FOLLOW)
        one.pan.pan.setTargetAtTime(voice.side * 0.7, now, FOLLOW)
      }
      murmur(ears)
    },
    volumes(wanted) {
      volumes = wanted
      mixer.turn(volumes)
      turnKnobs()
    },
    sample(which) {
      if (!awake || !wires || which === 'music') return
      if (which === 'people') {
        if (hush !== 'all' && volumes.all && volumes.people) wires.crowd.sample(volumes.people / 100, wires.groups.stays)
        return
      }
      // la prova di prima lascia il posto: spostando la barra tre volte non se ne sentono tre insieme
      if (tried) stop(tried, GIVE_WAY)
      const turn = mixer.sample(SAMPLES[which], seconds(), which === 'outside' ? BRAKING : 0)
      act(turn)
      tried = turn?.start ?? null
    },
    hush(what) {
      const before = hush
      hush = what
      for (const voice of mixer.hush(what, seconds())) stop(voice, QUIET)
      if (what === 'shop' || what === 'all') { felt = 0; wires?.crowd.quiet() }
      later()
      turnKnobs()
      // prima di un gesto è già fermo, e a riaccenderlo il browser si lamenterebbe nella console
      if (!wires || !awake || (what === 'all') === (before === 'all')) return
      // a pagina nascosta il motore dei suoni si ferma: non consuma niente
      const { context } = wires
      if (what !== 'all') context.resume().catch(report)
      else setTimeout(() => { if (hush === 'all') context.suspend().catch(report) }, QUIET * 1000 * 2)
    },
  }
}
