// Incrociarsi senza attraversarsi (docs/tecnica/negozio-3d.md, 7.7): due che si passano accanto si scostano un po', ognuno dalla sua parte.
// Strada, tempi e caselle restano quelli delle regole. Calcolo puro.

/** Più vicini di così, in metri, lungo la strada che fa uno rispetto all'altro, ci si comincia a scostare; a `FULL` lo si è fatto del tutto. */
const STARTS = 1.15, FULL = 0.45
/** Chi si viene incontro di corsa comincia prima: almeno tanti secondi, ma mai da più lontano di così, in metri. */
const EARLY = 0.6, FARTHEST = STARTS * 2
/** Chi sta fermo, superato di tanti metri, non conta più: nelle curve spingerebbe addosso al prossimo. */
const PAST = 0.8
/** Mezza testa, che è la parte più larga; quanta aria resta fra le due. */
export const HALF = 0.27
const AIR = 0.06
/** Quanto ci si scosta al massimo; e verso un arredo o un muro, che comincia mezzo metro più in là. */
export const MOST = 0.35, BESIDE = 0.2
/** Chi cammina e in tre non ci sta, perché uno è in mezzo agli altri due, va più in là: fin qui, e solo dove la casella accanto è libera. */
const FARTHER = 0.85
/** Chi aspetta lo si può sfiorare: quanto gli si resta lontano, in metri, quando non c'è posto per di più. */
const BRUSH = 0.38
/** Quanto prima si guarda se lì c'è ancora posto, in secondi: basta per tornare indietro in tempo. */
export const SOON = 0.3
/** Chi si muove meno di così rispetto all'altro ci cammina insieme; e chi si muove ancora meno, aspetta come lui. */
const TOGETHER = 0.5, SLOWEST = 0.2
/** Chi raggiunge un altro sulla stessa strada comincia a scostarsi tanti secondi prima. */
const LOOKS_AHEAD = 0.35
/** Uno scarto più piccolo di così, in metri, non gira: cambia e basta. */
const ROUND = 0.1
/** Chi si vede, fra un attimo, più vicino di `CLEAR` si allontana come se mancasse tante volte di più, e in tutto fin qui. */
const SHORTLY = 0.05, PUSHES = 6, SUDDEN = 0.5, CLEAR = 0.59
/**
 * Chi fa la stessa strada, girato quasi come l'altro (il coseno dell'angolo fra i due): se è più vicino di `PAIR`, i due si affiancano; e uno
 * sta almeno `BEHIND` metri dietro l'altro, così non marciano in riga. Se di lato non c'è posto, fa tutto il passo indietro.
 */
const ALIKE = 0.5, TURNED = -0.2, PAIR = 0.56, BEHIND = 0.15, STEP_BACK = 0.5, ROUNDS = 4
/** Di fronte per davvero: l'altro non è più a destra o a sinistra di così. */
const FACING = 0.05
/** Due che camminano insieme, più vicini di così, chi viene incontro li passa dalla stessa parte: in mezzo non c'è posto. */
const COMPANY = 1.3
/** In quanto tempo ci si scosta: si guarda dove si sarà fra altrettanto. E mai più svelti di così, in metri al secondo. */
const TAKES = 0.1
export const FASTEST = 1.8
/** E chi spinge un carrello che sta toccando uno stipite, in tutto: un po' più svelto, perché il carrello non ci entri. */
const PUSHED = 2.5
/** Di quanto gira il petto verso l'altro, e la testa quando accompagna; e fin dove si volta a guardare chi è fermo: radianti. */
export const CHEST = (40 * Math.PI) / 180, ALONG = (12 * Math.PI) / 180, LOOKS = (60 * Math.PI) / 180
/** Chi passa più in là di così, di lato, non fa girare il petto; a `CLOSE` ci si gira del tutto. Chi è fermo guarda già chi arriva a `NOTICED`, e del tutto a `SEEN`. */
const CLOSE = 0.35, BY = 0.6, NOTICED = 2.2, SEEN = 1.2
/** Più piano di così si è fermi. */
const STANDS = 0.3
/** Quanto ci mette un corpo a girarsi: due terzi in questi secondi. */
const TURNS = 0.12

