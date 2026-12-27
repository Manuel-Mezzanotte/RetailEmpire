// Il controllo della posa (docs/tecnica/regole.md, 7): stanze, lati, vie, e i motivi di CO-54 nell'ordine. I numeri sono quelli del
// capitolo 2, riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FURNITURE } from '../../src/catalog'
import type { State } from '../../src/rules'
import { cellsToUse } from '../../src/rules/plan/access'
import { canStand, planOf, type Walkers } from '../../src/rules/plan/plan'
import { roadsTo, stepsFrom } from '../../src/rules/plan/roads'
import { spaceFor } from '../../src/rules/placement'
import { roomFor } from '../../src/rules/placement/rooms'
import { cellNumber, lot, type Id, type Named } from '../../src/shared/basics'
import type { Reason } from '../../src/shared/reasons'
import { E, N, S, W, buy, put, shopWith, why, type Piece } from './placing'
import { inLot, newShop } from './shop'

const wrongRoom = (needs: string): Reason => ({ code: 'place.wrongRoom', needs }) as Reason
const taken = (by: Named | 'dock'): Reason => ({ code: 'place.taken', by })
const noSpace = (side: 'front' | 'back' | 'around', furniture: Named, others = 0): Reason => ({ code: 'place.noFront', furniture, side, others })
const noFront = (furniture: Named, others = 0): Reason => noSpace('front', furniture, others)
const closesWay = (to: Named | 'entrance' | 'dock', others = 0): Reason => ({ code: 'place.closesWay', to, others })
const DOOR: Reason = { code: 'place.doorBlocked' }
/** L'arredo in mano, che non è ancora nato: ha già il numero che prenderebbe, e l'id 0. */
const inHand = (model: string, number = 1): Named => ({ id: 0, model, number })
const shelfRow = (row: number, from: number, to: number, facing: 0 | 2): Piece[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ['wall-shelf-small', from + i, row, facing])

// ------------------------------------------------------------ gli esempi del capitolo

test('CO-E3: davanti all’ingresso uno scaffale è rosso, due colonne più a ovest è verde', () => {
  assert.deepEqual(why(newShop(), ['wall-shelf-small', 12, 11, N]), DOOR)
  assert.equal(why(newShop(), ['wall-shelf-small', 10, 11, N]), null)
})

test('CO-E4: undici scaffali nella riga 6 sono verdi, il dodicesimo chiude la strada a tutti e dodici, e alla cassa', () => {
  const state = newShop()
  const till = buy(state, ['checkout-compact', 9, 9, E])
  for (const piece of shelfRow(6, 2, 12, S)) buy(state, piece)
  // alla cassa si portano le buste (ME-112): anche lei deve restare raggiungibile dal retro
  assert.deepEqual(why(state, ['wall-shelf-small', 13, 6, S]), closesWay({ id: till, model: 'checkout-compact', number: 1 }, 12))
})

test('CO-E5: la gondola si usa da due lati, e contro il muro nord è rossa; una riga più in basso è verde', () => {
  assert.deepEqual(why(newShop(), ['gondola-small', 4, 2, N]), noFront(inHand('gondola-small')))
  assert.deepEqual(why(newShop(), ['gondola-small', 4, 2, S]), noSpace('back', inHand('gondola-small')))
  assert.equal(why(newShop(), ['gondola-small', 4, 3, N]), null)
})

test('CO-E7: i 26 arredi di una pianta piena, posati in quest’ordine, sono tutti verdi', () => {
  const plan: Piece[] = [
    ['checkout-compact', 9, 9, E], ['checkout-compact', 9, 7, E], ...shelfRow(2, 2, 7, S), ['fridge-double-door', 8, 2, S], ['fridge-double-door', 10, 2, S],
    ...[4, 5, 6, 7, 8, 9, 10].map((row): Piece => ['wall-shelf-small', 2, row, E]), ['gondola-small', 4, 5, N], ['gondola-small', 6, 5, N],
    ['produce-stand-4', 4, 8, N], ['produce-stand-4', 4, 10, N], ...[16, 17, 18, 19, 20].map((col): Piece => ['storage-rack-small', col, 2, S]),
  ]
  assert.equal(plan.length, 26)
  const state = newShop()
  for (const piece of plan) buy(state, piece)
})

test('CO-125: un angolo può restare chiuso: i sei scaffali di CO-E14 sono verdi, e dietro non si arriva più a nove caselle', () => {
  const state = newShop()
  for (const piece of [...shelfRow(8, 2, 4, N), ...[9, 10, 11].map((row): Piece => ['wall-shelf-small', 5, row, E])]) buy(state, piece)
  // montati: adesso di lì non passa più nessuno
  const shop = shopWith(...shelfRow(8, 2, 4, N), ['wall-shelf-small', 5, 9, E], ['wall-shelf-small', 5, 10, E], ['wall-shelf-small', 5, 11, E])
  const from = roadsTo(planOf(shop), [cellNumber(lot(11, 11))], 'squad')
  const closed = Array.from({ length: 120 }, (_, i) => [2 + (i % 12), 2 + Math.floor(i / 12)]).filter(([col, row]) => stepsFrom(from, cellNumber(lot(col, row))) === null)
  assert.deepEqual(closed.filter(([col, row]) => col <= 4 && row >= 9).length, 9)
  assert.equal(closed.length, 9 + 6, 'le nove caselle, e quelle sotto i sei scaffali')
})

