import type { DashboardData } from './types'

// Native fetch avoids the axios/follow-redirects dependency chain.
const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:8000'
const REQUEST_TIMEOUT_MS = 90_000

const makeForm = (file: File, sheetName?: string) => {
  const form = new FormData()
  form.append('file', file)
  if (sheetName) form.append('sheet_name', sheetName)
  return form
}

const request = async (path: string, form: FormData): Promise<Response> => {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      body: form,
      mode: 'cors',
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    })
    if (!response.ok) {
      let message = response.status === 429
        ? 'Demasiadas solicitudes. Intentá de nuevo en un minuto.'
        : response.status === 413
          ? 'El archivo supera el límite permitido.'
          : 'No se pudo completar la operación.'

      try {
        const payload: unknown = await response.json()
        if (payload && typeof payload === 'object' && 'detail' in payload) {
          const detail = (payload as { detail: unknown }).detail
          if (typeof detail === 'string') message = detail
        }
      } catch {
        // Never expose raw HTML or server responses to the UI.
      }
      throw new Error(message)
    }
    return response
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('La solicitud superó el tiempo de espera. Intentá de nuevo.')
    }
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar con el servidor. Comprobá tu conexión e intentá nuevamente.')
    }
    throw error
  } finally {
    window.clearTimeout(timeout)
  }
}

export async function analyzeFile(file: File, sheetName?: string): Promise<DashboardData> {
  const response = await request('/api/analyze', makeForm(file, sheetName))
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('El servidor devolvió una respuesta inesperada.')
  }
  return (await response.json()) as DashboardData
}

export async function exportReport(
  file: File,
  sheetName: string,
  format: 'xlsx' | 'pdf',
): Promise<Blob> {
  const form = makeForm(file, sheetName)
  form.append('report_format', format)
  const response = await request('/api/export', form)
  const contentType = response.headers.get('content-type') ?? ''
  const expected = format === 'pdf'
    ? 'application/pdf'
    : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  if (!contentType.includes(expected)) {
    throw new Error('El servidor no devolvió un reporte válido.')
  }
  return response.blob()
}
