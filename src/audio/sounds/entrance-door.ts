import { about, finish, ring, silence, type Luck, type Mode, type Samples } from '../synth'

/** Le note di un campanellino d'ottone, contate dalla più bassa. Ognuna è doppia, appena scordata: è ciò che fa tremare il suono di una campana vera. */
const NOTES = [
  { times: 1, last: 0.95, loud: 1 }, { times: 2.02, last: 0.6, loud: 0.42 }, { times: 2.74, last: 0.42, loud: 0.3 }, { times: 4.15, last: 0.2, loud: 0.12 },
] as const
/** Il batacchio rimbalza: quando batte e quanto forte. */
const HITS = [[0, 1], [0.118, 0.38], [0.262, 0.62], [0.437, 0.24]] as const

/** La porta: il campanellino appeso sopra, smosso da chi entra. */
export function entranceDoor(luck: Luck): Samples {
  const out = silence(1.55), base = about(luck, 1_568, 0.002)
  for (const [at, loud] of HITS) {
    // ogni colpo prende la campana in un punto diverso: le note alte non sono mai le stesse
    const modes = NOTES.flatMap(({ times, last, loud: part }, i): Mode[] => {
      const share = part * (i ? about(luck, 1, 0.35) : 1), hz = base * times
      return [{ hz, last, loud: share * 0.62 }, { hz: hz * 1.0032, last: last * 0.9, loud: share * 0.38 }]
    })
    ring(out, at * about(luck, 1, 0.08), modes, { loud: loud * about(luck, 1, 0.12), soft: 0.0016 })
  }
  return finish(out, -23)
}