export interface Passer {
  /** Dove lo porta la sua strada, e a che velocità, in metri al secondo. */
  x: number; z: number; speedX: number; speedZ: number
  /** Prende, paga, o ha comunque le mani su qualcosa: non si sposta e non si gira, e fa tutto l'altro. */
  busy: boolean
  /**
   * Quanto si scosta, da 0 a 1. Chi è in fila, o fermo al suo posto davanti a un ripiano (decisione 77), lo tiene anche se qualcuno gli passa
   * attraverso: lo guarda passare, e basta. Chi ci sta arrivando si scosta sempre meno.
   */
  gives: number
  /** Mezza larghezza, di chi cammina o del carrello che ha; quanto il carrello arriva lontano da lui, in metri, e da che parte. */
  half: number; ahead: number; points: number
  /** Da che parte guarda il corpo, e se ha le braccia piene: allora il petto resta dritto, altrimenti un collo finirebbe addosso all'altro. */
  yaw: number; laden: boolean
  /** Dove si disegna, rispetto al mezzo della sua casella, chi è fermo a un ripiano con altri (AS-145). */
  placeX: number; placeZ: number
  /** Quanto svelto ci va al massimo, in metri al secondo. */
  pace: number
  /** Quanto di quel posto si vede già, o ancora: ci va e ne torna piano, e chi gli passa accanto deve guardare dove lo si vede. */
  stoodX: number; stoodZ: number
  /** Di quanto si deve scostare da lì: lo scrive `makeRoom`. E di quanto è fuori dalla sua strada, in tutto. */
  toX: number; toZ: number
  /** Lì accanto c'è un arredo o un muro. */
  narrow: boolean
  /** Di quanto si scosta di lato: il resto, fino a `toX` e `toZ`, è passo avanti o indietro. */
  sideX: number; sideZ: number
  asideX: number; asideZ: number
  /** Di quanto lo era il fotogramma prima. */
  wasX: number; wasZ: number
  /** Di quanto deve girare il petto, e la testa rispetto a dove guarda il corpo; e di quanto lo sono già: radianti, verso la sinistra di chi guarda. */
  toChest: number; toHead: number
  chest: number; head: number
  /** Con chi sta facendo la stessa strada, così vicino da toccarlo: 1 se lo tiene alla sua destra, -1 alla sua sinistra. Non cambia finché vanno insieme. */
  readonly mates: Map<Passer, 1 | -1>
  /** Chi sta incrociando, e da che parte: 1 se ognuno dei due tiene la sua destra, -1 la sua sinistra. Non cambia finché non si sono passati. */
  readonly meets: Map<Passer, 1 | -1>
}

/** Uno che non si è ancora scostato da nessuno, in quel punto. */
export const passerAt = (x: number, z: number): Passer => ({
  x, z, speedX: 0, speedZ: 0, busy: false, gives: 1, half: HALF, ahead: 0, points: 0, narrow: false, yaw: 0, laden: false, toX: 0, toZ: 0, asideX: 0, asideZ: 0, wasX: 0, wasZ: 0, toChest: 0, toHead: 0, chest: 0, head: 0,
  placeX: 0, placeZ: 0, pace: FASTEST, stoodX: 0, stoodZ: 0, sideX: 0, sideZ: 0, mates: new Map(), meets: new Map(),
})

/**
 * Dove può stare chi si ferma a un ripiano, dai posti migliori: quanto a destra, e quanto dietro, visto da lui. Per le regole sono tutti in
 * mezzo alla stessa casella (CL-60). I primi sei non si toccano; dal settimo si sta spalla a spalla.
 */
type Places = readonly (readonly [right: number, behind: number])[]
const PLACES: readonly Places[] = [[[0, 0]], [[-0.5, 0.12], [0.5, 0.12]], [[0, 0.56]], [[-0.5, 0.68], [0.5, 0.68]]]
const CROWDED: Places = [[-0.25, 0.34], [0.25, 0.34], [-0.25, 0.86], [0.25, 0.86], [0, 1]]
/** Due così lontani, in metri, sono due persone e non una: le teste si sfiorano. */
const APART = 0.5

/**
 * Di quanto sta fuori dal mezzo chi si ferma in `x`, `z` girato verso `yaw`: nel primo posto lontano abbastanza da chi c'è già, dalla parte da cui
 * arriva (`from`), così non passa attraverso nessuno; se sono tutti presi, in quello più lontano da tutti. `fits`: lì non c'è un arredo né un muro.
 */
export function placeAmong(others: readonly At[], [x, z]: At, yaw: number, from: At, fits: (x: number, z: number) => boolean): At {
  const spot = ([right, behind]: Places[number]): At => [x - Math.cos(yaw) * right - Math.sin(yaw) * behind, z + Math.sin(yaw) * right - Math.cos(yaw) * behind]
  const air = (at: At): number => Math.min(...others.map((other) => between(other, at))), out = ([atX, atZ]: At): At => [atX - x, atZ - z]
  for (const places of PLACES) {
    const free = places.map(spot).filter((at) => air(at) >= APART && (places === PLACES[0] || fits(...at)))
    if (free.length) return out(free.reduce((best, at) => (between(at, from) < between(best, from) ? at : best)))
  }
  return out([...PLACES.flat(), ...CROWDED].map(spot).filter((at, i) => i === 0 || fits(...at)).reduce((best, at) => (air(at) > air(best) ? at : best)))
}
/** Un punto a terra. */
export type At = readonly [x: number, z: number]
const between = ([x1, z1]: At, [x2, z2]: At): number => Math.hypot(x1 - x2, z1 - z2)

