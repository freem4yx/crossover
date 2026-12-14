import { expect, test } from '@playwright/test'

test.describe('Graph interactions', () => {
  test('wheel zoom changes the viewport and Reset restores it', async ({
    page,
  }) => {
    await page.goto('./')
    await page
      .getByRole('textbox', { name: 'Function 1', exact: true })
      .fill('sin(x)')

    const readViewport = () =>
      page.evaluate(() => {
        const raw = localStorage.getItem('crossover_state_crossover-account-1')
        return raw ? JSON.parse(raw).viewport : null
      })

    await expect
      .poll(async () => (await readViewport())?.scale ?? 0)
      .toBeGreaterThan(0)
    const initial = await readViewport()
    expect(initial).not.toBeNull()

    const canvas = page.locator('canvas')
    const box = await canvas.boundingBox()
    expect(box).not.toBeNull()
    if (!box) return
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.wheel(0, -400)
    await expect
      .poll(async () => (await readViewport())?.scale)
      .not.toBe(initial!.scale)

    await page.getByRole('button', { name: 'Reset', exact: true }).click()
    await expect
      .poll(async () => (await readViewport())?.scale)
      .toBeCloseTo(initial!.scale, 6)
    await expect
      .poll(async () => (await readViewport())?.cx)
      .toBeCloseTo(initial!.cx, 6)
  })

  test('adds/removes rows and switches inequality operators', async ({ page }) => {
    await page.goto('./')
    const first = page.getByRole('textbox', {
      name: 'Function 1',
      exact: true,
    })
    await first.fill('sin(x)')

    await page.getByRole('button', { name: /Add function/ }).click()
    const second = page.getByRole('textbox', {
      name: 'Function 2',
      exact: true,
    })
    await expect(second).toBeVisible()
    await second.fill('x^2')

    await page
      .getByRole('button', { name: 'Operator <=', exact: true })
      .nth(1)
      .click()
    await expect(
      page.getByRole('button', { name: 'Operator <=', exact: true }).nth(1),
    ).toHaveAttribute('data-variant', 'default')

    await page
      .getByRole('button', { name: 'Operator >=', exact: true })
      .nth(0)
      .click()
    await expect(
      page.getByRole('button', { name: 'Operator >=', exact: true }).nth(0),
    ).toHaveAttribute('data-variant', 'default')

    await page
      .getByRole('button', { name: 'Remove function 1', exact: true })
      .click()
    await expect(first).toHaveValue('x^2')
    await expect(
      page.getByRole('textbox', { name: 'Function 2', exact: true }),
    ).toHaveCount(0)

    await page.reload()
    await expect(
      page.getByRole('textbox', { name: 'Function 1', exact: true }),
    ).toHaveValue('x^2')
  })

  test('mobile viewport keeps controls and graph usable', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('./')
    const input = page.getByRole('textbox', {
      name: 'Function 1',
      exact: true,
    })
    await expect(input).toBeVisible()
    await input.fill('sin(x)')
    await expect(page.locator('canvas')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Tangent', exact: true }),
    ).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    )
    expect(overflow).toBe(false)
  })
})
