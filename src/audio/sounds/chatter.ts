import { about, level, RATE, Sieve, soften, type Luck, type Paint, type Samples } from '../synth'

/** Il brusio è scuro: gli bastano un terzo dei campioni, e un terzo della memoria. */
export const CROWD_RATE = RATE / 3
/** Le vocali, come le fa la bocca: le tre frequenze che risuonano per a, e, i, o, u e una vocale spenta. */
const VOWELS = [[730, 1_150, 2_450], [480, 1_800, 2_500], [310, 2_100, 2_800], [480, 880, 2_400], [330, 800, 2_250], [520, 1_400, 2_450]] as const
/** Quanto pesa ognuna delle tre, e quanto è stretta. */
const MOUTH = [[1, 4.5], [0.42, 6], [0.14, 6]] as const
/** Ogni quanti campioni la bocca si muove: di più non si sente. */
const STEP = 24
/** I filtri contano in campioni pieni. */
const tuned = (hz: number): number => hz * RATE / CROWD_RATE

/** Una frase senza parole: sillabe a caso, con la voce che scende verso la fine. Si scrive in tondo: ciò che va oltre la fine ricomincia da capo. Dice quando finisce. */
function say(out: Samples, at: number, luck: Luck, voice: number, loud: number): number {
  const mouth = MOUTH.map(([share, narrow]) => ({ share, sieve: new Sieve(narrow) })), breath = new Sieve(1.2).at(tuned(3_600)), syllables = 3 + Math.floor(luck() * 9), size = voice > 150 ? 1.14 : 1
  let i = Math.round(at * CROWD_RATE), turn = 0, sings = voice * 1.1, shape: readonly number[] = VOWELS[5]
  for (let syllable = 0; syllable < syllables; syllable++) {
    const length = Math.round(about(luck, 0.17, 0.35) * CROWD_RATE), target = VOWELS[Math.floor(luck() * VOWELS.length)], stress = about(luck, 0.75, 0.3)
    const pitch = voice * (1.12 - 0.22 * syllable / syllables) * about(luck, 1, 0.07)
    for (let k = 0; k < length; k++, i++) {
      if (k % STEP === 0) {
        shape = shape.map((hz, f) => hz + (target[f] * size - hz) * 0.09)
        for (const [f, { sieve }] of mouth.entries()) sieve.at(tuned(shape[f]))
      }
      // la voce scivola da una sillaba all'altra: a gradini sembrerebbe una macchina
      sings += (pitch - sings) * 0.0012
      turn = (turn + sings * (1 + 0.012 * Math.sin(i / 480)) / CROWD_RATE) % 1
      // le corde vocali: si aprono piano e si chiudono di colpo
      const throat = turn < 0.6 ? Math.sin(Math.PI * (turn / 0.6) ** 1.6) : 0
      let sound = 0
      for (const { share, sieve } of mouth) { sieve.pass(throat); sound += sieve.band * share }
      // un soffio fra una sillaba e l'altra, dove ci sarebbe una consonante
      breath.pass(2 * luck() - 1)
      sound += breath.band * 0.16 * Math.max(0, 1 - k / 700)
      const last = syllable === syllables - 1 ? Math.min(1, (length - k) / 900) : 1, first = syllable === 0 ? Math.min(1, k / 400) : 1
      out[i % out.length] += sound * (0.16 + 0.84 * Math.sin(Math.PI * k / length)) * first * last * stress * loud
    }
  }
  return i / CROWD_RATE
}

/** `people` persone che parlano per conto loro, ognuna con le sue pause, in un giro di `seconds` secondi. */
const crowd = (seconds: number, people: number, dark: number): Paint => (luck) => {
  const out = new Float32Array(seconds * CROWD_RATE), rests = people > 5 ? 0.8 : 1.9
  for (let person = 0; person < people; person++) {
    const voice = luck() < 0.5 ? about(luck, 116, 0.18) : about(luck, 196, 0.16), loud = 0.45 + 0.55 * luck(), start = luck() * seconds
    for (let at = start; at < start + seconds - 2.6;) at = say(out, at, luck, voice, loud) + about(luck, rests, 0.6)
  }
  return around(out, dark)
}
/** Un giro non ha un inizio e una fine: si filtra facendolo passare due volte e si tiene la seconda, così il punto in cui ricomincia non si sente. */
function around(out: Samples, dark: number): Samples {
  const twice = new Float32Array(out.length * 2)
  twice.set(out)
  twice.set(out, out.length)
  soften(twice, tuned(dark))
  const rumble = new Sieve().at(tuned(90))
  for (let i = 0; i < twice.length; i++) { rumble.pass(twice[i]); twice[i] = rumble.high }
  return level(twice.slice(out.length), -28, CROWD_RATE)
}
/** Poche voci, che quasi si distinguono, e tante, che diventano una sola. I due giri durano diverso: insieme si ripetono solo dopo sette minuti. */
export const CROWDS: Readonly<Record<'few' | 'many', Paint>> = { few: crowd(19, 4, 1_700), many: crowd(23, 16, 1_300) }