// ------------------------------------------------------------ stanze, modi di stare, lati

test('CO-45: in quale stanza va ogni arredo del catalogo, dalla prima riga della tabella che va bene', () => {
  // la tabella riscritta a mano, con i codici del catalogo
  const between = (code: string, from: number, to: number): boolean => Number(code) >= from && Number(code) <= to
  const expected = ({ code, stands, category, customers }: (typeof FURNITURE)[number], floor: number): string =>
    code === '134' ? 'dockWall'
      : stands === 'outdoor' || stands === 'yard' ? 'outside'
        : between(code, 118, 128) || code === '136' || code === '137' ? 'backGround'
          : code === '135' ? (floor === 0 ? 'back' : 'inside')
            : category === 'stockroom' ? 'back' : customers === 'none' ? 'inside' : 'sales'
  assert.equal(FURNITURE.length, 266)
  for (const model of FURNITURE) for (const floor of [0, 1]) assert.equal(roomFor(model.id, floor), expected(model, floor), `${model.code}, piano ${floor}`)

  // e il controllo la segue
  const state = newShop()
  for (const [piece, needs] of [
    [['checkout-compact', 15, 3, E], 'sales'], [['pallet-spot', 5, 5, N], 'backGround'], [['sorting-bench', 5, 5, N], 'backGround'], [['restocking-cart', 5, 5, N], 'back'],
    [['freight-elevator', 5, 5, N], 'back'], [['decorative-herb-pot', 1, 5, N], 'inside'], [['outdoor-bench', 5, 5, N], 'outside'], [['loading-bay', 5, 5, S], 'dockWall'],
  ] as const) assert.deepEqual(why(state, piece), wrongRoom(needs), piece.join(' '))
  for (const piece of [
    ['checkout-compact', 5, 5, E], ['pallet-spot', 17, 4, N], ['sorting-bench', 17, 4, N], ['restocking-cart', 19, 4, N], ['freight-elevator', 19, 3, S],
    ['decorative-herb-pot', 5, 5, N], ['decorative-herb-pot', 19, 4, N], ['outdoor-bench', 17, 15, N],
  ] as const) assert.equal(why(state, piece), null, piece.join(' '))
})

test('CO-36: nello scarico non si posa niente, tranne le baie contro il muro del retro', () => {
  const state = newShop()
  for (const { id, stands } of FURNITURE) if (id !== 'loading-bay') for (const [col, row] of [[14, 7], [16, 8], [17, 9]] as const) {
    const said = why(state, [id, col, row, S])
    assert.equal(said?.code, 'place.wrongRoom', id)
    if (stands === 'outdoor' || stands === 'yard') assert.deepEqual(said, wrongRoom('dockClear'), id)
  }
  // la baia: con tutto il retro contro il muro, e non sopra i posti dei colli
  const bay = put(state, ['loading-bay', 18, 7, S])
  assert.deepEqual(why(state, ['loading-bay', 18, 8, S]), wrongRoom('dockWall'), 'staccata dal muro')
  assert.deepEqual(why(state, ['loading-bay', 18, 7, N]), wrongRoom('dockWall'), 'girata al contrario')
  assert.deepEqual(why(newShop(), ['loading-bay', 14, 7, E]), wrongRoom('dockWall'), 'contro il muro della sala')
  assert.deepEqual(why(newShop(), ['loading-bay', 17, 7, W]), wrongRoom('dockWall'), 'contro niente')
  assert.equal(why(state, ['loading-bay', 18, 7, S], 0, bay), null)
})

