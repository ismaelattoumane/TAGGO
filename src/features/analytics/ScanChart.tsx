import { useId, type CSSProperties } from 'react'
import type { ScanPoint } from './analyticsTypes'
import { niceScale } from './scanFormat'
import './ScanChart.css'

/**
 * Graphique d'évolution des scans.
 *
 * Rendu en HTML + CSS (aucune dépendance, aucune librairie de graphiques) : le
 * texte garde sa vraie taille sur mobile et n'est jamais étiré, ce qui était le
 * défaut de l'ancien rendu SVG déformé.
 *
 * LECTURE : échelle verticale à graduations entières, pic mis en évidence avec sa
 * valeur, détail de chaque jour au survol. Les couleurs viennent de la palette du
 * tableau de bord (`--d-primary`).
 *
 * ACCESSIBILITÉ : le graphique est une image décrite (nom + résumé), l'information
 * ne repose jamais sur la couleur seule, et un tableau complet des valeurs est
 * disponible dessous. Les colonnes sont masquées aux lecteurs d'écran : le tableau
 * est leur équivalent.
 */

export type ScanChartProps = {
  series: ScanPoint[]
  /** Libellé du graphique, utilisé comme nom accessible. */
  label: string
  /** Formatteur de date pour les étiquettes d'axe. */
  formatBucket: (bucketStart: string) => string
}

function formatCount(value: number): string {
  return new Intl.NumberFormat('fr-FR').format(value)
}

function scansLabel(count: number): string {
  return `${formatCount(count)} scan${count > 1 ? 's' : ''}`
}

export function ScanChart({ series, label, formatBucket }: ScanChartProps) {
  const descId = useId()

  const maxScans = series.reduce((max, point) => Math.max(max, point.scans), 0)
  const total = series.reduce((sum, point) => sum + point.scans, 0)

  if (series.length === 0 || total === 0) {
    return (
      <p className="taggo-scan-chart__empty" role="status">
        Pas encore de scans sur cette période.
      </p>
    )
  }

  const { top, ticks } = niceScale(maxScans)
  const peakIndex = series.findIndex((point) => point.scans === maxScans)

  // Étiquettes d'axe espacées pour ne jamais se chevaucher : les libellés
  // hebdomadaires (« sem. 01 oct. ») sont plus larges que les jours.
  const widestLabel = formatBucket(series[0].bucketStart).length
  const maxLabels = widestLabel > 8 ? 5 : 8
  const labelStride = Math.max(1, Math.ceil(series.length / maxLabels))

  const summary = `${formatCount(total)} scans au total sur la période, pic de ${formatCount(maxScans)} scans sur un intervalle.`

  return (
    <figure className="taggo-scan-chart">
      <div
        className="taggo-scan-chart__plot"
        role="img"
        aria-label={label}
        aria-describedby={descId}
      >
        <div className="taggo-scan-chart__grid" aria-hidden="true">
          {ticks.map((tick) => (
            <div
              key={tick}
              className="taggo-scan-chart__gridline"
              style={{ bottom: `${(tick / top) * 100}%` }}
            >
              <span>{formatCount(tick)}</span>
            </div>
          ))}
        </div>

        <div className="taggo-scan-chart__bars" aria-hidden="true">
          {series.map((point, index) => {
            const percent = (point.scans / top) * 100
            const position =
              index < series.length * 0.15 ? 'start' : index > series.length * 0.85 ? 'end' : 'middle'

            return (
              <div
                key={point.bucketStart}
                className="taggo-scan-chart__col"
                data-position={position}
                style={{ '--h': percent } as CSSProperties}
              >
                <span
                  className="taggo-scan-chart__bar"
                  data-peak={index === peakIndex ? 'true' : undefined}
                  data-empty={point.scans === 0 ? 'true' : undefined}
                />
                {index === peakIndex ? (
                  <span className="taggo-scan-chart__peak">{formatCount(point.scans)}</span>
                ) : null}
                <span className="taggo-scan-chart__tip">
                  {`${formatBucket(point.bucketStart)} : ${scansLabel(point.scans)}`}
                </span>
                {index % labelStride === 0 ? (
                  <span className="taggo-scan-chart__tick">{formatBucket(point.bucketStart)}</span>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>

      {/* Résumé visible ET description du graphique pour les lecteurs d'écran. */}
      <figcaption className="taggo-scan-chart__summary" id={descId}>
        {summary}
      </figcaption>

      <details className="taggo-scan-chart__table">
        <summary>Voir les valeurs</summary>
        <table>
          <caption className="taggo-scan-chart__caption">{label}</caption>
          <thead>
            <tr>
              <th scope="col">Période</th>
              <th scope="col">Scans</th>
            </tr>
          </thead>
          <tbody>
            {series.map((point) => (
              <tr key={point.bucketStart}>
                <th scope="row">{formatBucket(point.bucketStart)}</th>
                <td>{formatCount(point.scans)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
