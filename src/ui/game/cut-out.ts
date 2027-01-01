// Le miniature ritagliate al vivo. Lo studio le disegna tutte su un quadrato, con del vuoto intorno e un'ombra per terra: dentro una tessera
// l'immagine verrebbe piccola e l'ombra doppia. Qui si toglie il vuoto e l'ombra, una volta sola per ogni immagine.
import { report } from '../report'

export interface CutOut {
  readonly src: string
  /** Larghezza diviso altezza. */
  readonly ratio: number
}

/**
 * Quante se ne tengono. La più vecchia si libera, quindi ci devono stare tutte quelle di una pagina: «Costruisci» scorre tutto il catalogo,
 * che alla fine avrà trecento arredi, e liberandone una che si vede resterebbe un riquadro vuoto.
 */
const MOST = 700
/** Sotto `SHADOW` è ombra, sopra `SOLID` è la cosa; ciò che sta in mezzo è il suo bordo sfumato, e resta solo se tocca la cosa. */
const SHADOW = 200, SOLID = 235, EDGE = 130

const known = new Map<string, Promise<CutOut>>()

/** L'immagine di quell'indirizzo, ritagliata. La stessa domanda ha la stessa risposta. */
export function cutOut(address: string): Promise<CutOut> {
  const answer = known.get(address) ?? cut(address).catch((error: unknown) => {
    // alla prossima richiesta si riprova
    known.delete(address)
    throw error
  })
  // l'ultima chiesta va in fondo: la prima della fila è quella che non si guarda da più tempo
  known.delete(address)
  known.set(address, answer)
  for (const [oldest, picture] of known) {
    if (known.size <= MOST) break
    known.delete(oldest)
    picture.then(({ src }) => URL.revokeObjectURL(src)).catch(report)
  }
  return answer
}

async function cut(address: string): Promise<CutOut> {
  const picture = new Image()
  picture.src = address
  await picture.decode()
  const { naturalWidth: width, naturalHeight: height } = picture, whole = new OffscreenCanvas(width, height), pen = whole.getContext('2d', { willReadFrequently: true })
  if (!pen) throw new Error('il browser non dà una tela per ritagliare le miniature')
  pen.drawImage(picture, 0, 0)
  const pixels = pen.getImageData(0, 0, width, height), box = withoutShadow(pixels.data, width, height)
  if (!box) return { src: address, ratio: width / height }
  pen.putImageData(pixels, 0, 0)
  const alone = new OffscreenCanvas(box.width, box.height)
  alone.getContext('2d')?.drawImage(whole, -box.left, -box.top)
  const ready = new Image()
  ready.src = URL.createObjectURL(await alone.convertToBlob({ type: 'image/webp', quality: 0.92 }))
  // già letta: chi la mette in pagina non vede un lampo
  await ready.decode()
  return { src: ready.src, ratio: box.width / box.height }
}

/** Toglie l'ombra dai punti, sul posto, e dice in che rettangolo sta ciò che resta. `null` se non resta niente. */
function withoutShadow(data: Uint8ClampedArray, width: number, height: number): { left: number; top: number; width: number; height: number } | null {
  const alpha = new Uint8Array(width * height)
  for (let at = 0; at < alpha.length; at++) alpha[at] = data[at * 4 + 3]
  const touches = (x: number, y: number): boolean => {
    for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++) if (alpha[v * width + u] > SOLID) return true
    return false
  }
  let left = width, right = -1, top = height, bottom = -1
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const at = y * width + x, how = alpha[at]
    if (how === 0) continue
    if (how <= SHADOW && !touches(x, y)) data[at * 4 + 3] = 0
    else if (how > EDGE) {
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  if (right < 0) return null
  left = Math.max(0, left - 2)
  top = Math.max(0, top - 2)
  return { left, top, width: Math.min(width, right + 3) - left, height: Math.min(height, bottom + 3) - top }
}