/** Un angolo riportato fra mezzo giro da una parte e mezzo dall'altra. */
const half = (angle: number): number => angle - Math.PI * 2 * Math.round(angle / (Math.PI * 2))
const within = (angle: number, most: number): number => Math.max(-most, Math.min(most, angle))
const smooth = (part: number): number => { const t = Math.min(1, Math.max(0, part)); return t * t * (3 - 2 * t) }

/** Due che si devono scostare: da che parte va il primo, quanto è già lontano l'altro dalla parte opposta se ognuno resta sulla sua strada, e quanto lo deve essere. */
interface Meeting { readonly one: Passer; readonly other: Passer; readonly x: number; readonly z: number; readonly road: number; readonly wants: number; readonly mine: number; readonly his: number }
type Room = (one: Passer, x: number, z: number) => number

/** Due che si incrociano, e fra quanti secondi: meno di zero se si sono già passati. */
interface Crossing { readonly one: Passer; readonly other: Passer; readonly soon: number }
const sooner = (a: Crossing, b: Crossing): number => a.soon - b.soon

/** Dice a ognuno di quanto scostarsi. `room`: quanto posto ha da quella parte. */
export function makeRoom(all: readonly Passer[], room: Room): void {
  const together: [Passer, Passer][] = [], paired: Meeting[] = [], between: Meeting[] = [], held: Meeting[] = [], beside: Meeting[] = [], close: (readonly [Passer, Passer])[] = []
  // chi si incrocia: due che camminano, e chi passa accanto a uno fermo
  const crossing: Crossing[] = [], passing: Crossing[] = [], company = new Map<Passer, Passer[]>()
  for (const one of all) one.toX = one.toZ = one.toChest = one.toHead = 0
  for (const pair of pairsOf(all)) {
    const one = all[Math.floor(pair / all.length)], other = all[pair % all.length], x = other.x - one.x, z = other.z - one.z
    if (Math.abs(x) < STARTS + one.ahead + other.ahead && Math.abs(z) < STARTS + one.ahead + other.ahead) close.push([one, other])
    if (!alike(one, other)) {
      const speedX = one.speedX - other.speedX, speedZ = one.speedZ - other.speedZ, speed = Math.hypot(speedX, speedZ)
      if (speed < SLOWEST) continue
      const along = (x * speedX + z * speedZ) / speed, reach = one.ahead + other.ahead, both = goes(one) && goes(other)
      // troppo lontani, o passati da un pezzo: `across` direbbe di no
      if (along - speed * TAKES < (both ? FARTHEST : STARTS) + reach && along > -STARTS - reach) (both ? crossing : passing).push({ one, other, soon: along / speed })
      continue
    }
    together.push([one, other])
    if (Math.hypot(x, z) < COMPANY) {
      const mine = company.get(one), his = company.get(other)
      if (mine) mine.push(other); else company.set(one, [other])
      if (his) his.push(one); else company.set(other, [one])
    }
    const met = sideBySide(one, other, room)
    if (met) (met.mine && met.his ? paired : held).push(met)
  }
  // prima chi si incrocia prima: chi gli cammina accanto passerà dalla stessa parte
  crossing.sort(sooner)
  const leans = new Map<Passer, At>(), sort = (met: Meeting): void => { (met.road >= met.wants ? beside : met.mine && met.his ? between : held).push(met) }
  for (const { one, other } of crossing) {
    const met = across(one, other, room, company, leans)
    if (!met) continue
    sort(met)
    if (missing(met) <= 0) continue
    if (!leans.has(one)) leans.set(one, [met.x, met.z])
    if (!leans.has(other)) leans.set(other, [-met.x, -met.z])
  }
  // poi chi sta fermo: gli si passa dal lato in cui ci si deve già scostare per chi viene incontro
  for (const { one, other } of passing.sort(sooner)) {
    const met = across(one, other, room, company, leans)
    if (met) sort(met)
  }
  // fra più persone ferme l'ultima parola è di quella che si incontra prima
  held.reverse()
  beside.reverse()
  for (const one of all) {
    if (one.mates.size) for (const other of one.mates.keys()) if (!alike(one, other) || Math.hypot(other.x - one.x, other.z - one.z) > STARTS + one.ahead + other.ahead) one.mates.delete(other)
    if (one.meets.size) for (const other of one.meets.keys()) if (alike(one, other) || Math.hypot(other.x - one.x, other.z - one.z) > FARTHEST + one.ahead + other.ahead) one.meets.delete(other)
  }
  // chi si scosta da uno può finire addosso a un altro: per questo si ripassa. Chi non può spostarsi viene per ultimo, e conta di più
  for (let again = 0; again < ROUNDS; again++) {
    for (const meeting of paired) part(meeting)
    for (const meeting of between) part(meeting)
    for (const meeting of held) part(meeting)
    for (const one of all) if (one.toX || one.toZ) hold(one, MOST, room)
  }
  spread([...paired, ...between].filter(({ one, other }) => goes(one) && goes(other)), [...held, ...beside], room)
  for (const one of all) { one.sideX = one.toX; one.sideZ = one.toZ }
  for (let again = 0; again < ROUNDS; again++) for (const [one, other] of together) lineUp(one, other, room)
  for (const [one, other] of close) apart(one, other, room)
  for (const one of all) one.narrow = [one.asideX, one.toX].some((x) => x !== 0 && room(one, Math.sign(x), 0) < MOST) || [one.asideZ, one.toZ].some((z) => z !== 0 && room(one, 0, Math.sign(z)) < MOST)
}
/** In tre uno di fianco all'altro serve più posto: se lo prende chi ha la casella accanto libera. Si riguarda anche chi sta accanto a loro. */
function spread(meetings: readonly Meeting[], held: readonly Meeting[], room: Room): void {
  const tight = new Set(meetings.filter((meeting) => missing(meeting) > ROUND / 2).flatMap(({ one, other }) => [one, other]))
  if (!tight.size) return
  const more = (place: number): number => (place < MOST ? place : FARTHER), among = ({ one, other }: Meeting): boolean => tight.has(one) || tight.has(other)
  const theirs = meetings.filter(among).map((meeting) => ({ ...meeting, mine: more(meeting.mine), his: more(meeting.his) })), still = held.filter(among), them = new Set(theirs.flatMap(({ one, other }) => [one, other]))
  for (let again = 0; again < ROUNDS * 2; again++) {
    for (const meeting of theirs) part(meeting)
    for (const meeting of still) part(meeting)
    for (const one of them) hold(one, FARTHER, room)
    if (!theirs.some((meeting) => missing(meeting) > FACING / 5)) break
  }
}
/** Chi è abbastanza vicino da contare, in coppie: il numero del primo per quanti sono, più quello del secondo. Da ovest a est, così con 400 persone non si guardano tutte con tutte; e sempre nello stesso ordine. */
function pairsOf(all: readonly Passer[]): number[] {
  const line = Array.from(all.keys()).sort((a, b) => all[a].x - all[b].x), longest = all.reduce((most, { ahead }) => Math.max(most, ahead), 0), found: number[] = []
  for (let k = 0; k < line.length; k++) for (let n = k + 1; n < line.length; n++) {
    const i = line[k], j = line[n], one = all[i], other = all[j], far = other.x - one.x
    if (far > STARTS * 2 + one.ahead + longest) break
    const reach = STARTS * 2 + one.ahead + other.ahead
    if (far <= reach && Math.abs(other.z - one.z) <= reach) found.push(Math.min(i, j) * all.length + Math.max(i, j))
  }
  return found.sort((a, b) => a - b)
}
/** Due che si vedono già troppo vicini, perché la strada ha girato all'improvviso, si allontanano dritto. */
function apart(one: Passer, other: Passer, room: Room): void {
  if (!walking(one) && !walking(other)) return
  const [x, z] = nearest(one, other), soonX = x + (other.speedX - one.speedX) * SHORTLY, soonZ = z + (other.speedZ - one.speedZ) * SHORTLY, both = goes(one) && goes(other)
  let [farX, farZ] = shifted(one, other)
  farX += soonX
  farZ += soonZ
  if (!both) {
    const [atX, atZ] = settling(one, other)
    if (Math.hypot(soonX + atX, soonZ + atZ) < Math.hypot(farX, farZ)) { farX = soonX + atX; farZ = soonZ + atZ }
  }
  const far = Math.hypot(farX, farZ)
  // chi non si sposta, perché aspetta o ha le mani su qualcosa, lo si sfiora: mezzo metro di scarto porterebbe via dalla strada
  const least = one.gives && other.gives && !one.busy && !other.busy ? CLEAR : MOST, need = (least - far) * PUSHES
  if (need <= 0 || far < 1e-3) return
  const mine = free(one, -farX / far, -farZ / far, room) > 0 ? one.gives : 0, his = free(other, farX / far, farZ / far, room) > 0 ? other.gives : 0
  if (!mine && !his) return
  const most = both ? FARTHER : SUDDEN
  if (mine) moveAway(one, -farX / far, -farZ / far, (need * mine) / (mine + his), most, room)
  if (his) moveAway(other, farX / far, farZ / far, (need * his) / (mine + his), most, room)
}
function moveAway(who: Passer, x: number, z: number, by: number, upTo: number, room: Room): void {
  const most = Math.max(upTo, Math.hypot(who.toX, who.toZ))
  who.toX += x * by; who.toZ += z * by
  hold(who, most, room)
}
/** Quanto manca ancora perché stiano lontani quanto devono. */
const missing = ({ one, other, x, z, road, wants }: Meeting): number => wants - road - (one.toX - other.toX) * x - (one.toZ - other.toZ) * z
/** Ciò che manca lo fanno metà per uno; se uno non può, tutto l'altro. */
function part(meeting: Meeting): void {
  const { one, other, x, z, mine, his } = meeting, first = one.toX * x + one.toZ * z, second = -other.toX * x - other.toZ * z, need = missing(meeting)
  if (need <= 0) return
  const free = Math.max(0, mine - first), his2 = Math.max(0, his - second), by2 = Math.min(his2, need - Math.min(free, need / 2)), by = Math.min(free, need - by2)
  one.toX += x * by; one.toZ += z * by
  other.toX -= x * by2; other.toZ -= z * by2
}
/** Chi ha più persone intorno non si scosta comunque più di quanto c'è posto. */
function hold(one: Passer, most: number, room: Room): void {
  if (one.toX) { const place = room(one, Math.sign(one.toX), 0); one.toX = within(one.toX, place < MOST ? place : most) }
  if (one.toZ) { const place = room(one, 0, Math.sign(one.toZ)); one.toZ = within(one.toZ, place < MOST ? place : most) }
  const far = Math.hypot(one.toX, one.toZ)
  if (far > most) { one.toX *= most / far; one.toZ *= most / far }
}
/** Quanto si può scostare da quella parte. */
const free = (one: Passer, x: number, z: number, room: Room): number => (one.busy || !one.gives ? 0 : room(one, x, z) * one.gives)
/** Dove si vede il secondo rispetto al primo, più in là di dove li porta la strada: chi si è già scostato resta dalla parte in cui è. */
const shifted = (one: Passer, other: Passer): At => [other.asideX - other.stoodX - one.asideX + one.stoodX, other.asideZ - other.stoodZ - one.asideZ + one.stoodZ]

