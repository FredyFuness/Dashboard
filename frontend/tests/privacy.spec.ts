import { test, expect } from '@playwright/test'

test('privacy policy is accessible and no tracking cookies are set', async ({ page }) => {
  const thirdPartyRequests: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (url.startsWith('https://') && !url.startsWith('https://localhost:')) {
      thirdPartyRequests.push(url)
    }
  })

  await page.goto('/')
  const csp = page.locator('meta[http-equiv="Content-Security-Policy"]')
  await expect(csp).toHaveAttribute('content', /script-src 'self'/)
  await expect(page.getByText(/Modo local: tu archivo se analiza en este dispositivo/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Privacidad y cookies', exact: true })).toBeVisible()

  expect(await page.context().cookies()).toHaveLength(0)
  expect(thirdPartyRequests).toEqual([])

  await page.getByRole('link', { name: 'Privacidad y cookies', exact: true }).click()
  await expect(page).toHaveURL(/\/Dashboard\/privacidad\.html$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Privacidad y cookies' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Cookies y tecnologías similares/ })).toBeVisible()
  await expect(page.getByText(/no instala cookies propias/)).toBeVisible()
  expect(await page.context().cookies()).toHaveLength(0)

  await page.getByRole('link', { name: 'Volver a Dashboard' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /Tus datos/ })).toBeVisible()
})

test('security controls preserve CSV uploads and downloads', async ({ page }) => {
  await page.goto('/')
  await page.locator('input[type="file"]').setInputFiles({
    name: 'datos.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Categoría,Ventas\nA,100\nB,200\n'),
  })
  await expect(page.locator('.summary-overview')).toContainText('2')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar reporte PDF' }).click()
  expect((await downloadPromise).suggestedFilename()).toBe('dashboard-reporte.pdf')
})
