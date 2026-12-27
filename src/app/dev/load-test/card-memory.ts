// Quanta memoria della scheda grafica prende il negozio (docs/tecnica/negozio-3d.md, 9): il browser non lo dice, e lo si conta da ciò che gli si
// chiede. La tela non c'è: quella dipende dalla finestra.

/** Byte per punto dei formati che usiamo, con il loro numero di WebGL. Uno che non c'è vale quattro: è il caso di quasi tutti. */
const POINT: Readonly<Record<number, number>> = {
  0x8229: 1, 0x822b: 2, 0x822d: 2, 0x822e: 4, 0x8051: 3, 0x8c41: 3, 0x881a: 8, 0x8814: 16, 0x81a5: 2, 0x8cad: 8,
}
/** Dove si legge che cosa è attaccato, per ogni posto a cui si attacca un blocco, una texture o un disegno. */
const BOUND: Readonly<Record<number, number>> = {
  0x8892: 0x8894, 0x8893: 0x8895, 0x8a11: 0x8a28, 0x88ec: 0x88ef, 0x88eb: 0x88ed, 0x8f36: 0x8f36, 0x8f37: 0x8f37,
  0x0de1: 0x8069, 0x806f: 0x806a, 0x8c1a: 0x8c1d, 0x8513: 0x8514,
}
const CUBE = 0x8513, RENDERBUFFER_BINDING = 0x8ca7, FIRST_FACE = 0x8515, LAST_FACE = 0x851a

/** Da chiamare prima che nasca il negozio. Dà quanti byte sono occupati adesso. */
export function countCardMemory(): () => number {
  const kept = new Map<object, number>(), card = WebGL2RenderingContext.prototype
  /** Al posto di una funzione della scheda, la stessa con un conto prima. */
  const watch = <Name extends 'bufferData' | 'texStorage2D' | 'texStorage3D' | 'texImage2D' | 'renderbufferStorage' | 'renderbufferStorageMultisample' | 'deleteBuffer' | 'deleteTexture' | 'deleteRenderbuffer'>(name: Name, count: (gl: WebGL2RenderingContext, given: readonly unknown[]) => void): void => {
    const real = card[name] as (...given: unknown[]) => unknown
    Object.assign(card, { [name](this: WebGL2RenderingContext, ...given: unknown[]) { count(this, given); return real.apply(this, given) } })
  }
  const keep = (gl: WebGL2RenderingContext, target: number, bytes: number, add = false): void => {
    const thing = gl.getParameter(BOUND[target] ?? RENDERBUFFER_BINDING) as object | null
    if (thing) kept.set(thing, bytes + (add ? kept.get(thing) ?? 0 : 0))
  }
  const points = (levels: number, format: number, width: number, height: number, deep: number): number => {
    let all = 0
    for (let level = 0; level < levels; level++) all += Math.max(1, width >> level) * Math.max(1, height >> level) * deep
    return all * (POINT[format] ?? 4)
  }
  watch('bufferData', (gl, [target, data, , , length]) => {
    const size = typeof data === 'number' ? data : (data as ArrayBufferView | null)?.byteLength ?? 0
    keep(gl, target as number, length && ArrayBuffer.isView(data) ? (length as number) * (data as Uint8Array).BYTES_PER_ELEMENT : size)
  })
  watch('texStorage2D', (gl, [target, levels, format, width, height]) => { keep(gl, target as number, points(levels as number, format as number, width as number, height as number, target === CUBE ? 6 : 1)) })
  watch('texStorage3D', (gl, [target, levels, format, width, height, deep]) => { keep(gl, target as number, points(levels as number, format as number, width as number, height as number, deep as number)) })
  watch('texImage2D', (gl, given) => {
    const [target, level, format] = given, picture = given.length === 6 ? (given[5] as { width: number; height: number }) : null
    const { width, height } = picture ?? { width: given[3], height: given[4] }
    const face = (target as number) >= FIRST_FACE && (target as number) <= LAST_FACE
    keep(gl, face ? CUBE : target as number, points(1, format as number, width as number, height as number, 1), face || level !== 0)
  })
  watch('renderbufferStorage', (gl, [, format, width, height]) => { keep(gl, -1, points(1, format as number, width as number, height as number, 1)) })
  watch('renderbufferStorageMultisample', (gl, [, samples, format, width, height]) => { keep(gl, -1, points(1, format as number, width as number, height as number, Math.max(1, samples as number))) })
  for (const name of ['deleteBuffer', 'deleteTexture', 'deleteRenderbuffer'] as const) watch(name, (_, [thing]) => { if (thing) kept.delete(thing) })
  return () => { let all = 0; for (const bytes of kept.values()) all += bytes; return all }
}
