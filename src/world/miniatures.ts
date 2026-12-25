// Gli indirizzi delle miniature (docs/tecnica/formati.md, 11): sono dello studio, la pagina li mostra e basta. La stessa domanda dà
// lo stesso indirizzo; di ogni cosa se ne tiene uno solo, e il vecchio si libera appena il nuovo è pronto. Un'immagine non liberata
// resta in memoria, e in «Nuova partita» ne nasce una a ogni lettera del nome. Calcolo puro: chi disegna è `make`.
import type { Portrait, Studio } from '../shared/world'

export type PortraitStyle = Parameters<Studio['draw']>[1]

interface Drawn { readonly question: string; readonly ready: Promise<string>; address: string | null }

export function createAddressBook(make: (what: Portrait, how: PortraitStyle) => Promise<Blob>): Studio {
  const drawn = new Map<string, Drawn>()
  let closed = false

  const draw = (what: Portrait, how: PortraitStyle): Promise<string> => {
    // l'insegna è una cosa sola, comunque si chiami il negozio
    const thing = 'model' in what ? `model ${what.model}` : 'front', question = JSON.stringify([what, how.language, how.main, how.second])
    const before = drawn.get(thing)
    if (before?.question === question) return before.ready
    const entry: Drawn = {
      question, address: null,
      ready: make(what, how).then((image) => {
        const newest = drawn.get(thing)
        // nel frattempo è arrivata una domanda più nuova sulla stessa cosa: vale la sua risposta
        if (newest && newest !== entry) return newest.ready
        const address = URL.createObjectURL(image)
        if (closed) URL.revokeObjectURL(address)
        else entry.address = address
        free(before)
        return address
      }),
    }
    drawn.set(thing, entry)
    return entry.ready
  }
  const free = (entry: Drawn | undefined): void => {
    if (!entry?.address) return
    URL.revokeObjectURL(entry.address)
    entry.address = null
  }
  return {
    draw,
    close() {
      closed = true
      for (const entry of drawn.values()) free(entry)
      drawn.clear()
    },
  }
}
