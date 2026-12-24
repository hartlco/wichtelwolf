import { test, expect, type Page } from '@playwright/test'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'
import { closeInstruction, openInstruction, roles, type Role } from '../src/shared.ts'

async function button(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).click()
}

async function draw(page: Page, name: string) {
  await page.getByLabel('Dein Name').fill(name)
  await button(page, 'Beitreten')
  await button(page, 'Rolle ziehen')
  await expect(page.locator('.secret h1')).toBeVisible()
  const role = await page.locator('.secret h1').innerText()
  await button(page, 'Gemerkt & verdecken')
  return role
}

test('private draws, placement with music, then one reveal per tap on the host', async ({ browser, page }) => {
  test.setTimeout(105000)
  const guest = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true })
  const second = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true })
  const clips: string[] = []
  const music: string[] = []
  const phoneAudio: string[] = []
  const errors: string[] = []
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        document.body.dataset.music = 'playing'
        this.addEventListener('ended', () => { document.body.dataset.music = 'stopped' })
      }
      start.apply(this, args)
    }
  })
  for (const p of [page, guest, second]) p.on('pageerror', e => errors.push(e.message))
  for (const p of [guest, second]) p.on('request', req => {
    if (req.url().includes('/audio/')) phoneAudio.push(req.url())
  })
  page.on('request', req => {
    if (req.url().endsWith('/audio/christmas.mp3')) music.push(req.url())
    else if (req.url().includes('/audio/')) clips.push(req.url().split('/').pop()!)
  })
  await page.goto('/')
  await button(page, 'Runde erstellen')
  await expect(page.locator('.qr')).toBeVisible()
  const png = PNG.sync.read(await page.locator('.qr').screenshot())
  const url = jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data
  expect(url).toBe(page.url())
  const code = await page.locator('.code').innerText()
  await guest.goto(url!)
  const firstRole = await draw(guest, 'Anna')
  await expect(page.getByText('Anna')).toBeVisible()
  await expect(page.getByText('Bescherung starten')).toBeDisabled()
  await guest.reload()
  await button(guest, 'Rolle ansehen')
  await expect(guest.locator('.secret h1')).toHaveText(firstRole)
  await button(guest, 'Wieder verdecken')
  await second.goto('/')
  await button(second, 'Runde beitreten')
  await second.getByLabel('Rundencode').fill(code.toLowerCase())
  await button(second, 'Weiter')
  const secondRole = await draw(second, 'Bert')
  expect(firstRole).not.toBe(secondRole)
  // The heading "Deine Wichtelrunde" always contains the role name "Wichtel".
  await expect(page.locator('.roster')).not.toContainText(firstRole)
  await expect(page.locator('.roster')).not.toContainText(secondRole)
  await button(page, 'Bescherung starten')
  await expect(page.locator('.intro')).toContainText('Ich bin bereit')
  await expect.poll(() => clips[0]).toBe('intro.mp3')
  await expect(page.locator('body')).toHaveAttribute('data-music', 'playing')
  const volume = page.getByRole('slider', { name: 'Weihnachtsmusik' })
  await volume.fill('50')
  const called: string[] = []
  for (let turn = 0; turn < 2; turn++) {
    await expect(page.locator('.stage .portrait')).toBeVisible({ timeout: turn === 0 ? 45000 : 13000 })
    const role = (await page.locator('.stage h1').innerText()).slice(0, -1) as Role
    called.push(role)
    const index = roles.indexOf(role)
    await expect.poll(() => clips.at(-1)).toBe('role-' + index + '.mp3')
    await expect(page.locator('body')).toHaveAttribute('data-music', 'playing')
    await expect(volume).toHaveValue('50')
    const [active, waiting] = role === firstRole ? [guest, second] : [second, guest]
    await expect(waiting.locator('.stage h1')).toHaveText(role + ',')
    await expect(waiting.getByText('Ich bin bereit')).toHaveCount(0)
    await expect(page.getByText('Ich bin bereit')).toHaveCount(0)
    await expect(active.getByText('Ich bin bereit')).toBeVisible()
    // Leave enough time for actual audio playback before simulating the return.
    await active.waitForTimeout(3600)
    await button(active, 'Ich bin bereit')
    await expect.poll(() => clips.at(-1)).toBe('cover-' + index + '.mp3')
    for (const p of [page, guest, second]) {
      await expect(p.locator('.stage .instruction')).toHaveText(closeInstruction)
      await expect(p.locator('.stage h1')).toHaveText(role + ',')
      await expect(p.getByText('Ich bin bereit', { exact: true })).toHaveCount(0)
    }
  }
  expect(called.sort()).toEqual([firstRole, secondRole].sort())
  for (const p of [page, guest, second]) {
    await expect(p.locator('.stage h1')).toHaveText('Augen auf!')
    await expect(p.locator('.reveal-name')).toHaveCount(0)
    await expect(p.getByRole('slider')).toHaveCount(0)
  }
  await expect.poll(() => clips.at(-1)).toBe('gather.mp3')
  await expect(page.locator('body')).toHaveAttribute('data-music', 'stopped')
  expect(music).toHaveLength(1)
  await button(page, 'Auspacken starten')
  const opened: string[] = []
  for (let n = 1; n <= 2; n++) {
    await expect(page.locator('.progress-num')).toHaveText('Paket ' + n + ' von 2')
    const role = (await page.locator('.stage h1').innerText()).slice(0, -1) as Role
    opened.push(role)
    await expect.poll(() => clips.at(-1)).toBe('open-' + roles.indexOf(role) + '.mp3')
    if (n === 1) await guest.reload()
    for (const p of [page, guest, second]) {
      await expect(p.locator('.stage h1')).toHaveText(role + ',')
      await expect(p.locator('.instruction')).toHaveText(openInstruction)
      await expect(p.locator('.reveal-name')).toHaveText(role === firstRole ? 'Anna' : 'Bert')
      if (p !== page) await expect(p.getByRole('button', { name: 'Weiter' })).toHaveCount(0)
    }
    await page.waitForTimeout(3600)
    if (n === 1) await page.reload()
    await expect(page.locator('.stage h1')).toHaveText(role + ',')
    await button(page, 'Weiter')
  }
  expect(opened.sort()).toEqual(called)
  for (const p of [page, guest, second]) await expect(p.locator('.stage h1')).toHaveText('Frohe Weihnachten!')
  await expect.poll(() => clips.at(-1)).toBe('finished.mp3')
  expect(clips).toHaveLength(9)
  expect(phoneAudio).toEqual([])
  expect(errors).toEqual([])
  await button(page, 'Runde beenden')
  await page.locator('dialog').getByText('Für alle beenden', { exact: true }).click()
  await expect(guest.getByText('Diese Runde wurde beendet.')).toBeVisible()
  await guest.close()
  await second.close()
})

test('the spoken guide can be played and stopped before the round', async ({page}) => {
  await page.goto('/')
  await button(page, 'So geht’s')
  const guide = page.waitForResponse('**/audio/guide.mp3')
  await button(page, 'Anleitung vorlesen')
  expect((await guide).ok()).toBe(true)
  await button(page, 'Vorlesen stoppen')
  await expect(page.getByText('Anleitung vorlesen')).toBeVisible()
  await button(page, 'Alles klar')
  await expect(page.locator('dialog')).toHaveCount(0)
})

test('the host can also participate privately on their device', async ({page}) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  await button(page, 'Runde erstellen')
  await button(page, 'Auf diesem Gerät mitspielen')
  const role = await draw(page, 'Mila')
  await expect(page.locator('.host')).toBeVisible()
  await expect(page.locator('.roster')).not.toContainText(role)
  await page.reload()
  await button(page, 'Meine Rolle')
  await button(page, 'Rolle ansehen')
  await expect(page.locator('.secret h1')).toHaveText(role)
  await button(page, 'Wieder verdecken')
  await button(page, 'Runde beenden')
  await page.locator('dialog').getByText('Für alle beenden', { exact: true }).click()
  await expect(page.locator('.hero')).toBeVisible()
})
