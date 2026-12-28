// Il sito finto risponde come quello vero (docs/TECNICA.md, 11). A tutti e due si fanno le stesse domande a caso, giuste e sbagliate, mentre
// un altro computer salva, elimina e gioca, il disco si riempie e il sito torna alla copia della notte. *Perché:* i salvataggi si provano su
// ventimila storie con quello finto, e quelle storie valgono solo se quello vero dice le stesse cose.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FORMAT } from '../../src/server/saves/shapes'
import { SAVE_HEADER, type SlotNumber, type Uuid } from '../../src/shared/saves'
import { createFakeServer } from '../../src/stand-in/server'
import { type Bytes, code, envelope, PICTURE, type RealSite, sent, VIA_ROMA, withSite } from './real-site'

const QUESTIONS = 500, SEEDS = [1, 2, 3]

/** Un numero da 0 a 1, sempre gli stessi per lo stesso seme. */
function dice(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}
/** Una risposta con tutto ciò che la pagina ne legge. */
async function read(answer: Response): Promise<unknown> {
  const type = answer.headers.get('content-type'), json = type?.includes('json')
  return { status: answer.status, type: json ? 'json' : type, save: answer.headers.get(SAVE_HEADER), body: json ? await answer.json() : [...new Uint8Array(await answer.arrayBuffer())] }
}

/** Quante volte è uscita ogni risposta. */
const heard = new Map<string, number>()

for (const seed of SEEDS) {
  test(`TECNICA 11: il sito finto dà le stesse risposte di quello vero (${seed})`, async () => {
    await withSite(`same_${seed}`, async (real) => {
      const visitor = await real.newcomer(), player = visitor.player?.id ?? assert.fail('non è entrato'), roll = dice(seed)
      const fake = createFakeServer(player), both = [fake.fetch, real.fetchOf(visitor)]
      fake.site.now = () => real.clock.now
      fake.site.format = 1
      const pick = <Item>(items: readonly Item[]): Item => items[Math.floor(roll() * items.length)], chance = (much: number) => roll() < much
      const slot = () => pick([1, 2, 3] as const), window = () => pick([code(800), code(801)]), there = (number: SlotNumber): Uuid | null => fake.site.copyIn(number)?.shown.save ?? null
      let codes = 0, night = { site: fake.site.memory, slots: await slotsOf(real) }
      /** Un codice già usato, o mai visto. */
      const some = (): Uuid => code(1 + Math.floor(roll() * (codes + 3)))

      /** Una domanda: quasi sempre come la farebbe la pagina, a volte sbagliata. */
      function question(): { readonly line: string; readonly body?: object } {
        const number = slot(), kind = roll()
        if (kind < 0.55) {
          const save = chance(0.12) ? Math.max(1, codes - Math.floor(roll() * 6)) : ++codes
          const after = chance(0.75) ? there(number) : pick([null, some(), some()]), kept = number === 1 && chance(0.15) ? some() : null
          const header = { after, kept, base: chance(0.5) ? some() : null, game: code(900 + Math.floor(roll() * 25)), window: window(), name: pick([null, 'Prima del nuovo piano', ' ']), summary: { ...VIA_ROMA, balance: codes, format: chance(0.2) ? 0 : 1 } }
          return { line: `PUT /api/saves/${number}`, body: chance(0.08) ? pick(WRONG)(save) : envelope(save, header, pick([null, PICTURE, WEBP]), Uint8Array.of(0x1f, 0x8b, save)) }
        }
        if (kind < 0.72) {
          const to = slot(), saw = { from: chance(0.8) ? there(number) ?? some() : some(), to: chance(0.8) ? there(to) : pick([null, some()]) }
          const body = { save: chance(0.15) ? some() : code(++codes), from: number, to, saw, window: window() }
          return { line: 'POST /api/saves/copy', body: chance(0.08) ? pick<object>([{ ...body, more: 1 }, { ...body, from: 4 }, { ...body, saw: {} }, []]) : body }
        }
        if (kind < 0.8) return { line: 'GET /api/saves' }
        return { line: kind < 0.9 ? `GET /api/saves/${number}` : `GET /api/saves/${number}/picture?save=${chance(0.7) ? there(number) ?? some() : some()}` }
      }

      for (let n = 0; n < QUESTIONS; n++) {
        // passa il tempo, più o meno dei due minuti dopo cui una finestra zitta non conta più
        if (chance(0.5)) real.clock.now += Math.floor(roll() * 90_000)
        if (chance(0.02)) real.clock.now += 60 * 60_000
        if (chance(0.04)) fake.site.diskFull = real.disk.full = !real.disk.full && chance(0.6)
        if (chance(0.08)) await plays(real, fake.site, player, window(), chance(0.3))
        if (chance(0.05)) await erases(real, fake.site, player, slot())
        if (chance(0.01)) night = { site: fake.site.memory, slots: await slotsOf(real) }
        if (chance(0.015)) await backTo(real, fake.site, night)

        const { line, body } = question(), [method, address] = line.split(' ')
        const [fakes, reals] = await Promise.all(both.map(async (send) => read(await send(address, { method, headers: { 'x-player': player }, body: sent(body) }))))
        assert.deepEqual(reals, fakes, `domanda ${n}: ${line}`)
        const { status, body: said } = fakes as { status: number; body: { error?: { code: string; now?: unknown; knew?: boolean } } }
        const what = `${line.replace(/\?.*/, '').replace(/\d/, 'N')} ${said.error ? [said.error.code, said.error.now === null ? 'vuoto' : '', said.error.knew ?? ''].join(' ').trim() : status}`
        heard.set(what, (heard.get(what) ?? 0) + 1)
      }
      const rows = await real.db.slot.findMany({ orderBy: { number: 'asc' } })
      assert.deepEqual(rows.map(({ past, games }) => ({ past, games })), ([1, 2, 3] as const).map((number) => ({ past: fake.site.memory.slots[number].past, games: fake.site.memory.slots[number].games })))
    })
  })
}
test('TECNICA 11: le domande a caso hanno toccato ogni risposta', () => {
  assert.deepEqual(EVERY.filter((what) => !heard.has(what)), [])
})

