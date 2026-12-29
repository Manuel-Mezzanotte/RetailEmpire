// Ciò che le prove guardano in una pagina: che cosa si è scelto con Tab, dove sta una cosa, se una scritta è troppo piccola o non ci sta.
import assert from 'node:assert/strict'
import type { Locator, Page } from 'playwright-core'

/** Che cosa è scelto adesso: il nome del pulsante o della casella, o «niente». */
export const chosen = (page: Page): Promise<string> => page.evaluate(() => {
  const now = document.activeElement
  if (!now || now === document.body) return 'niente'
  return now.getAttribute('aria-label') ?? (now instanceof HTMLInputElement ? now.labels?.[0]?.textContent : now.textContent) ?? now.tagName
})

/** Va avanti con Tab finché arriva lì. `most`: dopo quanti passi rinuncia; un catalogo intero ne vuole tanti. */
export async function tabTo(page: Page, name: string, most = 40): Promise<void> {
  for (let presses = 0; presses < most; presses++) {
    await page.keyboard.press('Tab')
    if (await chosen(page) === name) return
  }
  assert.fail(`con Tab non si arriva a «${name}»`)
}

/** Aspetta che i caratteri siano arrivati: con un altro carattere un pulsante è largo diverso, e quando arriva quello giusto si sposta. */
export const lettered = (page: Page): Promise<unknown> => page.evaluate(() => document.fonts.ready.then(() => null))

/** Dove sta una cosa nella finestra. */
export const where = async (thing: Locator) => await thing.boundingBox() ?? assert.fail(`non si vede: ${thing}`)
/**
 * Dove si ferma una cosa che compare muovendosi, come il tablet. Si aspetta la fine del movimento vero, suo o di ciò che la contiene, e non un
 * tempo: con il computer occupato una cosa può restare ferma un attimo prima ancora di cominciare a muoversi.
 */
export async function whereStill(thing: Locator): Promise<Awaited<ReturnType<typeof where>>> {
  await thing.evaluate(async (node) => {
    for (;;) {
      const moving: Animation[] = []
      for (let at: Element | null = node; at; at = at.parentElement) moving.push(...at.getAnimations())
      if (moving.length === 0) return
      await Promise.allSettled(moving.map((motion) => motion.finished))
    }
  })
  return where(thing)
}

/** Aspetta che si fermi tutto ciò che si muove o cambia colore: un pulsante appena scelto ha per un attimo un colore che non è né l'uno né l'altro. */
export const settled = (page: Page): Promise<unknown> => page.evaluate(async () => {
  await Promise.allSettled(document.getAnimations().filter((motion) => motion.effect?.getComputedTiming().endTime !== Infinity).map((motion) => motion.finished))
})

/** Aspetta che la pagina si sia ridisegnata: ciò che le è appena successo si vede già. */
export const redrawn = (page: Page): Promise<unknown> => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))

/** Cambia la finestra, e aspetta che la pagina se ne sia accorta. */
export async function resize(page: Page, size: { readonly width: number; readonly height: number }): Promise<void> {
  await page.setViewportSize(size)
  await redrawn(page)
}

/** SC-171: le scritte più basse di 14 che si vedono adesso, e i pulsanti più bassi o più stretti di 32. */
export const tooSmall = (page: Page): Promise<string[]> => page.evaluate(() => [...document.body.querySelectorAll('*')].flatMap((node) => {
  // il segnaposto di Next in sviluppo sta in una sua ombra, e qui non si conta
  // un pulsante può essere cliccabile su tutto il suo riquadro: allora conta quello
  const whole = node.tagName === 'BUTTON' && getComputedStyle(node, '::after').position === 'absolute' ? (node as HTMLElement).offsetParent : null
  const box = (whole ?? node).getBoundingClientRect(), style = getComputedStyle(node)
  if (!box.width || !box.height || style.visibility === 'hidden') return []
  const said = `${node.tagName} «${(node.textContent ?? '').slice(0, 30)}»`
  return [
    ...([...node.childNodes].some((inside) => inside.nodeType === 3 && inside.nodeValue?.trim()) && parseFloat(style.fontSize) < 14 ? [`${said}: scritta alta ${style.fontSize}`] : []),
    ...(node.tagName === 'BUTTON' && (box.height < 32 || box.width < 32) ? [`${said}: pulsante ${box.width} × ${box.height}`] : []),
  ]
}))

