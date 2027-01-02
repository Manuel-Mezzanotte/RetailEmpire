// I numeri dei capitoli. Ogni valore è riscritto qui a mano, dal capitolo: se lo prendesse dal codice, una cifra sbagliata passerebbe.
// Il codice sta all'inizio del nome solo se la prova dice tutta la regola: se no `rules:missing` la crederebbe finita.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import * as catalog from '../../src/catalog'
import { cellNumber, lot, type Cell } from '../../src/shared/basics'

test('regole.md, 2: le unità del tempo', () => {
  assert.equal(catalog.STEP, 100)
  assert.equal(catalog.minutes(1), 1000)
  assert.equal(catalog.minutes(1.5), 1500)
  assert.equal(catalog.hours(1), 60000)
  assert.equal(catalog.days(1), 1440000)
})

test('i numeri di PA-37: una casella al passo del proprietario dura 400 millesimi di minuto', () => {
  assert.equal(catalog.WALK_CELL, 400)
})

test('i numeri di PA-27 e PA-28: si parte con 1.500 €, alle 07:00 del giorno 1, nella casella (7, 8), verso nord', () => {
  assert.equal(catalog.START_BALANCE, 150000)
  assert.equal(catalog.START_TIME, 7 * 60 * 1000)
  assert.deepEqual(catalog.START_PLACE, { col: 55, row: 74, floor: 0, facing: 0 })
})

test('i numeri di PA-49 e PA-51: sette giorni la settimana, quattro stagioni da 14, 56 l’anno', () => {
  assert.equal(catalog.WEEK_DAYS, 7)
  assert.equal(catalog.SEASON_DAYS, 14)
  assert.equal(catalog.YEAR_DAYS, 56)
  assert.deepEqual(catalog.SEASONS, ['spring', 'summer', 'autumn', 'winter'])
})

test('i numeri di PA-58 e PA-59: al massimo tre fasce al giorno, all’ora o alla mezz’ora; si propone dalle 08:00 alle 20:00', () => {
  assert.equal(catalog.MOST_OPENINGS, 3)
  assert.equal(catalog.HOURS_EVERY, 30)
  assert.deepEqual(catalog.FIRST_HOURS, { from: 8 * 60, to: 20 * 60 })
})

test('i numeri di PA-78: si arriva all’apertura, o mezz’ora, una o tre ore prima', () => {
  assert.deepEqual(catalog.SKIPS, [0, 30, 60, 180])
})

test('regole.md, 9: una fila ha quattro caselle dritte dopo la prima, e ventidue al massimo; sta a quattro caselle dalle porte, e se è piena si aspetta da tre passi', () => {
  assert.deepEqual([catalog.LINE_STRAIGHT, catalog.LINE_LONGEST, catalog.LINE_FROM_DOOR, catalog.LINE_JOINS_FROM], [4, 22, 4, 3])
  // CL-86: 0,25 minuti a pezzo, almeno 1,2, più 1 minuto per pagare. CL-159: una busta ogni dieci pezzi
  assert.deepEqual([catalog.SCAN, catalog.PAYING, catalog.BAG_HOLDS], [{ each: 250, least: 1_200 }, 1_000, 10])
})

test('i numeri di SO-08: x è 7 volte ciò che il prezzo ha in più di 1,17 volte il consigliato', () => {
  assert.deepEqual(catalog.ACCEPTANCE, { steep: 7, half: 1170 })
})

test('i numeri di SO-04: da un centesimo a dieci volte il consigliato', () => {
  assert.deepEqual(catalog.PRICE_RANGE, { least: 1, times: 10 })
})

test('i numeri di SO-29: il registro si legge riga per riga per sette giorni', () => {
  assert.equal(catalog.LEDGER_DAYS, 7)
})

test('i numeri di SC-125, SC-130 e SC-131, e la campana di formati.md, 6: un’ora, sette giorni, 50 buste, cinque minuti', () => {
  assert.equal(catalog.SAME_NOTICE, 60_000)
  assert.equal(catalog.NOTICE_DAYS, 7)
  assert.equal(catalog.FEW_BAGS, 50)
  assert.equal(catalog.FRESH_NOTICE, 5_000)
})

test('ME-26: la spesa e le buste arrivano dopo 2 ore, le cose di casa dopo 4, quelle grandi dopo 8', () => {
  const inHours = (hours: number, ...departments: readonly string[]) => departments.map((name) => [name, hours] as const)
  const chapter = [
    ...inHours(2, 'Dispensa', 'Conserve e salse', 'Colazione', 'Snack e dolci', 'Bevande', 'Frutta', 'Verdura', 'Banco frigo', 'Surgelati', 'Forno e dolci', 'Gastronomia',
      'Carne e pesce', 'le buste di carta'),
    ...inHours(4, 'Pulizia della casa', 'Cura personale', 'Animali', 'Cartoleria e libri', 'Giocattoli', 'Moda', 'Cucina e tavola'),
    ...inHours(8, 'Elettronica', 'Elettrodomestici', 'Arredamento', 'Sport e tempo libero', 'Bricolage e giardino'),
  ]
  // i materiali non hanno un reparto: per adesso sono solo le buste
  const inCode = catalog.ARRIVAL_TIMES.flatMap(({ time, departments }) => departments.map((id) => [id === null ? 'le buste di carta' : catalog.nameOf(id).it, time / 60_000] as const))
  assert.deepEqual(inCode, chapter)
  assert.deepEqual(chapter.map(([name]) => name).filter((name) => name !== 'le buste di carta').sort(), catalog.DEPARTMENTS.map(({ id }) => catalog.nameOf(id).it).sort(), 'ogni reparto una volta')
  assert.deepEqual(catalog.SUPPLIES.map(({ id }) => id), [catalog.PAPER_BAGS])
})

