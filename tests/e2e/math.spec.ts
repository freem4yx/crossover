import { expect, test } from '@playwright/test'

test.describe('Math extensions', () => {
  test('shows the active curve slope at the cursor', async ({ page }) => {
    await page.goto('./')
    await page
      .getByRole('textbox', { name: 'Function 1', exact: true })
      .fill('sin(x)')

    const canvas = page.locator('canvas')
    const box = await canvas.boundingBox()
    expect(box).not.toBeNull()
    if (!box) return

    // Default viewport is x ∈ [-10, 10], so the canvas center is x = 0.
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page.getByText('slope = 1')).toBeVisible()
  })

  test('supports log and exp formulas in the UI', async ({ page }) => {
    await page.goto('./')
    const input = page.getByRole('textbox', { name: 'Function 1', exact: true })
    await input.fill('log(x) + exp(x)')
    await expect(page.getByText(/Could not parse|Unknown/)).toHaveCount(0)
    await page.getByRole('button', { name: /Add function/ }).click()
    await page
      .getByRole('textbox', { name: 'Function 2', exact: true })
      .fill('asin(x)')
    await expect(page.getByText(/Could not parse|Unknown/)).toHaveCount(0)
    await input.fill('log(x)')
    await expect(page.getByText(/Could not parse|Unknown/)).toHaveCount(0)
  })
})
