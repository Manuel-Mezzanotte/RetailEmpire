// Chi suona davvero, con Web Audio. Che cosa si sente, e quanto, lo decide `mixer.ts`; qui ci sono solo i fili:
// ogni suono, con il suo volume → il negozio, che può tacere, o i clic, che restano → generale → un freno → le casse. Tutto passa anche per la stanza, tranne gli avvisi.
import type { SoundName, Sounds } from '../shared/sounds'
import type { Dish } from './cookbook'
import type { Proposal } from './door'
import { crowdOf, levels, Mixer, NORMAL, WAYS, type Hush, type Turn, type Voice, type Voiced } from './mixer'
import type { Painted, Wanted } from './painter'
import { report } from './report'
import { FIRST_VOLUMES, SAMPLES, VOLUME_OF } from './volumes'

export interface SoundsHow {
  /** Quale proposta per la porta si ascolta: serve a `/dev/sounds`, finché Manuel non ne ha scelta una. */
  readonly door?: () => Proposal
  /** Un suono è partito davvero. */
  readonly heard?: (name: SoundName) => void
}
/** In quanti secondi si spegne un suono fermato, uno che lascia il posto a un altro, e in quanti cambia un volume. */
const QUIET = 0.12, GIVE_WAY = 0.025, TURN = 0.03
/** Quanto si sente la stanza. */
const ROOM = 0.18
/** Al primo clic i suoni si stanno ancora preparando: quello chiesto dalla pagina suona appena è pronto, se non sono passati più secondi di così. */
const PATIENCE = 0.6
/** Il brusio cambia piano: chi esce di vista non porta via la voce di colpo. */
const CROWD_TURN = 0.8
/** La prova del volume delle voci: tante persone, per tanti secondi. */
const TRY_CROWD = 30, TRY_LASTS = 1.6

interface Wires {
  readonly context: AudioContext
  readonly groups: Readonly<Record<'all' | 'shop' | 'clicks' | 'crowd', GainNode>>
  readonly room: ConvolverNode
  /** I due giri del brusio: poche voci e tante. */
  readonly crowd: Readonly<Record<'few' | 'many', GainNode>>
}

