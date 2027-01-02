// Le schede di ciò che si sceglie nel negozio, e «Dipingi».
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import { nameOf } from '../../catalog'
import type { CatalogId, Cents, Time } from '../../shared/basics'
import type { Beyond, WallPage } from '../../shared/pages/wall'
import { dayOf } from '../../shared/slots'
import { format, plural, thePercent } from '../format'
import { furnitureName } from '../names'
import { sayReason } from '../reasons'
import type { SayingTexts, Topic } from '../sentences'
import { endingOf } from './endings'

const { money, fullMoney, count, duration, hour, weekday } = format.it
/** Quando si apre, o si chiude; se non è oggi, anche il giorno. Una chiusura alle 24:00 è ancora del giorno che finisce (PA-58). */
interface Change { readonly at: Time; readonly today: boolean }
const opens = ({ at, today }: Change): string => `${today ? '' : `${weekday(dayOf(at))} `}alle ${hour(at)}`
function closes({ at, today }: Change): string {
  if (dayOf(at) === dayOf(at - 1)) return today ? `alle ${hour(at)}` : `a ${weekday(dayOf(at))} alle ${hour(at)}`
  return today ? 'a mezzanotte' : `alla mezzanotte di ${weekday(dayOf(at - 1))}`
}
const closed = (closing: boolean): string => (closing ? 'In chiusura' : 'Chiuso')

/** Che posto ha un ripiano nel suo arredo, per dirlo a parole. `row`: la riga dall'alto; `null` ciò che non serve a riconoscerlo. */
export interface ShelfPlace {
  readonly isModule: boolean
  readonly row: number | null
  readonly side: 'left' | 'right' | 'front' | 'back' | null
  readonly door: number | null
}
const NTH = ['primo', 'secondo', 'terzo', 'quarto', 'quinto', 'sesto', 'settimo', 'ottavo', 'nono', 'decimo']
const SIDES = { left: 'a sinistra', right: 'a destra', front: 'davanti', back: 'dietro' }
function placeOf({ isModule, row, side, door }: ShelfPlace): string {
  const thing = isModule ? 'modulo' : 'ripiano', where = side ? SIDES[side] : ''
  const place = row ? `${NTH[row - 1]} ${thing} ${where}`.trim() : side === 'left' || side === 'right' ? `${thing} ${where}` : where
  return [place, door ? `porta ${count(door)}` : ''].filter(Boolean).join(', ')
}

/** Che cosa c'è da un lato di un muro. */
const BEYOND: Record<Beyond, string> = { sales: 'la sala', back: 'il retro', dock: 'lo scarico', outside: 'l’esterno' }

