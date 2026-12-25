// M27: ciò che è stampato su ogni confezione (docs/tecnica/modelli.md, 7) si può disegnare, porta il colore e il nome del prodotto, e sulla sua
// forma non viene stirato. Il formato è in src/shared/symbols/pack-sheets.ts.
import type { PackSheet, PackSheets, Paint, Step } from '../../src/shared/symbols/pack-sheets'
import { table, words, type Row } from './catalog'
import { corner, cross, minus, type Model, type Shape, type Vec3 } from './glb'
import type { Problem } from './rules'

/** Quanto può allungarsi un lato di un foglio rispetto all'altro. Un sacchetto che si stringe in cima arriva da solo a 1,4. */
const STRETCHED = 1.5
/** Quanti numeri vuole ogni comando di un tracciato. */
const NUMBERS: Readonly<Record<string, number>> = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, Z: 0 }

/** I prodotti che hanno un foglio: tutte le confezioni. Freschi sfusi e oggetti non hanno scritte (AS-36). */
export function printed(phase = Infinity): Row[] {
  const group = new Map(table('forme').map((row) => [row.id, row.gruppo]))
  return table('prodotti').filter((row) => Number(row.fase) <= phase && group.get(row.forma) === 'confezione')
}

/** Che cosa non va nei fogli, prodotto per prodotto. `modelOf`: il modello di una forma, se c'è. */
export function checkSheets({ parts, packs }: PackSheets, modelOf: (shape: string) => Model | undefined): [product: string, problems: Problem[]][] {
  const products = new Map(printed().map((row) => [row.id, row])), shapes = new Map(table('forme').map((row) => [row.id, row]))
  const found = Object.entries(packs).map(([product, sheet]): [string, Problem[]] => {
    const row = products.get(product)
    if (!row) return [product, [{ rule: 'M27', text: 'nel catalogo non c’è una confezione con questo nome' }]]
    const texts = [...stepsWrong(sheet.steps, new Set(['main', 'second']), parts), ...sheetWrong(sheet)], model = modelOf(row.forma), shape = shapes.get(row.forma)
    if (model && shape) texts.push(...stretchWrong(sheet, model, row, shape))
    return [product, [...new Set(texts)].map((text) => ({ rule: 'M27', text }))]
  })
  for (const [name, steps] of Object.entries(parts)) {
    // un pezzo usa solo colori suoi: quali sono lo dice chi lo usa
    const texts = stepsWrong(steps, new Set(ownPaints(steps)), parts)
    if (!Object.values(packs).some((sheet) => uses(sheet.steps, name)) && !Object.values(parts).some((other) => other !== steps && uses(other, name))) texts.push('non lo usa nessuno')
    found.push([`parts.${name}`, texts.map((text) => ({ rule: 'M27', text }))])
  }
  return found.filter(([, problems]) => problems.length)
}

const inside = (step: Step): readonly Step[] => (step[0] === 'clip' ? step[2] : step[0] === 'tile' ? step[5] : [])
const uses = (steps: readonly Step[], part: string): boolean => steps.some((step) => (step[0] === 'use' && step[1] === part) || uses(inside(step), part))
/** I colori che un passo nomina. */
function paintsOf(step: Step): readonly Paint[] {
  if (step[0] === 'use') return Object.values(step[6])
  if (step[0] === 'text') return [step[2]]
  return step[0] === 'clip' || step[0] === 'tile' ? inside(step).flatMap(paintsOf) : [step[1]]
}
const isHex = (paint: Paint): boolean => /^#[0-9a-f]{6}$/.test(paint)
const ownPaints = (steps: readonly Step[]): Paint[] => steps.flatMap(paintsOf).filter((paint) => !isHex(paint))

