import { test, expect } from '@playwright/test'
import path from 'node:path'

test('CSV upload, real API analysis, Excel and PDF download', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('radio', { name: /En el servidor/ }).check()
  await page.locator('input[type="file"]').setInputFiles({
    name: 'ventas.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'Fecha,Ventas,Marca\n2026-01-01,10,A\n2026-01-02,20,B\n2026-01-03,30,A\n',
      'utf-8',
    ),
  })

  await expect(page.getByRole('textbox', { name: 'Nombre del dashboard' })).toHaveValue(
    'Dashboard de Ventas',
  )
  await expect(page.getByText('Vista previa de datos')).toBeVisible()
  await expect(page.getByText('60', { exact: true }).first()).toBeVisible()

  const excelDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar reporte Excel' }).click()
  expect((await excelDownload).suggestedFilename()).toBe('dashboard-reporte.xlsx')

  const pdfDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar reporte PDF' }).click()
  expect((await pdfDownload).suggestedFilename()).toBe('dashboard-reporte.pdf')

  await page.getByRole('button', { name: 'Subir otro archivo' }).click()
  await expect(page.getByRole('button', { name: 'Seleccionar archivo Excel o CSV' })).toBeVisible()
})

test('real bundled Excel file loads and chart is rendered', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('radio', { name: /En el servidor/ }).check()
  await page.locator('input[type="file"]').setInputFiles(
    path.resolve(process.cwd(), '../test_data.xlsx'),
  )
  await expect(page.getByRole('textbox', { name: 'Nombre del dashboard' })).toBeVisible()
  await expect(page.getByText('Vista previa de datos')).toBeVisible()
  await expect(page.locator('.kpi-card').first()).toBeVisible()
  await expect(page.locator('.chart-card').first()).toBeVisible()
})

test('upload extension errors are shown before hitting API', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('radio', { name: /En el servidor/ }).check()
  await page.locator('input[type="file"]').setInputFiles({
    name: 'archivo.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('hello'),
  })
  await expect(page.getByRole('alert')).toContainText('Seleccioná un archivo Excel')
  await expect(page.locator('.dashboard')).toHaveCount(0)
})


test('redesigned landing has sticky navigation, bento sections and scroll image sequence', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.site-navbar')).toHaveCSS('position', 'sticky')
  await expect(page.getByRole('heading', { level: 1, name: /Tus datos/i })).toBeVisible()
  await expect(page.locator('.features-bento .bento-card')).toHaveCount(4)
  await expect(page.locator('.applications-masonry .application-card')).toHaveCount(4)

  const sequence = page.locator('.sequence-image')
  await expect(sequence).toHaveAttribute('src', /frame-01\.svg/)
  await page.evaluate(() => {
    const section = document.querySelector('#proceso')
    if (!section) throw new Error('Falta la sección de secuencia')
    const offset = section.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: offset + window.innerHeight * 0.8, behavior: 'instant' })
  })
  await expect(sequence).toHaveAttribute('src', /frame-0[3-6]\.svg/)
  const navTop = await page.locator('.site-navbar').evaluate((element) => element.getBoundingClientRect().top)
  expect(navTop).toBeGreaterThanOrEqual(0)
  expect(navTop).toBeLessThan(3)
})

test('mobile layout has no horizontal overflow and upload stays accessible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Empezar gratis' })).toBeVisible()
  await page.getByRole('link', { name: 'Empezar gratis' }).click()
  await expect(page.getByRole('button', { name: 'Seleccionar archivo Excel o CSV' })).toBeVisible()
  const overflows = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  expect(overflows).toBe(false)
})

test('dashboard shows bento overview and accessible chart and data sections', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('radio', { name: /En el servidor/ }).check()
  await page.locator('input[type="file"]').setInputFiles(
    path.resolve(process.cwd(), '../test_data.xlsx'),
  )
  await expect(page.locator('.summary-bento')).toBeVisible()
  await expect(page.locator('.summary-overview')).toContainText('registros analizados')
  await expect(page.locator('.masonry-grid .chart-card').first()).toBeVisible()
  await expect(page.getByRole('region', { name: 'Vista previa de datos' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Paleta Índigo/ })).toBeVisible()
})
