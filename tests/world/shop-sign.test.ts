import assert from 'node:assert/strict'
import test from 'node:test'
import { Library } from '../../src/world/models'
import { contrast } from '../../src/world/labels'
import type { Pack, Shape } from '../../src/world/model'
import type { Ink, Kern, SignPlan } from '../../src/world/shop-sign'
import { PANEL, buildSign, lineUp, planSign } from '../../src/world/shop-sign'
import { fightsIn, summary } from '../../scripts/models/same-plane'
import { diskModels } from './disk'

const library = new Library(diskModels(), () => {})
await library.want({ sign: true })
const pack: Pack = library.sign ?? assert.fail('manca sign.glb')

/** Nomi veri e nomi cattivi, fino a 24 caratteri (PA-19): lettere larghe, l'anello in alto, le code in basso. */
const NAMES = ['Bo', 'Via Roma', 'È Già Qui', 'Ångström', "Mercato di Sant'Anna", 'Supermercato Mezzanotte', 'Alimentari di Casteltesi', 'W'.repeat(24), 'Æ'.repeat(24), 'Åg'.repeat(12)]
/** Senza crenatura: le lettere stanno larghe quanto dice il modello. */
const close: Kern = () => 0
const inkOf = (name: string): Ink => lineUp(pack, name, close).ink
const names = NAMES.map((name) => ({ name, ink: inkOf(name) }))
const long = ({ name }: SignPlan, { wide }: Ink): number => (name ? wide * name.tall * name.narrow : 0)
// le misure di AS-43 e AS-45, riscritte a mano: il tondo largo mezzo metro, la striscia che finisce a 11 cm dal basso
const DISC = 0.25, STRIP_TOP = 0.11

/** Quanto spazio occupa ciò che ha un certo colore: da x a x, da y a y, da z a z. */
function boxOf({ at, data }: Shape, ...zones: string[]): { x: readonly [number, number]; y: readonly [number, number]; z: readonly [number, number] } {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < at.length / 3; i++) if (!zones.length || zones.includes(pack.zones[data[i * 4]].name)) for (let k = 0; k < 3; k++) { low[k] = Math.min(low[k], at[i * 3 + k]); high[k] = Math.max(high[k], at[i * 3 + k]) }
  return { x: [low[0], high[0]], y: [low[1], high[1]], z: [low[2], high[2]] }
}
const near = (a: number, b: number, much = 1e-3): boolean => Math.abs(a - b) <= much
const piece = (name: string): Shape => pack.pieces.get(name)?.near.opaque ?? assert.fail(`manca «${name}»`)

test('AS-43: i pezzi di sign.glb hanno le misure con cui si fanno i conti', () => {
  const panel = boxOf(piece('panel_small'), 'panel'), strip = boxOf(piece('panel_small'), 'strip'), disc = boxOf(piece('disc'))
  assert.ok(near(panel.y[0], 0) && near(panel.y[1], PANEL.high) && near(panel.z[1], PANEL.thick / 2), JSON.stringify(panel))
  assert.ok(near(strip.y[1], STRIP_TOP), JSON.stringify(strip))
  assert.ok(near(disc.x[1], DISC) && near(disc.y[0], -DISC) && near(disc.z[1], 0.03), JSON.stringify(disc))
})

test('AS-45: il pannello si allarga con il nome, e non passa mai i 6 metri', () => {
  assert.equal(PANEL.widest, 6)
  const short = planSign(inkOf('Bo')), usual = planSign(inkOf('Via Roma')), most = planSign(inkOf('W'.repeat(24)))
  assert.ok(short.wide < usual.wide && usual.wide < most.wide, `${short.wide} ${usual.wide} ${most.wide}`)
  assert.ok(near(most.wide, 6, 1e-9), String(most.wide))
  for (const name of NAMES) {
    const { shape, wide } = buildSign(pack, name, 0, close), { x } = boxOf(shape)
    assert.ok(wide <= 6 + 1e-9 && near(x[1] - x[0], wide), `«${name}» è largo ${x[1] - x[0]}`)
  }
})

test('AS-45: con 24 caratteri le maiuscole sono ancora alte almeno 30 cm; un nome corto le ha di 42', () => {
  assert.equal(planSign(inkOf('Via Roma')).name?.tall, 0.42)
  for (const { name, ink } of names) {
    assert.ok([...name].length <= 24, name)
    const tall = planSign(ink).name?.tall ?? 0
    assert.ok(tall >= 0.3 && tall <= 0.42, `«${name}» è alto ${tall}`)
  }
  // e sono così anche nella forma, non solo nei conti: la «W» non ha code né accenti
  const { y } = boxOf(buildSign(pack, 'W'.repeat(24), 0, close).shape, 'letters')
  assert.ok(near(y[1] - y[0], 0.3, 0.004), `la W è alta ${y[1] - y[0]}`)
})