test('CO-44: su una casella un solo arredo per modo, e uno solo di quelli che la occupano', () => {
  const taker = (state: ReturnType<typeof newShop>, piece: Piece): string | undefined => {
    const said = why(state, piece)
    return said?.code === 'place.taken' && typeof said.by === 'object' ? said.by.model : said?.code
  }
  // dentro: uno scaffale, un tappeto e una lampada al soffitto stanno insieme; due dello stesso modo no
  const inside = shopWith(['wall-shelf-small', 5, 5, S], ['entrance-rug', 5, 5, S], ['pendant-lamp', 5, 5, S])
  assert.deepEqual([taker(inside, ['fridge-single-door', 5, 5, S]), taker(inside, ['floor-arrow', 5, 5, S]), taker(inside, ['spotlight-single', 5, 5, S])], ['wall-shelf-small', 'entrance-rug', 'pendant-lamp'])
  assert.equal(taker(inside, ['antitheft-gate-single', 5, 5, S]), 'wall-shelf-small', 'un varco occupa la casella come uno scaffale')
  // a una parete: nell'angolo ce ne stanno due, uno per muro
  const corner = shopWith(['wall-clock', 2, 2, S])
  assert.deepEqual([taker(corner, ['price-board', 2, 2, S]), taker(corner, ['price-board', 2, 2, E])], ['wall-clock', undefined])
  // fuori: sul marciapiede si posa, su un posto auto no; e un marciapiede sopra l'altro nemmeno
  const outside = newShop()
  assert.deepEqual([taker(outside, ['bollard', 5, 13, S]), taker(outside, ['bollard', 5, 15, S]), taker(outside, ['sidewalk', 5, 13, S])], [undefined, 'parking-space', 'sidewalk'])
  assert.equal(taker(shopWith(['bollard', 1, 5, S]), ['sidewalk', 1, 5, S]), undefined, 'e sotto a ciò che c’è già si può mettere')

  // chi ferma chi cammina: in piedi sì, tranne la pensilina; di quelli piatti solo i posti auto
  const stops = (piece: Piece): boolean => !canStand(planOf(shopWith(piece)), cellNumber(lot(piece[1], piece[2])), 'squad')
  for (const [piece, expected] of [
    [['wall-shelf-small', 5, 5, S], true], [['bollard', 1, 5, S], true], [['antitheft-gate-single', 5, 5, S], false], [['sidewalk', 1, 5, S], false], [['one-way-lane', 1, 1, S], false],
    [['parking-space', 22, 9, S], true], [['accessible-parking-space', 21, 9, S], true], [['family-parking-space', 21, 9, S], true], [['entrance-rug', 5, 5, S], false],
    [['wall-clock', 5, 2, S], false], [['pendant-lamp', 5, 5, S], false], [['desk-lamp', 5, 5, S], false], [['entrance-canopy', 10, 12, S], false],
  ] as const) assert.equal(stops(piece), expected, piece[0])
})

test('CO-46: i lati di accesso, da come è girato: fronte, retro, due lati, tutti, nessuno', () => {
  const plan = planOf(newShop())
  const cells = (model: string, facing: 0 | 1 | 2 | 3, who: Walkers): string => cellsToUse(plan, { model, place: { ...lot(6, 6), facing } }, who).map(inLot).map(([col, row]) => `${col},${row}`).join(' ')
  // la cassa: clienti davanti, chi ci lavora dietro. Girandola girano anche loro
  assert.deepEqual([N, E, S, W].map((facing) => cells('checkout-compact', facing as 0, 'customers')), ['6,5', '7,6', '6,7', '5,6'])
  assert.deepEqual([N, E, S, W].map((facing) => cells('checkout-compact', facing as 0, 'squad')), ['6,7', '5,6', '6,5', '7,6'])
  assert.deepEqual([cells('fridge-double-door', S, 'customers'), cells('fridge-double-door', W, 'squad')], ['6,7 7,7', '5,6 5,7'])
  assert.deepEqual([cells('gondola-small', N, 'customers'), cells('gondola-small', E, 'squad')], ['6,5 7,5 6,7 7,7', '5,6 7,6 5,7 7,7'])
  assert.equal(cells('clothes-rail-round', S, 'customers'), '6,5 7,5 5,6 8,6 5,7 8,7 6,8 7,8')
  assert.deepEqual([cells('storage-rack-small', S, 'customers'), cells('storage-rack-small', S, 'squad')], ['', '6,7'])
  // di una cosa appesa conta la casella sotto
  assert.deepEqual([cells('full-length-mirror', S, 'customers'), cells('key-cabinet', S, 'squad')], ['6,6', '6,6'])
  assert.deepEqual(why(shopWith(['decorative-herb-pot', 5, 2, S]), ['full-length-mirror', 5, 2, S]), noFront(inHand('full-length-mirror')))
})

test('CO-49: una sagoma pagata tiene già il posto per posare, ma ci si cammina sopra', () => {
  const row = shelfRow(6, 2, 12, S)
  const ghosts = newShop()
  for (const piece of row) put(ghosts, piece, 'ghost')
  const id = ghosts.furniture.find(({ model }) => model === 'wall-shelf-small')?.id ?? 0
  // per le vie da non chiudere conta come se fosse montata: il dodicesimo è rosso lo stesso
  assert.deepEqual(why(ghosts, ['wall-shelf-small', 13, 6, S]), closesWay({ id, model: 'wall-shelf-small', number: 1 }, 11))
  assert.deepEqual(why(ghosts, ['fridge-single-door', 5, 6, S]), taken({ id: id + 3, model: 'wall-shelf-small', number: 4 }))
  const steps = (state: ReturnType<typeof newShop>) => stepsFrom(roadsTo(planOf(state), [cellNumber(lot(5, 5))], 'squad'), cellNumber(lot(5, 7)))
  assert.deepEqual([steps(ghosts), steps(shopWith(...row))], [2, 18])
})