const WEBP: Bytes = Uint8Array.of(...Buffer.from('RIFF\0\0\0\0WEBP'))
/** Le risposte che devono uscire tutte: con meno, la prova guarderebbe solo le strade facili. */
const EVERY = [
  'GET /api/saves 200', 'GET /api/saves/N 200', 'GET /api/saves/N NOT_FOUND', 'GET /api/saves/N/picture 200', 'GET /api/saves/N/picture NOT_FOUND',
  'PUT /api/saves/N 200', 'PUT /api/saves/N INVALID_INPUT', 'PUT /api/saves/N DISK_FULL', 'PUT /api/saves/N PLAYING_ELSEWHERE',
  'PUT /api/saves/N NEWER_COPY  true', 'PUT /api/saves/N NEWER_COPY  false', 'PUT /api/saves/N NEWER_COPY vuoto true', 'PUT /api/saves/N NEWER_COPY vuoto false',
  'POST /api/saves/copy 200', 'POST /api/saves/copy INVALID_INPUT', 'POST /api/saves/copy DISK_FULL', 'POST /api/saves/copy PLAYING_ELSEWHERE',
  'POST /api/saves/copy NEWER_COPY  true', 'POST /api/saves/copy NEWER_COPY  false', 'POST /api/saves/copy NEWER_COPY vuoto true',
]
type Header = Parameters<typeof envelope>[1]
/** Le buste che il sito non prende. */
const WRONG: readonly ((save: number) => Bytes)[] = [
  () => Uint8Array.of(1, 2, 3),
  (save) => envelope(save).slice(0, -1),
  (save) => envelope(save, { summary: { ...VIA_ROMA, format: FORMAT + 1 } }),
  (save) => envelope(save, { more: 1 } as Header),
  (save) => envelope(save, { summary: { ...VIA_ROMA, more: 1 } as NonNullable<Header>['summary'] }),
  (save) => envelope(save, { kept: undefined }),
  (save) => envelope(save, { window: 'finestra' }),
  (save) => envelope(save, { name: 'a'.repeat(31) }),
  (save) => envelope(save, { name: '' }),
  (save) => envelope(save, { summary: { ...VIA_ROMA, balance: 0.5 } }),
  (save) => envelope(save, { summary: { ...VIA_ROMA, now: -1 } }),
  (save) => envelope(save, {}, null, Uint8Array.of(0x7b, 0x7d)),
  (save) => envelope(save, {}, Uint8Array.of(0x89, 0x50, 0x4e, 0x47)),
  (save) => envelope(save, {}, Uint8Array.of(...Buffer.from('RIFF\0\0\0\0WAVE'))),
]

// Ciò che nel sito vero oggi non si può ancora chiedere (giocare ed eliminare arrivano nel giro 4) si scrive nel suo database.
type FakeSite = ReturnType<typeof createFakeServer>['site']
async function plays({ db, clock }: RealSite, site: FakeSite, userId: string, window: Uuid, leaves: boolean): Promise<void> {
  if (leaves) {
    site.leave(window)
    await db.play.deleteMany({ where: { userId, window } })
    return
  }
  site.play({ window, take: true })
  const row = { window, seenAt: new Date(clock.now) }
  await db.play.upsert({ where: { userId }, create: { userId, ...row }, update: row })
}
async function erases({ db }: RealSite, site: FakeSite, userId: string, number: SlotNumber): Promise<void> {
  const saw = site.copyIn(number)?.shown.save
  if (!saw) return
  site.erase(number, { erase: crypto.randomUUID(), saw, copies: [] })
  const empty = { save: null, base: null, name: null, format: null, summary: undefined, picture: null, file: null, savedAt: null }
  await db.slot.update({ where: { userId_number: { userId, number } }, data: { ...empty, past: [...site.memory.slots[number].past] } })
}
const slotsOf = ({ db }: RealSite) => db.slot.findMany()
async function backTo({ db }: RealSite, site: FakeSite, night: { readonly site: FakeSite['memory']; readonly slots: Awaited<ReturnType<typeof slotsOf>> }): Promise<void> {
  // chi gioca resta: qui si guarda solo che cosa sa il sito delle partite
  site.memory = { ...night.site, playing: site.memory.playing }
  await db.slot.deleteMany()
  await db.slot.createMany({ data: night.slots.map(({ summary, ...row }) => ({ ...row, summary: summary ?? undefined })) })
}
