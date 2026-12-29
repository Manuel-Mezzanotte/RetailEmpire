// Chi suona davvero, con Web Audio. Che cosa si sente, e quanto, lo decide `mixer.ts`; qui ci sono solo i fili:
// ogni suono, con il suo volume → il negozio, che può tacere, o i clic, che restano → generale → un freno → le casse. Tutto passa anche per la stanza, tranne gli avvisi.
import type { SoundName, Sounds } from '../shared/sounds'
import type { Dish } from './cookbook'
import { levels, Mixer, WAYS, type Hush, type Turn, type Voice } from './mixer'
import type { Painted } from './painter'
import { report } from './report'
import { FIRST_VOLUMES, SAMPLES, VOLUME_OF } from './volumes'

export interface SoundsHow {
  /** Un suono è partito davvero. */
  readonly heard?: (name: SoundName) => void
}
/** I suoni del gioco, e una cosa in più per la pagina: preparare tutto prima del primo clic. */
export interface Speaker extends Sounds {
  /**
   * Costruisce il motore, che resta fermo, e prepara i suoni. *Perché:* costruirlo blocca la pagina per due decimi di secondo o più, e fatto al primo
   * clic si vedrebbe. Chi non la chiama non perde niente: ci pensa `wake`.
   */
  readonly warmUp: () => void
}
/** In quanti secondi si spegne un suono fermato, uno che lascia il posto a un altro, e in quanti cambia un volume. */
const QUIET = 0.12, GIVE_WAY = 0.025, TURN = 0.03
/** Quanto si sente la stanza. */
const ROOM = 0.18
/** Al primo clic i suoni si stanno ancora preparando: quello chiesto dalla pagina suona appena è pronto, se non sono passati più secondi di così. */
const PATIENCE = 0.6

interface Wires {
  readonly context: AudioContext
  readonly groups: Readonly<Record<'all' | 'shop' | 'clicks', GainNode>>
  readonly room: ConvolverNode
}

export function createSpeaker({ heard }: SoundsHow): Speaker {
  const buffers = new Map<string, AudioBuffer>(), sounding = new Map<number, { readonly source: AudioBufferSourceNode; readonly gain: GainNode; readonly voice: Voice }>()
  const seconds = (): number => performance.now() / 1000
  const mixer = new Mixer(Math.random, (name, take) => buffers.get(`${name} ${take}`)?.duration ?? null)
  let wires: Wires | null = null, awake = false, volumes = FIRST_VOLUMES, hush: Hush = 'none', timer: ReturnType<typeof setTimeout> | undefined
  let asked: { readonly name: SoundName; readonly at: number } | null = null

  const loudOf = ({ name, loud }: Voice): number => loud * volumes[VOLUME_OF[name]] / 100
  /** I volumi si spostano in un attimo e non di colpo: un salto si sentirebbe come un «tac». */
  function turnKnobs(): void {
    if (!wires) return
    const { context, groups } = wires, now = context.currentTime
    for (const [name, level] of Object.entries(levels(volumes, hush)) as [keyof Wires['groups'], number][]) groups[name].gain.setTargetAtTime(level, now, TURN)
    for (const { gain, voice } of sounding.values()) gain.gain.setTargetAtTime(loudOf(voice), now, TURN)
  }
  function connect(): Wires {
    const context = new AudioContext({ latencyHint: 'interactive' }), group = (gain = 0): GainNode => new GainNode(context, { gain })
    const groups = { all: group(), shop: group(), clicks: group(1) }, room = new ConvolverNode(context, { disableNormalization: true }), echo = new GainNode(context, { gain: ROOM })
    // il freno lavora solo se tanti suoni forti cadono insieme: tiene le casse sotto il massimo
    const brake = new DynamicsCompressorNode(context, { threshold: -6, knee: 6, ratio: 12, attack: 0.003, release: 0.15 })
    for (const one of [groups.shop, groups.clicks]) {
      one.connect(groups.all)
      one.connect(room)
    }
    room.connect(echo).connect(groups.all).connect(brake).connect(context.destination)
    return { context, groups, room }
  }

  /** Prepara i suoni in un processo accanto: alla pagina resta solo da metterli via. */
  function prepare(): void {
    const worker = new Worker(new URL('./painter.ts', import.meta.url), { type: 'module', name: 'sounds' }), walls: Painted[] = []
    worker.onmessage = ({ data }: MessageEvent<Painted>) => {
      if (!wires) return
      const { context, room } = wires, { dish, take } = data
      if (dish === 'room') {
        walls.push(data)
        if (walls.length === 2) room.buffer = bufferOf(context, walls)
      } else store(dish, take, bufferOf(context, [data]))
    }
    worker.onerror = (event) => {
      report(new Error(`i suoni non si preparano: ${event.message}`))
      worker.terminate()
    }
    worker.postMessage(null)
  }
  function warmUp(): void {
    if (wires) return
    wires = connect()
    // dove il browser lo lascerebbe partire da solo resta fermo lo stesso: si accende solo con un gesto (AS-117)
    if (!awake) wires.context.suspend().catch(report)
    prepare()
    turnKnobs()
  }
  function store(dish: Dish, take: number, buffer: AudioBuffer): void {
    buffers.set(`${dish} ${take}`, buffer)
    if (!asked || dish !== asked.name || take !== WAYS[asked.name].takes - 1) return
    if (seconds() - asked.at < PATIENCE) act(mixer.play(asked.name, undefined, 0, seconds()))
    asked = null
  }

  function start(voice: Voice): void {
    const { id, name, take, speed, side, stays } = voice, buffer = buffers.get(`${name} ${take}`)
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
    warmUp,
    wake() {
      awake = true
      warmUp()
      if (hush !== 'all' && wires && wires.context.state !== 'running') wires.context.resume().catch(report)
    },
    play(name, near, side = 0) {
      // prima del primo clic il gioco è muto, e ciò che succede si salta (AS-117)
      if (!awake) return
      if (near === undefined && !buffers.has(`${name} ${WAYS[name].takes - 1}`)) asked = { name, at: seconds() }
      else act(mixer.play(name, near, side, seconds()))
      later()
    },
    ears: (distance, customers) => mixer.ears(distance, customers),
    volumes(wanted) {
      volumes = wanted
      mixer.turn(volumes)
      turnKnobs()
    },
    sample(which) {
      if (awake && which !== 'music') act(mixer.sample(SAMPLES[which], seconds()))
    },
    hush(what) {
      const before = hush
      hush = what
      for (const voice of mixer.hush(what, seconds())) stop(voice, QUIET)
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
function bufferOf(context: AudioContext, channels: readonly Painted[]): AudioBuffer {
  const [{ samples, rate }] = channels, buffer = context.createBuffer(channels.length, samples.length, rate)
  channels.forEach((channel, i) => buffer.copyToChannel(channel.samples, i))
  return buffer
}
