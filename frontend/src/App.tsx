import { useRef, useState } from 'react'
import Dashboard from './components/Dashboard'
import Navbar from './components/Navbar'
import Landing from './components/Landing'
import useScrollReveal from './hooks/useScrollReveal'
import { analyzeFile, exportReport } from './api'
import type { DashboardData } from './types'
import './App.css'

const defaultTitle = (fileName: string) => {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
  const capitalized = base.replace(/\b\w/g, (c) => c.toUpperCase())
  return `Dashboard de ${capitalized}`
}

function App() {
  const [file, setFile] = useState<File | null>(null)
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState<'xlsx' | 'pdf' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [paletteIndex, setPaletteIndex] = useState(0)
  const latestRequest = useRef(0)
  useScrollReveal(Boolean(data))

  const run = async (selectedFile: File, sheetName?: string) => {
    const requestId = ++latestRequest.current
    setLoading(true)
    setError(null)
    try {
      const result = await analyzeFile(selectedFile, sheetName)
      if (requestId !== latestRequest.current) return
      if (!file || file !== selectedFile) {
        setTitle(defaultTitle(selectedFile.name))
      }
      setData(result)
      setFile(selectedFile)
      window.scrollTo({ top: 0, behavior: 'auto' })
    } catch (err) {
      if (requestId !== latestRequest.current) return
      setError(err instanceof Error ? err.message : 'Error desconocido')
    } finally {
      if (requestId === latestRequest.current) setLoading(false)
    }
  }

  const download = async (format: 'xlsx' | 'pdf') => {
    if (!file || !data || exporting || loading) return
    setExporting(format)
    setError(null)
    try {
      const blob = await exportReport(file, data.selectedSheet, format)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `dashboard-reporte.${format}`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo exportar')
    } finally {
      setExporting(null)
    }
  }

  const reset = () => {
    ++latestRequest.current
    setData(null)
    setFile(null)
    setError(null)
    setTitle('')
    setLoading(false)
    setExporting(null)
    setPaletteIndex(0)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  return (
    <div className="app">
      <a className="skip-link" href={data ? '#resumen' : '#subir-archivo'}>Saltar al contenido principal</a>
      <Navbar active={Boolean(data)} />
      {data && file ? (
        <>
          {error && <div className="global-notice" role="alert">{error}</div>}
          {loading && <div className="global-notice" role="status">Actualizando hoja…</div>}
          <Dashboard
            data={data}
            title={title}
            onTitleChange={setTitle}
            paletteIndex={paletteIndex}
            onPaletteChange={setPaletteIndex}
            onSheetChange={(sheet) => run(file, sheet)}
            onReset={reset}
            loading={loading}
            exporting={exporting}
            onExport={download}
          />
        </>
      ) : (
        <main>
          <Landing onFileSelected={(selected) => run(selected)} loading={loading} error={error} />
        </main>
      )}
      <footer className="site-footer no-print">
        <div className="page-container footer-inner">
          <span>© {new Date().getFullYear()} DASHBOARD · Hecho para explorar datos</span>
          <span>Los archivos se procesan temporalmente; no guardamos copias permanentes.</span>
          <a href={`${import.meta.env.BASE_URL}privacidad.html`}>Privacidad y cookies</a>
          <a href="#inicio">Volver arriba ↑</a>
        </div>
      </footer>
    </div>
  )
}

export default App
