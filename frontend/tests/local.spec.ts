import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

test('default mode analyzes CSV and exports PDF/XLSX without API requests', async ({ page }) => {
  const uploaded: string[] = []
  page.on('request', req => {
    if (/\/api\/(analyze|export)/.test(req.url())) uploaded.push(req.url())
  })
  await page.goto('/')
  await expect(page.getByRole('radio', { name: /En mi navegador/ })).toBeChecked()

  await page.locator('input[type="file"]').setInputFiles({
    name: 'ventas.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Fecha,Ventas,Marca\n2026-01-01,10,A\n2026-01-02,20,B\n2026-01-03,30,A\n'),
  })
  await expect(page.locator('.workspace-description')).toContainText('no fue enviada al servidor')
  await expect(page.locator('.summary-main-number')).toHaveText('3')
  await expect(page.locator('.kpi-main').first()).toContainText('60')

  const excelDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: /Descargar reporte Excel/ }).click()
  const excel = await excelDownload
  expect(excel.suggestedFilename()).toBe('dashboard-reporte.xlsx')
  const excelBytes = await readFile(await excel.path())
  expect(excelBytes.subarray(0, 2).toString()).toBe('PK')

  const pdfDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: /Descargar reporte PDF/ }).click()
  const pdf = await pdfDownload
  expect(pdf.suggestedFilename()).toBe('dashboard-reporte.pdf')
  const pdfBytes = await readFile(await pdf.path())
  expect(pdfBytes.subarray(0, 5).toString()).toBe('%PDF-')
  expect(uploaded).toEqual([])

  // Local XLSX output is a real re-importable workbook (3 sheets).
  await page.getByRole('button', { name: /Subir otro archivo/ }).click()
  await page.locator('input[type="file"]').setInputFiles({
    name: 'reporte.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: excelBytes,
  })
  await expect(page.locator('.workspace-description')).toContainText('no fue enviada al servidor')
  await expect(page.getByRole('combobox', { name: 'Hoja del Excel' })).toBeVisible()
  await expect(page.locator('.summary-main-number')).toHaveText('1')
  expect(uploaded).toEqual([])
})

test('local Excel imports repository sample without transmitting file content', async ({ page }) => {
  const apiCalls: string[] = []
  page.on('request', req => {
    if (req.url().includes('/api/')) apiCalls.push(req.url())
  })
  await page.goto('/')
  await page.locator('input[type="file"]').setInputFiles(
    path.resolve(process.cwd(), '../test_data.xlsx'),
  )
  await expect(page.locator('.workspace-description')).toContainText('no fue enviada al servidor')
  await expect(page.locator('.kpi-card').first()).toBeVisible()
  await expect(page.locator('.chart-card').first()).toBeVisible()
  expect(apiCalls).toEqual([])
})

test('local mode never falls back to server for a corrupt workbook', async ({ page }) => {
  const apiCalls: string[] = []
  page.on('request', req => {
    if (req.url().includes('/api/')) apiCalls.push(req.url())
  })
  await page.goto('/')
  await page.locator('input[type="file"]').setInputFiles({
    name: 'corrupto.xlsx',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('fake Excel, not ZIP'),
  })
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.locator('.dashboard')).toHaveCount(0)
  expect(apiCalls).toEqual([])
  await expect(page.getByRole('radio', { name: /En mi navegador/ })).toBeChecked()
})

test('terms of use describe both data flows and respect privacy', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Términos de uso' }).first()).toBeVisible()
  await page.getByRole('link', { name: 'Términos de uso' }).first().click()
  await expect(page).toHaveURL(/\/Dashboard\/terminos\.html$/)
  await expect(page.getByRole('heading', { name: 'Términos de uso' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Responsabilidades de quien utiliza Dashboard/ })).toBeVisible()
  await expect(page.getByText(/análisis local/).first()).toBeVisible()
  expect(await page.context().cookies()).toHaveLength(0)
})
