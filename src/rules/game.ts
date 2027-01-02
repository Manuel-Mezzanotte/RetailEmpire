// Una partita nuova (PA-18…28).
import { FIRST_HOURS, START_BALANCE, START_PLACE, START_PLAN, START_TIME, WARDROBE, WEEK_DAYS } from '../catalog'
import { cellFrom, cellNumber, type CatalogId, type Facing, type Place } from '../shared/basics'
import type { NewGame } from '../shared/envelopes'
import { newAccount } from './money/days'
import { enter } from './people/people'
import { areaCells } from './plan/cells'
import { addFurniture } from './plan/furniture'
import { startingPlan } from './plan/start'
import type { State } from './state'
import { dayOf } from './time/clock'
import { waitForMidnight } from './time/midnight'

export function createGame({ shop, symbol, main, second, avatar, difficulty, seed, game }: NewGame): State {
  const plan = startingPlan()
  const state: State = {
    game, seed, now: START_TIME, nextId: 1, nextOrder: 1,
    midnight: { wake: null, order: 0 },
    shop: {
      name: shop, symbol, main, second, sign: 'structure-store-sign', difficulty, state: 'closed',
      // chiuso da sempre: chi sarebbe venuto prima delle 07:00 conta per CL-17 (regole.md, 2)
      since: 0, week: Array.from({ length: WEEK_DAYS }, () => [{ ...FIRST_HOURS }]), started: false, byHand: false, waiting: false, wake: null, order: 0,
    },
    plan, furniture: [], deliveries: [], dock: plan.crates.map(() => null), limits: [],
    truck: { doing: 'away', since: START_TIME, brought: [], wake: null, order: 0 }, people: [], tasks: [],
    visits: { photo: null, late: [], inside: [], openDays: 0, wake: null, order: 0 }, lines: [],
    money: { start: START_BALANCE, balance: START_BALANCE, prices: [], rows: [], days: [newAccount(dayOf(START_TIME))] },
    growth: { xp: 0, level: 1, points: 0, families: [] },
    groups: [], notices: [],
    history: { goods: [], visits: [], sales: { days: [{ day: dayOf(START_TIME), goods: [] }], weeks: [] }, hours: [] },
  }
  waitForMidnight(state)
  furnishYard(state)
  enter(state, { kind: 'owner', look: avatar, wardrobe: WARDROBE, cell: cellNumber(START_PLACE), facing: START_PLACE.facing })
  return state
}

/** Il davanti di un posto auto della partenza è a sud: lì c'è la strada, da cui entrano le automobili (CO-82). */
const TO_THE_ROAD: Facing = 2

/**
 * Ciò che c'è già sul piazzale (CO-09) sono arredi come gli altri, già pronti e pagati 0: il marciapiede e il vialetto uno per casella,
 * poi i quattro posti auto. *Perché:* dalla fase 2 si tolgono e si spostano come quelli comprati, e ciò che c'era all'inizio rende 0
 * (CO-35).
 */
function furnishYard(state: State): void {
  const put = (model: CatalogId, place: Place): void => { addFurniture(state, { model, place, paid: 0, state: 'ready' }) }
  for (const cell of [...areaCells(START_PLAN.sidewalk), ...areaCells(START_PLAN.path)]) put('sidewalk', { ...cellFrom(cell), facing: 0 })
  for (const spot of START_PLAN.parking) put('parking-space', { ...spot.at, facing: TO_THE_ROAD })
}
