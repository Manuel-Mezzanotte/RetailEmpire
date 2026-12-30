// L'immagine di uno slot (PA-87; docs/tecnica/negozio-3d.md, 4.6): la vista com'è adesso, ritagliata al centro e rimpicciolita. Misure e peso
// sono in docs/tecnica/salvataggi.md, 4.
import { SAVE_LIMITS } from '../shared/saves'

/** 4:3, fra «Continua» e la tessera alta di «Carica partita», che la ritagliano ognuna a modo suo. Più grande, da vicino, non sta più nel peso. */
const WIDTH = 640, HEIGHT = 480
/** Si comincia dalla qualità migliore, e si scende finché ci sta: a questa grandezza la differenza non si nota. */
const QUALITIES = [0.6, 0.45, 0.3, 0.2, 0.1] as const
/** Safari non sa scrivere WebP, e invece di dirlo dà un PNG, che pesa quattro volte tanto e il sito rifiuta. Allora si chiede un JPEG. */
const KINDS = ['image/webp', 'image/jpeg'] as const

/** `view` va passata subito dopo averci disegnato: poi il browser la svuota. `null`: non c'è niente da vedere, o non c'è verso di farcela stare. */
export async function slotPicture(view: HTMLCanvasElement): Promise<Uint8Array<ArrayBuffer> | null> {
  const small = shrink(view)
  if (!small) return null
  for (const kind of KINDS) {
    for (const quality of QUALITIES) {
      const file = await new Promise<Blob | null>((done) => small.toBlob(done, kind, quality))
      if (file?.type !== kind) break
      if (file.size <= SAVE_LIMITS.picture) return new Uint8Array(await file.arrayBuffer())
    }
  }
  return null
}

/** La parte di mezzo, larga 640 punti. Si dimezza un passo alla volta: tutto insieme il browser salta dei punti, e la merce diventa un puntinato. */
function shrink(view: HTMLCanvasElement): HTMLCanvasElement | null {
  if (!view.width || !view.height) return null
  const scale = Math.min(view.width / WIDTH, view.height / HEIGHT)
  let from = view, width = WIDTH * scale, height = HEIGHT * scale
  for (let times = 2 ** Math.max(0, Math.floor(Math.log2(scale))); times >= 1; times /= 2) {
    const to = document.createElement('canvas'), pen = to.getContext('2d', { alpha: false })
    if (!pen) return null
    to.width = WIDTH * times
    to.height = HEIGHT * times
    pen.drawImage(from, (from.width - width) / 2, (from.height - height) / 2, width, height, 0, 0, to.width, to.height)
    from = to
    width = to.width
    height = to.height
  }
  return from
}
