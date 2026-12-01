import axios from 'axios'
import type { DashboardData } from './types'

const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:8000'

const makeForm = (file: File, sheetName?: string) => {
  const form = new FormData()
  form.append('file', file)
  if (sheetName) form.append('sheet_name', sheetName)
  return form
}

const apiError = (err: unknown): Error => {
  if (axios.isAxiosError(err)) {
    const detail: unknown = err.response?.data?.detail
    if (typeof detail === 'string') return new Error(detail)
    if (err.response?.status === 413) return new Error('El archivo supera el límite permitido.')
  }
  return new Error('No se pudo conectar con el servidor. Revisá el servicio e intentá de nuevo.')
}

export async function analyzeFile(file: File, sheetName?: string): Promise<DashboardData> {
  try {
    const { data } = await axios.post<DashboardData>(
      `${API_BASE}/api/analyze`, makeForm(file, sheetName),
    )
    return data
  } catch (err) {
    throw apiError(err)
  }
}

export async function exportReport(
  file: File,
  sheetName: string,
  format: 'xlsx' | 'pdf',
): Promise<Blob> {
  const form = makeForm(file, sheetName)
  form.append('report_format', format)
  try {
    const { data } = await axios.post<Blob>(`${API_BASE}/api/export`, form, {
      responseType: 'blob',
    })
    return data
  } catch (err) {
    throw apiError(err)
  }
}
