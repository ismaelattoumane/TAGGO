import { useState, type ReactNode } from 'react'
import { downloadCsv } from './csv'

export type Tone = 'ok' | 'warn' | 'danger' | 'neutral'
export const Badge = ({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) => (
  <span className={`ad-badge ad-badge--${tone}`}>{children}</span>
)

export const Loading = () => (
  <div role="status" aria-label="Chargement" className="ad-skeleton"><span /><span /><span /></div>
)

export function Kpi({ label, value, current, previous, onClick }: { label: string; value: string; current?: number; previous?: number; onClick?: () => void }) {
  const delta = previous ? Math.round((((current ?? 0) - previous) / previous) * 100) : null
  const content = (
    <>
      <span className="ad-kpi__label">{label}</span>
      <strong className="ad-kpi__value">{value}</strong>
      {previous !== undefined ? (
        <span className={`ad-kpi__delta${delta !== null && delta < 0 ? ' is-down' : ''}`}>
          {delta === null ? 'Pas de période précédente' : `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)} % vs période précédente`}
        </span>
      ) : null}
    </>
  )
  return onClick
    ? <button type="button" className="ad-card ad-kpi ad-kpi--link" onClick={onClick}>{content}</button>
    : <article className="ad-card ad-kpi">{content}</article>
}

export function Chart({ title, series, format = String }: { title: string; series: { day: string; value: number }[]; format?: (value: number) => string }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...series.map((point) => point.value))
  const shortDay = (day: string) => new Date(day).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })
  const total = series.reduce((sum, point) => sum + point.value, 0)
  const point = hover === null ? null : series[hover]
  return (
    <article className="ad-card">
      <div className="ad-row ad-row--between">
        <h2>{title}</h2>
        <span className="ad-muted" aria-live="polite">{point ? `${shortDay(point.day)} : ${format(point.value)}` : `Total : ${format(total)}`}</span>
      </div>
      <div className="ad-chart" role="img" aria-label={`${title}, total ${format(total)}`} onMouseLeave={() => setHover(null)}>
        <span className="ad-chart__max">{format(max)}</span>
        {series.map((entry, index) => (
          <span key={entry.day} className="ad-chart__slot" onMouseEnter={() => setHover(index)} onClick={() => setHover(index)}>
            <span style={{ height: `${(entry.value / max) * 100}%` }} />
          </span>
        ))}
      </div>
      {series.length ? (
        <div className="ad-row ad-row--between ad-muted"><span>{shortDay(series[0]!.day)}</span><span>{shortDay(series.at(-1)!.day)}</span></div>
      ) : null}
    </article>
  )
}

export function Ranking({ title, rows }: { title: string; rows: { name: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((row) => row.value))
  return (
    <article className="ad-card">
      <h2>{title}</h2>
      {rows.length === 0 ? <p className="ad-muted">Aucune donnée sur la période.</p> : (
        <ol className="ad-ranking">
          {rows.map((row) => (
            <li key={row.name}>
              <span className="ad-ranking__bar" style={{ width: `${(row.value / max) * 100}%` }} aria-hidden="true" />
              <span className="ad-ranking__name">{row.name}</span>
              <strong>{row.value}</strong>
            </li>
          ))}
        </ol>
      )}
    </article>
  )
}

export type Column<T> = { label: string; text: (row: T) => string; render?: (row: T) => ReactNode }
export type Filter<T> = { label: string; match: (row: T) => boolean }

/** Tableau avec recherche, filtres, export et ouverture du détail au clic. */
export function DataTable<T>({ name, rows, columns, filters = [], rowKey, onOpen, empty }: {
  name: string
  rows: T[]
  columns: Column<T>[]
  filters?: Filter<T>[]
  rowKey: (row: T) => string
  onOpen?: (row: T) => void
  empty: string
}) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState(-1)
  const [limit, setLimit] = useState(25)
  const needle = search.trim().toLowerCase()
  const shown = rows.filter((row) =>
    (filter < 0 || filters[filter]!.match(row)) && (!needle || columns.some((column) => column.text(row).toLowerCase().includes(needle))))

  return (
    <div className="ad-card ad-table-card">
      <div className="ad-toolbar">
        <input type="search" aria-label={`Rechercher dans ${name}`} placeholder="Rechercher…" value={search} onChange={(event) => setSearch(event.target.value)} />
        {filters.length ? (
          <div className="ad-chips" role="group" aria-label="Filtres">
            {['Tout', ...filters.map((item) => item.label)].map((label, index) => (
              <button key={label} type="button" aria-pressed={filter === index - 1} onClick={() => setFilter(index - 1)}>
                {label} <span>{index === 0 ? rows.length : rows.filter(filters[index - 1]!.match).length}</span>
              </button>
            ))}
          </div>
        ) : null}
        <button type="button" className="ghost-button" disabled={!shown.length}
          onClick={() => downloadCsv(name, [columns.map((column) => column.label), ...shown.map((row) => columns.map((column) => column.text(row)))])}>
          Exporter (CSV)
        </button>
      </div>
      {shown.length === 0 ? <p className="ad-empty">{needle || filter >= 0 ? 'Aucun résultat pour cette recherche.' : empty}</p> : (
        <table className="ad-table">
          <thead><tr>{columns.map((column) => <th key={column.label} scope="col">{column.label}</th>)}</tr></thead>
          <tbody>
            {shown.slice(0, limit).map((row) => (
              <tr key={rowKey(row)} className={onOpen ? 'is-clickable' : undefined} onClick={onOpen ? () => onOpen(row) : undefined}>
                {columns.map((column, index) => (
                  <td key={column.label} data-label={column.label}>
                    {index === 0 && onOpen
                      ? <button type="button" className="ad-rowlink" onClick={(event) => { event.stopPropagation(); onOpen(row) }}>{column.render?.(row) ?? column.text(row)}</button>
                      : column.render?.(row) ?? column.text(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {shown.length > limit ? <button type="button" className="ghost-button" onClick={() => setLimit(limit + 25)}>Afficher plus</button> : null}
    </div>
  )
}
