// Chi abita intorno (CL-01…09): dal numero di un gruppo, e dal seme, tutto ciò che di lui non cambia mai. I numeri sono riscritti dal capitolo 4.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { BornProfile } from '../../src/catalog'
import { NEIGHBOURS, characterOf, homeOf, lookOf, peopleOf } from '../../src/rules/customers/neighbourhood'
import { isqrt } from '../../src/rules/numbers/weighted'

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)
const near = (found: number, wanted: number, by: number, what: string): void => assert.ok(Math.abs(found - wanted) <= by, `${what}: ${found}, e non ${wanted}`)
const mean = (all: readonly number[]): number => all.reduce((sum, one) => sum + one, 0) / all.length
const PROFILES: readonly BornProfile[] = ['student', 'worker', 'family', 'senior', 'wealthy', 'visitor', 'techFan']
const ALL = range(10_948), of = (profile: BornProfile): number[] => ALL.filter((group) => homeOf(group).profile === profile)

test('CL-02, CL-04, CL-08: i gruppi sono 10.948, numerati da 0 seguendo la tabella, e ognuno ha una zona e uno dei sette profili con cui si nasce', () => {
  assert.equal(NEIGHBOURS, 10_948)
  // il primo e l'ultimo di qualche riga, contati a mano: 785 studenti, 1.540 lavoratori, 3.420 famiglie…
  const places: readonly (readonly [group: number, profile: BornProfile, zone: number])[] = [
    [0, 'student', 0], [169, 'student', 0], [170, 'student', 1], [784, 'student', 3], [785, 'worker', 0], [1_004, 'worker', 0], [1_005, 'worker', 1],
    [2_325, 'family', 0], [5_744, 'family', 3], [5_745, 'senior', 0], [6_375, 'wealthy', 0], [7_605, 'visitor', 0], [9_592, 'visitor', 3], [9_593, 'techFan', 1], [10_947, 'techFan', 3],
  ]
  for (const [group, profile, zone] of places) assert.deepEqual([homeOf(group).profile, homeOf(group).zone], [profile, zone], `il gruppo ${group}`)
  assert.deepEqual(PROFILES.map((profile) => of(profile).length), [785, 1_540, 3_420, 630, 1_230, 1_988, 1_355])
  assert.deepEqual(range(4).map((zone) => ALL.filter((group) => homeOf(group).zone === zone).length), [1_182, 2_171, 3_228, 4_367])
  for (const nobody of [-1, 10_948]) assert.throws(() => homeOf(nobody), /quartiere/)
})

test('AS-82: un gruppo ha sempre lo stesso aspetto, e fra i gruppi sono tutti diversi; in un’altra partita ne ha un altro', () => {
  assert.deepEqual(range(50).map((group) => lookOf(7, group)), range(50).map((group) => lookOf(7, group)))
  assert.ok(new Set(ALL.map((group) => lookOf(7, group))).size > 10_940)
  assert.ok(range(50).every((group) => lookOf(7, group) !== lookOf(8, group)))
})

test('CL-06, CL-09: come reagisce un gruppo si decide una volta sola, su cento quanti ne dice il suo profilo', () => {
  const TABLE: Readonly<Record<BornProfile, readonly number[]>> = { student: [25, 80, 30], worker: [45, 60, 15], family: [35, 60, 25], senior: [50, 35, 10], wealthy: [40, 40, 25], visitor: [15, 75, 50], techFan: [70, 30, 15] }
  for (const profile of PROFILES) {
    const all = range(6).flatMap((seed) => of(profile).map((group) => characterOf(seed, group)))
    const found = [all.filter((one) => one.leavesAll), all.filter((one) => one.takesSimilar), all.filter((one) => one.buysOnImpulse)].map(({ length }) => (length * 100) / all.length)
    for (const [i, wanted] of TABLE[profile].entries()) near(found[i], wanted, 3, `${profile}, colonna ${i + 1}`)
  }
  assert.deepEqual(characterOf(3, 4_000), characterOf(3, 4_000))
})

test('CL-05, CL-09: la pazienza è quella del profilo, con fino al 20% in più o in meno, sempre la stessa per quel gruppo', () => {
  const MINUTES: Readonly<Record<BornProfile, number>> = { student: 50, worker: 40, family: 60, senior: 75, wealthy: 50, visitor: 45, techFan: 60 }
  for (const profile of PROFILES) {
    const all = range(4).flatMap((seed) => of(profile).map((group) => characterOf(seed, group).patience / 1_000)), usual = MINUTES[profile]
    assert.ok(Math.min(...all) >= usual * 0.8 && Math.max(...all) <= usual * 1.2, `${profile}: da ${Math.min(...all)} a ${Math.max(...all)}`)
    assert.ok(Math.min(...all) < usual * 0.81 && Math.max(...all) > usual * 1.19)
    near(mean(all), usual, usual * 0.01, profile)
  }
})

test('CL-01, CL-05: in quanti sono si sorteggia a ogni visita, e quel giorno è sempre lo stesso numero', () => {
  // su cento visite, quante in uno, in due, in tre e in quattro
  const TABLE: Readonly<Record<BornProfile, readonly number[]>> = { student: [80, 20, 0, 0], worker: [100, 0, 0, 0], family: [0, 60, 30, 10], senior: [75, 25, 0, 0], wealthy: [60, 40, 0, 0], visitor: [65, 35, 0, 0], techFan: [75, 25, 0, 0] }
  for (const profile of PROFILES) {
    const all = range(8).flatMap((day) => of(profile).map((group) => peopleOf(5, { group, day: day + 1 })))
    for (const [i, wanted] of TABLE[profile].entries()) near((all.filter((people) => people === i + 1).length * 100) / all.length, wanted, 2, `${profile}, in ${i + 1}`)
  }
  const family = range(30).map((day) => peopleOf(5, { group: 3_000, day }))
  assert.ok(new Set(family).size > 1)
  assert.deepEqual(range(30).map((day) => peopleOf(5, { group: 3_000, day })), family)
})

test('regole, 5: la radice intera non passa mai da un numero con la virgola', () => {
  for (const whole of [0, 1, 2, 3, 4, 8, 9, 15_000, 360_000, 2 ** 40]) { const root = isqrt(whole); assert.ok(root * root <= whole && (root + 1) * (root + 1) > whole, `${whole}: ${root}`) }
})
