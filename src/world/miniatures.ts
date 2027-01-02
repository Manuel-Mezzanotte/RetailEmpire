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
  /** Chi la aspetta: `true` se la sta guardando, `false` se la prepara prima che serva. Arrivata la risposta non c'è più nessuno. */
  readonly askers: Map<symbol, boolean>
  answered: boolean
}
/** Come comincia il nome di un ritratto; e quanti se ne tengono: di persone ne passano migliaia, e una scheda ne mostra otto. */
const PERSON = 'person ', MOST_PEOPLE = 60
/** Un'immagine già letta dal browser. Finché la si tiene, metterla in pagina è immediato. */
interface Picture { readonly src: string }

/** Quante se ne disegnano insieme: una si scrive mentre la prossima si disegna, e la pagina resta fluida. */
const TOGETHER = 2

export function createAddressBook(make: (what: Portrait, how: PortraitStyle) => Promise<Blob>, open: (image: Blob) => Promise<Picture> = openPicture): Studio {
  /** Di ogni cosa la domanda più nuova, e l'immagine che si sta mostrando. */
  const newest = new Map<string, Asked>(), shown = new Map<string, Picture>()
  /** Le cose che aspettano, in ordine d'arrivo, e quelle che si stanno disegnando. Passa prima ciò che qualcuno sta guardando. */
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
      asked.answered = true
      asked.askers.clear()
      free(shown.get(thing))
      shown.set(thing, picture)
      const [oldest, ...others] = [...shown.keys()].filter((name) => name.startsWith(PERSON))
      if (others.length >= MOST_PEOPLE) {
        free(shown.get(oldest))
        shown.delete(oldest)
        newest.delete(oldest)
      }
      return picture.src
    }
    // nel frattempo è arrivata una domanda più nuova, o lo studio si è chiuso: questa immagine non la vede nessuno. Chiuso lo studio non si
    // risponde più: chi ritaglia la miniatura cercherebbe un indirizzo appena liberato
    free(picture)
    return latest?.ready.promise ?? new Promise(() => {})
  }
  const next = (): string | undefined => {
    // finché una cosa si disegna, le domande nuove su di lei aspettano: poi se ne disegna una sola, l'ultima
    const ready = [...waiting].filter((thing) => !drawing.has(thing))
    return ready.find((thing) => [...newest.get(thing)?.askers.values() ?? []].includes(true)) ?? ready[0]
  }
  const work = (): void => {
    while (drawing.size < TOGETHER) {
      const thing = next(), asked = thing !== undefined && newest.get(thing)
      if (!asked) return
      waiting.delete(thing)
      drawing.add(thing)
      asked.ready.resolve(answer(thing, asked))
    }
  }
  /** Uno di quelli che la aspettavano non la vuole più. Se era l'ultimo, e non è cominciata, lascia il posto a chi viene dopo. */
  const leave = (thing: string, asker: symbol): void => {
    const asked = newest.get(thing)
    if (asked?.askers.delete(asker) && !asked.askers.size && waiting.delete(thing)) newest.delete(thing)
  }
  return {
    draw(what, how) {
      // l'insegna è una cosa sola, comunque si chiami il negozio; un arredo ne ha due, il riquadro e l'immagine grande
      const thing = 'person' in what ? personKey(what) : 'model' in what ? `model ${what.model}${how.large ? ' large' : ''}` : 'crate' in what ? `crate ${what.crate}` : 'front', question = 'person' in what ? thing : JSON.stringify([what, how.language, how.main, how.second])
      if (closed || how.signal?.aborted) return new Promise(() => {})
      const before = newest.get(thing), same = before?.question === question
      // chi aspettava con la domanda di prima avrà la risposta di questa: se l'ultimo arrivato ci ripensa, si disegna lo stesso
      const asked: Asked = same ? before : { what, how, question, ready: Promise.withResolvers<string>(), askers: new Map(before?.askers), answered: false }
      if (asked.answered) return asked.ready.promise
      const asker = Symbol(thing)
      asked.askers.set(asker, !how.ahead)
      how.signal?.addEventListener('abort', () => leave(thing, asker), { once: true })
      if (same) return asked.ready.promise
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
      waiting.clear()
    },
  }
}

/** Di una persona conta com'è vestita, non chi è: due uguali hanno lo stesso ritratto, e i colori e la lingua del negozio non lo cambiano. */
const personKey = ({ person: { kind, look, wardrobe, profile, woman }, member }: Extract<Portrait, { member: number }>): string => `${PERSON}${JSON.stringify([kind, look, wardrobe, profile, woman, member])}`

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
