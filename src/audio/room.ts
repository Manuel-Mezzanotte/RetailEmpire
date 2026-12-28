import { RATE, silence, soften, type Luck, type Samples } from './synth'

/**
 * Com'è il negozio per le orecchie: pochi rimbalzi sulle pareti vicine, poi una coda corta e scura. La stessa per tutti i suoni, così stanno nello stesso
 * posto. Ha energia 1: ciò che ci passa esce forte come è entrato, e quanto se ne sente lo decide una manopola sola, in `speaker.ts`.
 */
export function room(luck: Luck): Samples {
  const out = silence(0.55)
  for (let i = 0; i < out.length; i++) out[i] = (2 * luck() - 1) * Math.exp(-11 * i / RATE) * Math.min(1, i / 900) * (1 - i / out.length) * 0.35
  for (let echo = 0; echo < 7; echo++) out[Math.floor((0.007 + 0.045 * luck()) * RATE)] += (luck() < 0.5 ? -1 : 1) * (0.9 - 0.1 * echo)
  soften(out, 3_400)
  const energy = Math.sqrt(out.reduce((sum, x) => sum + x * x, 0))
  for (let i = 0; i < out.length; i++) out[i] /= energy
  return out
}
