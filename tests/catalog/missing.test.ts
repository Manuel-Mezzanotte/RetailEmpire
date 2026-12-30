import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answer, countMissing, type Sources } from '../../scripts/rules/missing'

const chapter = [
  '## Il tempo',
  '**PA-01 · Entrare.** Si entra con nome e password. `fase 1 · guida 8`',
  '**PA-02 · 💡 Uscire.** Come in PA-01. `fase 1`',
  '**PA-03 · Le stagioni.** Sono quattro. `fase 2 · guida 14`',
  '**PA-04 · Niente pubblicità.** Il gioco non ne ha. `fase 1`',
  '**PA-E1 · Il salto di nove ore (guida 14).** Sono le 22:00.',
  '**PA-E2 · La settimana.** Nella guida lo dice la pagina della `fase 1`.',
].join('\n')
const plan = 'codice;giro;officina;anche\nPA-01;basi;Basi;\nPA-02;2;Sito e tablet;Regole\nPA-04;nessuno;nessuno;\n'
const sources = (change: Partial<Record<keyof Sources, string>> = {}): Sources => ({
  chapters: [{ name: 'docs/progetto/1.md', text: change.chapters ?? chapter }], plans: [{ name: 'docs/fasi/fase-1-regole.csv', text: change.plans ?? plan }],
  tests: [{ name: 'tests/rules/a.test.ts', text: change.tests ?? '' }], byEye: change.byEye ? [{ name: 'tests/rules/by-eye.json', text: change.byEye }] : [],
  later: change.later ? [{ name: 'tests/rules/later.json', text: change.later }] : [],
})
/** Una prova, com'è scritta in un file. Qui i nomi non stanno mai subito dopo `test(`, se no il comando li conterebbe davvero. */
const written = (name: string): string => `test('${name}', () => {})`
const codes = (change: Partial<Record<keyof Sources, string>>): string[] => {
  const { wrong, missing, examples } = countMissing(sources(change))
  assert.deepEqual(wrong, [])
  return [...missing.map(({ code }) => code), ...examples]
}

test('TECNICA 9: di una regola senza prova si leggono il giro e l’officina; di ciò che è di «nessuno» la prova non si cerca', () => {
  const count = countMissing(sources())
  assert.equal(count.rules, 2)
  assert.deepEqual(count.missing, [{ code: 'PA-01', round: 'basi', workshop: 'Basi' }, { code: 'PA-02', round: '2', workshop: 'Sito e tablet' }])
  assert.deepEqual(count.examples, ['PA-E1', 'PA-E2'])
  assert.equal(answer(count, 1, false).text, [
    'Fase 1: 2 regole da costruire, 2 senza prova.', 'basi · Basi (1)', '  PA-01', 'giro 2 · Sito e tablet (1)', '  PA-02',
    'Esempi che devono tornare, senza prova (2)', '  PA-E1 PA-E2',
  ].join('\n'))
})