// ------------------------------------------------------------ i motivi, uno per uno

test('1 · fuori dal lotto: basta una casella, e fuori dalla griglia è lo stesso', () => {
  const state = newShop()
  for (const [col, row] of [[0, 5], [25, 3], [5, 0], [5, 19], [5, 20], [5, 21], [-60, 5], [90, 5], [5, -90]] as const) {
    assert.deepEqual(why(state, ['parking-space', col, row, S]), { code: 'place.notYours' }, `(${col}, ${row})`)
  }
  // largo due: la seconda casella è già del vicino. Girato a est ne occupa una colonna sola
  assert.deepEqual(why(state, ['wall-shelf-large', 24, 3, S]), { code: 'place.notYours' })
  assert.deepEqual(why(state, ['wall-shelf-large', 24, 3, E]), wrongRoom('sales'))
})

test('2 · nella stanza sbagliata si legge quella giusta', () => {
  const state = newShop()
  for (const [piece, needs] of [
    [['wall-shelf-small', 16, 3, S], 'sales'], [['wall-shelf-small', 15, 8, S], 'sales'], [['wall-shelf-small', 1, 1, S], 'sales'],
    [['wall-shelf-large', 13, 2, S], 'sales'],                      // mezza in sala e mezza nel retro
    [['storage-rack-small', 5, 5, S], 'backGround'], [['storage-rack-small', 15, 8, S], 'backGround'], [['storage-rack-small', 1, 1, S], 'backGround'],
    [['parking-space', 5, 5, S], 'outside'], [['parking-space', 14, 7, S], 'dockClear'], [['sidewalk', 20, 11, S], 'dockClear'],
  ] as const) assert.deepEqual(why(state, piece), wrongRoom(needs), piece.join(' '))
})

test('4 · dove c’è già qualcosa si legge il primo comprato, a qualunque punto della sua strada', () => {
  for (const stage of ['ghost', 'parcel', 'ready'] as const) {
    const state = newShop(), id = put(state, ['fridge-single-door', 5, 5, S], stage)
    assert.deepEqual(why(state, ['wall-shelf-small', 5, 5, S]), taken({ id, model: 'fridge-single-door', number: 1 }), stage)
  }
  const state = newShop()
  put(state, ['checkout-compact', 7, 5, E])
  const second = put(state, ['checkout-compact', 6, 5, E])
  const first = put(state, ['wall-shelf-small', 5, 5, S])
  // largo due, copre una cassa e uno scaffale: fra i due la cassa è stata comprata prima
  assert.deepEqual(why(state, ['wall-shelf-large', 5, 5, S]), taken({ id: second, model: 'checkout-compact', number: 2 }))
  assert.deepEqual(why(state, ['wall-shelf-small', 5, 5, S]), taken({ id: first, model: 'wall-shelf-small', number: 1 }))
})

test('5 · a cavallo di un muro, e anche di una porta', () => {
  // una fioriera larga due può stare in sala e nel retro: il muro in mezzo no
  for (const row of [2, 3, 5]) assert.deepEqual(why(newShop(), ['aisle-planter', 13, row, S]), { code: 'place.wallBetween' }, `riga ${row}`)
  assert.equal(why(newShop(), ['aisle-planter', 12, 5, S]), null)
})

test('CO-48: davanti e dietro una porta, per tutta la larghezza, non si posa niente che ferma chi cammina', () => {
  const state = newShop()
  for (const [col, row] of [[11, 11], [12, 11], [13, 3], [13, 4]] as const) assert.deepEqual(why(state, ['wall-shelf-small', col, row, W]), DOOR, `(${col}, ${row})`)
  for (const [col, row] of [[14, 3], [14, 4], [16, 6], [17, 6]] as const) assert.deepEqual(why(state, ['storage-rack-small', col, row, N]), DOOR, `(${col}, ${row})`)
  // fuori, sul marciapiede davanti all'ingresso; e nello scarico, davanti al portone
  for (const col of [11, 12]) assert.deepEqual(why(state, ['outdoor-trash-can', col, 12, S]), DOOR)
  for (const col of [14, 15, 16, 17]) assert.deepEqual(why(state, ['loading-bay', col, 7, S]), DOOR)
  // un varco antifurto e un tappeto sì: ci si passa
  for (const piece of [['antitheft-gate-single', 11, 11, N], ['antitheft-gate-double', 11, 11, N], ['entrance-rug', 11, 11, N]] as const) assert.equal(why(state, piece), null, piece[0])
  // una casella più in là si può
  for (const [col, row] of [[10, 11], [13, 11], [11, 10], [13, 5]] as const) assert.equal(why(state, ['wall-shelf-small', col, row, W]), null, `(${col}, ${row})`)
})

