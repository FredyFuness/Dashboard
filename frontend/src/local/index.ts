import { readLocalFile } from './read'
import { buildLocalDashboard } from './analyze'
import { localExcelReport, localPdfReport } from './export'

/** Local analysis: only browser File APIs. No network, cookies or persistence. */
export async function analyzeLocalFile(file: File, sheet?: string) {
  const table = await readLocalFile(file, sheet)
  return buildLocalDashboard(table)
}

export function exportLocalReport(
  dashboard: Awaited<ReturnType<typeof analyzeLocalFile>>,
  format: 'xlsx' | 'pdf',
): Blob {
  return format === 'pdf' ? localPdfReport(dashboard) : localExcelReport(dashboard)
}