test('AS-45: un nome vero di 24 caratteri si stringe appena; il peggiore che si possa scrivere, a metà', () => {
  const of = (name: string) => planSign(inkOf(name)).name ?? { tall: 0, narrow: 0 }
  const real = of('Alimentari di Casteltesi'), worst = of('Æ'.repeat(24))
  assert.ok(real.tall > 0.34 && real.tall < 0.42 && real.narrow > 0.8 && real.narrow < 1, JSON.stringify(real))
  assert.ok(near(worst.tall, 0.3, 1e-9) && worst.narrow > 0.45, JSON.stringify(worst))
  assert.equal(of('Via Roma').narrow, 1)
})

test('AS-43: nome, tondo e striscia non si toccano e non escono dal pannello, con accenti e code', () => {
  for (const { name, ink } of names) {
    const plan = planSign(ink), { disc, name: written, wide } = plan
    assert.ok(written, name)
    assert.ok(disc.x - DISC > 0.1 - wide / 2, `«${name}»: il tondo tocca il bordo`)
    assert.ok(written.x - (disc.x + DISC) > 0.1, `«${name}» tocca il tondo`)
    assert.ok(written.x + long(plan, ink) < wide / 2 - 0.1, `«${name}» tocca il bordo`)
    assert.ok(written.y + written.tall * ink.above < PANEL.high, `«${name}» esce sopra`)
    assert.ok(written.y - written.tall * ink.below > STRIP_TOP, `«${name}» tocca la striscia`)
    // AS-20: fra il tondo, del colore principale, e la striscia, del secondario, c'è il bianco del pannello
    assert.ok(disc.y - DISC - STRIP_TOP > 0.05, name)

    // e la forma è dove dice il piano: le lettere, quasi appoggiate al pannello, escono al massimo di 6 cm
    const letters = boxOf(buildSign(pack, name, 0, close).shape, 'letters'), front = PANEL.thick / 2
    assert.ok(near(letters.x[0], written.x) && near(letters.x[1], written.x + long(plan, ink)), `«${name}»: ${letters.x.join(' ')}`)
    assert.ok(near(letters.y[1], written.y + written.tall * ink.above) && near(letters.y[0], written.y - written.tall * ink.below), `«${name}»: ${letters.y.join(' ')}`)
    assert.ok(letters.z[0] < front && letters.z[0] > front - 0.005 && letters.z[1] > front + 0.03 && letters.z[1] < front + 0.06, `«${name}»: ${letters.z.join(' ')}`)
  }
})

test('AS-43: le lettere stanno in fila, senza coprirsi; «AV» si avvicina quanto dice il carattere', () => {
  const edges = (name: string, kern = close) => lineUp(pack, name, kern).parts.map(({ shape, x }) => { const box = boxOf(shape); return [box.x[0] + x, box.x[1] + x] })
  const via = edges('Via Roma')
  assert.equal(via.length, 7)
  via.slice(1).forEach(([from], i) => { assert.ok(from > via[i][1], `la lettera ${i + 2} copre quella prima`) })
  // lo spazio è più largo dell'aria fra due lettere
  assert.ok(via[3][0] - via[2][1] > 0.25 && via[2][0] - via[1][1] < 0.2, JSON.stringify(via))
  assert.ok(near(via[0][0], 0, 1e-6), 'il nome comincia a 0')
  const apart = edges('AV'), together = edges('AV', (before, after) => (before === 'A' && after === 'V' ? -0.1 : 0))
  assert.ok(near(apart[1][0] - together[1][0], 0.1, 1e-6) && near(apart[0][0], together[0][0], 1e-6), JSON.stringify([apart, together]))
})

test('AS-43: una lettera con l’accento è la sua lettera con sopra l’accento', () => {
  const plain = inkOf('Citta'), accented = inkOf('Città'), above = lineUp(pack, 'à', close).parts
  assert.equal(above.length, 2)
  assert.ok(accented.above >= plain.above && inkOf('À').above > inkOf('A').above + 0.15)
  assert.ok(near(plain.wide, accented.wide, 1e-6), `${plain.wide} ${accented.wide}`)
})