test('CO-47: davanti a ogni lato di accesso, per tutta la larghezza, ci si deve poter stare', () => {
  // contro un muro, dal lato da cui si usa
  assert.deepEqual(why(newShop(), ['wall-shelf-small', 5, 2, N]), noFront(inHand('wall-shelf-small')))
  assert.deepEqual(why(newShop(), ['wall-shelf-large', 13, 6, E]), noFront(inHand('wall-shelf-large')))
  // della cassa si usa anche il retro: lì sta chi ci lavora
  assert.deepEqual(why(newShop(), ['checkout-compact', 2, 5, E]), noSpace('back', inHand('checkout-compact')))
  assert.equal(why(newShop(), ['checkout-compact', 3, 5, E]), null)

  // a un altro arredo: basta coprirgli mezza fila
  const state = newShop(), shelf = put(state, ['wall-shelf-large', 5, 5, S])
  for (const col of [5, 6]) assert.deepEqual(why(state, ['wall-shelf-small', col, 6, S]), noFront({ id: shelf, model: 'wall-shelf-large', number: 1 }), `colonna ${col}`)
  assert.equal(why(state, ['wall-shelf-small', 7, 6, S]), null)
  // di fronte, con una casella in mezzo, possono usare la stessa fila
  assert.equal(why(state, ['wall-shelf-large', 5, 7, N]), null)

  // a più arredi insieme: il primo comprato e quanti altri. Quello in mano viene dopo tutti
  const row = newShop(), ids = shelfRow(5, 5, 7, S).map((piece) => put(row, piece))
  assert.deepEqual(why(row, ['wall-shelf-large', 6, 6, N]), noFront({ id: ids[1], model: 'wall-shelf-small', number: 2 }, 2))
})

test('CO-47: di ciò che si ha in mano si sa ogni casella da lasciare libera, e quali lo sono', () => {
  // le caselle si contano dal lotto; con il «no» accanto quelle occupate, o di là da un muro
  const spots = (state: State, [model, col, row, facing]: Piece, moving?: Id): string[] =>
    spaceFor(planOf(state), moving === undefined ? { model } : { model, moving }, { ...lot(col, row), facing }).map(({ cell, free }) => `${inLot(cellNumber(cell)).join(',')}${free ? '' : ' no'}`)
  const state = newShop()
  assert.deepEqual(spots(state, ['wall-shelf-large', 5, 5, S]), ['5,6', '6,6'])
  assert.deepEqual(spots(state, ['wall-shelf-large', 5, 5, W]), ['4,5', '4,6'])
  // contro il muro nord: di là dal muro c'è il prato, e non serve
  assert.deepEqual(spots(state, ['wall-shelf-large', 5, 2, N]), ['5,1 no', '6,1 no'])
  // la cassa: davanti sta chi paga, dietro chi serve. Lo scaffale del retro lo usa solo la squadra, la gondola due lati
  assert.deepEqual(spots(state, ['checkout-compact', 3, 5, E]), ['2,5', '4,5'])
  assert.deepEqual(spots(state, ['checkout-compact', 2, 5, E]), ['1,5 no', '3,5'])
  assert.deepEqual(spots(state, ['storage-rack-small', 16, 2, S]), ['16,3'])
  assert.deepEqual(spots(state, ['gondola-small', 5, 5, N]), ['5,4', '6,4', '5,6', '6,6'])
  // un ripiano per i clienti nel retro: la squadra ci arriva, loro no
  assert.deepEqual(spots(state, ['wall-shelf-small', 16, 2, S]), ['16,3 no'])

  // un arredo in mezzo ne occupa una: anche se è una sagoma che deve ancora arrivare (CO-49)
  buy(state, ['wall-shelf-small', 6, 6, S])
  assert.deepEqual(spots(state, ['wall-shelf-large', 5, 5, S]), ['5,6', '6,6 no'])
  // se si sposta, le caselle di adesso non lo intralciano (CO-65); a uno nuovo sì
  const till = put(state, ['checkout-compact', 9, 9, E])
  assert.deepEqual(spots(state, ['checkout-compact', 10, 9, E], till), ['9,9', '11,9'])
  assert.deepEqual(spots(state, ['checkout-compact', 10, 9, E]), ['9,9 no', '11,9'])

  // da tutti i lati: ne basta uno, quindi contano solo i lati liberi. Se non ce n'è, si vedono tutti e quattro
  const corner = shopWith(['wall-shelf-small', 2, 4, E])
  assert.deepEqual(spots(corner, ['clothes-rail-round', 2, 2, S]), ['4,2', '4,3'])
  put(corner, ['wall-shelf-small', 4, 2, E])
  assert.deepEqual(spots(corner, ['clothes-rail-round', 2, 2, S]), ['2,1 no', '3,1 no', '1,2 no', '4,2 no', '1,3 no', '4,3', '2,4 no', '3,4'])

  // un tappeto e una pianta si guardano e basta; fuori dal proprio terreno, e fuori dalla griglia, non c'è niente da dipingere
  for (const model of ['entrance-rug', 'decorative-herb-pot']) assert.deepEqual(spots(state, [model, 5, 9, N]), [], model)
  assert.deepEqual([spots(state, ['wall-shelf-large', 40, 5, S]), spots(state, ['wall-shelf-large', -60, 5, S]), spots(state, ['wall-shelf-large', 5.5, 5, S])], [[], [], []])
})

