import type { DashboardData } from '../types'
import { PALETTES } from '../palettes'
import KpiCard from './KpiCard'
import ChartCard from './ChartCard'
import InsightsPanel from './InsightsPanel'

interface Props {
  data: DashboardData
  processingMode: 'local' | 'server'
  title: string
  onTitleChange: (title: string) => void
  paletteIndex: number
  onPaletteChange: (index: number) => void
  onSheetChange: (sheet: string) => void
  onReset: () => void
  loading: boolean
  exporting: 'xlsx' | 'pdf' | null
  onExport: (format: 'xlsx' | 'pdf') => void
}

export default function Dashboard({
  data,
  processingMode,
  title,
  onTitleChange,
  paletteIndex,
  onPaletteChange,
  onSheetChange,
  onReset,
  loading,
  exporting,
  onExport,
}: Props) {
  const colors = PALETTES[paletteIndex].colors
  return (
    <main className="dashboard workspace-page" id="inicio">
      <section className="workspace-hero">
        <div className="workspace-glow" aria-hidden="true" />
        <div className="page-container">
          <div className="workspace-eyebrow"><span className="live-dot" /> WORKSPACE / ANÁLISIS ACTIVO <span className="workspace-tag">{processingMode === 'local' ? '🔒 ANÁLISIS LOCAL · SIN CARGA' : '☁️ PROCESADO EN SERVIDOR'}</span></div>
          <div className="workspace-heading">
            <div className="workspace-title-wrap">
              <label htmlFor="workspace-title" className="title-caption">NOMBRE DEL DASHBOARD <span>· Editable</span></label>
              <textarea
                id="workspace-title"
                className="title-input"
                rows={1}
                value={title}
                title={title}
                onChange={(event) => onTitleChange(event.target.value)}
                aria-label="Nombre del dashboard"
              />
              <p className="workspace-description">
                {processingMode === 'local'
                  ? 'Archivo procesado en tu navegador. Tu información no fue enviada al servidor.'
                  : 'Archivo procesado temporalmente en el servidor de Render.'}
              </p>
            </div>
            <div className="workspace-actions no-print">
              <button className="button-subtle" onClick={onReset}>↶ Subir otro archivo</button>
            </div>
          </div>
          <div className="workspace-toolbar no-print">
            <div className="workspace-toolbar-left">
              <span className="toolbar-chip"><span>▦</span> {data.rowCount.toLocaleString('es-SV')} filas</span>
              <span className="toolbar-chip"><span>◫</span> {data.preview.columns.length} columnas</span>
              <span className="toolbar-chip"><span>◎</span> Hoja: {data.selectedSheet}</span>
              {data.sheets.length > 1 && (
                <label className="sheet-picker">
                  <span>CAMBIAR HOJA</span>
                  <select aria-label="Hoja del Excel" value={data.selectedSheet} disabled={loading} onChange={(event) => onSheetChange(event.target.value)}>
                    {data.sheets.map((sheet) => <option key={sheet} value={sheet}>{sheet}</option>)}
                  </select>
                </label>
              )}
            </div>
            <div className="export-actions">
              <button className="button-subtle" disabled={loading || exporting !== null} onClick={() => window.print()} title="Imprimir el dashboard con sus gráficos">Imprimir ↗</button>
              <button className="button-subtle" disabled={loading || exporting !== null} onClick={() => onExport('xlsx')}>{exporting === 'xlsx' ? 'Preparando Excel…' : 'Descargar reporte Excel'}</button>
              <button className="button-primary" disabled={loading || exporting !== null} onClick={() => onExport('pdf')}>{exporting === 'pdf' ? 'Preparando PDF…' : 'Descargar reporte PDF'} <span aria-hidden="true">↗</span></button>
            </div>
          </div>
        </div>
      </section>

      <section className="page-container workspace-section" id="resumen">
        <div className="workspace-section-head" data-reveal>
          <div><span className="section-overline">01 / VISTA GENERAL</span><h2>Panorama de tus datos<span className="heading-point">.</span></h2></div>
          <span className="section-right-note">INDICADORES DETECTADOS AUTOMÁTICAMENTE</span>
        </div>
        <div className="summary-bento">
          <div className="summary-overview" data-reveal>
            <div className="summary-topline"><span>RESUMEN DEL ARCHIVO</span><span aria-hidden="true">↗</span></div>
            <span className="summary-main-number">{data.rowCount.toLocaleString('es-SV')}</span>
            <span className="summary-main-label">registros analizados</span>
            <div className="summary-bottom"><span><b>{data.sheets.length}</b> {data.sheets.length === 1 ? 'hoja' : 'hojas'}</span><span><b>{data.columns.numeric.length}</b> campos numéricos</span></div>
          </div>
          {data.kpis.length ? data.kpis.map((kpi, index) => <KpiCard key={kpi.label} kpi={kpi} index={index} />) : (
            <div className="kpi-card kpi-empty" data-reveal>
              <span className="kpi-overline">SIN MÉTRICAS NUMÉRICAS</span>
              <div className="kpi-empty-symbol" aria-hidden="true">◈</div>
              <h3>No hay KPIs para esta hoja</h3>
              <p>Podés revisar las observaciones y la tabla. Los indicadores aparecen cuando se detectan columnas numéricas.</p>
            </div>
          )}
        </div>
      </section>

      <section className="page-container workspace-section" id="graficos">
        <div className="workspace-section-head" data-reveal>
          <div><span className="section-overline">02 / VISUALIZACIONES</span><h2>Los datos, en perspectiva<span className="heading-point">.</span></h2></div>
          <span className="section-right-note">{data.charts.length} {data.charts.length === 1 ? 'GRÁFICO GENERADO' : 'GRÁFICOS GENERADOS'}</span>
        </div>
        <div className="design-panel no-print" data-reveal>
          <span className="design-label">PERSONALIZÁ LOS COLORES</span>
          <div className="palette-options" role="group" aria-label="Paleta de colores">
            {PALETTES.map((palette, index) => (
              <button
                key={palette.name}
                type="button"
                className={`palette-swatch${index === paletteIndex ? ' active' : ''}`}
                title={palette.name}
                aria-label={`Paleta ${palette.name}`}
                aria-pressed={index === paletteIndex}
                onClick={() => onPaletteChange(index)}
              >
                {palette.colors.slice(0, 4).map((color) => <span key={color} style={{ backgroundColor: color }} />)}
              </button>
            ))}
          </div>
        </div>
        {data.charts.length ? (
          <div className="chart-grid masonry-grid">
            {data.charts.map((chart, index) => <ChartCard key={index} chart={chart} colors={colors} />)}
          </div>
        ) : (
          <div className="empty-panel" data-reveal><span>◫</span><h3>Aún no hay gráficos para mostrar</h3><p>Esta hoja no contiene columnas suficientes para construir gráficos automáticamente. Probá otra hoja o revisá el tipo de datos.</p></div>
        )}
      </section>

      <section className="page-container workspace-section" id="observaciones">
        <div className="workspace-section-head" data-reveal>
          <div><span className="section-overline">03 / OBSERVACIONES</span><h2>Lo que merece atención<span className="heading-point">.</span></h2></div>
          <span className="section-right-note">HALLAZGOS BASADOS EN REGLAS ESTADÍSTICAS</span>
        </div>
        <InsightsPanel insights={data.insights} />
      </section>

      <section className="page-container workspace-section data-section" id="datos">
        <div className="workspace-section-head" data-reveal>
          <div><span className="section-overline">04 / TUS REGISTROS</span><h2>La información original<span className="heading-point">.</span></h2></div>
          <span className="section-right-note">MOSTRANDO HASTA 50 FILAS</span>
        </div>
        <div className="table-section" data-reveal>
          <div className="table-toolbar"><span><span className="live-dot" /> Vista previa de datos</span><span>{data.preview.rows.length} filas visibles · {data.preview.columns.length} columnas</span></div>
          <div className="table-wrapper" role="region" aria-label="Vista previa de datos" tabIndex={0}>
            <table>
              <thead><tr>{data.preview.columns.map((column) => <th scope="col" key={column}>{column}</th>)}</tr></thead>
              <tbody>
                {data.preview.rows.map((row, index) => (
                  <tr key={index}>{data.preview.columns.map((column) => <td key={column}>{String(row[column] ?? '')}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="data-footnote">Los indicadores son aproximaciones automáticas. Confirmá el significado de tus columnas antes de tomar decisiones.</p>
      </section>
    </main>
  )
}