test('AS-43: allargando il pannello gli angoli restano tondi uguali, e stringendo una lettera la sua luce resta giusta', () => {
  const narrow = buildSign(pack, '', 0, close).shape, wide = buildSign(pack, 'W'.repeat(24), 0, close).shape, count = piece('panel_small').at.length / 3
  for (let i = 0; i < count; i++) {
    const side = Math.sign(narrow.at[i * 3])
    assert.ok(near(wide.at[i * 3] - narrow.at[i * 3], side * 2, 1e-5) && wide.at[i * 3 + 1] === narrow.at[i * 3 + 1] && wide.at[i * 3 + 2] === narrow.at[i * 3 + 2], `vertice ${i}`)
  }
  // le direzioni sono lunghe 1, e restano ad angolo retto con le facce: un fianco inclinato, in una lettera stretta, guarda più di lato
  const letters: number[] = []
  for (let i = 0; i < wide.at.length / 3; i++) {
    const [x, y, z] = [0, 1, 2].map((k) => wide.normals[i * 4 + k] / 127)
    assert.ok(near(Math.hypot(x, y, z), 1, 0.02), `vertice ${i}: ${Math.hypot(x, y, z)}`)
    if (pack.zones[wide.data[i * 4]].name === 'letters') letters.push(i)
  }
  const flat = facesOff(wide, new Set(letters))
  assert.ok(flat < 0.12, `le facce e le loro direzioni sono d'accordo a meno di ${flat}`)
})
/** Di quanto, in media, la direzione scritta nei vertici si allontana da quella vera della faccia. */
function facesOff({ at, normals, index }: Shape, only: ReadonlySet<number>): number {
  let sum = 0, area = 0
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]]
    if (!only.has(corners[0])) continue
    const [a, b, c] = corners.map((v) => [at[v * 3], at[v * 3 + 1], at[v * 3 + 2]]), u = b.map((value, k) => value - a[k]), w = c.map((value, k) => value - a[k])
    const cross = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], size = Math.hypot(...cross)
    if (size < 1e-12) continue
    for (const v of corners) sum += (1 - cross.reduce((total, value, k) => total + (value / size) * (normals[v * 4 + k] / 127), 0)) * size
    area += size * 3
  }
  return sum / area
}

test('SC-22: finché il nome manca c’è l’insegna con il solo simbolo, in mezzo', () => {
  assert.deepEqual(planSign({ wide: 0, above: 1, below: 0 }), { wide: 2, disc: { x: 0, y: planSign(inkOf('Bo')).disc.y }, name: null })
  const { shape, wide } = buildSign(pack, '', 3, close)
  assert.equal(wide, 2)
  assert.equal(boxOf(shape, 'letters').x[0], Infinity)
  assert.ok(near(boxOf(shape, 'disc').x[0], -DISC), JSON.stringify(boxOf(shape, 'disc')))
})

/** Nell'ordine in cui si scelgono (PA-20). */
const TWELVE = ['basket', 'cart', 'apple', 'carrot', 'bread', 'bottle', 'leaf', 'sun', 'star', 'house', 'crown', 'check']
test('AS-46: dal numero viene il simbolo giusto, e sta tutto dentro il suo tondo', () => {
  TWELVE.forEach((name, symbol) => {
    const { shape } = buildSign(pack, '', symbol, close), { y: [low, high] } = boxOf(shape, 'disc'), middle = (low + high) / 2, front = PANEL.thick / 2 + 0.03
    const spots = [...pack.zones.keys()].filter((zone) => pack.zones[zone].name === 'symbol'), mine: number[] = []
    for (let i = 0; i < shape.at.length / 3; i++) if (spots.includes(shape.data[i * 4])) mine.push(i)
    const own = piece(`symbol_${name}`).at
    assert.equal(mine.length, own.length / 3, name)
    mine.forEach((i, k) => {
      const x = shape.at[i * 3], y = shape.at[i * 3 + 1] - middle
      assert.ok(near(x / 0.375, own[k * 3], 1e-5) && near(y / 0.375, own[k * 3 + 1], 1e-5), `${name}: non è lui`)
      assert.ok(Math.hypot(x, y) < DISC - 0.02, `${name} esce dal tondo`)
      assert.ok(shape.at[i * 3 + 2] > front - 0.005, `${name} è dentro il tondo`)
    })
  })
})

test('AS-21: il nome sul pannello bianco si legge', () => {
  const colorOf = (name: string): string => pack.zones.find((zone) => zone.name === name)?.start ?? assert.fail(name)
  assert.ok(contrast(colorOf('letters'), colorOf('panel')) >= 4.5)
})

test('negozio-3d, 11: nell’insegna non ci sono due facce di colore diverso sullo stesso piano', () => {
  for (const name of ["Mercato di Sant'Anna", 'Ångström', 'Æ'.repeat(24)]) {
    const { shape } = buildSign(pack, name, 0, close)
    assert.deepEqual(summary(fightsIn([{ at: shape.at, index: shape.index, name: 'insegna', about: (v) => pack.zones[shape.data[v * 4]].name }])), [], name)
  }
})