test('CO-47: le caselle da lasciare libere e il rifiuto dicono la stessa cosa, in ogni casella e in ogni verso di una sala arredata', () => {
  const state = shopWith(...shelfRow(4, 4, 8, S), ['checkout-compact', 9, 9, E], ['gondola-small', 4, 7, N]), plan = planOf(state)
  let red = 0
  for (const model of ['wall-shelf-large', 'gondola-small', 'checkout-compact', 'clothes-rail-round']) {
    for (let col = 2; col <= 13; col++) for (let row = 2; row <= 11; row++) for (const facing of [N, E, S, W] as const) {
      const reason = why(state, [model, col, row, facing])
      // prima di guardare lo spazio si guardano muri e porte; quello di un altro arredo non è il suo
      if (reason && reason.code !== 'place.noFront') continue
      const isFull = spaceFor(plan, { model }, { ...lot(col, row), facing }).some(({ free }) => !free), isIts = reason !== null && (reason.furniture.id === 0 || reason.others > 0)
      if (isFull) red++
      if (reason === null || reason.furniture.id === 0) assert.equal(isFull, reason !== null, `${model} in (${col}, ${row}), verso ${facing}`)
      else if (isFull) assert.ok(isIts, `${model} in (${col}, ${row}), verso ${facing}`)
    }
  }
  assert.ok(red > 100, `solo ${red}`)
})

test('un arredo che si usa da ogni lato ne vuole uno solo, libero per intero e raggiungibile (CO-47)', () => {
  // un'isola rotonda 2 × 2 in un angolo, con uno scaffale davanti a mezzo lato sud
  const state = shopWith(['wall-shelf-small', 2, 4, E])
  assert.equal(why(state, ['clothes-rail-round', 2, 2, S]), null, 'resta il lato est')
  put(state, ['wall-shelf-small', 4, 2, E])
  assert.deepEqual(why(state, ['clothes-rail-round', 2, 2, S]), noSpace('around', inHand('clothes-rail-round')), 'metà lato non basta')
})

test('CO-54: il rifiuto dice il lato che manca davvero: la cassa, posata in ogni casella e in ogni verso di una sala vuota', () => {
  const state = newShop(), plan = planOf(state), found = { front: 0, back: 0, around: 0 }
  for (let col = 2; col <= 13; col++) for (let row = 2; row <= 11; row++) for (const facing of [N, E, S, W] as const) {
    const reason = why(state, ['checkout-compact', col, row, facing])
    if (reason?.code !== 'place.noFront') continue
    found[reason.side] += 1
    // la casella dietro e quella davanti, guardate da qui: è libera se ci si può stare senza un muro in mezzo
    const { col: right, row: down } = [{ col: 0, row: -1 }, { col: 1, row: 0 }, { col: 0, row: 1 }, { col: -1, row: 0 }][facing]
    const isFree = (way: 1 | -1): boolean => { const [c, r] = [col + way * right, row + way * down]; return c >= 2 && c <= 13 && r >= 2 && r <= 11 && canStand(plan, cellNumber(lot(c, r)), 'squad') }
    assert.deepEqual([isFree(1), isFree(-1)], reason.side === 'front' ? [false, true] : [true, false], `(${col}, ${row}), verso ${facing}`)
  }
  assert.deepEqual(found, { front: 40, back: 40, around: 0 })
  // fra due file di scaffali che guardano dall'altra parte non c'è posto né davanti né dietro: si dice davanti
  const between = shopWith(...shelfRow(4, 5, 6, N), ...shelfRow(6, 5, 6, S))
  for (const model of ['gondola-small', 'checkout-compact']) assert.deepEqual(why(between, [model, 5, 5, N]), noFront(inHand(model)))
})

