// Perché una cosa non si può fare: una frase per ogni codice di docs/tecnica/formati.md, 3. Al massimo 80 caratteri (SC-181).
import { nameOf } from '../../catalog'
import type { Named } from '../../shared/basics'
import type { Remedy } from '../../shared/notices'
import { format, plural } from '../format'
import { furnitureName, isInHand } from '../names'
import type { ReasonTexts } from '../sentences'
import { entry } from './entry'

const { money, count, hour } = format.it, newGame = entry.newGame.refusals
const furniture = (named: Named): string => furnitureName(named, 'it')
const andOthers = (others: number): string => (others > 0 ? plural(others, ' e un altro', ` e altri ${count(others)}`) : '')
const noRoomFor = (units: number): string => `Non c’è posto per ${plural(units, '1 pezzo', `${count(units)} pezzi`)}`
/** Dove sono le buste, quando non ce n'è in nessuna cassa pronta (PA-127). */
function whereBags(bags: Remedy): string {
  switch (bags.then) {
    case 'coming': return bags.who === undefined ? 'le stai già portando' : `${bags.who} le sta portando`
    case 'restock': return 'sono nel retro, rifornisci la cassa'
    case 'aboard': return 'sono sul camion, fai posto'
    case 'arrives': return `arrivano alle ${hour(bags.at)}`
    case 'order': return 'ordinane un collo'
  }
}

