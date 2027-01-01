import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

// Un errore non si ingoia (docs/TECNICA.md, 8). `no-empty` lascerebbe passare un `catch` con dentro solo un commento.
const EMPTY_CATCH = {
  selector: 'CatchClause > BlockStatement[body.length=0]',
  message: 'Un errore non si ingoia: rilancialo, o passalo a report() (TECNICA.md, 8).',
}

// Un numero di gioco viene dal catalogo (docs/TECNICA.md, 4). Nelle regole a mano si scrivono solo 0, 1, 2 e −1.
const NUMBER_MESSAGE = 'Un numero di gioco viene da src/catalog: qui a mano si scrivono solo 0, 1, 2 e −1 (TECNICA.md, 3 e 4).'
const HAND_WRITTEN_NUMBERS = [
  { selector: 'Literal[raw=/^[0-9.]/]:not([value=0]):not([value=1]):not([value=2])', message: NUMBER_MESSAGE },
  { selector: "UnaryExpression[operator='-'] > Literal[value=2]", message: NUMBER_MESSAGE },
  { selector: "UnaryExpression[operator='-'] > Literal[value=0]", message: 'Lo stato non può contenere −0 (tecnica/regole.md, 3).' },
]

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  // .worktrees: le altre copie di lavoro. ESLint di suo non le salta, e dalla cartella principale controllerebbe tutto.
  globalIgnores(['.next/**', '.showcase/**', 'out/**', 'dist/**', 'next-env.d.ts', '.worktrees/**', '.bozze/**', 'src/generated/**', 'src/catalog/generated/**']),
  { rules: { 'no-restricted-syntax': ['error', EMPTY_CATCH] } },
  {
    files: ['**/*.{ts,tsx,mts}'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      // Un'attesa di cui nessuno guarda l'esito: si usa `await`, oppure `.catch(report)`. `void` non basta, la nasconde.
      '@typescript-eslint/no-floating-promises': [
        'error',
        { ignoreVoid: false, allowForKnownSafeCalls: [{ from: 'package', name: ['test', 'it', 'suite', 'describe'], package: 'node:test' }] },
      ],
      // La stessa cosa, nascosta in una funzione data a chi non aspetta: `onClick={async () => …}`, `forEach(async …)`.
      '@typescript-eslint/no-misused-promises': 'error',
    },
  },
  { files: ['src/rules/**/*.ts'], rules: { 'no-restricted-syntax': ['error', EMPTY_CATCH, ...HAND_WRITTEN_NUMBERS] } },
])