function stepsWrong(steps: readonly Step[], known: ReadonlySet<Paint>, parts: PackSheets['parts'], within: readonly string[] = []): string[] {
  return steps.flatMap((step) => {
    const wrong = [...new Set(step[0] === 'clip' || step[0] === 'tile' ? [] : paintsOf(step))].filter((paint) => !isHex(paint) && !known.has(paint)).map((paint) => `il colore «${paint}» non c'è`)
    const path = step[0] === 'fill' ? step[2] : step[0] === 'line' ? step[3] : step[0] === 'clip' ? step[1] : null
    if (path !== null && !drawable(path)) wrong.push(`un tracciato non si può disegnare: ${path.slice(0, 40)}`)
    if (step[0] === 'dots' && (step[3].length % 2 || !step[3].length)) wrong.push('a un tondino manca una misura')
    if (step[0] === 'use') {
      const [, part, , , , , own] = step
      if (!Object.hasOwn(parts, part)) return [...wrong, `il disegno «${part}» non c'è in parts`]
      if (within.includes(part)) return [...wrong, `il disegno «${part}» contiene sé stesso`]
      wrong.push(...[...new Set(ownPaints(parts[part]))].filter((paint) => !Object.hasOwn(own, paint) && !known.has(paint)).map((paint) => `al disegno «${part}» manca il colore «${paint}»`))
      wrong.push(...stepsWrong(parts[part], new Set([...known, ...ownPaints(parts[part])]), parts, [...within, part]))
    }
    return [...wrong, ...stepsWrong(inside(step), known, parts, within)]
  })
}
/** Un tracciato di soli comandi che il gioco e Blender conoscono, ognuno con i suoi numeri. */
function drawable(path: string): boolean {
  const pieces = path.match(/[A-Za-z][^A-Za-z]*/g) ?? []
  return path.startsWith('M') && pieces.join('') === path && pieces.every((piece) => {
    const count = piece.slice(1).match(/-?(?:\d+\.?\d*|\.\d+)/g)?.length ?? 0, each = NUMBERS[piece[0]]
    return each !== undefined && !/[^-\d., ]/.test(piece.slice(1)) && (each === 0 ? count === 0 : count > 0 && count % each === 0)
  })
}

/** Ciò che ogni foglio deve avere (AS-32, AS-33): il colore del prodotto e il nome, dentro il foglio. */
function sheetWrong({ size: [wide, high], second, steps }: PackSheet): string[] {
  const wrong: string[] = [], names = steps.filter((step) => step[0] === 'name')
  if (!isHex(second)) wrong.push(`il secondo colore è «${second}»`)
  if (!steps.flatMap(paintsOf).includes('main')) wrong.push('non usa il colore del prodotto')
  if (!names.length) wrong.push('non c’è il nome del prodotto')
  for (const step of steps) {
    if (step[0] !== 'name' && step[0] !== 'text') continue
    const [x, y, w, h] = step[0] === 'name' ? step.slice(2, 6) as number[] : step.slice(3, 7) as number[]
    if (x < 0 || y < 0 || x + w > wide || y + h > high) wrong.push(`${step[0] === 'name' ? 'il nome' : `«${step[1]}»`} esce dal foglio`)
  }
  return wrong
}

/** Sulla sua forma il foglio torna delle sue proporzioni. */
function stretchWrong({ size: [wide, high] }: PackSheet, model: Model, product: Row, shape: Row): string[] {
  const sides = ['larga_cm', 'alta_cm', 'profonda_cm'].map((column) => Number(shape[column])), own = words(product).get('misure')?.split('x').map(Number)
  const grown = own ? [own[0] / sides[0], own[2] / sides[1], own[1] / sides[2]] : [1, 1, 1]
  return [...model.shapes].flatMap(([name, one]) => {
    const real = labelSize(one, model.zones.findIndex((zone) => zone.name === 'label'), grown)
    if (!real) return [`${name}: la forma non ha un posto per il foglio`]
    const [w, h] = [real[0] * 1000 / wide, real[1] * 1000 / high], more = Math.max(w / h, h / w)
    return more > STRETCHED ? [`${name}: sulla confezione il foglio si stira di ${more.toFixed(1)} volte da un lato solo`] : []
  })
}
/** Quanto è grande l'etichetta intera di una forma, in metri: largo e alto di un quadrato di coordinate, in media. */
function labelSize(shape: Shape, zone: number, grown: readonly number[]): [number, number] | null {
  const { index, uv, data } = shape
  let width = 0, height = 0, all = 0
  for (let t = 0; t < index.length && uv; t += 3) {
    const at = [index[t], index[t + 1], index[t + 2]]
    if (data[at[0] * 4] !== zone) continue
    const [a, b, c] = at.map((i) => corner(shape, i).map((x, k) => x * grown[k]) as unknown as Vec3), [p, q] = [minus(b, a), minus(c, a)]
    const [u1, v1, u2, v2] = [uv[at[1] * 2] - uv[at[0] * 2], uv[at[1] * 2 + 1] - uv[at[0] * 2 + 1], uv[at[2] * 2] - uv[at[0] * 2], uv[at[2] * 2 + 1] - uv[at[0] * 2 + 1]]
    const area = u1 * v2 - u2 * v1, much = Math.hypot(...cross(p, q))
    if (Math.abs(area) < 1e-9) continue
    width += Math.hypot(...p.map((x, k) => (x * v2 - q[k] * v1) / area)) * much
    height += Math.hypot(...p.map((x, k) => (q[k] * u1 - x * u2) / area)) * much
    all += much
  }
  return all ? [width / all, height / all] : null
}