export const reasons: ReasonTexts = {
  // la posa: CO-54
  'place.notYours': 'Questo terreno non è tuo',
  'place.wrongRoom': ({ needs }) => ({
    sales: 'Va in sala',
    back: 'Va nel retro',
    backGround: 'Va nel retro, al piano terra',
    outside: 'Va all’aperto',
    inside: 'Va dentro l’edificio',
    dockWall: 'Va nello scarico, contro il muro del retro',
    dockClear: 'Lo scarico resta sgombro',
  }[needs]),
  'place.noFloor': 'Qui non c’è il pavimento',
  'place.taken': ({ by }) => {
    if (by === 'dock') return 'Qui c’è già: Posti dei colli'
    return `Qui c’è già: ${by === 'column' ? nameOf('structure-column').it : furniture(by)}`
  },
  'place.wallBetween': 'C’è un muro in mezzo',
  'place.needsSupport': ({ support }) => ({
    wall: 'Va su un muro pieno',
    window: 'Va su una vetrata',
    entrance: 'Va sopra un ingresso',
    checkout: 'Va su una cassa',
    shelf: 'Va su uno scaffale',
    table: 'Va su un tavolo o su un lavello',
    backTable: 'Va su un tavolo o una postazione del retro',
    desk: 'Va su una scrivania',
    anyTop: 'Va su una cassa, un tavolo o una scrivania',
    aboveCheckout: 'Va sopra una cassa',
    aboveFresh: 'Va sopra un espositore di freschi',
    lane: 'Va su una corsia o sulla strada',
    roadIn: 'Va lungo la strada, con la freccia che entra',
    roadOut: 'Va lungo la strada, con la freccia che esce',
  }[support]),
  'place.doorBlocked': 'Porta ostruita',
  'place.landingBlocked': (data) => `Lascia libero l’arrivo: ${furniture(data.furniture)}`,
  'place.noFront': ({ side, furniture: lacking, others }) =>
    `Non resta spazio ${{ front: 'davanti', back: 'dietro', around: 'intorno' }[side]}${isInHand(lacking) ? '' : `: ${furniture(lacking)}${andOthers(others)}`}`,
  'place.closesWay': ({ to, others }) => {
    if (to === 'entrance') return 'Chiude la strada verso l’ingresso'
    if (to === 'dock') return 'Chiude la strada verso lo scarico'
    return isInHand(to) ? 'Qui non ci si arriva' : `Chiude la strada verso: ${furniture(to)}${andOthers(others)}`
  },
  'place.linesMeet': (data) => `Qui la fila finirebbe contro un’altra: ${furniture(data.furniture)}`,
  'place.truckBlocked': 'Il camion non arriva più allo scarico',
  'place.carBlocked': (data) => `Chiude la strada verso: ${furniture(data.furniture)}`,
  'place.tooMany': ({ max }) => `Hai raggiunto il massimo di ${count(max)} arredi`,

  // per ogni comando
  'money.short': ({ missing }) => `${plural(missing / 100, 'Ti manca', 'Ti mancano')} ${money(missing)}`,
  'cost.changed': ({ now }) => `La cifra è cambiata: ora è ${money(now)}`,
  gone: 'Non c’è più',
  notReady: (data) => `${furniture(data.furniture)}: è ancora da montare`,

  // struttura, spostamenti e vendite: CO-80
  'wall.needsOuter': 'Va su un muro esterno',
  'wall.tooShort': 'Qui il muro è troppo corto',
  'wall.closesBuilding': 'I muri esterni chiudono l’edificio',
  'wall.lastEntrance': 'Serve almeno un ingresso',
  'wall.same': ({ piece }) => `Qui c’è già: ${nameOf(piece).it}`,
  'wall.first': ({ piece, door }) => `Prima togli: ${door ? { entrance: 'Ingresso', loading: 'Portone' }[door] : nameOf(piece).it}`,
  'lot.apart': 'Deve toccare il tuo lotto',
  'room.apart': 'Deve toccare la stanza che allarghi',
  'building.apart': 'Deve toccare l’edificio',
  'building.already': 'Qui c’è già l’edificio',
  'building.notEmpty': 'Prima svuota questa parte',
  'building.splits': 'L’edificio si dividerebbe in due',
  'room.customers': 'Ci sono clienti in questa stanza',
  'room.cannotHold': ({ use, ...data }) => `Non può stare ${{ sales: 'in sala', back: 'nel retro' }[use]}: ${furniture(data.furniture)}`,
  'dock.needsDoor': 'Lo scarico deve toccare una porta del retro',
  'paint.outdoors': 'Fuori si dipingono solo i muri',
  'use.busy': 'È in uso: aspetta che si liberi',
  'use.queue': 'Prima finisci la fila',
  'sell.onTheWay': 'È ancora in viaggio',
  'sell.lastCheckout': 'Prima chiudi il negozio',
  'sell.noRoom': ({ units }) => noRoomFor(units),
  'sell.neededAt': ({ at }) => `Serve per la consegna delle ${hour(at)}`,
  'sell.holds': (data) => `Prima togli: ${furniture(data.furniture)}`,

  // merce: ME-102
  'order.noRoom': ({ crates }) => `Non c’è posto per ${plural(crates, '1 collo', `${count(crates)} colli`)}`,
  'shelf.neededAt': ({ at }) => `Serve per la consegna delle ${hour(at)}`,
  'shelf.wrongShape': ({ product }) => `Qui non si può mettere: ${nameOf(product).it}`,
  'shelf.needs': ({ keeps }) => ({ cold: 'Serve un arredo freddo', frozen: 'Serve un arredo di gelo' }[keeps]),
  'shelf.only': ({ keeps }) => ({ cold: 'Qui vanno solo prodotti freddi', frozen: 'Qui vanno solo surgelati' }[keeps]),
  'shelf.tooBig': 'Qui non ci sta nemmeno un pezzo',
  'shelf.tooTall': 'Qui l’altezza non basta',
  'restock.full': 'È già tutto pieno',
  'restock.nothing': ({ product, arrives }) =>
    `${nameOf(product).it}: ${arrives === undefined ? 'non c’è niente da portare' : `in arrivo alle ${hour(arrives)}`}`,
  'restock.aboard': ({ product }) => `${nameOf(product).it}: la merce è ancora sul camion, fai posto e scende`,
  'rack.needed': ({ product, keeps }) => `${nameOf(product).it}: serve ${{ normal: 'uno scaffale da magazzino', cold: 'uno scaffale refrigerato', frozen: 'una cella di congelamento' }[keeps]}`,
  'takeBack.noRoom': ({ units }) => noRoomFor(units),
  'takeBack.nothing': 'Qui non c’è niente da riportare',
  'store.nothing': 'Allo scarico non c’è niente',
  'putBack.nothing': 'Non hai niente in mano',

  // la lista dei lavori: PA-128
  'work.listed': 'In lista',
  'work.full': 'La lista è piena',

  // strada, apertura e salto: PA-38, PA-64, PA-85
  'walk.noWay': 'Da qui non si arriva.',
  'open.nothing': 'Per aprire servono una cassa e le buste di carta.',
  'open.noCheckout': 'Per aprire serve una cassa pronta.',
  'open.noBags': (bags) => `Per aprire servono le buste di carta: ${whereBags(bags)}.`,
  'skip.open': 'Prima chiudi il negozio.',
  'skip.noOpening': 'Nessuna apertura in programma.',
  'skip.always': 'L’orario è 24 ore su 24: non c’è una prossima apertura. Premi “Apri ora”.',
  'skip.passed': 'Quest’ora è già passata.',
  'skip.closing': ({ customers }) =>
    plural(customers, 'C’è ancora 1 cliente nel negozio.', `Ci sono ancora ${count(customers)} clienti nel negozio.`),

  // il nome del negozio, come in «Nuova partita»: PA-19
  'name.malformed': () => newGame.nameMalformed,
  'name.notOnSign': ({ signs }) => newGame.notOnSign({ signs: signs.join(' ') }),

  // prezzi: SO-04
  'price.range': ({ min, max }) => `Il prezzo va da ${money(min)} a ${money(max)}`,

  // la scorta in magazzino: ME-69
  'stock.range': ({ which, from, to }) => `Il ${{ min: 'minimo', max: 'massimo' }[which]} va da ${count(from)} a ${count(to)}`,
}
