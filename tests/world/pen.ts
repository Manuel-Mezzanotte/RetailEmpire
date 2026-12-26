// Una penna finta al posto del canvas: tiene nota di ogni segno, del suo colore e di dove cade.
import assert from 'node:assert/strict'

Object.assign(globalThis, { Path2D: class { constructor(readonly path: string) {} } })

type Place = readonly [a: number, b: number, c: number, d: number, e: number, f: number]
export interface Mark { readonly do: 'fill' | 'stroke' | 'dots' | 'rect' | 'text'; readonly paint: string; readonly what: string; readonly at: Place; readonly inside: readonly string[]; readonly font: string }

/** Una penna che scrive lettere tutte larghe uguali: `letter` è quanto, su un carattere alto 100; le maiuscole sono alte 69. */
export function pen(letter = 72) {
  const marks: Mark[] = [], kept: (typeof now)[] = []
  let now = { at: [1, 0, 0, 1, 0, 0] as Place, inside: [] as readonly string[], fillStyle: '', strokeStyle: '', lineWidth: 1, font: '' }, path = ''
  const times = ([a, b, c, d, e, f]: Place, [g, h, i, j, k, l]: Place): Place => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f]
  const add = (what: Mark['do'], paint: string, text: string): void => { marks.push({ do: what, paint, what: text, at: now.at, inside: now.inside, font: now.font }) }
  const own = {
    save: () => { kept.push(now) },
    restore: () => { now = kept.pop() ?? assert.fail('più restore che save') },
    setTransform: (...place: Place) => { now = { ...now, at: place } },
    translate: (x: number, y: number) => { now = { ...now, at: times(now.at, [1, 0, 0, 1, x, y]) } },
    scale: (x: number, y: number) => { now = { ...now, at: times(now.at, [x, 0, 0, y, 0, 0]) } },
    rotate: (turn: number) => { now = { ...now, at: times(now.at, [Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn), 0, 0]) } },
    clip: ({ path }: { path: string }) => { now = { ...now, inside: [...now.inside, path] } },
    beginPath: () => { path = '' }, moveTo: () => {}, lineTo: () => {}, arc: (x: number, y: number, radius: number) => { path += `${path && ' '}${x},${y},${radius}` },
    fill: (one?: { path: string }) => { add(one ? 'fill' : 'dots', now.fillStyle, one?.path ?? path) },
    stroke: ({ path }: { path: string }) => { add('stroke', now.strokeStyle, `${now.lineWidth} ${path}`) },
    clearRect: () => {}, fillRect: (...area: number[]) => { add('rect', now.fillStyle, area.join(' ')) },
    measureText: (text: string) => ({ width: text.length * letter, actualBoundingBoxLeft: -4, actualBoundingBoxRight: text.length * letter - 6, actualBoundingBoxAscent: 69 }),
    fillText: (text: string) => { add('text', now.fillStyle, text) },
  }
  const fake = new Proxy(own, {
    get: (target, name) => (name in target ? Reflect.get(target, name) as unknown : now[name as 'font']),
    set: (_, name, value) => { now = { ...now, [name]: value as never }; return true },
  }) as unknown as CanvasRenderingContext2D
  return { fake, marks, left: () => ({ at: now.at, kept: kept.length }) }
}
