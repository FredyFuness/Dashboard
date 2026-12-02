import FileUpload from './FileUpload'
import ScrollSequence from './ScrollSequence'

interface Props {
  onFileSelected: (file: File) => void
  processingMode: 'local' | 'server'
  onModeChange: (mode: 'local' | 'server') => void
  loading: boolean
  error: string | null
}

const featureCards = [
  { symbol: '▦', number: '01', title: 'KPIs que importan', text: 'Suma, promedio, mínimo y máximo, organizados para una lectura rápida.', className: 'feature-kpi' },
  { symbol: '⌁', number: '02', title: 'Observaciones explicables', text: 'Detectá datos faltantes, variaciones y posibles valores atípicos con contexto.', className: 'feature-insights' },
  { symbol: '↥', number: '03', title: 'Reportes listos', text: 'Descargá el resumen en Excel o PDF. También podés imprimir los gráficos.', className: 'feature-export' },
]

export default function Landing({ onFileSelected, processingMode, onModeChange, loading, error }: Props) {
  return (
    <>
      <section className="landing-hero" id="inicio">
        <div className="hero-mesh" aria-hidden="true" />
        <div className="hero-grid page-container">
          <div className="hero-content" data-reveal>
            <span className="hero-eyebrow"><span className="eyebrow-spark" /> UN ESPACIO MÁS INTELIGENTE PARA TUS DATOS</span>
            <h1>Tus datos.<br /><span>Otra perspectiva.</span></h1>
            <p className="hero-description">
              Convertí archivos Excel y CSV en un dashboard claro, visual y listo para compartir. Menos trabajo manual. Más tiempo para entender.
            </p>
            <div className="hero-actions">
              <a href="#subir-archivo" className="button-primary">Crear mi dashboard <span aria-hidden="true">↗</span></a>
              <a href="#funciones" className="button-ghost">Explorar funciones <span aria-hidden="true">↓</span></a>
            </div>
            <div className="hero-metadata"><span><b>CSV + Excel</b> compatibles</span><i /> <span><b>Sin registro</b> para empezar</span></div>
          </div>
          <div className="hero-preview" data-reveal>
            <div className="hero-preview-orbit orbit-one" aria-hidden="true" />
            <div className="hero-preview-orbit orbit-two" aria-hidden="true" />
            <div className="preview-window">
              <div className="preview-chrome"><span className="chrome-dots"><i /><i /><i /></span><span>Vista previa del espacio de análisis</span><span className="chrome-signal">● Vista ilustrativa</span></div>
              <img src={`${import.meta.env.BASE_URL}sequence/frame-06.svg`} alt="Ejemplo ilustrativo de un dashboard con indicadores y gráficos" width="800" height="520" />
            </div>
            <div className="floating-chip floating-chip-top"><span>↗</span><b>Insights</b><small>Con contexto</small></div>
            <div className="floating-chip floating-chip-bottom"><span>◈</span><b>Vista unificada</b><small>Una hoja, más claridad</small></div>
          </div>
        </div>
        <div className="hero-bottom page-container"><span>DISEÑADO PARA HACER SIMPLE LO COMPLEJO</span><span aria-hidden="true">DESLIZÁ PARA DESCUBRIR ↓</span></div>
      </section>

      <section className="upload-section page-container" id="subir-archivo">
        <div className="section-heading upload-intro" data-reveal>
          <span className="section-overline">TU ESPACIO DE TRABAJO</span>
          <h2>De un archivo a una <em>visión completa.</em></h2>
          <p>No necesitás configurar gráficos uno por uno. Subí tu archivo, revisá el análisis y elegí qué querés compartir.</p>
          <div className="import-steps">
            <div><span>01</span> Importá tus datos</div>
            <div><span>02</span> Explorá los indicadores</div>
            <div><span>03</span> Exportá tu reporte</div>
          </div>
        </div>
        <div className="upload-panel" data-reveal>
          <div className="panel-top"><span className="panel-indicator" /><span>NUEVO ANÁLISIS</span><span className="panel-state">LISTO PARA EMPEZAR</span></div>
          <fieldset className="processing-mode">
            <legend>¿Dónde querés procesar tu archivo?</legend>
            <div className="mode-selector">
              <label className={`mode-option${processingMode === 'local' ? ' selected' : ''}`}>
                <input type="radio" name="processing-mode" value="local"
                  checked={processingMode === 'local'} disabled={loading}
                  onChange={() => onModeChange('local')} />
                <span><b>En mi navegador</b><small>Más privacidad · Recomendado</small></span>
              </label>
              <label className={`mode-option${processingMode === 'server' ? ' selected' : ''}`}>
                <input type="radio" name="processing-mode" value="server"
                  checked={processingMode === 'server'} disabled={loading}
                  onChange={() => onModeChange('server')} />
                <span><b>En el servidor</b><small>Procesamiento con Python / Render</small></span>
              </label>
            </div>
          </fieldset>
          <FileUpload onFileSelected={onFileSelected} disabled={loading} />
          <p className="upload-privacy-note" role="status">
            {processingMode === 'local'
              ? '🔒 Modo local: tu archivo se analiza en este dispositivo y NO se envía a Render. Los reportes se generan aquí. Algunas funciones de Excel avanzadas podrían no interpretarse.'
              : '☁️ Modo servidor: al seleccionar un archivo, sus datos se enviarán por HTTPS a Render para analizarlos temporalmente. No se guarda una copia permanente en la aplicación.'}
            {' '}No subás datos de terceros sin autorización. Consultá los{' '}
            <a href={`${import.meta.env.BASE_URL}terminos.html`}>términos de uso</a> y la{' '}
            <a href={`${import.meta.env.BASE_URL}privacidad.html`}>política de privacidad</a>.
          </p>
          {loading && <p className="status" role="status">Analizando archivo…</p>}
          {error && <p className="status error" role="alert">{error}</p>}
          <div className="upload-panel-footer"><span>✓ .xlsx</span><span>✓ .xlsm</span><span>✓ .csv</span><span>Máx. 10 MiB</span></div>
        </div>
      </section>

      <section className="features-section" id="funciones">
        <div className="page-container">
          <div className="section-heading centered" data-reveal>
            <span className="section-overline">POTENCIA SIN COMPLEJIDAD</span>
            <h2>Todo lo que importa, <em>en un solo lugar.</em></h2>
            <p>Un espacio visual para encontrar respuestas en tus datos, sin perder de vista sus límites.</p>
          </div>
          <div className="features-bento">
            <article className="bento-card bento-featured" data-reveal>
              <div className="card-topline"><span>ANÁLISIS VISUAL</span><span>↗</span></div>
              <div className="bento-featured-content">
                <div><h3>Encontrá el patrón detrás de cada número.</h3><p>Gráficos de líneas, barras y categorías, elegidos según la estructura de tu archivo.</p></div>
                <div className="mini-chart" aria-hidden="true">
                  <span className="mini-chart-label">TENDENCIA / DEMOSTRACIÓN</span>
                  <svg viewBox="0 0 420 150" preserveAspectRatio="none">
                    <defs><linearGradient id="mini-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#8c81ff" stopOpacity=".38"/><stop offset="1" stopColor="#8c81ff" stopOpacity="0"/></linearGradient></defs>
                    <path d="M0 140L0 105L55 96L105 110L155 71L205 83L255 54L305 70L355 32L420 12L420 140Z" fill="url(#mini-fill)" />
                    <path d="M0 105L55 96L105 110L155 71L205 83L255 54L305 70L355 32L420 12" stroke="#958bff" strokeWidth="4" fill="none" strokeLinecap="round"/>
                    <circle cx="420" cy="12" r="6" fill="#b6adff"/>
                  </svg>
                </div>
              </div>
            </article>
            {featureCards.map((feature) => (
              <article className={`bento-card ${feature.className}`} data-reveal key={feature.number}>
                <div className="card-topline"><span>{feature.number} / FUNCIÓN</span><span>↗</span></div>
                <span className="feature-symbol" aria-hidden="true">{feature.symbol}</span>
                <h3>{feature.title}</h3><p>{feature.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <ScrollSequence />

      <section className="applications-section page-container" id="aplicaciones">
        <div className="section-heading" data-reveal><span className="section-overline">HECHO PARA EXPLORAR</span><h2>Distintas preguntas.<br /><em>Un mismo espacio.</em></h2></div>
        <div className="applications-masonry">
          <article className="application-card app-tall" data-reveal>
            <span className="application-index">/ 01</span><span className="application-icon" aria-hidden="true">◧</span>
            <h3>Presupuestos y finanzas</h3><p>Explorá totales y categorías; verificá la interpretación de cada métrica antes de decidir.</p>
            <div className="application-viz bars" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div>
          </article>
          <article className="application-card app-medium" data-reveal>
            <span className="application-index">/ 02</span><span className="application-icon" aria-hidden="true">⌁</span>
            <h3>Ventas e inventarios</h3><p>Compará registros y descubrí señales que merecen una revisión.</p>
            <div className="application-pills"><span>Totales</span><span>Categorías</span><span>Períodos</span></div>
          </article>
          <article className="application-card app-short" data-reveal>
            <span className="application-index">/ 03</span><span className="application-icon" aria-hidden="true">◎</span>
            <h3>Reportes académicos</h3><p>Pasá de tablas extensas a resúmenes fáciles de presentar.</p>
          </article>
          <article className="application-card app-short app-accent" data-reveal>
            <span className="application-index">/ 04</span><span className="application-icon" aria-hidden="true">↗</span>
            <h3>Tu próxima idea</h3><p>Empezá con un archivo. Dejá que los datos definan qué explorar.</p>
            <a href="#subir-archivo">Crear ahora <span aria-hidden="true">↗</span></a>
          </article>
        </div>
      </section>

      <section className="closing-section">
        <div className="page-container closing-inner" data-reveal><span className="section-overline">TU SIGUIENTE PASO</span><h2>Los datos ya están ahí.<br /><em>Hacelos visibles.</em></h2><a className="button-primary" href="#subir-archivo">Empezar un análisis <span aria-hidden="true">↗</span></a></div>
      </section>
    </>
  )
}
