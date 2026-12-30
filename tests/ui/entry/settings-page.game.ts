// «Impostazioni» dal menu, senza una partita aperta (SC-150): le stesse pagine che si trovano giocando, e i suoni si sentono anche da qui.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { somebody } from '../../server/somebody'
import { withPage } from '../../setup/browser'
import { EAR } from '../ear'
import { button, signUp } from './entry-page'

test('SC-150, SC-155, SC-156: dal menu «Impostazioni» comincia da «Gioco», in «Suoni» lasciando una barra si sente l’esempio, e da «Account» si esce', () =>
  withPage('/', async (page) => {
    await page.addInitScript({ content: EAR })
    await page.reload()
    const who = somebody(), pages = page.getByRole('navigation', { name: 'Pagine' }), open = (name: string) => pages.getByRole('button', { name, exact: true }).click()
    await signUp(page, who)
    await button(page, 'Impostazioni').click()
    assert.deepEqual(await pages.getByRole('button').allInnerTexts(), ['Gioco', 'Suoni', 'Comandi', 'Account'])
    await page.getByText('Qualità grafica').waitFor()

    await open('Suoni')
    const till = page.getByRole('slider', { name: 'Casse', exact: true })
    await page.waitForTimeout(1_000)
    assert.equal(await page.evaluate<number>('window.loudest()'), 0)
    await till.focus()
    await page.keyboard.press('ArrowLeft')
    await till.blur()
    await page.waitForFunction(() => (window as unknown as { loudest(): number }).loudest() > 0.01, undefined, { timeout: 5_000 })

    // Esc riporta al menu, e la volta dopo si ricomincia da «Gioco»
    await page.keyboard.press('Escape')
    await button(page, 'Impostazioni').click()
    await open('Account')
    await page.getByText(who.email).waitFor()
    await button(page, 'Esci dall’account').click()
    await button(page, 'Accedi').waitFor()
  }))