export function createSpeaker({ door, heard }: SoundsHow): Sounds {
  const buffers = new Map<string, AudioBuffer>(), sounding = new Map<number, { readonly source: AudioBufferSourceNode; readonly gain: GainNode; readonly voice: Voice }>()
  const dishOf = (name: string): string => (name === 'entranceDoor' && door ? `entranceDoor/${door()}` : name), seconds = (): number => performance.now() / 1000
  const mixer = new Mixer(Math.random, (name, take) => buffers.get(`${dishOf(name)} ${take}`)?.duration ?? null)
  let wires: Wires | null = null, volumes = FIRST_VOLUMES, hush: Hush = 'none', timer: ReturnType<typeof setTimeout> | undefined
  let trying: ReturnType<typeof setTimeout> | undefined
  let looks = { distance: NORMAL, customers: 0 }, asked: { readonly name: Voiced; readonly at: number } | null = null

  const loudOf = ({ name, loud }: Voice): number => loud * volumes[VOLUME_OF[name]] / 100
  /** I volumi si spostano in un attimo e non di colpo: un salto si sentirebbe come un «tac». */
  function turnKnobs(): void {
    if (!wires) return
    const { context, groups } = wires, now = context.currentTime
    for (const [name, level] of Object.entries(levels(volumes, hush, trying !== undefined)) as [keyof Wires['groups'], number][]) groups[name].gain.setTargetAtTime(level, now, TURN)
    for (const { gain, voice } of sounding.values()) gain.gain.setTargetAtTime(loudOf(voice), now, TURN)
  }
  function connect(): Wires {
    const context = new AudioContext({ latencyHint: 'interactive' }), group = (gain = 0): GainNode => new GainNode(context, { gain })
    const groups = { all: group(), shop: group(), clicks: group(1), crowd: group() }, room = new ConvolverNode(context, { disableNormalization: true }), echo = new GainNode(context, { gain: ROOM })
    // il freno lavora solo se tanti suoni forti cadono insieme: tiene le casse sotto il massimo
    const brake = new DynamicsCompressorNode(context, { threshold: -6, knee: 6, ratio: 12, attack: 0.003, release: 0.15 })
    for (const one of [groups.shop, groups.clicks, groups.crowd]) {
      one.connect(groups.all)
      one.connect(room)
    }
    room.connect(echo).connect(groups.all).connect(brake).connect(context.destination)
    const crowd = { few: group(), many: group() }
    crowd.few.connect(groups.crowd)
    crowd.many.connect(groups.crowd)
    return { context, groups, room, crowd }
  }
  function murmur(turn = CROWD_TURN): void {
    if (!wires) return
    const { few, many } = crowdOf(trying ? TRY_CROWD : looks.customers, trying ? 0 : looks.distance), now = wires.context.currentTime
    wires.crowd.few.gain.setTargetAtTime(few, now, turn)
    wires.crowd.many.gain.setTargetAtTime(many, now, turn)
  }

  /** Prepara i suoni in un processo accanto: alla pagina resta solo da metterli via. */
  function prepare(): void {
    const worker = new Worker(new URL('./painter.ts', import.meta.url), { type: 'module', name: 'sounds' }), walls: Painted[] = []
    worker.onmessage = ({ data }: MessageEvent<Painted>) => {
      if (!wires) return
      const { context, room, crowd } = wires, { dish, take } = data
      if (dish === 'room') {
        walls.push(data)
        if (walls.length === 2) room.buffer = bufferOf(context, walls)
      } else if (dish === 'chatter/few') turnAround(context, bufferOf(context, [data]), crowd.few, [0])
      // le stesse voci due volte, da punti diversi del giro: una a sinistra e una a destra, e la folla è larga
      else if (dish === 'chatter/many') turnAround(context, bufferOf(context, [data]), crowd.many, [-0.7, 0.7])
      else store(dish, take, bufferOf(context, [data]))
    }
    worker.onerror = (event) => {
      report(new Error(`i suoni non si preparano: ${event.message}`))
      worker.terminate()
    }
    worker.postMessage({ proposals: door !== undefined } satisfies Wanted)
  }
  function store(dish: Dish, take: number, buffer: AudioBuffer): void {
    buffers.set(`${dish} ${take}`, buffer)
    if (!asked || dish !== dishOf(asked.name) || take !== WAYS[asked.name].takes - 1) return
    if (seconds() - asked.at < PATIENCE) act(mixer.play(asked.name, undefined, 0, seconds()))
    asked = null
  }
  /** Un giro che non smette mai. Quanto si sente lo dice `murmur`: senza clienti in vista è a zero. */
  function turnAround(context: AudioContext, buffer: AudioBuffer, to: GainNode, sides: readonly number[]): void {
    sides.forEach((pan, i) => {
      const source = new AudioBufferSourceNode(context, { buffer, loop: true })
      source.connect(new StereoPannerNode(context, { pan })).connect(to)
      source.start(0, buffer.duration * i / sides.length)
    })
  }

  function start(voice: Voice): void {
    const { id, name, take, speed, side, stays } = voice, buffer = buffers.get(`${dishOf(name)} ${take}`)
    if (!wires || !buffer) return
    const { context, groups } = wires, source = new AudioBufferSourceNode(context, { buffer, playbackRate: speed }), gain = new GainNode(context, { gain: loudOf(voice) })
    source.connect(gain).connect(new StereoPannerNode(context, { pan: side * 0.7 })).connect(WAYS[name].kind === 'notice' ? groups.all : stays ? groups.clicks : groups.shop)
    source.onended = () => sounding.delete(id)
    source.start()
    sounding.set(id, { source, gain, voice })
    heard?.(name)
  }
  function stop({ id }: Voice, within: number): void {
    const voice = sounding.get(id)
    if (!wires || !voice) return
    const now = wires.context.currentTime
    sounding.delete(id)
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

  return {
    wake() {
      if (!wires) {
        wires = connect()
        prepare()
        turnKnobs()
        murmur()
      }
      if (hush !== 'all' && wires.context.state !== 'running') wires.context.resume().catch(report)
    },
    play(name, near, side = 0) {
      // prima del primo clic il gioco è muto, e ciò che succede si salta (AS-117)
      if (!wires || name === 'chatter') return
      if (near === undefined && !buffers.has(`${dishOf(name)} ${WAYS[name].takes - 1}`)) asked = { name, at: seconds() }
      else act(mixer.play(name, near, side, seconds()))
      later()
    },
    ears(distance, customers) {
      looks = { distance, customers }
      mixer.ears(distance, customers)
      murmur()
    },
    volumes(wanted) {
      volumes = wanted
      mixer.turn(volumes)
      turnKnobs()
    },
    sample(which) {
      if (!wires || which === 'music') return
      const name = SAMPLES[which]
      if (name !== 'chatter') { act(mixer.sample(name, seconds())); return }
      const settle = (): void => { murmur(TURN); turnKnobs() }
      clearTimeout(trying)
      trying = setTimeout(() => { trying = undefined; settle() }, TRY_LASTS * 1000)
      settle()
    },
    hush(what) {
      const before = hush
      hush = what
      for (const voice of mixer.hush(what, seconds())) stop(voice, QUIET)
      later()
      turnKnobs()
      if (!wires || (what === 'all') === (before === 'all')) return
      // a pagina nascosta il motore dei suoni si ferma: non consuma niente
      const { context } = wires
      if (what !== 'all') context.resume().catch(report)
      else setTimeout(() => { if (hush === 'all') context.suspend().catch(report) }, QUIET * 1000 * 2)
    },
  }
}
function bufferOf(context: AudioContext, channels: readonly Painted[]): AudioBuffer {
  const [{ samples, rate }] = channels, buffer = context.createBuffer(channels.length, samples.length, rate)
  channels.forEach((channel, i) => buffer.copyToChannel(channel.samples, i))
  return buffer
}
