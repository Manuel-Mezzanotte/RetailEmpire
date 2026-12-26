// Il file di una partita: com'è compresso, e come si riconosce se è cambiata (docs/tecnica/salvataggi.md, 2).
import type { Bytes } from './rows'

export interface Files {
  /** Comprime il testo di una partita, e lo riapre per vedere che sia uscito intero. */
  pack(text: Bytes): Promise<Bytes>
  /** Il testo di un file compresso. Se è rovinato lancia un errore. */
  open(file: Bytes): Promise<Bytes>
  /** L'impronta di una partita: due copie con la stessa sono la stessa partita, guardata magari da un altro punto. */
  print(text: Bytes): Promise<string>
}

const through = async (bytes: Bytes, stream: ReadableWritablePair<Uint8Array<ArrayBuffer>, BufferSource>): Promise<Bytes> =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())

const same = (a: Bytes, b: Bytes): boolean => a.length === b.length && a.every((byte, at) => byte === b[at])

/** Ciò che è della pagina sta in fondo al testo, ed è l'ultima voce (src/runtime/process.ts): spostare la vista non cambia la partita. */
const PAGE = new TextEncoder().encode(',"page":')
function gameOnly(text: Bytes): Bytes {
  for (let at = text.length - PAGE.length; at >= 0; at--) if (PAGE.every((byte, i) => text[at + i] === byte)) return text.subarray(0, at)
  return text
}

export const files: Files = {
  async pack(text) {
    const file = await through(text, new CompressionStream('gzip'))
    // un file rovinato non deve prendere il posto di uno buono: si confronta tutto, byte per byte
    if (!same(await files.open(file), text)) throw new Error('salvataggi: la partita compressa non è quella di prima')
    return file
  },
  open: (file) => through(file, new DecompressionStream('gzip')),
  async print(text) {
    const print = new Uint8Array(await crypto.subtle.digest('SHA-256', gameOnly(text)))
    return [...print].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  },
}
