import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test.describe('Graph export', () => {
  test('downloads a PNG image and a CSV table for the current graph', async ({
    page,
  }) => {
    await page.goto('./')
    await page
      .getByRole('textbox', { name: 'Function 1', exact: true })
      .fill('sin(x)')

    const pngButton = page.getByRole('button', {
      name: 'Download PNG',
      exact: true,
    })
    await expect(pngButton).toBeEnabled()
    const pngDownloadPromise = page.waitForEvent('download')
    await pngButton.click()
    const pngDownload = await pngDownloadPromise
    expect(pngDownload.suggestedFilename()).toBe('crossover-graph.png')
    const pngPath = await pngDownload.path()
    expect(pngPath).not.toBeNull()
    const png = await readFile(pngPath as string)
    expect(png.length).toBeGreaterThan(1000)
    expect([...png.subarray(0, 8)]).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ])

    const csvButton = page.getByRole('button', {
      name: 'Download CSV',
      exact: true,
    })
    await expect(csvButton).toBeEnabled()
    const csvDownloadPromise = page.waitForEvent('download')
    await csvButton.click()
    const csvDownload = await csvDownloadPromise
    expect(csvDownload.suggestedFilename()).toBe('crossover-values.csv')
    const csvPath = await csvDownload.path()
    expect(csvPath).not.toBeNull()
    const csv = await readFile(csvPath as string, 'utf8')
    const lines = csv.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/)
    expect(lines[0]).toBe('x,sin(x)')
    expect(lines[1]).toBe('-10,0.54402111')
    expect(lines[lines.length - 1]).toBe('10,-0.54402111')
    expect(lines).toHaveLength(103)
  })

  test('CSV export is disabled when there are no formulas', async ({ page }) => {
    await page.goto('./')
    await expect(
      page.getByRole('button', { name: 'Download CSV', exact: true }),
    ).toBeDisabled()
  })
})
