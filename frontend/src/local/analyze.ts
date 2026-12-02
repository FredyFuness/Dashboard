import type { DashboardData, Insight, ChartSpec } from '../types'
import type { Cell, DataTable } from './read'

const MAX_INSIGHTS = 8
const MAX_CHARTS = 6
const MAX_CATEGORIES = 10

const populated = (value: Cell): boolean => value !== null && value !== ''
const asNumber = (value: Cell): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null

function asDate(value: Cell): Date | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value)) return null
  const time = Date.parse(value)
  return Number.isFinite(time) ? new Date(time) : null
}

function round(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function quantile(sorted: number[], fraction: number): number {
  const point = (sorted.length - 1) * fraction
  const low = Math.floor(point)
  const high = Math.ceil(point)
  return sorted[low] + (sorted[high] - sorted[low]) * (point - low)
}

function note(severity: Insight['severity'], title: string, description: string, suggestion: string): Insight {
  return { severity, title, description, suggestion }
}

export function buildLocalDashboard(table: DataTable): DashboardData {
  const { headers, rows } = table
  const get = (col: string) => rows.map(row => row[headers.indexOf(col)])
  const numeric: string[] = []
  const datetime: string[] = []
  const categorical: string[] = []

  headers.forEach((header, index) => {
    const values = rows.map(row => row[index]).filter(populated)
    if (!values.length) return
    const validNumbers = values.filter(v => asNumber(v) !== null)
    const validDates = values.filter(v => asDate(v) !== null)
    if (validNumbers.length === values.length) {
      const idLike = /^(?:id|.*[_ ]id)$/i.test(header) &&
        new Set(values.map(String)).size >= rows.length * 0.98
      if (!idLike) numeric.push(header)
    } else if (validDates.length / values.length > 0.9) {
      datetime.push(header)
    } else if (
      new Set(values.map(String)).size <= Math.max(rows.length * 0.9, MAX_CATEGORIES)
    ) {
      categorical.push(header)
    }
  })

  const kpis = numeric.slice(0, 6).flatMap(col => {
    const values = get(col).map(asNumber).filter((value): value is number => value !== null)
    if (!values.length) return []
    const total = values.reduce((sum, value) => sum + value, 0)
    return [{
      label: col, sum: round(total), avg: round(total / values.length),
      min: round(Math.min(...values)), max: round(Math.max(...values)),
      count: values.length,
    }]
  })

  const charts: ChartSpec[] = []
  if (datetime.length && numeric.length) {
    const dateCol = datetime[0]
    const dateIndex = headers.indexOf(dateCol)
    const valid = rows.flatMap(row => {
      const date = asDate(row[dateIndex])
      return date ? [{ row, date }] : []
    }).sort((a, b) => a.date.getTime() - b.date.getTime())
    if (valid.length) {
      const span = (valid[valid.length - 1].date.getTime() - valid[0].date.getTime()) / 86400000
      const freq = span <= 90 ? 'day' : span <= 730 ? 'week' : 'month'
      const periods = new Map<string, Record<string, number | string>>()
      for (const { row, date } of valid) {
        let key: string
        if (freq === 'month') {
          key = date.toISOString().slice(0, 7) + '-01'
        } else if (freq === 'week') {
          const monday = new Date(date)
          const daysBack = (monday.getUTCDay() + 6) % 7
          monday.setUTCDate(monday.getUTCDate() - daysBack)
          key = monday.toISOString().slice(0, 10)
        } else key = date.toISOString().slice(0, 10)
        const entry = periods.get(key) ?? { [dateCol]: key }
        for (const col of numeric.slice(0, 3)) {
          const number = asNumber(row[headers.indexOf(col)])
          entry[col] = Number(entry[col] ?? 0) + (number ?? 0)
        }
        periods.set(key, entry)
      }
      charts.push({
        type: 'line',
        title: 'Evolución en el tiempo por ' + dateCol,
        xKey: dateCol, yKeys: numeric.slice(0, 3),
        data: Array.from(periods.values()).sort((a,b) => String(a[dateCol]).localeCompare(String(b[dateCol]))),
      })
    }
  }

  const metric = numeric[0]
  for (const catCol of categorical.slice(0, 3)) {
    const index = headers.indexOf(catCol)
    const metricIndex = metric ? headers.indexOf(metric) : -1
    const totals = new Map<string, number>()
    for (const row of rows) {
      const category = row[index]
      if (!populated(category)) continue
      const key = String(category)
      totals.set(key, (totals.get(key) ?? 0) +
        (metricIndex >= 0 ? asNumber(row[metricIndex]) ?? 0 : 1))
    }
    const valueKey = catCol === 'value' ? '_dashboard_value' : 'value'
    charts.push({
      type: totals.size <= 8 ? 'pie' : 'bar',
      title: (metric ?? 'Cantidad') + ' por ' + catCol,
      xKey: catCol,
      yKeys: [valueKey],
      data: Array.from(totals.entries()).sort((a, b) => b[1] - a[1])
        .slice(0, MAX_CATEGORIES)
        .map(([category, value]) => ({ [catCol]: category, [valueKey]: round(value) })),
    })
  }

  const insights: Insight[] = []
  let unnamed = 0
  headers.forEach((header, index) => {
    const missing = rows.filter(row => !populated(row[index])).length / rows.length
    if (missing < 0.15) return
    if (/^Unnamed:/i.test(header)) { unnamed++; return }
    insights.push(note('warning',
      'Datos incompletos en "' + header + '"',
      'El ' + Math.round(missing * 100) + '% de "' + header + '" no tiene datos.',
      'Comprobá si los valores faltantes son esperados antes de interpretar los indicadores.',
    ))
  })
  if (unnamed) insights.push(note('warning',
    'Columnas sin encabezado con datos faltantes',
    'Se detectaron ' + unnamed + ' columnas sin nombre con al menos un 15% de valores faltantes.',
    'Revisá los encabezados, celdas combinadas o filas de título de tu hoja.'))

  if (datetime.length && rows.length >= 6) {
    const dateIndex = headers.indexOf(datetime[0])
    const dates = rows.flatMap(row => {
      const date = asDate(row[dateIndex])
      return date ? [{ row, day: date.toISOString().slice(0, 10) }] : []
    })
    const days = [...new Set(dates.map(item => item.day))].sort()
    if (days.length >= 6) {
      const pivot = days[Math.floor(days.length / 2)]
      const first = dates.filter(item => item.day < pivot)
      const second = dates.filter(item => item.day >= pivot)
      for (const col of numeric.slice(0, 4)) {
        const at = headers.indexOf(col)
        const before = first.map(item => asNumber(item.row[at])).filter((v): v is number => v !== null)
        const after = second.map(item => asNumber(item.row[at])).filter((v): v is number => v !== null)
        if (before.length < 3 || after.length < 3) continue
        const a = before.reduce((sum, n) => sum + n, 0) / before.length
        const b = after.reduce((sum, n) => sum + n, 0) / after.length
        if (a <= 0) continue
        const change = (b - a) / a * 100
        if (Math.abs(change) < 20) continue
        insights.push(note('info', 'Variación del promedio de "' + col + '"',
          'El promedio por registro ' + (change > 0 ? 'aumentó' : 'disminuyó') +
          ' un ' + Math.round(Math.abs(change)) + '% entre las mitades cronológicas (' +
          before.length + ' y ' + after.length + ' registros válidos).',
          'Una variación no indica necesariamente un resultado bueno o malo.'))
      }
    }
  }

  if (categorical.length && numeric.length) {
    const metricIndex = headers.indexOf(numeric[0])
    for (const col of categorical.slice(0, 2)) {
      const categoryIndex = headers.indexOf(col)
      const groups = new Map<string, number>()
      for (const row of rows) {
        if (!populated(row[categoryIndex])) continue
        const value = asNumber(row[metricIndex])
        if (value === null) continue
        const key = String(row[categoryIndex])
        groups.set(key, (groups.get(key) ?? 0) + value)
      }
      if (groups.size < 2) continue
      const ordered = [...groups.entries()].sort((a,b) => b[1] - a[1])
      const total = ordered.reduce((sum, [, value]) => sum + value, 0)
      if (total <= 0 || ordered.some(([,value]) => value < 0)) continue
      const [topCategory, topValue] = ordered[0]
      const share = topValue / total * 100
      if (share >= 50) insights.push(note('info',
        'Concentración en "' + topCategory + '"',
        '"' + topCategory + '" concentra el ' + Math.round(share) +
        '% de la suma de "' + numeric[0] + '" agrupada por "' + col + '".',
        'Comprobá si la concentración es normal. No implica por sí sola un riesgo ni un beneficio.'))
    }
  }

  for (const col of numeric.slice(0, 4)) {
    const values = get(col).map(asNumber).filter((v): v is number => v !== null).sort((a,b) => a-b)
    if (values.length < 8 || new Set(values).size < 4) continue
    const q1 = quantile(values, 0.25)
    const q3 = quantile(values, 0.75)
    const iqr = q3 - q1
    if (iqr <= 0) continue
    const count = values.filter(v => v < q1 - 1.5 * iqr || v > q3 + 1.5 * iqr).length
    if (count) insights.push(note('info', 'Posibles valores atípicos en "' + col + '"',
      'Se detectaron ' + count + ' registros fuera del intervalo de 1,5 × IQR para "' + col + '".',
      'Revisá si son registros válidos: IQR no demuestra que sean errores.'))
  }

  return {
    sheets: table.sheetNames,
    selectedSheet: table.selectedSheet,
    rowCount: rows.length,
    columns: { numeric, datetime, categorical },
    kpis,
    charts: charts.slice(0, MAX_CHARTS),
    insights: insights.slice(0, MAX_INSIGHTS),
    preview: {
      columns: headers,
      rows: rows.slice(0, 50).map(row =>
        Object.fromEntries(headers.map((header, i) => [header, row[i] ?? null]))),
    },
  }
}