/** Lo stesso, quando chi si è appena messo in fila sarà tornato in mezzo alla sua casella: non si scosta più, e chi arriva gli gira intorno. */
const settling = (one: Passer, other: Passer): At => {
  const mine = goes(one) ? 1 : 0, his = goes(other) ? 1 : 0
  return [(other.asideX - other.stoodX) * his - (one.asideX - one.stoodX) * mine, (other.asideZ - other.stoodZ) * his - (one.asideZ - one.stoodZ) * mine]
}

/** Vanno dalla stessa parte tutti e due. In curva chi è davanti è già girato: conta il corpo, che gira piano. */
const alike = (one: Passer, other: Passer): boolean => walking(one) && walking(other) && Math.cos(one.yaw - other.yaw) > (one.mates.has(other) ? TURNED : ALIKE)
const walking = (one: Passer): boolean => Math.hypot(one.speedX, one.speedZ) > STANDS
/** Cammina, e non sta già rallentando per mettersi al suo posto in fila. */
const goes = (one: Passer): boolean => walking(one) && one.gives > 0

/** Il secondo visto dal primo, nel punto in cui sono più vicini: un carrello arriva più avanti di chi lo spinge. */
function nearest(one: Passer, other: Passer): At {
  const x = other.x - one.x, z = other.z - one.z
  if (!one.ahead && !other.ahead) return [x, z]
  const [x1, z1, x2, z2] = [Math.sin(one.points), Math.cos(one.points), Math.sin(other.points), Math.cos(other.points)]
  let mine = 0, his = 0
  for (let again = 0; again < ROUNDS; again++) {
    mine = Math.max(0, Math.min(one.ahead, (x + x2 * his) * x1 + (z + z2 * his) * z1))
    his = Math.max(0, Math.min(other.ahead, (x1 * mine - x) * x2 + (z1 * mine - z) * z2))
  }
  return [x + x2 * his - x1 * mine, z + z2 * his - z1 * mine]
}

