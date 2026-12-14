import { expect, test } from '@playwright/test'

test.describe('Shared graph links', () => {
  test('copies a link that restores the graph in a clean browser context', async ({
    page,
    context,
    browser,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])

    await page.goto('./')
    await page
      .getByRole('textbox', { name: 'Function 1', exact: true })
      .fill('sin(x)')
    await page.getByRole('button', { name: /Add function/ }).click()
    await page
      .getByRole('textbox', { name: 'Function 2', exact: true })
      .fill('x^2')
    await page
      .getByRole('button', { name: 'Operator <=', exact: true })
      .nth(1)
      .click()

    await page.getByRole('button', { name: 'Share', exact: true }).click()
    await expect(page.getByText('Link copied')).toBeVisible()

    const link = await page.evaluate(() => navigator.clipboard.readText())
    expect(link).toContain('#graph=')

    const fresh = await browser.newContext()
    const freshPage = await fresh.newPage()
    await freshPage.goto(link)

    await expect(
      freshPage.getByRole('textbox', { name: 'Function 1', exact: true }),
    ).toHaveValue('sin(x)')
    await expect(
      freshPage.getByRole('textbox', { name: 'Function 2', exact: true }),
    ).toHaveValue('x^2')
    await expect(
      freshPage
        .getByRole('button', { name: 'Operator <=', exact: true })
        .nth(1),
    ).toHaveAttribute('data-variant', 'default')
    await expect(
      freshPage.getByText('Shared graph — your own formulas are unchanged.'),
    ).toBeVisible()

    // Saving the shared graph creates a separate account and keeps it after reload.
    await freshPage
      .getByRole('button', { name: 'Save as new account', exact: true })
      .click()
    await expect(
      freshPage.getByText('Shared graph — your own formulas are unchanged.'),
    ).toHaveCount(0)
    await expect(freshPage).not.toHaveURL(/#graph=/)
    await freshPage.reload()
    await expect(
      freshPage.getByRole('textbox', { name: 'Function 1', exact: true }),
    ).toHaveValue('sin(x)')
    await fresh.close()
  })

  test('opening a share link keeps the current account graph intact', async ({
    page,
    context,
    browser,
  }) => {
    await page.goto('./')
    const baseUrl = page.url()

    // Generate a share link for cos(x) in another browser context.
    const source = await browser.newContext()
    await source.grantPermissions(['clipboard-read', 'clipboard-write'])
    const sourcePage = await source.newPage()
    await sourcePage.goto(baseUrl)
    await sourcePage
      .getByRole('textbox', { name: 'Function 1', exact: true })
      .fill('cos(x)')
    await sourcePage.getByRole('button', { name: 'Share', exact: true }).click()
    await expect(sourcePage.getByText('Link copied')).toBeVisible()
    const link = await sourcePage.evaluate(() => navigator.clipboard.readText())
    await source.close()

    // This browser account has its own saved graph.
    await page
      .getByRole('textbox', { name: 'Function 1', exact: true })
      .fill('sin(x)')
    await expect
      .poll(async () =>
        page.evaluate(() =>
          localStorage.getItem('crossover_state_crossover-account-1'),
        ),
      )
      .toContain('sin(x)')

    const secondPage = await context.newPage()
    await secondPage.goto(link)
    const dialog = secondPage.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(
      dialog.getByRole('heading', { name: 'Open shared graph?' }),
    ).toBeVisible()
    await expect(
      secondPage.getByText(/This account already has formulas/),
    ).toBeVisible()
    await expect
      .poll(async () =>
        secondPage.evaluate(() =>
          localStorage.getItem('crossover_state_crossover-account-1'),
        ),
      )
      .toContain('sin(x)')

    await dialog
      .getByRole('button', { name: 'Open shared graph', exact: true })
      .click()
    await expect(
      secondPage.getByRole('textbox', { name: 'Function 1', exact: true }),
    ).toHaveValue('cos(x)')
    await expect(
      secondPage.getByText('Shared graph — your own formulas are unchanged.'),
    ).toBeVisible()
    await expect
      .poll(async () =>
        secondPage.evaluate(() =>
          localStorage.getItem('crossover_state_crossover-account-1'),
        ),
      )
      .toContain('sin(x)')

    await secondPage
      .getByRole('button', { name: 'Back to my account', exact: true })
      .click()
    await expect(
      secondPage.getByRole('textbox', { name: 'Function 1', exact: true }),
    ).toHaveValue('sin(x)')
    await secondPage.reload()
    await expect(
      secondPage.getByRole('textbox', { name: 'Function 1', exact: true }),
    ).toHaveValue('sin(x)')
    await secondPage.close()
  })

  test('a malformed share link falls back to the normal app', async ({ page }) => {
    await page.goto('./#graph=broken')
    await expect(
      page.getByRole('textbox', { name: 'Function 1', exact: true }),
    ).toHaveValue('')
    await expect(
      page.getByText('Shared graph — your own formulas are unchanged.'),
    ).toHaveCount(0)
  })
})