export const cards = {
  /** Ciò che si legge nella scheda di un arredo (SC-59). */
  thing: {
    buttons: {
      build: 'Monta',
      restock: 'Rifornisci',
      assign: 'Metti un prodotto',
      change: 'Cambia prodotto',
      takeBack: 'Riporta in magazzino',
      // gli stessi due, dove sopra ci sono già tanti ripiani e di posto ce n'è poco
      changeShort: 'Cambia',
      takeBackShort: 'Riporta',
      move: 'Sposta',
      sell: 'Vendi',
    },
    words: {
      // chi se ne occupa: per ora può essere solo il proprietario (SC-57)
      building: 'Lo stai già montando.',
      bringing: 'Ci stai già portando la merce.',
      paid: ({ paid }: { paid: Cents }) => `Pagato ${money(paid)}`,
      // sotto i pezzi di quel prodotto che sono nel retro
      inStockroom: 'in magazzino',
      // sotto, se ce ne sono ancora da portare dentro
      atDock: ({ units }: { units: number }) => `${count(units)} allo scarico`,
    },
  },
  /** I ripiani al loro posto (SC-60), e ciò che se ne è scelto. */
  shelves: {
    buttons: {
      all: 'Tutto',
      leftDoor: 'Porta sinistra',
      rightDoor: 'Porta destra',
    },
    words: {
      // lo dice chi legge ad alta voce, prima di «Tutto» e delle porte
      which: 'Quali ripiani',
      doors: 'Porte',
      front: 'Davanti',
      back: 'Dietro',
      door: ({ door }: { door: number }) => `Porta ${count(door)}`,
      allShelves: 'Tutti i ripiani',
      allModules: 'Tutti i moduli',
      noProduct: 'Nessun prodotto',
      finished: 'Finito in tutta la sala',
      // sopra ci sono ancora i pezzi di prima, ma il cartellino è già di un altro prodotto (ME-50), o non c'è più (ME-49)
      then: ({ product }: { product: CatalogId }) => `poi ${nameOf(product).it}`,
      thenNothing: 'poi niente',
      // un modulo del magazzino che è di un prodotto solo; gli altri prendono ciò che arriva (ME-39)
      only: 'Solo questo',
      // è di un altro, che ci andrà quando ciò che c'è dentro sarà finito
      onlyLater: ({ product }: { product: CatalogId }) => `Poi solo ${nameOf(product).it}`,
      // quanti ce ne stanno, dopo quanti ce ne sono
      outOf: ({ holds }: { holds: number }) => `su ${count(holds)}`,
      // «terzo ripiano a destra»; niente, se l'arredo ne ha uno solo
      place: placeOf,
      // più ripiani dello stesso prodotto (SC-E2)
      several: ({ shelves }: { shelves: number }) => plural(shelves, '1 ripiano scelto', `${count(shelves)} ripiani scelti`),
      // «Burro, terzo ripiano a destra»
      chosen: ({ product, ...place }: ShelfPlace & { product: CatalogId | null }) => [product ? nameOf(product).it : 'Nessun prodotto', placeOf(place)].filter(Boolean).join(', '),
    },
  },
  /** «Che cosa ci metti?»: l'elenco che prende il posto della scheda (SC-61). */
  assign: {
    words: {
      question: 'Che cosa ci metti?',
      upTo: ({ holds }: { holds: number }) => `fino a ${count(holds)}`,
      // i pezzi senza un ripiano: quelli che il negozio ha già, e quelli in viaggio
      waiting: ({ units, arriving }: { units: number; arriving: number }) =>
        !units ? `${count(arriving)} in arrivo` : `ne hai già ${count(units)}${arriving ? `, ${plural(arriving, 'un altro', `altri ${count(arriving)}`)} in arrivo` : ''}`,
      // con anche quelli in viaggio: dopo c'è un camion con il loro numero, e tutta la frase non ci starebbe
      have: ({ units }: { units: number }) => `ne hai ${count(units)}`,
      unfit: 'Non adatti qui',
      // perché, in due parole: dove va quel prodotto, o che cosa non gli va bene di qui. Al massimo 17 caratteri
      goes: { cold: 'va al freddo', frozen: 'va nel gelo', bin: 'va in cassetta', shelf: 'va su un ripiano', notCold: 'non va al freddo', notFrozen: 'non va nel gelo', tooBig: 'non ci sta', elsewhere: 'va altrove' },
    },
  },
  /** Un pezzo di muro (SC-59), e la domanda di «Demolisci» (SC-45). */
  wall: {
    buttons: { paint: 'Dipingi', move: 'Sposta, gratis', remove: 'Demolisci' },
    words: {
      // «Ingresso o portone» è uno dei due (CO-127)
      entrance: 'Ingresso',
      loading: 'Portone',
      // un muro è largo, una vetrata e una porta sono larghe
      wide: ({ cells }: { cells: number }) => `Largo ${plural(cells, '1 casella', `${count(cells)} caselle`)}`,
      wideHer: ({ cells }: { cells: number }) => `Larga ${plural(cells, '1 casella', `${count(cells)} caselle`)}`,
      // chi passa da un ingresso, e da un portone
      customers: 'Entrano i clienti',
      goods: 'Entra la merce',
      between: ({ sides: [here, there] }: { sides: WallPage['sides'] }) => (here === there ? `Dai due lati: ${BEYOND[here]}` : `Tra ${BEYOND[here]} e ${BEYOND[there]}`),
      // i pezzi con cui si cambia, con un nome più corto di quello del catalogo: accanto c'è la loro immagine
      swap: 'Cambialo con',
      wall: 'Muro',
      window: 'Finestra',
      largeWindow: 'Finestra grande',
      glass: 'Vetrata',
      free: 'gratis',
      // passandoci sopra: di quello di adesso torna qualcosa (CO-128)
      refund: ({ back }: { back: Cents }) => `${plural(back / 100, 'ti torna', 'ti tornano')} ${money(back)}`,
      removing: ({ back }: { back: Cents }) => (back === 0 ? 'Se lo togli non ti torna niente' : `Se lo togli ${plural(back / 100, 'ti torna', 'ti tornano')} ${money(back)}`),
      // quanto torna si dice come vendendo un arredo
      question: 'Demolire questo pezzo?',
    },
  },
  /** L'insegna (SC-64). I nomi dei colori sono quelli di «Nuova partita». */
  sign: {
    buttons: { done: 'Fatto' },
    words: {
      name: 'Insegna', shop: 'Nome del negozio', main: 'Colore principale', second: 'Secondo colore',
      // perché un colore è spento: si legge dopo il suo nome (SC-10)
      taken: 'già scelto nell’altra riga',
    },
  },
  /** La domanda di «Vendi», che prende il posto della scheda (SC-62). */
  sale: {
    buttons: { sellFor: ({ value }: { value: Cents }) => `Vendi per ${fullMoney(value)}` },
    words: {
      question: 'Vendere questo arredo?',
      // la cifra sta sotto, grande
      back: 'Ti tornano',
      nothing: 'Non torna niente: c’era già.',
      // CO-75
      lastCheckout: 'È la tua unica cassa: senza, non puoi vendere niente.',
      lastShelf: 'È il tuo unico arredo con i prodotti: senza, non puoi vendere niente.',
      // dove vanno i pezzi, e i prodotti che non hanno più un posto loro (CO-71)
      toStockroom: ({ units }: { units: number }) => `${count(units)} in magazzino`,
      toDock: ({ units }: { units: number }) => `${count(units)} allo scarico`,
      // sotto «11 pezzi», accanto alla foto di dove vanno
      goToStockroom: ({ units }: { units: number }) => plural(units, 'va in magazzino', 'vanno in magazzino'),
      goToDock: ({ units }: { units: number }) => plural(units, 'va allo scarico', 'vanno allo scarico'),
      withoutShelf: 'resta senza un ripiano',
      withoutModule: 'resta senza un modulo',
    },
  },
  checkout: {
    buttons: {
      serve: 'Servi',
    },
    words: {
      // sotto la fila disegnata (SC-59): c'è anche chi paga, e l'attesa è quella del primo che non paga ancora
      inLine: ({ waiting }: { waiting: number }) => (waiting === 0 ? 'Nessuno in fila' : `${count(waiting)} in fila`),
      since: ({ waited }: { waited: Time }) => `da ${duration(waited)}`,
      nobody: 'Non serve nessuno',
      noBags: 'Mancano le buste',
      isHere: 'Ci sei tu',
      isGoing: 'Ci stai andando',
      // sotto quante buste ci sono, e sotto quanti scontrini
      outOf: ({ holds }: { holds: number }) => `su ${count(holds)}`,
      receipts: ({ receipts }: { receipts: number }) => plural(receipts, 'Scontrino oggi', 'Scontrini oggi'),
      // al posto di «Servi», e di «Rifornisci» (SC-57)
      here: 'Ci sei tu.',
      going: 'Ci stai andando.',
      bringing: 'Ci stai già portando le buste.',
    },
  },
  /** Ciò che nel negozio è uno solo, e non ha un numero (SC-59): `name` è il nome in cima alla scheda. */
  dock: {
    buttons: {
      store: 'Porta in magazzino',
    },
    words: {
      name: 'Scarico',
      // nella scheda di uno scaffale del retro (ME-46)
      waiting: ({ crates }: { crates: number }) => `${plural(crates, '1 collo', `${count(crates)} colli`)} allo scarico`,
      // un posto senza un collo (ME-43)
      free: 'Libero',
      emptySpot: 'posto vuoto',
      // al posto di «Porta in magazzino» (SC-57)
      storing: 'La stai già portando dentro.',
      // sopra quanto posto resta: si parla del retro, non dello scarico
      stockroom: 'In magazzino',
      freePart: ({ whole }: { whole: number }) => `libero ${thePercent(whole)}`,
    },
  },
  truck: {
    words: {
      name: 'Camion',
      crates: ({ crates }: { crates: number }) => plural(crates, '1 collo', `${count(crates)} colli`),
      // sotto quanti ne porta, se lo scarico è pieno; e di ogni prodotto i pezzi che non hanno trovato posto (ME-35)
      holding: ({ crates }: { crates: number }) => `${plural(crates, '1 è rimasto', `${count(crates)} sono rimasti`)} a bordo: non c’è posto`,
      aboard: ({ units }: { units: number }) => `${count(units)} a bordo`,
    },
  },
  owner: {
    buttons: {
      stop: 'Fermati',
      putBack: 'Rimetti a posto',
    },
    words: {
      // è chi gioca: come nel pulsante che porta la vista su di lui
      name: 'Tu',
      // sopra il nome, grande, di ciò a cui si lavora
      doing: {
        build: 'Stai montando',
        restock: 'Stai rifornendo',
        takeBack: 'Stai riportando indietro',
        putBack: 'Stai rimettendo a posto',
        store: 'Stai portando in magazzino',
        serve: 'Stai servendo',
        finishing: 'Stai finendo lo scontrino',
      },
      idle: 'Non stai facendo niente',
      going: 'Stai andando dove hai cliccato',
      // sotto «24 pezzi»
      holding: 'in mano',
      empty: 'Mani vuote',
      // i lavori che aspettano (SC-231). Sotto ognuno c'è il suo prodotto o, se non ne ha uno solo, che cosa si fa
      next: 'Dopo',
      jobs: ({ jobs }: { jobs: number }) => plural(jobs, '1 lavoro', `${count(jobs)} lavori`),
      bags: 'Buste',
      does: { build: 'Monta', restock: 'Rifornisci', restockProduct: 'Rifornisci', takeBack: 'Riporta', putBack: 'Rimetti', store: 'Porta', serve: 'Servi' },
    },
  },
  /** Un cliente (SC-65): nella fase 1 solo ciò che ha con sé. Vale anche dopo la cassa, e per chi esce a mani vuote. */
  customer: {
    words: {
      name: 'Cliente',
      nothing: 'Non ha preso niente.',
      total: 'Spesa finora',
    },
  },
  /** Un prodotto in una riga: ciò che porta il camion, ciò che si ha in mano, e ciò che ha preso un cliente. */
  goods: {
    words: { units: ({ units }: { units: number }) => plural(units, '1 pezzo', `${count(units)} pezzi`) },
  },
  /** Che cosa succede adesso: la prima riga di ogni scheda (SC-56), una per ogni codice di src/shared/pages/saying.ts. Si legge con `sayCard`. */
  says: {
    words: {
      'parcel.onTheWay': ({ left }) => `Arriva tra ${duration(left)}`,
      'parcel.toBuild': ({ left }) => `Da montare: ${duration(left)}.`,
      'product.missing': ({ product }) => `${nameOf(product).it}: finit${endingOf(product)} in sala.`,
      'bags.missing': 'Qui mancano le buste di carta.',
      'checkout.unserved': ({ waiting }) => `Non serve nessuno: ${plural(waiting, '1 cliente aspetta', `${count(waiting)} clienti aspettano`)}.`,
      'shelves.free': 'Nessun prodotto: scegli che cosa metterci.',
      'nothing.missing': 'Tutto a posto.',
      'modules.room': 'Qui c’è ancora posto.',
      'modules.full': 'Qui è tutto pieno.',
      'owner.idle': 'Non stai facendo niente.',
      'owner.going': 'Stai andando dove hai cliccato.',
      'owner.build': ({ furniture }) => `Stai montando: ${furnitureName(furniture, 'it')}.`,
      'owner.restock': ({ product }) => `Stai rifornendo: ${nameOf(product).it}.`,
      'owner.takeBack': ({ product }) => `Stai riportando indietro: ${nameOf(product).it}.`,
      'owner.putBack': ({ product }) => `Stai rimettendo a posto: ${nameOf(product).it}.`,
      'owner.store': ({ product }) => `Stai portando in magazzino: ${nameOf(product).it}.`,
      'owner.serve': ({ furniture }) => `Stai servendo: ${furnitureName(furniture, 'it')}.`,
      'owner.finishing': ({ furniture }) => `Stai finendo lo scontrino: ${furnitureName(furniture, 'it')}.`,
      'dock.holding': ({ crates }) =>
        plural(crates, '1 collo è rimasto sul camion: fai posto e scende da solo.', `${count(crates)} colli sono rimasti sul camion: fai posto e scendono da soli.`),
      'dock.full': 'Lo scarico è pieno.',
      'dock.crates': ({ crates }) => plural(crates, 'Qui c’è 1 collo.', `Qui ci sono ${count(crates)} colli.`),
      'dock.empty': 'Qui non c’è niente.',
      'truck.brings': ({ crates }) => `Porta ${plural(crates, '1 collo', `${count(crates)} colli`)}.`,
      'truck.holding': ({ crates }) => plural(crates, '1 collo è rimasto a bordo: non c’è posto.', `${count(crates)} colli sono rimasti a bordo: non c’è posto.`),
      'shop.openUntil': (change) => `Aperto fino ${closes(change)}.`,
      'shop.openAlways': 'Aperto finché non premi “Chiudi ora”.',
      'shop.closedUntil': ({ closing, ...change }) => `${closed(closing)}. Riapre ${opens(change)}.`,
      'shop.closedAlways': ({ closing }): string => (closing ? 'In chiusura. Poi resta chiuso finché non premi “Apri ora”.' : 'Chiuso finché non premi “Apri ora”.'),
      'shop.notYetOpened': 'Chiuso. La prima volta si apre a mano.',
      'shop.cannotOpen': ({ closing, why }) => `${closed(closing)}. ${sayReason(why, 'it')}`,
    } satisfies SayingTexts,
  },
} satisfies Topic