/** Una delle due parti in cui passarsi: quanto posto ha ognuno, e quanto saranno lontani, in tutto e se ci si arriva in tempo. */
interface Way { readonly to: 1 | -1; readonly mine: number; readonly his: number; readonly most: number; readonly far: number }
/** La parte già scelta, finché ci si passa; altrimenti quella di chi cammina accanto a uno dei due. */
function agreed(one: Passer, other: Passer, company: ReadonlyMap<Passer, readonly Passer[]>, pick: (to: number | undefined) => Way | undefined): Way | undefined {
  const kept = pick(one.meets.get(other))
  if (kept && kept.most > APART) return kept
  for (const mate of company.get(one) ?? []) { const way = pick(mate.meets.get(other)); if (way && way.far > APART) return way }
  for (const mate of company.get(other) ?? []) { const way = pick(one.meets.get(mate)); if (way && way.far > APART) return way }
  return undefined
}
/** Accanto a uno fermo, la parte verso cui chi cammina si deve già scostare per qualcun altro. `right`: quella alla destra di `rightX` e `rightZ`, per lui. */
function towards(right: Way, left: Way, lean: At | undefined, rightX: number, rightZ: number): Way | undefined {
  if (!lean) return undefined
  const leans = lean[0] * rightX + lean[1] * rightZ, way = leans > ALIKE ? right : leans < -ALIKE ? left : undefined
  return way && way.far > MOST - FACING ? way : undefined
}

