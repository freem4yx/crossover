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
      freshPage.getByText('Shared graph — not saved to this account.'),
    ).toBeVisible()

    // Saving the shared graph makes it a regular saved account state.
    await freshPage
      .getByRole('button', { name: 'Save to this account', exact: true })
      .click()
    await expect(
      freshPage.getByText('Shared graph — not saved to this account.'),
    ).toHaveCount(0)
    await expect(freshPage).not.toHaveURL(/#graph=/)
    await freshPage.reload()
    await expect(
      freshPage.getByRole('textbox', { name: 'Function 1', exact: true }),
    ).toHaveValue('sin(x)')
    await fresh.close()
  })

  test('a malformed share link falls back to the normal app', async ({ page }) => {
    await page.goto('./#graph=broken')
    await expect(
      page.getByRole('textbox', { name: 'Function 1', exact: true }),
    ).toHaveValue('')
    await expect(
      page.getByText('Shared graph — not saved to this account.'),
    ).toHaveCount(0)
  })
})
