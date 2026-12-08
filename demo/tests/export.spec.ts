import { expect, test } from '@playwright/test'

// Renders and encodes one full 6 s turn (180 frames) on the software
// rasterizer. That takes ~20 s on an idle box and more than a minute when
// other processes compete for the CPU, so give the whole test a generous
// budget and let the download event itself be bounded by it.
test('Download video saves a non-empty clip and then shows the share note', async ({ page }) => {
  test.setTimeout(240_000)
  // Phone width: the harder layout for the note, and a smaller canvas keeps software rendering quick.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('https://api.github.com/repos/**', (route) =>
    route.fulfill({ json: { stargazers_count: 1234 } }),
  )
  await page.goto('./')
  const button = page.getByRole('button', { name: 'Download video' })
  await expect(button).toBeVisible()

  const downloadPromise = page.waitForEvent('download', { timeout: 0 })
  await button.click()
  await expect(page.getByRole('button', { name: /Recording/ })).toBeDisabled()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/^coin-firebird\.(mp4|webm)$/)
  const path = await download.path()
  const { size } = await (await import('node:fs/promises')).stat(path)
  expect(size).toBeGreaterThan(1000)

  const note = page.locator('.share-note')
  // Visible on screen, not merely in the DOM: fully inside the viewport and not covered by the pause toggle.
  await expect(note).toBeVisible()
  await expect(note).toBeInViewport({ ratio: 1 })
  const noteBox = (await note.boundingBox())!
  const pauseBox = (await page.locator('.stage-pause').boundingBox())!
  expect(noteBox.x + noteBox.width <= pauseBox.x || noteBox.y + noteBox.height <= pauseBox.y).toBe(true)
  await expect(note.getByRole('link', { name: 'Post it on X' })).toHaveAttribute('href', /^https:\/\/x\.com\/intent\/post\?/)
  await expect(note.getByRole('link', { name: 'Star on GitHub' })).toHaveAttribute('href', 'https://github.com/hasuwini77/3d-logo-skill')
  await note.getByRole('button', { name: 'Dismiss' }).click()
  await expect(note).toHaveCount(0)
})