/** Due che si vengono incontro, o uno che passa accanto a chi sta fermo: di lato rispetto alla strada che fa uno visto dall'altro. */
function across(one: Passer, other: Passer, room: Room, company: ReadonlyMap<Passer, readonly Passer[]>, leans: ReadonlyMap<Passer, At>): Meeting | null {
  const speedX = one.speedX - other.speedX, speedZ = one.speedZ - other.speedZ, speed = Math.hypot(speedX, speedZ)
  if (speed < SLOWEST) return null
  // la sua destra, per uno che va così: chi va a nord ha a destra l'est
  const rightX = -speedZ / speed, rightZ = speedX / speed, [farX, farZ] = nearest(one, other), x = farX - speedX * TAKES, z = farZ - speedZ * TAKES
  // ci si scosta in anticipo; ma fra due che camminano si torna in mezzo solo quando l'altro è passato davvero
  const both = goes(one) && goes(other), now = (farX * speedX + farZ * speedZ) / speed, along = now - speed * TAKES, apart = along > 0 || !both ? Math.abs(along) : Math.max(0, -now), starts = along > 0 ? Math.min(FARTHEST, Math.max(STARTS, speed * EARLY)) : STARTS
  const near = smooth((starts - apart) / (starts - FULL)) * smooth((speed - SLOWEST) / (TOGETHER - SLOWEST)), side = x * rightX + z * rightZ
  const wide = one.half + other.half + AIR
  if (near <= 0 || (both && Math.abs(side) >= wide + FARTHER)) return null
  const [seenX, seenZ] = shifted(one, other), seen = side + seenX * rightX + seenZ * rightZ
  // quanto saranno lontani da una parte e dall'altra, se ci si arriva in tempo: a parità la sua destra, ma chi è già da una parte ci resta
  const soon = (FASTEST * 2 * Math.max(0, Math.abs(along) - FULL)) / speed
  const waysOf = (to: 1 | -1) => { const mine = free(one, rightX * to, rightZ * to, room), his = free(other, -rightX * to, -rightZ * to, room), most = mine + his - side * to; return { to, mine, his, most, far: Math.min(wide, most, -seen * to + soon) } }
  const right = waysOf(1), left = waysOf(-1), best = Math.abs(right.far - left.far) > FACING ? (right.far > left.far ? right : left) : seen > FACING ? left : right
  const pick = (to: number | undefined) => (to === 1 ? right : to === -1 ? left : undefined)
  const { to: way, mine, his } = (both ? agreed(one, other, company, pick) : towards(goes(one) ? right : left, goes(one) ? left : right, leans.get(goes(one) ? one : other), rightX, rightZ)) ?? best
  if (both) { one.meets.set(other, way); other.meets.set(one, way) }
  const x1 = rightX * way, z1 = rightZ * way, road = -side * way
  face(one, other, near, Math.abs(side), -x1, -z1)
  face(other, one, near, Math.abs(side), x1, z1)
  // chi non è sulla sua strada ma lì accanto conta lo stesso: se altri lo spingono da quella parte, non gli finisce addosso
  const counts = both ? near : near * smooth((PAST + along) / (PAST - FULL))
  return counts > 0 && road < wide + FARTHER ? { one, other, x: x1, z: z1, road, wants: road < wide ? road + (wide - road) * counts : (both ? wide : BRUSH) * counts, mine, his } : null
}

/** Da che parte vanno insieme: la strada gira prima del corpo, e ci si scosta in tempo. */
function heading(one: Passer, other: Passer): At {
  const mine = Math.hypot(one.speedX, one.speedZ), his = Math.hypot(other.speedX, other.speedZ), x = one.speedX / mine + other.speedX / his, z = one.speedZ / mine + other.speedZ / his, long = Math.hypot(x, z)
  return long > ALIKE ? [x / long, z / long] : [Math.sin(one.yaw), Math.cos(one.yaw)]
}

/**
 * Due che per le regole fanno la stessa strada, uno dentro l'altro o uno più svelto che sorpassa (CL-78, CL-05): si affiancano, metà per uno,
 * quanto basta a non toccarsi. Chi sta a destra lo si decide una volta sola, da come si vedono in quel momento: cambiarlo li farebbe passare
 * uno attraverso l'altro. Si guarda anche dove saranno fra poco: chi sorpassa si è già scostato quando arriva accanto all'altro.
 */
