import { about, brush, finish, ring, silence, soften, type Luck, type Samples } from '../synth'

const ENGINE = 2.35

/** Il camion allo scarico, da fuori: un motore lontano che cresce e si allontana, e il portellone che scorre e batte. Poi basta: niente motore acceso (AS-113). */
export function truck(luck: Luck): Samples {
  const out = silence(3.5)
  // un diesel è una fila di scoppi, mai tutti uguali
  for (let at = 0; at < ENGINE;) {
    const t = at / ENGINE, swell = Math.sin(Math.PI * t) ** 1.4
    ring(out, at, [{ hz: about(luck, 98, 0.03), last: 0.075, loud: 0.8 }, { hz: about(luck, 187, 0.03), last: 0.06, loud: 0.7 }, { hz: about(luck, 334, 0.05), last: 0.04, loud: 0.34 }], { loud: about(luck, 0.5, 0.25) * swell, soft: 0.006 })
    at += about(luck, 1 / (31 - 7 * t), 0.06)
  }
  brush(out, 0, luck, { seconds: ENGINE, hz: [230, 190], narrow: 0.7, loud: 0.1, rise: 0.5, fall: 1.5 })
  // il portellone: rotelle nella guida, poi il colpo in fondo
  for (let i = 0; i < 15; i++) ring(out, 2.02 + i * 0.043, [{ hz: about(luck, 560, 0.12), last: 0.03, loud: 0.1 }, { hz: about(luck, 1_020, 0.12), last: 0.02, loud: 0.05 }], { loud: 0.5 + i / 30, soft: 0.002 })
  brush(out, 2, luck, { seconds: 0.68, hz: [420, 700], narrow: 0.8, loud: 0.14, rise: 0.85, fall: 1 })
  ring(out, 2.67, [
    { hz: about(luck, 143, 0.03), last: 0.3, loud: 0.8 }, { hz: about(luck, 251, 0.03), last: 0.24, loud: 0.55 }, { hz: about(luck, 438, 0.03), last: 0.17, loud: 0.34 }, { hz: about(luck, 797, 0.03), last: 0.09, loud: 0.13 },
  ], { soft: 0.003 })
  return finish(soften(out, 1_500), -28)
}
