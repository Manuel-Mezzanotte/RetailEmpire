'use client'

import { Play, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createSounds, DOOR, FIRST_VOLUMES, NO_VOLUMES, turnVolume, type Proposal } from '@/audio'
import { VOLUMES, type SoundName, type VolumeName } from '@/shared/sounds'
import { Button } from '@/ui'
import { EVERYONE, FULL_MINUTE, MINUTE, PEOPLE, type Moment } from './minute'

/** I suoni di AS-119, con quando si sentono. «Porta» sta in alto, con le sue tre proposte. */
const LIST: readonly (readonly [Exclude<SoundName, 'entranceDoor' | 'chatter'>, string, string])[] = [
  ['sale', 'Incasso', 'Un cliente ha pagato'], ['steps', 'Passi', 'Qualcuno cammina vicino'], ['shelf', 'Ripiano', 'Un pezzo si prende o si posa: vetro, cartone, plastica'],
  ['coolerDoor', 'Anta', 'Si apre un frigo'], ['scanner', 'Lettore di codici', 'A ogni gesto di chi passa la spesa in cassa'], ['crate', 'Collo', 'Si solleva e si appoggia'],
  ['truck', 'Camion', 'Arriva e riparte'], ['button', 'Pulsante', 'Si preme qualcosa che cambia il negozio'], ['tablet', 'Tablet', 'Si apre e si chiude'],
  ['place', 'Posa', 'Un arredo è comprato e messo al suo posto'], ['denied', 'Non si può', 'Clic su una sagoma rossa'], ['construction', 'Cantiere', 'Si mette o si toglie un pezzo di muro'],
  ['build', 'Montaggio', 'Qualcuno monta'], ['ready', 'Pronto', 'Un arredo è montato'], ['shopOpen', 'Apertura', 'Il negozio apre'], ['shopClose', 'Chiusura', 'È uscito l’ultimo cliente'],
  ['warning', 'Attenzione', 'Arriva quell’avviso; fra due avvisi passano almeno 4 secondi'], ['urgent', 'Urgente', 'Arriva quell’avviso'], ['levelUp', 'Livello nuovo', 'Si sale di livello'],
]
/** Quante persone si vedono, per ascoltare il brusio. */
const CROWDS = [0, 5, 50, 400] as const
const DOORS = [
  ['A', 'Il din don con la risposta', 'Due note larghe che scendono, e una piccola che risale'], ['B', 'Il saltello', 'Quattro note svelte, l’ultima è la più alta'],
  ['C', 'La musichetta', 'Cinque note che dondolano e si aprono in alto'],
] as const satisfies readonly (readonly [Proposal, string, string])[]
/** I volumi di AS-110. Qui servono per ascoltare: la schermata del gioco è un'altra (SC-155). */
const NAMES: Readonly<Record<VolumeName, string>> = {
  all: 'Generale', music: 'Musica', notices: 'Avvisi', tills: 'Casse', door: 'Porta', steps: 'Passi', voices: 'Voci', work: 'Scaffali e lavori', outside: 'Fuori', buttons: 'Pulsanti',
}
/** Da dove si guarda, in metri: di quanto si sale dipende che cosa si sente (AS-111). */
const VIEWS = [[8, 'Da vicino'], [20, 'Un poco più su'], [28, 'Distanza normale'], [70, 'Dall’alto']] as const

/** I suoni veri del gioco, con in più quale porta si ascolta e che cosa è partito. */
function openSounds(heard: (name: SoundName) => void) {
  let door = DOOR
  return { sounds: createSounds({ door: () => door, heard }), choose: (which: Proposal) => { door = which } }
}

