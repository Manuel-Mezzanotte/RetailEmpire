// I file dei suoni, in `public/sounds`. Li ha scelti Manuel ascoltandoli, e si sentono come sono: li rifà `art/sounds/compress.sh` dagli originali.
import type { CrowdName, SoundName } from '../shared/sounds'

/** Il giro del brusio, in secondi: 48, cioè 2.304.000 campioni. Prima e dopo c'è un pezzetto dell'altro capo, che il formato compresso può rovinare. */
export const LOOP = { from: 0.25, to: 48.25 } as const

/** Dove comincia davvero un file che comincia in ritardo, in secondi: si legge da lì, perché il suono cada insieme a ciò che si vede. */
const BEGINS: Readonly<Partial<Record<SoundName, readonly number[]>>> = {
  urgent: [0.036], denied: [0.044, 0.043], ready: [0.025, 0.035, 0.038], build: [0, 0, 0, 0, 0, 0.054], shopClose: [0.045],
}
export const beginsAt = (name: SoundName, take: number): number => BEGINS[name]?.[take] ?? 0

export const fileOf = (name: SoundName, take: number): string => `${name}-${take + 1}`

/** Scarica un file e lo prepara. Lo prepara il browser accanto alla pagina: nessun fotogramma lo aspetta. */
export async function loadSound(context: BaseAudioContext, file: string | CrowdName): Promise<AudioBuffer> {
  const answer = await fetch(`/sounds/${file}.ogg`)
  if (!answer.ok) throw new Error(`il suono ${file} non si scarica: ${answer.status}`)
  return context.decodeAudioData(await answer.arrayBuffer())
}
