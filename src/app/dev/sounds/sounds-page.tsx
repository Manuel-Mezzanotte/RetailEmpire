'use client'

import { Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createSounds, FIRST_VOLUMES, NO_VOLUMES, turnVolume } from '@/audio'
import { VOLUMES, type Ears, type SoundName, type VolumeName } from '@/shared/sounds'
import { Button } from '@/ui'

/** I suoni di AS-119, con quando si sentono. */
const LIST: readonly (readonly [SoundName, string, string])[] = [
  ['shopOpen', 'Apertura', 'Il negozio apre'], ['shopClose', 'Chiusura', 'È uscito l’ultimo cliente'], ['entranceDoor', 'Porta', 'Entra un cliente, al massimo una volta ogni venti secondi'],
  ['scanner', 'Lettore di codici', 'A ogni gesto di chi passa la spesa in cassa'], ['sale', 'Incasso', 'Un cliente ha pagato'], ['warning', 'Attenzione', 'Fra due avvisi passano almeno 4 secondi'],
  ['urgent', 'Urgente', 'Lo stesso'], ['levelUp', 'Livello nuovo', 'Si sale di livello'], ['truckArrive', 'Camion che arriva', 'La frenata cade quando si ferma'], ['truckLeave', 'Camion che riparte', 'Da quando chiude le porte'],
  ['place', 'Arredo posato', 'Un arredo è comprato e messo al suo posto'], ['denied', 'Non si può', 'Clic su una sagoma rossa'], ['build', 'Montaggio', 'Un colpo ogni 0,8 secondi'], ['ready', 'Arredo pronto', 'È montato'],
]
/** I volumi di AS-110. Qui servono per ascoltare: la schermata del gioco è un'altra (SC-155). */
const NAMES: Readonly<Record<VolumeName, string>> = { all: 'Generale', tills: 'Casse', door: 'Porta', notices: 'Avvisi', work: 'Lavori', outside: 'Fuori', people: 'Gente', music: 'Musica' }
/** Ogni quanti millesimi il negozio dice da dove si guarda. */
const EARS = 200

/** Una riga con un cursore, il suo nome e il numero. */
function Slider({ name, value, unit = '', most = 100, least = 0, off, onTurn, onLeave }: {
  readonly name: string; readonly value: number; readonly unit?: string; readonly most?: number; readonly least?: number; readonly off?: boolean; readonly onTurn: (to: number) => void; readonly onLeave?: () => void
}) {
  return (
    <label className="flex items-center gap-3">
      <span className="w-40 font-semibold">{name}</span>
      <input type="range" min={least} max={most} value={value} disabled={off} className="flex-1 accent-primary" aria-label={name} onChange={(event) => onTurn(Number(event.target.value))} onPointerUp={onLeave} onKeyUp={onLeave} />
      <span className="w-12 text-right tabular-nums">{value}{unit}</span>
    </label>
  )
}

export function SoundsPage() {
  const [volumes, setVolumes] = useState(FIRST_VOLUMES), [distance, setDistance] = useState(8), [aside, setAside] = useState(0), [people, setPeople] = useState(0)
  const [heard, setHeard] = useState<readonly SoundName[]>([]), [sounds] = useState(() => createSounds({ heard: (name) => setHeard((before) => [...before.slice(-7), name]) }))
  // ciò che si ascolta è nel punto 0: ci si sposta guardando più in là
  const ears = useRef<Ears>({ x: 0, z: 0, distance: 8, turn: 0, people: 0 })

  useEffect(() => {
    // il primo clic, in qualunque punto della pagina, accende i suoni (AS-117)
    const wake = () => sounds.wake(), hide = () => sounds.hush(document.hidden ? 'all' : 'none'), all = new AbortController()
    window.addEventListener('pointerdown', wake, { signal: all.signal })
    window.addEventListener('keydown', wake, { signal: all.signal })
    document.addEventListener('visibilitychange', hide, { signal: all.signal })
    sounds.warmUp()
    const looking = setInterval(() => sounds.ears(ears.current), EARS)
    return () => {
      all.abort()
      clearInterval(looking)
      sounds.hush('all')
    }
  }, [sounds])
  useEffect(() => sounds.volumes(volumes), [sounds, volumes])
  useEffect(() => { ears.current = { x: -aside, z: 0, distance, turn: 0, people }; sounds.ears(ears.current) }, [sounds, aside, distance, people])

  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">I suoni</h1>

        <section className="flex flex-col gap-2 rounded-2xl bg-card p-4 shadow-sm">
          <Slider name="Distanza" value={distance} unit=" m" least={4} most={60} onTurn={setDistance} />
          <Slider name="Spostati di lato" value={aside} unit=" m" most={14} onTurn={setAside} />
          <Slider name="Gente vicina" value={people} most={60} onTurn={setPeople} />
        </section>

        <section className="flex flex-col gap-2 rounded-2xl bg-card p-4 shadow-sm">
          {LIST.map(([name, title, when]) => (
            <div key={name} className="flex items-center gap-4">
              <Button icon={Play} tone="quiet" size="small" className="w-52 justify-start" onClick={() => sounds.play(name, { x: 0, z: 0 })}>{title}</Button>
              <p className="text-muted-foreground">{when}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-x-6 gap-y-2 rounded-2xl bg-card p-4 shadow-sm sm:grid-cols-2">
          {VOLUMES.map((which) => <Slider key={which} name={NAMES[which]} value={volumes[which]} off={which === 'music'} onTurn={(to) => setVolumes(turnVolume(volumes, which, to))} onLeave={() => sounds.sample(which)} />)}
          <div className="flex gap-2 sm:col-span-2">
            <Button size="small" onClick={() => setVolumes(NO_VOLUMES)}>Tutto a zero</Button>
            <Button size="small" onClick={() => setVolumes(FIRST_VOLUMES)}>Volumi iniziali</Button>
          </div>
        </section>
        <output data-testid="heard" className="sr-only">{heard.join(' ')}</output>
      </div>
    </main>
  )
}
