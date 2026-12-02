import { useState } from 'react'
import type { Insight } from '../types'

const SEVERITY_META: Record<Insight['severity'], { icon: string; label: string; className: string }> = {
  danger: { icon: '!', label: 'REVISAR', className: 'insight-danger' },
  warning: { icon: '!', label: 'ATENCIÓN', className: 'insight-warning' },
  success: { icon: '↗', label: 'VARIACIÓN', className: 'insight-success' },
  info: { icon: 'i', label: 'OBSERVACIÓN', className: 'insight-info' },
}

export default function InsightsPanel({ insights }: { insights: Insight[] }) {
  const [expanded, setExpanded] = useState(false)
  const unnamed = insights.filter((item) => /Unnamed:\s*\d+/i.test(item.title))
  const others = insights.filter((item) => !/Unnamed:\s*\d+/i.test(item.title))
  const displayed: Insight[] = unnamed.length > 1
    ? [{
      severity: 'warning',
      title: 'Columnas sin encabezado',
      description: `Se encontraron ${unnamed.length} alertas de datos incompletos en columnas sin nombre.`,
      suggestion: 'Revisá los encabezados y las celdas combinadas del archivo original antes de interpretar esta información.',
    }, ...others]
    : insights
  const visible = expanded ? displayed : displayed.slice(0, 4)

  if (displayed.length === 0) {
    return <div className="empty-panel" data-reveal><span>✓</span><h3>Sin observaciones automáticas</h3><p>No se identificaron avisos con las reglas actuales. Esto no garantiza que los datos estén libres de errores.</p></div>
  }

  return (
    <div className="insights-section" data-reveal>
      <div className="insights-intro">
        <span><span className="insights-count">{displayed.length.toString().padStart(2, '0')}</span> hallazgos para revisar</span>
        <span>Señales informativas, no conclusiones definitivas.</span>
      </div>
      <div className="insights-grid">
        {visible.map((insight, index) => {
          const meta = SEVERITY_META[insight.severity]
          return (
            <article className={`insight-card ${meta.className}`} key={`${insight.title}-${index}`}>
              <div className="insight-card-top">
                <span className="insight-severity"><span className="severity-symbol" aria-hidden="true">{meta.icon}</span>{meta.label}</span>
                <span className="insight-index">{String(index + 1).padStart(2, '0')}</span>
              </div>
              <h3 className="insight-title">{insight.title}</h3>
              <p className="insight-description">{insight.description}</p>
              <div className="insight-action"><span aria-hidden="true">✳</span><p>{insight.suggestion}</p></div>
            </article>
          )
        })}
      </div>
      {displayed.length > 4 && (
        <button className="insights-more no-print" type="button" aria-expanded={expanded} onClick={() => setExpanded((previous) => !previous)}>
          {expanded ? 'Ver menos observaciones' : `Ver las ${displayed.length} observaciones`} <span aria-hidden="true">{expanded ? '↑' : '↓'}</span>
        </button>
      )}
    </div>
  )
}
