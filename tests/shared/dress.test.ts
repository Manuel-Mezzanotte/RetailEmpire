// Da una persona ai suoi vestiti (docs/tecnica/modelli.md, 8.3): che il guardaroba sia scritto giusto, che ognuno abbia sempre i suoi, e che
// da vicino si indovini chi è.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { PROFILES, type Profile } from '@/shared/visitors'
import { STREAM, roll } from '@/shared/dice'
import { dress, head, tall, type Wardrobe } from '@/shared/dress'
import type { PersonLook } from '@/shared/frame'
import file from '@/shared/wardrobe.json'

const wardrobe = file as unknown as Wardrobe
/** Ciò che nessuno può non avere. */
const PARTS = ['skin', 'face', 'build', 'hair', 'top', 'pants', 'shoes']
const person = (kind: PersonLook['kind'], look: number): PersonLook => ({ id: 1, kind, look, wardrobe: 1, companions: 0 })
/** Chi guida la spesa di un gruppo del quartiere, nato con il guardaroba di adesso. */
const shopper = (group: number, profile?: Profile, woman?: boolean): PersonLook => ({ id: 1, kind: 'customer', look: roll(7311, STREAM.look, group), wardrobe: 2, companions: 3, ...(profile && { profile }), ...(woman !== undefined && { woman }) })
const wears = (one: PersonLook, member?: number): string => dress(one, member).map(({ id }) => id).join()
const shapesOf = (one: PersonLook, member?: number): string[] => dress(one, member).map(({ shape }) => shape)
const colorOf = (one: PersonLook, part: string, member?: number): string | undefined => dress(one, member).find((item) => item.part === part)?.colors[0]
const GROUPS = Array.from({ length: 1_000 }, (_, group) => group)

test('AS-82: la stessa persona ha gli stessi vestiti e la stessa altezza in due esecuzioni', () => {
  const everyone = `import { dress, head, tall } from './src/shared/dress.ts'
    const people = [0, 1].map((look) => ({ kind: 'owner', look, wardrobe: 2 })).concat(Array.from({ length: 200 }, (_, look) => ({ kind: 'customer', look, wardrobe: 1 + look % 2, profile: look % 3 ? 'family' : 'senior', woman: look % 4 < 2 })))
    console.log(JSON.stringify(people.map((person) => [0, 1, 2].map((member) => [dress(person, member), tall(person, member), head(person, member)]))))`
  const [first, second] = [1, 2].map(() => {
    const { status, stdout, stderr } = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', everyone], { encoding: 'utf8' })
    assert.equal(status, 0, stderr)
    return stdout
  })
  assert.equal((JSON.parse(first) as unknown[]).length, 202)
  assert.equal(first, second)
})

test('AS-82: chi è nato con la prima edizione tiene uno dei venti vestiti completi, qualunque profilo abbia', () => {
  const day = Array.from({ length: 90 }, (_, look) => wears(person('customer', look)))
  assert.equal(new Set(day).size, 20)
  day.forEach((one, i) => { if (i > 0) assert.notEqual(one, day[i - 1], `il cliente ${i} è uguale a quello di prima`) })
  assert.equal(day[25], day[5])
  // proprio quelli che avevano nella fase 1, ricopiati da lì: chi c'era già resta com'era
  assert.deepEqual(day.slice(0, 20), FIRST)
  // chi sta insieme non è vestito uguale
  assert.equal(new Set([0, 1, 2, 3].map((member) => wears(person('customer', 7), member))).size, 4)
  for (const profile of PROFILES) assert.deepEqual([wears({ ...person('customer', 5), profile, woman: true }), tall({ ...person('customer', 5), profile }), head({ ...person('customer', 5), profile })], [day[5], 1_000, { size: 1_000, ahead: 0 }])
})

test('AS-88: ognuno dei due avatar ha i suoi vestiti, di qualunque edizione sia, e nessun cliente ha una cosa fatta solo per loro', () => {
  assert.notEqual(wears(person('owner', 0)), wears(person('owner', 1)))
  assert.equal(wears({ ...person('owner', 1), wardrobe: 2 }), wears(person('owner', 1)))
  const theirs = new Set(wardrobe.items.filter((item) => item.for?.includes('owner')).map(({ id }) => id))
  assert.ok(theirs.size > 0)
  for (const one of [...Array.from({ length: 20 }, (_, look) => person('customer', look)), ...GROUPS.map((group) => shopper(group))]) assert.ok(!dress(one).some(({ id }) => theirs.has(id)))
  assert.throws(() => dress(person('owner', 2)), /owner-2/)
})