test('10 · «Chiude la strada» per i clienti, per la squadra e per la merce, ognuno per conto suo', () => {
  // i ripiani guardano a nord: dal retro ci si arriva, dall'ingresso senza uscire no. I clienti restano fuori
  const customers = shopWith(...shelfRow(6, 2, 12, N)), [first] = customers.furniture.filter(({ model }) => model === 'wall-shelf-small')
  assert.deepEqual(why(customers, ['wall-shelf-small', 13, 6, N]), closesWay({ id: first.id, model: 'wall-shelf-small', number: 1 }, 11))
  // guardano a sud: ci arrivano i clienti e la squadra, ma la merce dal retro no
  assert.deepEqual(why(shopWith(...shelfRow(6, 2, 12, S)), ['wall-shelf-small', 13, 6, S]), closesWay({ id: first.id, model: 'wall-shelf-small', number: 1 }, 11))
  // il posto di chi sta alla cassa resta chiuso fra tre scaffali: ai clienti non importa, a chi ci lavora sì
  const staff = shopWith(['wall-shelf-small', 8, 8, N], ['wall-shelf-small', 7, 9, W]), checkout = put(staff, ['checkout-compact', 9, 9, E])
  assert.deepEqual(why(staff, ['wall-shelf-small', 8, 10, S]), closesWay({ id: checkout, model: 'checkout-compact', number: 1 }))
})

test('10 · una sagoma e un pacco vogliono una casella accanto a cui arriva la squadra, finché non sono montati', () => {
  // una fioriera non si usa da nessun lato: chiusa in un angolo dà fastidio solo a chi la deve montare
  const corner: Piece[] = [['wall-shelf-small', 4, 2, E], ['wall-shelf-small', 4, 3, E], ['wall-shelf-small', 2, 4, S]]
  for (const [stage, expected] of [['ghost', 1], ['parcel', 1], ['ready', 0]] as const) {
    const state = shopWith(...corner), id = put(state, ['decorative-herb-pot', 2, 2, S], stage)
    assert.deepEqual(why(state, ['wall-shelf-small', 3, 4, S]), expected ? closesWay({ id, model: 'decorative-herb-pot', number: 1 }) : null, stage)
  }
  // e in un angolo già chiuso non si compra niente
  const closed = shopWith(...corner, ['wall-shelf-small', 3, 4, S])
  assert.deepEqual(why(closed, ['decorative-herb-pot', 2, 2, S]), closesWay(inHand('decorative-herb-pot')))
})

test('10 · fuori: dalla strada all’ingresso, e da ogni posto auto', () => {
  // quattro paletti intorno alle due caselle davanti all'ingresso
  const state = shopWith(['bollard', 10, 12, S], ['bollard', 13, 12, S], ['bollard', 11, 13, S])
  assert.deepEqual(why(state, ['bollard', 12, 13, S]), closesWay('entrance'))
  assert.equal(why(state, ['bollard', 9, 13, S]), null)
  // un posto auto circondato dal passaggio del camion: a piedi non se ne esce
  assert.deepEqual(why(newShop(), ['parking-space', 22, 9, S]), closesWay(inHand('parking-space', 5)))
})

test('CO-51: chi arriva a piedi parte dall’ultima riga del lotto, ma può andare anche lungo il marciapiede pubblico', () => {
  // cinque paletti e quattro auto sbarrano l'ultima riga, tranne la colonna 1: da lì si gira intorno all'edificio
  const state = shopWith(...[14, 15, 16, 17, 18, 19].map((col): Piece => ['bollard', col, 18, S]))
  assert.equal(why(state, ['bollard', 20, 18, S]), null)
  put(state, ['bollard', 20, 18, S])
  assert.deepEqual(why(state, ['bollard', 1, 18, S]), closesWay('entrance'))
})

test('CO-52: a piedi basta una casella, ma in diagonale non si passa', () => {
  const state = shopWith(...shelfRow(6, 2, 12, S))
  // resta libera la (13, 6); chiusa la casella sopra, dalla (12, 5) ci si arriverebbe solo in diagonale
  assert.equal(why(state, ['wall-shelf-small', 12, 5, W]), null)
  assert.equal((why(state, ['wall-shelf-small', 13, 5, W]) as { code: string } | null)?.code, 'place.closesWay')
})

test('10 bis · due casse non hanno mai davanti la stessa casella: le file comincerebbero dallo stesso punto (CL-91)', () => {
  const state = shopWith(['checkout-compact', 5, 9, E]), first = state.furniture.at(-1)!.id, till = (id: number, number: number): Named => ({ id, model: 'checkout-compact', number })
  // di fronte, e ad angolo da una parte e dall'altra: guardano tutte (6, 9)
  for (const other of [['checkout-compact', 7, 9, W], ['checkout-compact', 6, 10, N], ['checkout-compact', 6, 8, S]] as const) {
    assert.deepEqual(why(state, other), { code: 'place.linesMeet', furniture: till(first, 1) }, JSON.stringify(other))
  }
  // una casella più in là va bene, e anche girata: da quella casella ci si lavora, ma nessuno ci fa la fila
  for (const other of [['checkout-compact', 8, 9, W], ['checkout-compact', 7, 9, E], ['gondola-small', 7, 9, W]] as const) assert.equal(why(state, other), null, JSON.stringify(other))
  // vale anche per una sagoma, e per una cassa che si sposta o si ruota: si legge il nome dell'altra
  const second = put(state, ['checkout-compact', 7, 9, E], 'ghost')
  assert.deepEqual(why(state, ['checkout-compact', 7, 9, W], undefined, second), { code: 'place.linesMeet', furniture: till(first, 1) })
  assert.deepEqual(why(state, ['checkout-compact', 8, 10, N], undefined, first), { code: 'place.linesMeet', furniture: till(second, 2) })
  assert.equal(why(state, ['checkout-compact', 5, 9, E], undefined, first), null)
})

