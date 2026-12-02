import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ChartSpec } from '../types'

export default function ChartCard({ chart, colors }: { chart: ChartSpec; colors: string[] }) {
  const graphType = chart.type === 'line' ? 'EVOLUCIÓN' : chart.type === 'bar' ? 'COMPARACIÓN' : 'DISTRIBUCIÓN'
  return (
    <article className={`chart-card chart-${chart.type}`} data-reveal>
      <div className="chart-card-top"><span><span className="chart-type-dot" /> {graphType}</span><span>DATOS / AUTO</span></div>
      <h3>{chart.title}</h3>
      <div className="chart-body">
        <ResponsiveContainer width="100%" height={300}>
          {chart.type === 'line' ? (
            <LineChart data={chart.data} margin={{ top: 18, right: 14, left: -18, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 5" stroke="#29334f" vertical={false} />
              <XAxis dataKey={chart.xKey} tick={{ fontSize: 11, fill: '#8e9bbb' }} axisLine={false} tickLine={false} minTickGap={28} />
              <YAxis tick={{ fontSize: 11, fill: '#8e9bbb' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ backgroundColor: '#17223a', color: '#f7f8ff', border: '1px solid #344365', borderRadius: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {chart.yKeys.map((key, index) => (
                <Line key={key} type="monotone" dataKey={key} stroke={colors[index % colors.length]} strokeWidth={3} dot={false} activeDot={{ r: 5 }} />
              ))}
            </LineChart>
          ) : chart.type === 'bar' ? (
            <BarChart data={chart.data} margin={{ top: 20, right: 14, left: -18, bottom: 18 }}>
              <CartesianGrid strokeDasharray="3 5" stroke="#29334f" vertical={false} />
              <XAxis dataKey={chart.xKey} tick={{ fontSize: 11, fill: '#8e9bbb' }} axisLine={false} tickLine={false} minTickGap={8} interval={0} angle={-14} textAnchor="end" height={55} />
              <YAxis tick={{ fontSize: 11, fill: '#8e9bbb' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ backgroundColor: '#17223a', color: '#f7f8ff', border: '1px solid #344365', borderRadius: 12 }} />
              {chart.yKeys.map((key, index) => (
                <Bar key={key} dataKey={key} fill={colors[index % colors.length]} radius={[6, 6, 0, 0]} maxBarSize={48} />
              ))}
            </BarChart>
          ) : (
            <PieChart>
              <Tooltip contentStyle={{ backgroundColor: '#17223a', color: '#f7f8ff', border: '1px solid #344365', borderRadius: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Pie
                data={chart.data}
                dataKey={chart.yKeys[0]}
                nameKey={chart.xKey}
                innerRadius={65}
                outerRadius={106}
                paddingAngle={3}
                labelLine={false}
              >
                {chart.data.map((_, index) => <Cell key={index} fill={colors[index % colors.length]} />)}
              </Pie>
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>
      <div className="chart-footer">Visualización sugerida automáticamente <span aria-hidden="true">↗</span></div>
    </article>
  )
}