test('i numeri di negozio-3d.md, 4.5: il camion entra in 13 minuti, sta fermo 10 ed esce in 19; dove va lo dice il disegno di CO-07', () => {
  const { comes, goes } = catalog.TRUCK_WAY, minutes = (way: readonly catalog.Drive[]) => way.map(({ lasts }) => lasts / 1_000)
  assert.deepEqual([minutes(comes), minutes(goes), catalog.TRUCK_STAY / 1_000], [[8, 5], [9, 10], 10])
  // la via non ha salti: ogni pezzo comincia dove finisce quello prima, e si va sempre dritti
  const way = [...comes, ...goes]
  for (const [index, { from, to }] of way.entries()) {
    if (index > 0) assert.deepEqual(from, way[index - 1].to)
    assert.ok(from.x === to.x || from.z === to.z, `il pezzo ${index + 1} è storto`)
  }
  // si ferma a metà delle quattro caselle del suo passaggio, accanto ai colli: il lotto comincia a 48 e a 66 (CO-05)
  assert.deepEqual([catalog.TRUCK_STOP, comes.at(-1)?.to], [{ x: 48 + 22, z: 66 + 9.5 }, catalog.TRUCK_STOP])
  // anche con la merce più veloce, quando l'ordine parte lui è ancora via
  assert.ok(Math.min(...catalog.ARRIVAL_TIMES.map(({ time }) => time)) > 8_000)
})

test('i numeri di SV-21: cinque voci ci sono già nel lotto ma non si comprano ancora', () => {
  // posto auto 260, marciapiede 272, casella di edificio, divisorio, porta interna (CO-23, CO-38, CO-81)
  assert.deepEqual(
    catalog.NOT_SOLD_YET.map((id) => catalog.nameOf(id).it),
    ['Posto auto standard', 'Marciapiede', 'Pavimento', 'Divisorio a tutta altezza', 'Porta interna'],
  )
})

const CHAPTER = readFileSync(path.resolve(import.meta.dirname, '../../docs/progetto/2-costruire.md'), 'utf8')
/** Il primo disegno di una regola, riga per riga. */
function drawingOf(code: string): string[] {
  const after = CHAPTER.slice(CHAPTER.indexOf(`**${code} `))
  return after.split('```')[1].split('\n').slice(1, -1)
}
const inside = (cell: Cell, area: catalog.Area): boolean =>
  cell.col >= area.at.col && cell.col < area.at.col + area.width && cell.row >= area.at.row && cell.row < area.at.row + area.depth

test('ME-43: il settimo posto è allo scarico, accanto agli altri sei e su una casella dove si cammina', () => {
  assert.deepEqual(catalog.EXTRA_CRATE, lot(20, 11))
  assert.match(drawingOf('CO-07').find((line) => line.startsWith('11 ')) ?? '', /\|x x x x x x x T T T T$/)
})
test('CO-07: la pianta di partenza è quella del disegno, casella per casella', () => {
  const plan = catalog.START_PLAN
  const signOf = (cell: Cell): string => {
    if (plan.crates.some((crate) => cellNumber(crate) === cellNumber(cell))) return 'c'
    const room = plan.rooms.find((area) => inside(cell, area))
    if (room) return { sales: 'S', back: 'R', dock: 'x' }[room.use]
    const spot = plan.parking.findIndex((area) => inside(cell, area))
    if (spot >= 0) return String(spot + 1)
    return inside(cell, plan.sidewalk) ? '=' : inside(cell, plan.path) ? 'v' : inside(cell, plan.truckWay) ? 'T' : '.'
  }
  const rows = drawingOf('CO-07').filter((line) => /^ ?\d+  /.test(line))
  assert.equal(rows.length, 18)
  for (const line of rows) {
    const row = Number(line.slice(0, 2))
    const drawn = Array.from({ length: 24 }, (_, i) => line[4 + 2 * i])
    assert.deepEqual(Array.from({ length: 24 }, (_, i) => signOf(lot(i + 1, row))), drawn, `riga ${row}`)
  }
})

