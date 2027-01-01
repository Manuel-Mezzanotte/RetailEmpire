// Ciò che le prove guardano in una pagina: che cosa si è scelto con Tab, dove sta una cosa, se una scritta è troppo piccola o non ci sta.
import assert from 'node:assert/strict'
import type { Locator, Page } from 'playwright-core'

/** Che cosa è scelto adesso: il nome del pulsante o della casella, o «niente». */
export const chosen = (page: Page): Promise<string> => page.evaluate(() => {
  const now = document.activeElement
  if (!now || now === document.body) return 'niente'
  return now.getAttribute('aria-label') ?? (now instanceof HTMLInputElement ? now.labels?.[0]?.textContent : now.textContent) ?? now.tagName
})

/**
 * Va avanti con Tab finché arriva lì. In una pagina lunga si parte da vicino: un clic su un titolo, e Tab riprende da quel punto.
 * `most`: dopo quanti passi rinuncia; un catalogo intero ne vuole tanti.
 */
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

/** SC-171: le scritte più basse di 16 che si vedono adesso, anche nelle caselle, e i pulsanti più bassi o più stretti di 32. */
export const tooSmall = (page: Page): Promise<string[]> => page.evaluate(() => [...document.body.querySelectorAll('*')].flatMap((node) => {
  // il segnaposto di Next in sviluppo sta in una sua ombra, e qui non si conta
  // un pulsante può essere cliccabile su tutto il suo riquadro: allora conta quello
  const whole = node.tagName === 'BUTTON' && getComputedStyle(node, '::after').position === 'absolute' ? (node as HTMLElement).offsetParent : null
  const box = (whole ?? node).getBoundingClientRect(), style = getComputedStyle(node)
  if (!box.width || !box.height || style.visibility === 'hidden') return []
  const said = `${node.tagName} «${(node.textContent || node.getAttribute('aria-label') || '').slice(0, 30)}»`
  // di un pulsante si preme anche lo spessore: è `::before`, che lo copre
  const height = Math.max(box.height, node.tagName === 'BUTTON' && parseFloat(getComputedStyle(node, '::before').height) || 0)
  return [
    ...((node.matches('input:not([type=checkbox], [type=radio], [type=range]), textarea') || [...node.childNodes].some((inside) => inside.nodeType === 3 && inside.nodeValue?.trim())) && parseFloat(style.fontSize) < 16 ? [`${said}: scritta alta ${style.fontSize}`] : []),
    ...(node.tagName === 'BUTTON' && (height < 32 || box.width < 32) ? [`${said}: pulsante ${box.width} × ${height}`] : []),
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
    // un numero non cresce passando da una lingua all'altra (che ci stiano i più lunghi lo dice SC-194), e nemmeno «Lun», che ha sempre tre lettere, o
    // «Oggi», che le sta accanto sotto le barre dei giorni
    const letters = now.replace(/\P{L}/gu, '')
    if (letters.length < 4 || /^(Oggi|Today)$/.test(now) || text.parentElement?.closest('script, style')) continue
    kept.push([text, now])
    text.nodeValue = `${now} ${letters.slice(0, Math.round(letters.length / 3))}`
  }
  const wrong = [...document.body.querySelectorAll(which)].flatMap((node) => {
    let scroller = node.parentElement
    while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
    const box = node.getBoundingClientRect(), out = node.closest(around)?.getBoundingClientRect()
    // un elenco aperto ha intorno due segnaposti vuoti, per la tastiera: dentro non c'è niente che si possa tagliare
    // nel disegno delle ore, solo per gli occhi, le maniglie sporgono dai blocchi: «Aperto» si scrive solo se c'è posto
    if (node.closest('[aria-hidden] .touch-none, [aria-hidden]:has(.touch-none)')) return []
    // la tenda a strisce, il segno di un avviso, la riga che dice che ora è: sporgono apposta, e non sono scritte
    if (node.tagName !== 'BUTTON' && !/\p{L}{2}/u.test(node.textContent ?? '')) return []
    // ciò che è solo per chi legge ad alta voce è largo un punto, e non si vede
    if (box.width <= 1 || !node.hasChildNodes() || getComputedStyle(node).visibility === 'hidden') return []
    // un tasto scelto sta più in basso di 3 o 4 punti: non esce, è premuto
    const inside = !out || (box.left >= out.left - 0.5 && box.right <= out.right + 0.5 && (!!scroller || box.bottom <= out.bottom + 4.5))
    // una figurina senza parole, come un lavoro in lista, può avere un segno che le sporge dall'angolo: non è una frase che si taglia
    // lo spessore di un pulsante, al massimo 7, sporge apposta
    const edge = node.matches('button, :has(button)') ? 7 : 0
    const fits = !node.textContent?.trim() || (node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1 + edge)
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

/** In «Costruisci» il prezzo che non ti puoi permettere è spento, e quindi chiaro: l'unica eccezione che non si riconosce dal pulsante (AS-21). */
const TOO_DEAR = '130,149,173 su 255,255,255'

/**
 * Le scritte che si leggono male: meno di 4,5 a 1 sul loro fondo (AS-21). Il fondo si dipinge davvero, uno strato sopra l'altro, e di una
 * sfumatura si prova ogni colore. Dietro a ciò che sta sul negozio può esserci di tutto: si prova con il bianco e con il nero. Fa eccezione il
 * bianco sul blu, da 20 in su, e un segno senza lettere come «!»: ne basta 3 (STILE-E.md; WCAG 1.4.11). Ciò che è spento non conta: è al
 * 45% apposta.
 */
export async function hardToRead(page: Page): Promise<string[]> {
  const written = await page.evaluate(() => {
    const paint = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
    if (!paint) throw new Error('qui non si può dipingere')
    return [...document.querySelectorAll(':is(.on-bar, .tile, .press, .tray, .badge, .chosen, section, [role=dialog], [role=alertdialog]), :is(.on-bar, .tile, .press, .tray, section, [role=dialog], [role=alertdialog]) *')].flatMap((node) => {
      const box = node.getBoundingClientRect(), style = getComputedStyle(node), text = [...node.childNodes].filter((inside) => inside.nodeType === 3).map((inside) => inside.nodeValue).join('').trim()
      if (!text || !box.width || !box.height || style.visibility === 'hidden' || node.closest('[inert], [aria-disabled=true], [data-disabled], :disabled')) return []
      // l'ora di un salto sta su un cielo disegnato, che non è una tinta: quella si guarda
      if (node.parentElement?.querySelector(':scope > [aria-hidden].absolute.inset-0')) return []
      // dal fondo in su, i colori che ogni strato può avere: il suo, e quelli della sua sfumatura
      const layers: string[][] = []
      for (let at: Element | null = node; at && !at.querySelector('canvas'); at = at.parentElement) {
        const { backgroundColor, backgroundImage } = getComputedStyle(at)
        layers.unshift([backgroundColor], backgroundImage.match(/(?:rgba?|color|(?:ok)?l(?:ab|ch))\([^()]*\)/g) ?? [])
      }
      let unders = ['rgb(255 255 255)', 'rgb(0 0 0)']
      for (const shades of layers) {
        if (shades.length > 0) unders = shades.flatMap((shade) => unders.map((under) => {
          for (const layer of [under, shade]) {
            paint.fillStyle = layer
            paint.fillRect(0, 0, 1, 1)
          }
          return `rgb(${[...paint.getImageData(0, 0, 1, 1).data].slice(0, 3).join(' ')})`
        }))
      }
      return [...new Set(unders)].map((under) => {
        for (const layer of [under, style.color]) {
          paint.fillStyle = layer
          paint.fillRect(0, 0, 1, 1)
        }
        return { text: text.slice(0, 40), size: parseFloat(style.fontSize), under: (under.match(/\d+/g) ?? []).map(Number), color: [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3) }
      })
    })
  })
  assert.ok(written.length > 0, 'non si legge niente')
  return [...new Set(written.flatMap(({ text, size, under, color }) => {
    const onBlue = size >= 20 && color.every((part) => part === 255) && under[2] > under[0] + 100, isSign = !/[\p{L}\d]/u.test(text), enough = onBlue || isSign ? 3 : 4.5
    return contrast(color, under) < enough && `${color} su ${under}` !== TOO_DEAR ? [`«${text}»: rgb(${color}) su rgb(${under})`] : []
  }))]
}
