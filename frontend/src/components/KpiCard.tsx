import type { Kpi } from '../types'

const fmt = (value: number | null) =>
  value === null ? '—' : value.toLocaleString('es-SV', { maximumFractionDigits: 2 })

export default function KpiCard({ kpi, index }: { kpi: Kpi; index: number }) {
  return (
    <article className="kpi-card" data-reveal>
      <div className="kpi-card-header">
        <span className="kpi-overline">MÉTRICA {String(index + 1).padStart(2, '0')}</span>
        <span className="kpi-marker" aria-hidden="true">↗</span>
      </div>
      <h3 title={kpi.label}>{kpi.label}</h3>
      <div className="kpi-main">{fmt(kpi.sum)}</div>
      <span className="kpi-main-caption">Total calculado</span>
      <div className="kpi-details">
        <span><small>Promedio</small><b>{fmt(kpi.avg)}</b></span>
        <span><small>Mínimo</small><b>{fmt(kpi.min)}</b></span>
        <span><small>Máximo</small><b>{fmt(kpi.max)}</b></span>
      </div>
    </article>
  )
}