test('CO-08: le aperture sono dove il disegno ha i due punti', () => {
  const lines = drawingOf('CO-07')
  const drawn: string[] = []
  lines.forEach((line, i) => {
    const row = Number(line.slice(0, 2))
    // una porta fra due colonne è nella riga stessa, prima della casella a est
    if (/^ ?\d+  /.test(line)) for (let col = 2; col <= 24; col++) if (line[4 + 2 * (col - 1) - 1] === ':') drawn.push(`ovest di (${col}, ${row})`)
    // una porta fra due righe è nella riga di trattini, sopra la casella a sud
    if (/^ +[-:]+$/.test(line)) {
      const south = Number(lines[i + 1].slice(0, 2))
      for (let col = 1; col <= 24; col++) if (line[4 + 2 * (col - 1)] === ':') drawn.push(`nord di (${col}, ${south})`)
    }
  })
  const built = catalog.START_PLAN.openings.flatMap(({ piece, edge }) =>
    Array.from({ length: catalog.getStructure(piece).width ?? 0 }, (_, i) =>
      edge.side === 'west' ? `ovest di (${edge.col - 48}, ${edge.row - 66 + i})` : `nord di (${edge.col - 48 + i}, ${edge.row - 66})`))
  assert.deepEqual(built.sort(), drawn.sort())
  assert.equal(built.length, 6)
})

test('i numeri di CO-14: gli otto terreni riempiono l’isolato, 120 × 84, senza buchi e senza accavallarsi', () => {
  assert.equal(catalog.BLOCK_ROWS, 84)
  const owner = new Map<string, number>()
  for (const area of catalog.LOTS) {
    for (let col = area.at.col; col < area.at.col + area.width; col++) {
      for (let row = area.at.row; row < area.at.row + area.depth; row++) {
        assert.ok(col >= 1 && col <= 120 && row >= 1 && row <= 84, `il terreno ${area.number} esce dall’isolato`)
        assert.equal(owner.get(`${col},${row}`), undefined, `(${col}, ${row}) è di due terreni`)
        owner.set(`${col},${row}`, area.number)
      }
    }
  }
  assert.equal(owner.size, 120 * 84)
  // dove li mette il disegno: 0 il lotto, poi i piccoli, i medi, i grandi, ovest prima di est, e l'extra grande a nord
  const at = (col: number, row: number) => owner.get(`${col},${row}`)
  assert.deepEqual([at(60, 80), at(40, 80), at(80, 80), at(50, 50), at(70, 50), at(10, 60), at(110, 60), at(60, 10)], [0, 1, 2, 3, 4, 5, 6, 7])
})

test('i numeri di CO-14: i terreni in vendita sono grandi come dice struttura.csv', () => {
  assert.deepEqual(catalog.LOTS.map((area) => area.number), [0, 1, 2, 3, 4, 5, 6, 7])
  assert.deepEqual(catalog.LOTS.filter((area) => area.model === null).map((area) => area.number), [0])
  for (const { model, width, depth } of catalog.LOTS) {
    if (model === null) continue
    const piece = catalog.getStructure(model)
    assert.deepEqual([width, depth], [piece.width, piece.depth], model)
  }
})

test('i numeri di SO-01 e SV-21: un intero sono mille parti, e nella fase 1 si compra ciò che è della fase 1', () => {
  assert.equal(catalog.WHOLE, 1000)
  const all = [...catalog.FURNITURE, ...catalog.PRODUCTS, ...catalog.SUPPLIES, ...catalog.STRUCTURE]
  assert.ok(all.filter(({ phase }) => phase === 1).every(catalog.isBuilt) && all.some((entry) => !catalog.isBuilt(entry)), 'se fosse già tutto costruito, `isBuilt` non servirebbe')
})

test('i numeri di SV-01, SV-03, SV-05 e SV-06: gli XP di uno scontrino, di un primo acquisto e di ogni livello, e i punti dei premi', () => {
  assert.deepEqual(catalog.XP_FROM, { receipt: 2, firstPurchase: 3 })
  assert.equal(catalog.LAST_LEVEL, 300)
  assert.deepEqual(catalog.LEVEL_XP, { first: 130, steepUntil: 12, steep: 170, gentle: 10 })
  assert.deepEqual(catalog.LEVEL_POINTS.map(({ every, points }) => [every, points]), [[25, 5], [10, 3], [5, 2], [1, 1]])
})

test('i nomi di CO-123: chi ha un nome corto sta nel catalogo, e casse, casse automatiche e carrello sono quelli del capitolo', () => {
  const short = Object.keys(catalog.SHORT_NAMES).map((id) => [catalog.getFurniture(id).code, catalog.SHORT_NAMES[id]?.it, catalog.SHORT_NAMES[id]?.en])
  assert.deepEqual(short, [
    ['108', 'Cassa', 'Checkout'], ['109', 'Cassa', 'Checkout'], ['110', 'Cassa', 'Checkout'], ['111', 'Cassa', 'Checkout'],
    ['112', 'Cassa automatica', 'Self-checkout'], ['113', 'Cassa automatica', 'Self-checkout'], ['130', 'Carrello', 'Cart'],
  ])
})
