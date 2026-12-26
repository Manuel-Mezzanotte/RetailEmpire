// Una parte delle storie di stories.random.ts, in un processo a parte. Per leggerne una sola, passo per passo:
// node --import tsx tests/save/some-stories.ts <quale tempo, da 0> <seme>
import { KINDS, Story } from './story'

export interface Part {
  readonly damages: readonly string[]
  readonly notes: Readonly<Record<string, number>>
}

const [first, second] = process.argv.slice(2).map(Number)
if (process.send) {
  const parts: Part[] = []
  for (const { stories, weather } of KINDS) {
    const damages: string[] = [], notes: Record<string, number> = {}
    for (let seed = first + 1; seed <= stories; seed += second) {
      const outcome = await new Story(seed, weather).run()
      for (const damage of outcome.damages) damages.push(`seme ${seed}, ${damage}`)
      for (const [what, times] of Object.entries(outcome.notes)) notes[what] = (notes[what] ?? 0) + times
    }
    parts.push({ damages, notes })
  }
  process.send(parts)
} else {
  const story = new Story(second, KINDS[first].weather)
  await story.run()
  console.log(story.log.join('\n'))
}