test('modelli, 8.3: il guardaroba è scritto giusto: ogni voce ha il suo codice, e ogni vestito ha un pezzo per ogni parte', () => {
  const { edition, items, never, share, outfits } = wardrobe, known = new Map(items.map((item) => [item.id, item])), shapes = new Set(items.map(({ shape }) => shape))
  assert.equal(known.size, items.length, 'due voci hanno lo stesso codice')
  for (const { id, part, shape, colors, since, for: only, not } of items) {
    assert.match(id, new RegExp(`^${part}-\\d\\d$`))
    assert.match(shape, /^[a-z][a-z_]*$/, id)
    for (const color of colors) assert.match(color, /^#[0-9a-f]{6}$/, id)
    assert.ok(Number.isInteger(since) && since >= 1 && since <= edition, `${id}: since è ${since}`)
    for (const word of [...(only ?? []), ...(not ?? [])]) assert.ok([...PROFILES, 'owner', 'child', 'woman', 'man'].includes(word as Profile), `${id}: «${word}» non è nessuno`)
  }
  for (const { shapes: [one, other], since } of never) assert.ok(one !== other && shapes.has(one) && shapes.has(other) && since <= edition, `${one} e ${other}`)
  assert.deepEqual(share, { hat: 125, glasses: 250 })
  assert.deepEqual(Object.keys(outfits), ['owner-0', 'owner-1', ...Array.from({ length: 20 }, (_, i) => `customer-${i}`)])
  for (const [name, ids] of Object.entries(outfits)) {
    const pieces = ids.map((id) => known.get(id) ?? assert.fail(`${name}: «${id}» non è nel guardaroba`)), parts = pieces.map(({ part }) => part)
    // i vestiti di ieri restano quelli: dentro ci sono solo voci della prima edizione
    for (const { id, since } of pieces) assert.equal(since, 1, `${name}: ${id} è arrivata dopo`)
    assert.deepEqual(PARTS.filter((part) => part !== 'build' && parts.filter((one) => one === part).length !== 1), [], name)
    assert.deepEqual(never.filter((pair) => pair.since === 1 && pair.shapes.every((shape) => pieces.some((piece) => piece.shape === shape))), [], name)
  }
})

test('AS-82, modelli 8.3: in ventimila persone tirate a sorte nessuno resta senza un pezzo, e non esce mai una coppia vietata', () => {
  const never = new Set(wardrobe.never.flatMap(({ shapes: [one, other] }) => [`${one} ${other}`, `${other} ${one}`])), seen = new Set<string>()
  let people = 0
  for (const profile of [undefined, ...PROFILES]) for (let group = 0; group < 600; group++) for (let member = 0; member < 4; member++) {
    const worn = dress(shopper(group, profile, group % 2 === 0), member), parts = worn.map(({ part }) => part)
    people++
    assert.ok(PARTS.every((part) => parts.includes(part)) && new Set(parts).size === parts.length, `${profile}: ${parts.join()}`)
    for (const [i, { shape }] of worn.entries()) for (const other of worn.slice(i + 1)) assert.ok(!never.has(`${shape} ${other.shape}`), `${profile}: ${shape} con ${other.shape}`)
    for (const { id } of worn) seen.add(id)
  }
  assert.ok(people > 20_000, `${people}`)
  // e non c'è una voce che non esce mai
  assert.deepEqual(wardrobe.items.filter((item) => !seen.has(item.id) && !item.for?.includes('owner')).map(({ id }) => id), [])
})

test('CL-02, AS-82: chi fa la spesa è vestito d’accordo con il suo nome: mai una barba o un ciuffo a una donna, mai una gonna o uno chignon a un uomo', () => {
  const hers = ['hair_long', 'hair_bob', 'hair_bun', 'hair_ponytail', 'pants_skirt', 'shoes_flats', 'lashes'], his = ['beard', 'hair_quiff', 'hair_crown'], worn = { woman: new Set<string>(), man: new Set<string>() }
  for (const profile of [undefined, ...PROFILES]) for (const group of GROUPS) for (const woman of [true, false]) {
    const shapes = shapesOf(shopper(group, profile, woman)), wrong = shapes.filter((shape) => (woman ? his : hers).includes(shape))
    assert.deepEqual(wrong, [], `${profile}, ${woman ? 'donna' : 'uomo'}`)
    for (const shape of shapes) worn[woman ? 'woman' : 'man'].add(shape)
  }
  assert.deepEqual([hers.filter((shape) => !worn.woman.has(shape)), his.filter((shape) => !worn.man.has(shape))], [[], []])
  // se non si sa, a sorte: metà e metà
  const women = GROUPS.filter((group) => shapesOf(shopper(group)).some((shape) => hers.includes(shape))).length
  assert.ok(women > 380 && women < 560, `${women} donne su mille`)
})

test('AS-84: da ciò che ha addosso si indovina il profilo, e ciò che è di un profilo lo porta solo lui', () => {
  const signs: Partial<Record<Profile, readonly (readonly string[])[]>> = {
    student: [['gear_backpack'], ['top_hoodie']], worker: [['gear_satchel'], ['top_shirt']], senior: [['top_cardigan'], ['elder']], wealthy: [['top_coat'], ['gear_purse']], visitor: [['hat_sun', 'hat_cap'], ['gear_camera']],
  }
  for (const profile of PROFILES) for (const group of GROUPS) for (const member of [0, 1]) {
    const worn = dress(shopper(group, profile, group % 2 === 0), member), shapes = worn.map(({ shape }) => shape)
    for (const any of signs[profile] ?? []) assert.ok(any.some((shape) => shapes.includes(shape)), `${profile}: ${shapes.join()}`)
    for (const item of worn) assert.ok(!item.for || item.for.includes(profile), `${profile}: ${item.id} è di ${item.for?.join()}`)
  }
})

test('AS-79: un anziano ha sempre i capelli grigi o bianchi, un bambino e uno studente mai; gli altri hanno tutti gli otto toni, di pelle e di capelli', () => {
  const grey = ['#a7a5a0', '#d3d7da'], colors = (profile: Profile, part: string, member = 0): string[] => [...new Set(GROUPS.map((group) => colorOf(shopper(group, profile), part, member) ?? ''))]
  assert.deepEqual(colors('senior', 'hair').sort(), grey)
  for (const few of [colors('student', 'hair'), colors('family', 'hair', 2)]) assert.ok(few.length === 6 && !few.some((color) => grey.includes(color)), few.join())
  assert.equal(colors('worker', 'hair').length, 8)
  for (const profile of PROFILES) assert.equal(colors(profile, 'skin').length, 8, profile)
})

test('AS-86: in una famiglia dal terzo in poi sono bambini, alti due terzi, con la testa 1,2 volte più grande, e la pelle di uno dei genitori', () => {
  for (const group of GROUPS) {
    const family = shopper(group, 'family', group % 2 === 0), [one, other] = [0, 1].map((member) => colorOf(family, 'skin', member))
    for (const member of [2, 3]) {
      assert.deepEqual([tall(family, member), head(family, member)], [670, { size: 1_200, ahead: 0 }])
      assert.ok([one, other].includes(colorOf(family, 'skin', member)))
      assert.ok(!shapesOf(family, member).some((shape) => ['beard', 'elder', 'heavy', 'hair_crown'].includes(shape)))
    }
    assert.ok([0, 1].every((member) => tall(family, member) >= 920 && head(family, member).size === 1_000))
  }
  // gli altri gruppi sono tutti adulti
  assert.ok(tall(shopper(3, 'student'), 2) >= 920)
})

test('AS-82, modelli 8.2: gli adulti sono alti dal 92 al 108%, e solo un anziano tiene la testa più avanti', () => {
  const all = GROUPS.map((group) => tall(shopper(group, 'worker')))
  assert.ok(Math.min(...all) >= 920 && Math.min(...all) < 925 && Math.max(...all) <= 1_080 && Math.max(...all) > 1_075)
  const middle = all.reduce((sum, one) => sum + one, 0) / all.length
  assert.ok(Math.abs(middle - 1_000) < 6, `in media ${middle}`)
  for (const profile of PROFILES) assert.deepEqual(head(shopper(1, profile)), { size: 1_000, ahead: profile === 'senior' ? 40 : 0 })
})

test('AS-82: due genitori sono quasi sempre una donna e un uomo, e chi sta insieme non è vestito uguale', () => {
  const isHer = (one: PersonLook, member: number): boolean | null => { const shapes = shapesOf(one, member); return shapes.some((shape) => /^hair_(long|bob|bun|ponytail)$/.test(shape)) ? true : shapes.some((shape) => /^hair_(quiff|crown)$/.test(shape)) ? false : null }
  let couples = 0, mixed = 0
  for (const group of GROUPS) {
    const family = shopper(group, 'family', group % 2 === 0), partner = isHer(family, 1)
    assert.equal(new Set([0, 1, 2, 3].map((member) => wears(family, member))).size, 4)
    if (partner === null) continue
    couples++
    if (partner !== (group % 2 === 0)) mixed++
  }
  assert.ok(mixed / couples > 0.85 && mixed < couples, `${mixed} su ${couples}`)
})

test('AS-82: Elena resta uguale: i vestiti di dodici persone sono scritti qui, e non cambiano mai più', () => {
  // quando l'edizione 2 arriva su `main` si riempie fino a cento
  const people: readonly (readonly [Profile, number, number])[] = [['student', 1, 0], ['student', 2, 0], ['worker', 3, 0], ['worker', 4, 0], ['family', 5, 0], ['family', 5, 1], ['family', 5, 2], ['senior', 6, 0], ['senior', 7, 0], ['wealthy', 8, 0], ['visitor', 9, 0], ['visitor', 10, 0]]
  assert.deepEqual(people.map(([profile, group, member]) => `${profile} ${tall(shopper(group, profile, group % 2 === 0), member)} ${wears(shopper(group, profile, group % 2 === 0), member)}`), WRITTEN)
})
const WRITTEN: readonly string[] = [
  'student 944 gear-01,hair-01,top-10,pants-21,shoes-01,skin-05,face-04,build-03',
  'student 1029 gear-08,hair-44,glasses-02,top-04,pants-08,shoes-03,skin-08,face-06,build-02',
  'worker 957 gear-02,hair-06,top-34,pants-07,shoes-02,skin-02,face-04,build-04',
  'worker 935 gear-09,hair-22,top-27,pants-18,shoes-05,skin-06,face-01,build-03',
  'family 1063 hair-22,top-26,pants-04,shoes-06,skin-07,face-01,build-06',
  'family 1010 hat-02,hair-30,top-27,pants-03,shoes-06,skin-02,face-05,build-04',
  'family 670 hair-30,top-08,pants-10,shoes-05,skin-07,face-05,build-02',
  'senior 1068 hat-03,hair-63,glasses-01,top-38,pants-09,shoes-02,skin-02,face-03,build-04',
  'senior 962 hair-60,top-39,pants-18,shoes-03,skin-05,face-03,build-02',
  'wealthy 951 gear-06,hair-50,top-41,pants-01,shoes-03,skin-02,face-02,build-03',
  'visitor 931 gear-04,hat-05,hair-48,top-14,pants-10,shoes-03,skin-03,face-02,build-03',
  'visitor 1041 gear-04,hat-04,hair-25,top-26,pants-01,shoes-06,skin-02,face-01,build-03',
]
/** I venti clienti della fase 1 (AS-81). */
const FIRST: readonly string[] = [
  'skin-02,face-02,build-02,hair-10,top-12,pants-06,shoes-01',
  'skin-01,face-03,build-03,hair-11,glasses-01,top-13,pants-07,shoes-04',
  'skin-06,face-04,build-02,hat-01,hair-12,top-14,pants-08,shoes-05',
  'skin-05,face-05,build-04,hair-13,top-15,pants-09,shoes-06',
  'skin-01,face-01,build-01,hair-14,glasses-02,top-16,pants-10,shoes-07',
  'skin-03,face-01,build-02,hair-05,top-01,pants-06,shoes-01',
  'skin-02,face-03,build-03,hair-15,glasses-03,top-17,pants-11,shoes-08',
  'skin-08,face-04,build-03,hair-12,top-18,pants-18,shoes-04',
  'skin-01,face-02,build-01,hair-16,top-19,pants-12,shoes-09',
  'skin-04,face-01,build-02,hat-02,hair-17,top-20,pants-07,shoes-04',
  'skin-07,face-05,build-02,hair-18,top-02,pants-19,shoes-03',
  'skin-05,face-03,build-02,hair-19,glasses-04,top-21,pants-13,shoes-06',
  'skin-03,face-05,build-01,hair-20,top-22,pants-17,shoes-02',
  'skin-01,face-02,build-01,hair-06,top-23,pants-14,shoes-02',
  'skin-05,face-05,build-03,hair-21,top-24,pants-18,shoes-09',
  'skin-02,face-01,build-04,hat-03,hair-22,top-25,pants-06,shoes-04',
  'skin-06,face-05,build-02,hair-23,glasses-01,top-26,pants-15,shoes-08',
  'skin-03,face-04,build-04,hair-24,top-27,pants-10,shoes-02',
  'skin-04,face-02,build-02,hair-25,top-28,pants-16,shoes-01',
  'skin-08,face-01,build-01,hair-26,top-29,pants-18,shoes-01',
]
