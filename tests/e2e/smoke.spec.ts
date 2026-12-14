import { expect, test } from '@playwright/test'

test.describe('CrossOver smoke', () => {
  test('main scenario: formula renders, error is shown, data survives reload', async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push(error.message))

    await page.goto('./')
    const input = page.getByRole('textbox', { name: 'Function 1', exact: true })
    await expect(input).toBeVisible()

    // Entering a formula draws the curve on the canvas.
    await input.fill('sin(x)')
    await expect
      .poll(async () =>
        page.locator('canvas').evaluate((canvas) => {
          const ctx = (canvas as HTMLCanvasElement).getContext('2d')
          if (!ctx) return 0
          const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
          let pixels = 0
          for (let i = 0; i < data.length; i += 4) {
            if (
              data[i] < 60 &&
              data[i + 1] > 150 &&
              data[i + 1] < 210 &&
              data[i + 2] > 190
            ) {
              pixels += 1
            }
          }
          return pixels
        }),
      )
      .toBeGreaterThan(50)

    // Invalid formula shows a helpful error and does not crash the app.
    await input.fill('sin(')
    await expect(page.getByText('Missing ")"')).toBeVisible()

    // State is persisted per account in localStorage and survives a reload.
    await input.fill('cos(x)')
    await expect
      .poll(async () =>
        page.locator('canvas').evaluate((canvas) => {
          const ctx = (canvas as HTMLCanvasElement).getContext('2d')
          if (!ctx) return 0
          const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
          let pixels = 0
          for (let i = 0; i < data.length; i += 4) {
            if (
              data[i] < 60 &&
              data[i + 1] > 150 &&
              data[i + 1] < 210 &&
              data[i + 2] > 190
            ) {
              pixels += 1
            }
          }
          return pixels
        }),
      )
      .toBeGreaterThan(50)
    await page.reload()
    await expect(
      page.getByRole('textbox', { name: 'Function 1', exact: true }),
    ).toHaveValue('cos(x)')

    expect(errors).toEqual([])
  })

  test('accounts do not see each other records', async ({ page }) => {
    await page.goto('./')
    await page
      .getByRole('textbox', { name: 'Function 1', exact: true })
      .fill('sin(x)')

    // Switch to the second demo account (Alex).
    await page.getByRole('button', { name: 'Accounts' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Switch' }).first().click()
    await expect(
      page.getByRole('textbox', { name: 'Function 1', exact: true }),
    ).toHaveValue('')

    // Switch back to the first demo account: its formula is still there.
    await page.getByRole('button', { name: 'Accounts' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Switch' })
      .first()
      .click()
    await expect(
      page.getByRole('textbox', { name: 'Function 1', exact: true }),
    ).toHaveValue('sin(x)')
  })
})