test('TECNICA 9: una regola ha la sua prova se il suo codice sta all’inizio del nome, anche con altri', () => {
  assert.deepEqual(codes({ tests: written('PA-01: si entra') }), ['PA-02', 'PA-E1', 'PA-E2'])
  assert.deepEqual(codes({ tests: `${written('PA-01, PA-02 e PA-E1: l\\\'uscita')}\n  ${written('PA-E2: i giorni').replaceAll("'", '`')}` }), [])
  assert.deepEqual(codes({ tests: written('PA-01: si entra').replaceAll("'", '"') }), ['PA-02', 'PA-E1', 'PA-E2'])
  // non sono prove: un commento, una prova saltata, un'espressione regolare, un codice in mezzo alla frase
  const entry = written('PA-01: si entra')
  for (const text of [`// ${entry}`, `  // ${entry}`, entry.replace('test(', 'test.skip('), entry.replace('test(', '/a/.test('), written('si entra (PA-01): con la password')]) {
    assert.deepEqual(codes({ tests: text }), ['PA-01', 'PA-02', 'PA-E1', 'PA-E2'], text)
  }
})

test('TECNICA 9: ciò che si giudica a occhio ha un perché; un esempio può aspettare la fase in cui vale', () => {
  assert.deepEqual(codes({ byEye: '{ "PA-01": "si guarda" }', later: '{ "PA-E1": { "from": 2, "why": "manca il frigo" } }' }), ['PA-02', 'PA-E2'])
  assert.match(answer(countMissing(sources({ byEye: '{ "PA-01": "si guarda" }' })), 1, false).text, /Da guardare a occhio \(1\)\n {2}PA-01: si guarda$/)
  // anche un esempio si può giudicare a occhio
  assert.deepEqual(codes({ byEye: '{ "PA-E1": "si guarda" }' }), ['PA-01', 'PA-02', 'PA-E2'])
  // arrivata quella fase l'esempio si chiede di nuovo
  assert.deepEqual(codes({ later: '{ "PA-E1": { "from": 1, "why": "manca il frigo" } }' }), ['PA-01', 'PA-02', 'PA-E1', 'PA-E2'])
})

test('TECNICA 9: con --all ci si ferma se manca qualcosa, senza no', () => {
  const left = countMissing(sources()), done = countMissing(sources({ tests: `${written('PA-01, PA-02: tutto')}\n${written('PA-E1, PA-E2: gli esempi')}` }))
  assert.equal(answer(left, 1, false).stop, false)
  assert.equal(answer(left, 1, true).stop, true)
  assert.match(answer(left, 1, true).text, /La fase 1 non è finita: mancano le prove di 2 regole e di 2 esempi\.$/)
  assert.deepEqual(answer(done, 1, true), { text: 'Fase 1: 2 regole da costruire, tutte con la loro prova.', stop: false })
  // anche un solo esempio
  assert.equal(answer(countMissing(sources({ tests: written('PA-01, PA-02, PA-E1: quasi tutto') })), 1, true).stop, true)
})

test('TECNICA 9: se i documenti e le prove non vanno d’accordo ci si ferma sempre, e si legge dove', () => {
  const cases: [change: Partial<Record<keyof Sources, string>>, message: RegExp][] = [
    [{ plans: plan.replace('PA-02;2;Sito e tablet;Regole\n', '') }, /fase-1-regole\.csv: manca PA-02, che nei capitoli è della fase 1/],
    [{ plans: `${plan}PA-09;1;Regole;\n` }, /riga 5: nei capitoli PA-09 non c'è/],
    [{ plans: `${plan}PA-03;1;Regole;\n` }, /riga 5: nei capitoli PA-03 è della fase 2/],
    [{ plans: `${plan}PA-01;basi;Basi;\n` }, /riga 5: PA-01 c'è già/],
    [{ plans: plan.replace('Basi', 'Base') }, /riga 2: «Base» non è un'officina/],
    [{ plans: plan.replace(';2;', ';6bis;') }, /riga 3: «6bis» non è un giro/],
    [{ plans: plan.replace('giro', 'turno') }, /la prima riga dev'essere «codice;giro;officina;anche»/],
    [{ chapters: chapter.replace(' `fase 1 · guida 8`', '') }, /1\.md, riga 2: PA-01 non dice da quale fase c'è/],
    [{ chapters: `${chapter}\n**PA-01 · Di nuovo.** \`fase 1\`` }, /1\.md, riga 8: PA-01 c'è già/],
    [{ tests: written('PA-77: non esiste') }, /a\.test\.ts: «PA-77: non esiste»: nei capitoli PA-77 non c'è/],
    [{ tests: written('PA-01 senza i due punti') }, /prima dei due punti vanno solo i codici/],
    [{ byEye: '{ "PA-01": "" }' }, /by-eye\.json: di PA-01 manca il perché/],
    [{ byEye: '{ "PA-E9": "si guarda" }' }, /by-eye\.json: nei capitoli PA-E9 non c'è/],
    [{ byEye: '{ "PA-01" }' }, /by-eye\.json: non si legge/],
    [{ later: '{ "PA-01": { "from": 2, "why": "dopo" } }' }, /later\.json: PA-01 non è un esempio dei capitoli/],
    [{ later: '{ "PA-E1": 2 }' }, /later\.json: di PA-E1 servono «from», la fase da cui vale, e «why»/],
  ]
  for (const [change, message] of cases) {
    const count = countMissing(sources(change))
    assert.equal(count.wrong.length, 1, `${message}: ${count.wrong.join(' | ')}`)
    assert.match(count.wrong[0], message)
    assert.deepEqual(answer(count, 1, false).stop, true)
  }
})
