// Gli indirizzi delle miniature (docs/tecnica/formati.md, 11): sono dello studio, la pagina li mostra e basta. La stessa domanda dà
// lo stesso indirizzo; di ogni cosa se ne tiene uno solo, e il vecchio si libera appena il nuovo è pronto. Un'immagine non liberata
// resta in memoria, e in «Nuova partita» ne nasce una a ogni lettera del nome. Chi disegna è `make`.
import type { Portrait, Studio } from '../shared/world'

export type PortraitStyle = Parameters<Studio['draw']>[1]

interface Asked {
  readonly what: Portrait
  readonly how: PortraitStyle
  readonly question: string
  /** L'indirizzo, quando c'è. Se arriva una domanda più nuova sulla stessa cosa, vale la risposta di quella. */
  readonly ready: PromiseWithResolvers<string>
}
/** Un'immagine già letta dal browser. Finché la si tiene, metterla in pagina è immediato. */
interface Picture { readonly src: string }

/** Quante se ne disegnano insieme: una si scrive mentre la prossima si disegna, e la pagina resta fluida. */
const TOGETHER = 2

export function createAddressBook(make: (what: Portrait, how: PortraitStyle) => Promise<Blob>, open: (image: Blob) => Promise<Picture> = openPicture): Studio {
  /** Di ogni cosa la domanda più nuova, e l'immagine che si sta mostrando. */
  const newest = new Map<string, Asked>(), shown = new Map<string, Picture>()
  /** Le cose che aspettano, in ordine d'arrivo, e quelle che si stanno disegnando. */
  const waiting = new Set<string>(), drawing = new Set<string>()
  let closed = false

  /** Disegna, e lascia il posto alla prossima. Se non riesce, chi la richiede fa riprovare. */
  const paint = async (thing: string, asked: Asked): Promise<Picture> => {
    try {
      return await open(await make(asked.what, asked.how))
    } catch (error) {
      // chiuso lo studio nessuno aspetta più una risposta: non è un guasto
      if (closed) return new Promise(() => {})
      if (newest.get(thing) === asked) newest.delete(thing)
      throw error
    } finally {
      drawing.delete(thing)
      work()
    }
  }
  const answer = async (thing: string, asked: Asked): Promise<string> => {
    const picture = await paint(thing, asked), latest = newest.get(thing)
    if (latest === asked) {
      free(shown.get(thing))
      shown.set(thing, picture)
      return picture.src
    }
    // nel frattempo è arrivata una domanda più nuova, o lo studio si è chiuso: questa immagine non la vede nessuno. Chiuso lo studio non si
    // risponde più: chi ritaglia la miniatura cercherebbe un indirizzo appena liberato
    free(picture)
    return latest?.ready.promise ?? new Promise(() => {})
  }
  const work = (): void => {
    for (const thing of waiting) {
      const asked = newest.get(thing)
      // finché una cosa si disegna, le domande nuove su di lei aspettano: poi se ne disegna una sola, l'ultima
      if (!asked || drawing.size >= TOGETHER || drawing.has(thing)) continue
      waiting.delete(thing)
      drawing.add(thing)
      asked.ready.resolve(answer(thing, asked))
    }
  }
  return {
    draw(what, how) {
      // l'insegna è una cosa sola, comunque si chiami il negozio; un arredo ne ha due, il riquadro e l'immagine grande
      const thing = 'model' in what ? `model ${what.model}${how.large ? ' large' : ''}` : 'crate' in what ? `crate ${what.crate}` : 'front', question = JSON.stringify([what, how.language, how.main, how.second])
      const before = newest.get(thing)
      if (before?.question === question) return before.ready.promise
      const asked: Asked = { what, how, question, ready: Promise.withResolvers<string>() }
      if (closed) return asked.ready.promise
      newest.set(thing, asked)
      if (waiting.has(thing)) before?.ready.resolve(asked.ready.promise)
      waiting.add(thing)
      work()
      return asked.ready.promise
    },
    close() {
      closed = true
      for (const picture of shown.values()) free(picture)
      shown.clear()
      newest.clear()
    },
  }
}

const free = (picture: Picture | undefined): void => { if (picture) URL.revokeObjectURL(picture.src) }

/** Dà un indirizzo all'immagine, e aspetta che il browser l'abbia letta: chi la mette al posto di un'altra non vede un lampo. */
async function openPicture(image: Blob): Promise<Picture> {
  const picture = new Image()
  picture.src = URL.createObjectURL(image)
  try {
    await picture.decode()
  } catch (error) {
    free(picture)
    throw error
  }
  return picture
}