export function SoundsPage() {
  const [volumes, setVolumes] = useState(FIRST_VOLUMES), [door, setDoor] = useState(DOOR), [distance, setDistance] = useState(8), [people, setPeople] = useState(0), [heard, setHeard] = useState<readonly SoundName[]>([])
  const minute = useRef<ReturnType<typeof setTimeout>[]>([]), [running, setRunning] = useState(false)
  const [{ sounds, choose }] = useState(() => openSounds((name) => setHeard((before) => [...before.slice(-7), name])))

  useEffect(() => {
    // il primo clic, in qualunque punto della pagina, accende i suoni (AS-117)
    const wake = () => sounds.wake(), hide = () => sounds.hush(document.hidden ? 'all' : 'none'), all = new AbortController()
    window.addEventListener('pointerdown', wake, { signal: all.signal })
    window.addEventListener('keydown', wake, { signal: all.signal })
    document.addEventListener('visibilitychange', hide, { signal: all.signal })
    const timers = minute
    return () => {
      all.abort()
      timers.current.forEach(clearTimeout)
      sounds.hush('all')
    }
  }, [sounds])
  useEffect(() => sounds.volumes(volumes), [sounds, volumes])
  useEffect(() => sounds.ears(distance, people), [sounds, distance, people])

  function stop() {
    minute.current.forEach(clearTimeout)
    minute.current = []
    setRunning(false)
    setPeople(0)
  }
  function start(moments: readonly Moment[], people: readonly (readonly [at: number, customers: number])[]) {
    // con ?test il minuto corre venti volte più svelto: lo usa la prova automatica
    const quick = new URLSearchParams(location.search).has('test') ? 20 : 1
    minute.current = moments.map(({ at, name, near, side }) => setTimeout(() => sounds.play(name, near, side), at * 1000 / quick))
    for (const [at, customers] of people) minute.current.push(setTimeout(() => setPeople(customers), at * 1000 / quick))
    minute.current.push(setTimeout(stop, 62_000 / quick))
    setRunning(true)
  }
  const listen = (which: Proposal) => {
    choose(which)
    setDoor(which)
    sounds.play('entranceDoor')
  }

  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">I suoni</h1>

        <section className="flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-sm">
          <h2 className="text-lg font-semibold">Porta: quale ti piace di più?</h2>
          {DOORS.map(([which, name, what]) => (
            <div key={which} className="flex items-center gap-4">
              <Button icon={Play} tone={door === which ? 'main' : 'quiet'} onClick={() => listen(which)}>{`Porta ${which}`}</Button>
              <p><span className="font-semibold">{name}</span> · {what}{which === DOOR && ' · adesso nel gioco c’è questa'}</p>
            </div>
          ))}
        </section>

        <section className="flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-sm">
          <h2 className="text-lg font-semibold">{`Un minuto di negozio, con la porta ${door}`}</h2>
          <div className="flex flex-wrap items-center gap-2">
            {running ? <Button icon={Square} tone="final" onClick={stop}>Ferma</Button> : <>
              <Button icon={Play} tone="final" onClick={() => start(MINUTE, PEOPLE)}>Ascolta</Button>
              <Button icon={Play} tone="final" onClick={() => start(FULL_MINUTE, EVERYONE)}>Con 400 persone</Button>
            </>}
            {VIEWS.map(([metres, name]) => <Button key={metres} size="small" tone={distance === metres ? 'main' : 'quiet'} onClick={() => setDistance(metres)}>{name}</Button>)}
          </div>
        </section>

        <section className="grid gap-x-6 gap-y-2 rounded-2xl bg-card p-4 shadow-sm sm:grid-cols-2">
          {VOLUMES.map((which) => (
            <label key={which} className="flex items-center gap-3">
              <span className="w-32 font-semibold">{NAMES[which]}</span>
              <input
                type="range" min={0} max={100} value={volumes[which]} disabled={which === 'music'} className="flex-1 accent-primary" aria-label={NAMES[which]}
                onChange={(event) => setVolumes(turnVolume(volumes, which, Number(event.target.value)))} onPointerUp={() => sounds.sample(which)} onKeyUp={() => sounds.sample(which)}
              />
              <span className="w-8 text-right tabular-nums">{volumes[which]}</span>
            </label>
          ))}
          <div className="flex gap-2 sm:col-span-2">
            <Button size="small" onClick={() => setVolumes(NO_VOLUMES)}>Tutto a zero</Button>
            <Button size="small" onClick={() => setVolumes(FIRST_VOLUMES)}>Volumi iniziali</Button>
          </div>
        </section>

        <section className="flex flex-col gap-2 rounded-2xl bg-card p-4 shadow-sm">
          {LIST.map(([name, title, when]) => (
            <div key={name} className="flex items-center gap-4">
              <Button icon={Play} tone="quiet" size="small" className="w-52 justify-start" onClick={() => sounds.play(name)}>{title}</Button>
              <p className="text-muted-foreground">{when}</p>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            <p className="w-52 px-3 font-semibold">Brusio</p>
            {CROWDS.map((many) => <Button key={many} size="small" tone={people === many ? 'main' : 'quiet'} onClick={() => setPeople(many)}>{many ? `${many} persone` : 'Nessuno'}</Button>)}
          </div>
        </section>
        <output data-testid="heard" className="sr-only">{heard.join(' ')}</output>
      </div>
    </main>
  )
}