function sideBySide(one: Passer, other: Passer, room: Room): Meeting | null {
  const [aheadX, aheadZ] = heading(one, other), rightX = -aheadZ, rightZ = aheadX
  const [x, z] = nearest(one, other), along = x * aheadX + z * aheadZ, gains = ((other.speedX - one.speedX) * aheadX + (other.speedZ - one.speedZ) * aheadZ) * LOOKS_AHEAD
  const least = along * (along + gains) <= 0 ? 0 : Math.min(Math.abs(along), Math.abs(along + gains)), wide = one.half + other.half + AIR / 3
  if (least >= wide) return null
  const side = x * rightX + z * rightZ, [seenX, seenZ] = shifted(one, other), seen = side + seenX * rightX + seenZ * rightZ
  // chi sorpassa passa dove c'è più posto, e se ce n'è uguale alla sinistra dell'altro
  const overtakes = (): 1 | -1 => { const fast = gains > 0 ? other : one, right = room(fast, rightX, rightZ), left = room(fast, -rightX, -rightZ); return (right > left) === (fast === other) ? 1 : -1 }
  const way = Math.abs(seen) > FACING ? (seen < 0 ? -1 : 1) : one.mates.get(other) ?? (Math.abs(gains) > FACING * 2 ? overtakes() : seen < 0 ? -1 : 1)
  one.mates.set(other, way)
  other.mates.set(one, way === 1 ? -1 : 1)
  const x1 = -rightX * way, z1 = -rightZ * way
  return { one, other, x: x1, z: z1, road: side * way, wants: Math.sqrt(wide ** 2 - least ** 2), mine: free(one, x1, z1, room), his: free(other, -x1, -z1, room) }
}

/** Uno dei due sta più indietro: di quanto serve a non toccarsi, visto dove li porta ciò che si è deciso finora. */
function lineUp(one: Passer, other: Passer, room: Room): void {
  // chi sorpassa non sta né davanti né dietro: passa
  const level = 1 - smooth((Math.hypot(one.speedX - other.speedX, one.speedZ - other.speedZ) - TOGETHER / 2) / (TOGETHER / 2))
  if (level <= 0) return
  const x = other.x + other.toX - one.x - one.toX, z = other.z + other.toZ - one.z - one.toZ
  if (Math.abs(x) > PAIR || Math.abs(z) > PAIR) return
  const [aheadX, aheadZ] = heading(one, other), along = x * aheadX + z * aheadZ, side = z * aheadX - x * aheadZ
  // davanti resta chi ci si vede già; se sono pari, chi lo è per la sua strada
  const first = (other.x - one.x) * aheadX + (other.z - one.z) * aheadZ, [seenX, seenZ] = shifted(one, other), seen = first + seenX * aheadX + seenZ * aheadZ
  const front = Math.abs(first) < PAIR / 2 && Math.abs(seen) > FACING ? Math.sign(seen) : Math.abs(first) > FACING ? Math.sign(first) : one.mates.get(other) ?? 1
  const need = Math.max(BEHIND, Math.sqrt(PAIR ** 2 - Math.min(PAIR, Math.abs(side)) ** 2)) * level - along * front
  if (need <= 0) return
  const push = (who: Passer, way: number): void => {
    if (who.busy || !who.gives) return
    const before = (who.toX - who.sideX) * aheadX + (who.toZ - who.sideZ) * aheadZ, free = room(who, aheadX * way, aheadZ * way), most = (free < MOST ? free : STEP_BACK) * who.gives
    const by = Math.max(-most, Math.min(most, before + (way * need) / 2)) - before
    who.toX += aheadX * by; who.toZ += aheadZ * by
  }
  push(one, -front)
  push(other, front)
}

/**
 * Di quanto gira chi ha un altro accanto: `x` e `z` dicono da che parte gli passa. Chi cammina gli volta il petto, così le spalle occupano meno
 * posto, e la testa accompagna appena; chi è fermo lo guarda.
 */
function face(one: Passer, other: Passer, near: number, side: number, x: number, z: number): void {
  if (one.busy) return
  if (Math.hypot(one.speedX, one.speedZ) > STANDS) {
    const much = near * smooth((BY - side) / (BY - CLOSE)), to = half(Math.atan2(x, z) - one.yaw)
    // di chi si passa accanto tornando indietro, o di spalle, non si sa da che parte girarsi
    const turned = within(to, CHEST) * much * smooth((Math.PI - Math.abs(to)) / (Math.PI / 3))
    if (!one.laden && Math.abs(turned) > Math.abs(one.toChest)) one.toChest = turned
    if (Math.abs(turned) * (ALONG / CHEST) > Math.abs(one.toHead)) one.toHead = turned * (ALONG / CHEST)
  } else {
    const toX = other.x - one.x, toZ = other.z - one.z, to = half(Math.atan2(toX, toZ) - one.yaw)
    const looks = within(to, LOOKS) * smooth((NOTICED - Math.hypot(toX, toZ)) / (NOTICED - SEEN)) * smooth((Math.PI - Math.abs(to)) / (Math.PI / 3))
    if (Math.abs(looks) > Math.abs(one.toHead)) one.toHead = looks
  }
}

