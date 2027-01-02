// Le regole finte: un negozio che va da solo (docs/TECNICA.md, 11). Alla pagina bastano `fakeRules` o `createFakeRules`; il negozio
// senza il filo serve ai comandi del terminale e alle prove.
export { EXAMPLES, PAGES, readPage, type Example, type Examples, type FakePage, type Show } from './pages'
export { MOMENTS } from './pages/customer'
export { FakeShop, type FakeGame } from './shop'
export { createFakeRules, fakeRules, type FakeRules } from './wire'
