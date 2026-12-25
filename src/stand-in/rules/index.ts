// Le regole finte: un negozio che va da solo (docs/TECNICA.md, 11). Alla pagina bastano `fakeRules` o `createFakeRules`; il negozio
// senza il filo serve ai comandi del terminale e alle prove.
export { PAGES, readPage, type Example, type FakePage } from './pages'
export { FakeShop } from './shop'
export { createFakeRules, fakeRules, type FakeRules } from './wire'
