import { test, expect } from '@playwright/test'
import path from 'node:path'

test('CSV upload, real API analysis, Excel and PDF download', async ({ page }) => {
  await page.goto('/')
  await page.locator('input[type="file"]').setInputFiles({
    name: 'ventas.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'Fecha,Ventas,Marca\\n2026-01-01,10,A\\n2026-01-02,20,B\\n2026-01-03,30,A\\n',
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
  await page.locator('input[type="file"]').setInputFiles({
    name: 'archivo.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('hello'),
  })
  await expect(page.getByRole('alert')).toContainText('Seleccioná un archivo Excel')
  await expect(page.locator('.dashboard')).toHaveCount(0)
})