/** Un fotogramma: ognuno va verso dove si deve scostare, senza scatti, e si gira. */
export function stepAside(one: Passer, seconds: number): void {
  const near = 1 - Math.exp(-seconds / TAKES)
  const step = (fromX: number, fromZ: number, x: number, z: number): At => {
    const at = Math.hypot(fromX, fromZ), to = Math.hypot(x, z), turn = half(Math.atan2(x, z) - Math.atan2(fromX, fromZ)), most = one.pace * seconds
    // chi è già di lato e volta l'angolo ci resta: lo scarto gira con lui. Tagliando dritto finirebbe addosso a chi sta sullo spigolo
    if (!one.narrow && Math.min(at, to) > ROUND && Math.abs(turn) < Math.PI * 0.6) {
      const far = Math.hypot(to - at, turn * Math.max(at, to)) * near, part = far > most ? (near * most) / far : near, angle = Math.atan2(fromX, fromZ) + turn * part, size = at + (to - at) * part
      return [Math.sin(angle) * size - fromX, Math.cos(angle) * size - fromZ]
    }
    const far = Math.hypot(x - fromX, z - fromZ) * near, part = far > most ? (near * most) / far : near
    return [(x - fromX) * part, (z - fromZ) * part]
  }
  const [x, z] = step(one.asideX, one.asideZ, one.toX + one.placeX, one.toZ + one.placeZ), [stoodX, stoodZ] = step(one.stoodX, one.stoodZ, one.placeX, one.placeZ)
  one.wasX = one.asideX
  one.wasZ = one.asideZ
  one.asideX += x
  one.asideZ += z
  one.stoodX += stoodX
  one.stoodZ += stoodZ
  const turns = 1 - Math.exp(-seconds / TURNS)
  one.chest += (one.toChest - one.chest) * turns
  one.head += (one.toHead - one.head) * turns
}

/** Un lato di casella da cui non si passa: il fronte di un arredo, o un muro. */
export type Edge = readonly [x1: number, z1: number, x2: number, z2: number]
/**
 * Scostandosi non si entra mai in un arredo, in un muro o nel loro spigolo: ci si scivola accanto. Fra toccare una persona e toccare un mobile,
 * meglio la persona. Vale per la testa di chi cammina e per tutto il carrello, che però gira, e non deve spostare di scatto chi lo spinge. Chi ci
 * passa vicino già per la sua strada è trattenuto meno. `roadX` e `roadZ`: dove lo porta la sua strada.
 */
export function stayOut(one: Passer, seconds: number, [roadX, roadZ]: At, edgesBy: (x: number, z: number) => readonly Edge[]): void {
  if (!one.asideX && !one.asideZ) return
  /** Di quanto portarlo in là perché quel punto del carrello, o lui, resti fuori da tutti i lati. */
  const clear = (ahead: number): void => {
    const x = roadX + Math.sin(one.points) * ahead, z = roadZ + Math.cos(one.points) * ahead
    for (const edge of edgesBy(x + one.asideX, z + one.asideZ)) {
      const [nearX, nearZ] = awayFrom(edge, x + one.asideX, z + one.asideZ), far = Math.hypot(nearX, nearZ), road = Math.hypot(...awayFrom(edge, x, z)), least = Math.min(one.half, road * 2 - one.half)
      if (far >= least || far < 1e-3) continue
      one.asideX += nearX * (least / far - 1)
      one.asideZ += nearZ * (least / far - 1)
    }
  }
  // l'ultima parola è di chi cammina: il carrello potrebbe spingerlo dentro uno stipite, e uscirne il fotogramma dopo sarebbe uno scatto
  if (one.ahead) {
    clear(one.ahead)
    clear(one.ahead / 2)
    const x = one.asideX - one.wasX, z = one.asideZ - one.wasZ, part = Math.min(1, (PUSHED * seconds) / Math.max(Math.hypot(x, z), 1e-6))
    one.asideX = one.wasX + x * part
    one.asideZ = one.wasZ + z * part
  }
  clear(0)
}
/** Da quel lato fin qui, per la strada più corta. */
const awayFrom = ([x1, z1, x2, z2]: Edge, x: number, z: number): At => [x - Math.max(x1, Math.min(x2, x)), z - Math.max(z1, Math.min(z2, z))]
