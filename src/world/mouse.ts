// Il mouse sul negozio (SC-164): da ciò che dice il browser ai gesti del gioco. I tasti no: li ascolta la pagina.
// Clic destro e trascinamento destro sono cose diverse: il primo manda il proprietario, il secondo gira la vista (negozio-3d.md, 6.1).

/** Di quanti punti può muoversi il mouse perché sia ancora un clic. */
export const CLICK_SLOP = 4
/** Un clic destro più lungo di così, in millesimi di secondo, non è più un clic. */
export const RIGHT_CLICK_TIME = 300
/** Un pizzico sul trackpad arriva come rotella con Ctrl, dieci volte più debole. */
const PINCH = 10
/** Quanti punti vale una riga, e una pagina, per i browser che contano così la rotella. */
const LINE = 16, SCREEN = 100

/** Un punto dello schermo: `x` e `y` dall'angolo della tela, `clientX` e `clientY` da quello della pagina. `time`: quando, in millesimi sull'orologio della pagina. */
export interface Spot { readonly x: number; readonly y: number; readonly clientX: number; readonly clientY: number; readonly time: number }
export type Button = 'left' | 'right'

export interface Gestures {
  /** Dov'è il puntatore, nei punti della pagina, anche quando sta sul tablet o su una barra. */
  anywhere(clientX: number, clientY: number): void
  /** Il mouse si muove senza tasti premuti; `null`: è uscito dalla tela. */
  hover(at: Spot | null): void
  press(at: Spot, button: Button): void
  /** Il tasto è giù e il mouse si è mosso più di quanto può un clic. `across`: di quanto, di lato, dall'ultima volta. */
  drag(at: Spot, button: Button, across: number): void
  /** Il trascinamento è finito. */
  drop(at: Spot, button: Button): void
  click(at: Spot, shift: boolean): void
  rightClick(at: Spot): void
  /** La rotella, due dita, un pizzico: positivo allontana. */
  wheel(steps: number, at: Spot): void
}

/** Comincia ad ascoltare. Restituisce la funzione che smette. */
export function listenToMouse(canvas: HTMLCanvasElement, gestures: Gestures): () => void {
  let down: { id: number; button: Button; startX: number; startY: number; lastX: number; since: number; dragging: boolean } | null = null
  let last: Spot | null = null

  const spot = (event: { readonly clientX: number; readonly clientY: number; readonly timeStamp: number }): Spot => {
    const area = canvas.getBoundingClientRect()
    return { x: event.clientX - area.left, y: event.clientY - area.top, clientX: event.clientX, clientY: event.clientY, time: event.timeStamp }
  }
  const onAnywhere = (event: PointerEvent): void => gestures.anywhere(event.clientX, event.clientY)

  const onDown = (event: PointerEvent): void => {
    if (down || (event.button !== 0 && event.button !== 2)) return
    // sul Mac Ctrl e clic vale come tasto destro
    const button: Button = event.button === 2 || event.ctrlKey ? 'right' : 'left'
    down = { id: event.pointerId, button, startX: event.clientX, startY: event.clientY, lastX: event.clientX, since: event.timeStamp, dragging: false }
    canvas.setPointerCapture(event.pointerId)
    last = spot(event)
    gestures.press(last, button)
  }
  const onMove = (event: PointerEvent): void => {
    last = spot(event)
    if (!down) { gestures.hover(last); return }
    if (event.pointerId !== down.id) return
    if (!down.dragging && Math.hypot(event.clientX - down.startX, event.clientY - down.startY) < CLICK_SLOP) return
    down.dragging = true
    gestures.drag(last, down.button, event.clientX - down.lastX)
    down.lastX = event.clientX
  }
  const onUp = (event: PointerEvent): void => {
    if (!down || event.pointerId !== down.id) return
    const { button, dragging, since } = down, at = spot(event)
    down = null
    last = at
    if (dragging) gestures.drop(at, button)
    else if (button === 'left') gestures.click(at, event.shiftKey)
    else if (event.timeStamp - since < RIGHT_CLICK_TIME) gestures.rightClick(at)
    gestures.hover(at)
  }
  /** Un gesto interrotto, per esempio da una finestra del sistema: non è un clic. */
  const onCancel = (event: PointerEvent): void => {
    if (!down || event.pointerId !== down.id) return
    const { button, dragging } = down
    down = null
    if (dragging) gestures.drop(spot(event), button)
  }
  const onLeave = (): void => {
    last = null
    if (!down) gestures.hover(null)
  }

  // il pizzico non ingrandisce mai la pagina, e scorrendo di lato non si torna alla pagina di prima (SC-207)
  const onWheel = (event: WheelEvent): void => {
    event.preventDefault()
    const pixels = event.deltaY * (event.deltaMode === 1 ? LINE : event.deltaMode === 2 ? SCREEN : 1)
    if (pixels) gestures.wheel((pixels / 100) * (event.ctrlKey ? PINCH : 1), spot(event))
  }
  // Safari non manda il pizzico come rotella: dice di quanto si sono allontanate le dita
  let spread = 1
  const onPinchStart = (event: Event): void => {
    event.preventDefault()
    spread = 1
  }
  const onPinch = (event: Event): void => {
    event.preventDefault()
    const { scale } = event as Event & { readonly scale?: number }
    if (!scale || !last) return
    gestures.wheel(Math.log(scale / spread) / Math.log(0.95), last)
    spread = scale
  }
  const stop = (event: Event): void => event.preventDefault()

  canvas.style.touchAction = 'none'
  const ears: readonly (readonly [string, (event: never) => void])[] = [
    ['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onCancel], ['pointerleave', onLeave],
    ['wheel', onWheel], ['contextmenu', stop], ['gesturestart', onPinchStart], ['gesturechange', onPinch], ['gestureend', stop],
  ]
  // `passive: false`: senza, il browser non lascia fermare la rotella
  for (const [name, listener] of ears) canvas.addEventListener(name, listener as EventListener, { passive: false })
  // prima di chiunque altro nella pagina: chi preme un pulsante deve trovare il punto già scritto
  const { ownerDocument: page } = canvas, moves = ['pointermove', 'pointerdown'] as const
  for (const name of moves) page.addEventListener(name, onAnywhere, true)
  return () => {
    for (const [name, listener] of ears) canvas.removeEventListener(name, listener as EventListener)
    for (const name of moves) page.removeEventListener(name, onAnywhere, true)
  }
}