test('11 · sul passaggio del camion non si posa niente', () => {
  const state = newShop()
  for (const [col, row] of [[21, 7], [24, 18], [22, 12]] as const) assert.deepEqual(why(state, ['sidewalk', col, row, S]), { code: 'place.truckBlocked' }, `(${col}, ${row})`)
  assert.equal(why(state, ['sidewalk', 21, 6, S]), null)
})

test('14 · i soldi: basta averli precisi, e se ne manca uno si legge quanto. Spostare è gratis (CO-65)', () => {
  const state = newShop()
  assert.equal(why(state, ['wall-shelf-small', 5, 5, S], 15_000), null)
  assert.deepEqual(why(state, ['wall-shelf-small', 5, 5, S], 14_999), { code: 'money.short', missing: 1 })
  assert.deepEqual(why(state, ['fridge-single-door', 5, 5, S], 88_000), { code: 'money.short', missing: 12_000 }, '«Ti mancano 120 €»')
  assert.deepEqual(why(state, ['wall-shelf-small', 5, 5, S], -500), { code: 'money.short', missing: 15_500 }, 'anche sotto zero')
  const id = put(state, ['wall-shelf-small', 5, 5, S])
  assert.equal(why(state, ['wall-shelf-small', 6, 5, S], 0, id), null)
})

test('spostando, le caselle di adesso sono libere e conta il posto nuovo; ciò che non c’è più non si sposta (CO-65)', () => {
  const state = newShop(), id = put(state, ['gondola-small', 5, 5, N])
  // una riga più in basso: davanti ha le caselle che lascia
  assert.equal(why(state, ['gondola-small', 5, 6, N], 0, id), null)
  assert.equal(why(state, ['gondola-small', 6, 5, N], 0, id), null, 'e può coprirne una')
  // contro il muro è lei che non ha spazio: si chiama con il suo nome, non con uno nuovo
  assert.deepEqual(why(state, ['gondola-small', 5, 2, N], 0, id), noFront({ id, model: 'gondola-small', number: 1 }))
  assert.deepEqual(why(state, ['gondola-small', 5, 6, N], 0, id + 1), { code: 'gone' })
})

test('CO-54: si legge solo il primo che non va, nell’ordine della tabella', () => {
  // ogni volta non vanno due righe: quella che si legge è la prima
  const state = shopWith(['antitheft-gate-single', 11, 11, N], ['wall-shelf-small', 13, 2, S], ['wall-shelf-small', 5, 8, S], ['wall-shelf-small', 5, 5, S], ['wall-shelf-small', 12, 10, N])
  const id = (index: number): number => state.furniture.filter(({ model }) => model === 'wall-shelf-small')[index].id
  const gate = state.furniture.find(({ model }) => model === 'antitheft-gate-single')?.id ?? 0
  for (const [rows, piece, expected] of [
    ['1 e 14', ['wall-shelf-small', 0, 5, S], { code: 'place.notYours' }],
    ['2 e 4', ['storage-rack-small', 5, 5, S], wrongRoom('backGround')],
    ['4 e 5', ['aisle-planter', 13, 2, S], taken({ id: id(0), model: 'wall-shelf-small', number: 1 })],
    ['4 e 7', ['wall-shelf-small', 11, 11, W], taken({ id: gate, model: 'antitheft-gate-single', number: 1 })],
    ['5 e 7', ['aisle-planter', 13, 3, S], { code: 'place.wallBetween' }],
    ['7 e 9', ['wall-shelf-small', 12, 11, N], DOOR],
    ['9 e 14', ['wall-shelf-small', 5, 6, S], noFront({ id: id(2), model: 'wall-shelf-small', number: 3 })],
    ['11 e 14', ['sidewalk', 22, 12, S], { code: 'place.truckBlocked' }],
  ] as const) assert.deepEqual(why(state, piece, 0), expected, rows)
  // 9 e 10: il dodicesimo scaffale chiude la sala, e davanti non ha posto
  const row = shopWith(...shelfRow(6, 2, 12, S), ['fridge-single-door', 13, 7, W])
  assert.deepEqual(why(row, ['wall-shelf-small', 13, 6, S]), noFront(inHand('wall-shelf-small', 12)))
  // 10 e 11: un posto auto sul passaggio del camion, senza uscita
  assert.deepEqual(why(newShop(), ['parking-space', 22, 9, S], 0), closesWay(inHand('parking-space', 5)))
})
