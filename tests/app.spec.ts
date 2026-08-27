import { expect, test } from '@playwright/test'

test('renders the campaign workspace without browser errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('./')

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Open climate data index')
  await expect(page.getByRole('heading', { name: 'Milestones' })).toBeVisible()
  await expect(page.getByText('Two contracts.')).toBeVisible()
  expect(errors).toEqual([])
})

test('offers four wallet providers', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Connect', exact: true }).click()

  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('dialog').getByRole('button')).toHaveCount(5)
  await expect(page.getByText('4 wallet providers')).toBeVisible()
})

test('keeps the mobile workspace inside the viewport', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'mobile-specific assertion')
  await page.goto('./')

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
  await expect(page.getByRole('heading', { name: 'Milestones' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Ledger activity' })).toBeVisible()
})
