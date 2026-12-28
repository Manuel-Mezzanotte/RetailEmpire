// Le cose che più suoni hanno in comune: una moneta, il cassetto della cassa, una nota. Ognuna si aggiunge a ciò che c'è già.
import { about, brush, ring, type Luck, type Samples } from './synth'

/** Le note del gioco: tutte della stessa scala, do maggiore senza fa né si. Così due suoni insieme non stonano mai. */
export const NOTE = { c4: 261.63, e4: 329.63, g4: 392, a4: 440, c5: 523.25, d5: 587.33, e5: 659.26, g5: 783.99, a5: 880, c6: 1_046.5, d6: 1_174.66, e6: 1_318.51, g6: 1_567.98 } as const

/**
 * Una moneta che tocca le altre. Un disco di metallo vibra in modi che non stanno in nessuna scala, e ognuno è doppio perché il disco non è mai
 * perfetto: è quel tremolio che la fa sembrare vera. Una moneta vera suona ancora più acuta: qui è più grande, perché resti morbida.
 */
export function coin(out: Samples, at: number, luck: Luck, { hz = 3_150, last = 0.5, loud = 1 }: { readonly hz?: number; readonly last?: number; readonly loud?: number } = {}): void {
  const parts = [[1, 1, 1], [1.734, 0.6, 0.36], [2.331, 0.34, 0.15], [0.52, 0.12, 0.2]] as const
  ring(out, at, parts.flatMap(([times, long, part]) => [
    { hz: hz * times, last: last * long, loud: part * 0.6 }, { hz: hz * times * about(luck, 1.0052, 0.002), last: last * long * 0.85, loud: part * 0.4 },
  ]), { loud, soft: 0.0007 })
}

/** Un cassetto di legno con dentro il metallo: si sgancia, scorre sulle rotelle e si ferma con un tonfo. Restituisce quando si ferma. */
export function drawer(out: Samples, at: number, luck: Luck, { slides = 0.15, loud = 1, rattle = 6 }: { readonly slides?: number; readonly loud?: number; readonly rattle?: number } = {}): number {
  ring(out, at, [{ hz: 1_720, last: 0.022, loud: 0.3 }, { hz: 2_460, last: 0.014, loud: 0.16 }, { hz: 390, last: 0.04, loud: 0.3 }], { loud, soft: 0.0006 })
  brush(out, at + 0.012, luck, { seconds: slides + 0.02, hz: [420, 1_150], narrow: 0.8, loud: 0.2 * loud, rise: 0.75, fall: 1 })
  const stop = at + slides
  ring(out, stop, [
    { hz: about(luck, 112, 0.04), last: 0.17, loud: 0.62 }, { hz: about(luck, 204, 0.04), last: 0.13, loud: 0.66 }, { hz: about(luck, 345, 0.05), last: 0.09, loud: 0.5 },
    { hz: about(luck, 610, 0.05), last: 0.05, loud: 0.3 }, { hz: about(luck, 1_140, 0.05), last: 0.024, loud: 0.15 },
  ], { loud, soft: 0.0022 })
  // le monete già dentro si spostano: tintinnii piccoli, sempre più radi
  for (let i = 0, wait = 0.006; i < rattle; i++, wait += about(luck, 0.013 + 0.005 * i, 0.4)) {
    coin(out, stop + wait, luck, { hz: about(luck, 3_500, 0.22), last: 0.09, loud: 0.075 * loud * (1 - i / (rattle + 1)) })
  }
  return stop
}

/** Una nota calda: un martelletto di feltro su una barra, come una celesta. */
export function chime(out: Samples, at: number, hz: number, { last = 0.9, loud = 1, bright = 1, soft = 0.004 }: { readonly last?: number; readonly loud?: number; readonly bright?: number; readonly soft?: number } = {}): void {
  ring(out, at, [
    { hz, last, loud: 0.62 }, { hz: hz * 1.0018, last: last * 0.92, loud: 0.38 }, { hz: hz * 2.001, last: last * 0.55, loud: 0.2 * bright },
    { hz: hz * 3.01, last: last * 0.3, loud: 0.07 * bright }, { hz: hz * 4.03, last: last * 0.16, loud: 0.06 * bright },
  ], { loud, soft })
}
