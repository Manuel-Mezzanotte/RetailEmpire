// Chi suona davvero, con Web Audio. Che cosa si sente, e quanto, lo decide `mixer.ts`; qui ci sono solo i fili:
// ogni suono → il suo gruppo (negozio, clic, avvisi) → generale → un freno → le casse. Negozio e clic passano anche per la stanza.
import type { SoundName, Sounds } from '../shared/sounds'
import { orders, type Proposal } from './cookbook'
import { FIRST_VOLUMES, levels, Mixer, WAYS, type Hush, type Turn, type Voice, type Voiced } from './mixer'
import type { Painted } from './painter'
import { report } from './report'
import { RATE } from './synth'

export interface SoundsHow {
  /** Quale proposta per l'incasso si ascolta: serve a `/dev/sounds`, finché Manuel non ne ha scelta una. */
  readonly sale?: () => Proposal
  /** Un suono è partito davvero. */
  readonly heard?: (name: SoundName) => void
}
/** In quanti secondi si spegne un suono fermato, uno che lascia il posto a un altro, e in quanti cambia un volume. */
const QUIET = 0.12, GIVE_WAY = 0.025, TURN = 0.03
/** Quanto si sente la stanza. */
const ROOM = 0.18
/** Al primo clic i suoni si stanno ancora preparando: quello chiesto dalla pagina suona appena è pronto, se non sono passati più secondi di così. */
const PATIENCE = 0.6

interface Wires {
  readonly context: AudioContext
  readonly groups: Readonly<Record<'all' | 'shop' | 'clicks' | 'notices', GainNode>>
  readonly room: ConvolverNode
}

export function createSpeaker({ sale, heard }: SoundsHow): Sounds {
  const buffers = new Map<string, AudioBuffer>(), sounding = new Map<number, { readonly source: AudioBufferSourceNode; readonly gain: GainNode }>()
  const dishOf = (name: string): string => (name === 'sale' && sale ? `sale/${sale()}` : name), seconds = (): number => performance.now() / 1000
  const mixer = new Mixer(Math.random, (name, take) => buffers.get(`${dishOf(name)} ${take}`)?.duration ?? null)
  let wires: Wires | null = null, volumes = FIRST_VOLUMES, hush: Hush = 'none', timer: ReturnType<typeof setTimeout> | undefined
  let asked: { readonly name: Voiced; readonly at: number } | null = null

  /** I volumi si spostano in un attimo e non di colpo: un salto si sentirebbe come un «tac». */
  function turnKnobs(): void {
    if (!wires) return
    const { context, groups } = wires, now = context.currentTime
    for (const [name, level] of Object.entries(levels(volumes, hush)) as [keyof Wires['groups'], number][]) groups[name].gain.setTargetAtTime(level, now, TURN)
  }
  function connect(): Wires {
    const context = new AudioContext({ latencyHint: 'interactive' }), group = (): GainNode => new GainNode(context, { gain: 0 })
    const groups = { all: group(), shop: group(), clicks: group(), notices: group() }, room = new ConvolverNode(context, { disableNormalization: true }), echo = new GainNode(context, { gain: ROOM })
    // il freno lavora solo se tanti suoni forti cadono insieme: tiene le casse sotto il massimo
    const brake = new DynamicsCompressorNode(context, { threshold: -6, knee: 6, ratio: 12, attack: 0.003, release: 0.15 })
    groups.shop.connect(groups.all)
    groups.clicks.connect(groups.all)
    groups.notices.connect(groups.all)
    groups.shop.connect(room)
    groups.clicks.connect(room)
    room.connect(echo).connect(groups.all).connect(brake).connect(context.destination)
    return { context, groups, room }
  }

  /** Prepara i suoni in un processo accanto: alla pagina resta solo da metterli via. */
  function prepare(context: AudioContext, room: ConvolverNode): void {
    const list = orders(sale !== undefined), worker = new Worker(new URL('./painter.ts', import.meta.url), { type: 'module', name: 'sounds' }), ears: Painted[] = []
    let left = list.length
    worker.onmessage = ({ data }: MessageEvent<Painted>) => {
      const { dish, take, samples } = data
      if (dish === 'room') {
        ears.push(data)
        if (ears.length === 2) room.buffer = bufferOf(context, ears.map((ear) => ear.samples))
      } else {
        buffers.set(`${dish} ${take}`, bufferOf(context, [samples]))
        if (asked && dish === dishOf(asked.name) && take === WAYS[asked.name].takes - 1) {
          if (seconds() - asked.at < PATIENCE) act(mixer.play(asked.name, undefined, 0, seconds()))
          asked = null
        }
      }
      if (--left === 0) worker.terminate()
    }
    worker.onerror = (event) => {
      report(new Error(`i suoni non si preparano: ${event.message}`))
      worker.terminate()
    }
    worker.postMessage(list)
  }

  function start({ id, name, take, loud, speed, side, stays }: Voice): void {
    const buffer = buffers.get(`${dishOf(name)} ${take}`)
    if (!wires || !buffer) return
    const { context, groups } = wires, source = new AudioBufferSourceNode(context, { buffer, playbackRate: speed }), gain = new GainNode(context, { gain: loud })
    source.connect(gain).connect(new StereoPannerNode(context, { pan: side * 0.7 })).connect(WAYS[name].kind === 'notice' ? groups.notices : stays ? groups.clicks : groups.shop)
    source.onended = () => sounding.delete(id)
    source.start()
    sounding.set(id, { source, gain })
    heard?.(name)
  }
  function stop({ id }: Voice, within: number): void {
    const voice = sounding.get(id)
    if (!wires || !voice) return
    const now = wires.context.currentTime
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
        prepare(wires.context, wires.room)
        turnKnobs()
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
    ears(distance) { mixer.ears(distance, false) },
    volumes(wanted) {
      volumes = wanted
      turnKnobs()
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
function bufferOf(context: AudioContext, channels: Painted['samples'][]): AudioBuffer {
  const buffer = context.createBuffer(channels.length, channels[0].length, RATE)
  channels.forEach((samples, i) => buffer.copyToChannel(samples, i))
  return buffer
}