/**
 * SC-183: ciò che si taglia o esce dal suo riquadro quando ogni frase cresce di un terzo, come passando da una lingua all'altra. Cresce con
 * parole sue, e poi torna com'era. `which`: dove guardare; `around`: il riquadro da cui niente deve uscire. Ciò che scorre può andare più
 * giù di quel che si vede (SC-172), mai di lato.
 */
export const cutWhenLonger = (page: Page, which = 'button, label, p, h1, h2, h3, dt, dd, li', around = 'section, [role=dialog], [role=alertdialog] > div'): Promise<string[]> => page.evaluate(([which, around]) => {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), kept: [Text, string][] = []
  while (walk.nextNode()) {
    const text = walk.currentNode as Text, now = text.nodeValue ?? ''
    if (!now.trim() || text.parentElement?.closest('script, style')) continue
    kept.push([text, now])
    text.nodeValue = `${now} ${now.slice(0, Math.ceil(now.length / 3))}`
  }
  const wrong = [...document.body.querySelectorAll(which)].flatMap((node) => {
    let scroller = node.parentElement
    while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
    const box = node.getBoundingClientRect(), out = node.closest(around)?.getBoundingClientRect()
    // un elenco aperto ha intorno due segnaposti vuoti, per la tastiera: dentro non c'è niente che si possa tagliare
    if (!box.width || !node.hasChildNodes() || getComputedStyle(node).visibility === 'hidden') return []
    const inside = !out || (box.left >= out.left - 0.5 && box.right <= out.right + 0.5 && (!!scroller || box.bottom <= out.bottom + 0.5))
    // una figurina senza parole, come un lavoro in lista, può avere un segno che le sporge dall'angolo: non è una frase che si taglia
    const fits = !node.textContent?.trim() || (node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1)
    return fits && inside ? [] : [`${node.tagName} «${(node.textContent ?? '').slice(0, 40)}»`]
  })
  for (const [text, before] of kept) text.nodeValue = before
  return wrong
}, [which, around] as const)

/** Quanto si legge una scritta sul suo fondo, da 1 a 21: il conto dei siti accessibili (WCAG 2.2, 1.4.3). */
export function contrast(one: readonly number[], other: readonly number[]): number {
  const light = (rgb: readonly number[]): number => {
    const [red, green, blue] = rgb.map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  const [low, high] = [light(one), light(other)].sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}

/**
 * Le scritte che si leggono male: meno di 4,5 a 1 sul loro fondo. Il fondo si dipinge davvero, uno strato sopra l'altro. Dietro al vetro delle
 * barre c'è il negozio, che può essere di ogni colore: si prova con il bianco e con il nero.
 */
export async function hardToRead(page: Page): Promise<string[]> {
  const written = await page.evaluate(() => {
    const paint = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
    if (!paint) throw new Error('qui non si può dipingere')
    return [...document.querySelectorAll('.on-bar, .on-bar *, section *, [role=dialog] *, [role=alertdialog] *')].flatMap((node) => {
      const box = node.getBoundingClientRect(), style = getComputedStyle(node), text = [...node.childNodes].filter((inside) => inside.nodeType === 3).map((inside) => inside.nodeValue).join('').trim()
      if (!text || !box.width || !box.height || style.visibility === 'hidden' || node.closest('[inert]')) return []
      const layers: string[] = []
      for (let at: Element | null = node; at; at = at.matches('.on-bar') ? null : at.parentElement) layers.unshift(getComputedStyle(at).backgroundColor)
      return ['#fff', '#000'].map((behind) => {
        for (const layer of [behind, ...layers]) {
          paint.fillStyle = layer
          paint.fillRect(0, 0, 1, 1)
        }
        const under = [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3)
        paint.fillStyle = style.color
        paint.fillRect(0, 0, 1, 1)
        return { text: text.slice(0, 40), under, color: [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3) }
      })
    })
  })
  assert.ok(written.length > 0, 'non si legge niente')
  return written.flatMap(({ text, under, color }) => contrast(color, under) < 4.5 ? [`«${text}»: rgb(${color}) su rgb(${under})`] : [])
}
