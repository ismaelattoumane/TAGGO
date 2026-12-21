/**
 * ÉTAPE 11 — Formateurs de dates des analytics.
 *
 * Isolés dans leur propre module (et non dans le composant qui les consomme)
 * pour deux raisons :
 *  - les buckets sont calculés en base en UTC ; formater avec le fuseau local
 *    du navigateur afficherait un jour différent de celui qui a été compté ;
 *  - ils sont réutilisés par le panneau et par le graphique, et un fichier qui
 *    exporte à la fois un composant et des fonctions casse le Fast Refresh.
 */

function formatUtcDate(date: Date, options: Intl.DateTimeFormatOptions): string {
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' }).format(date)
}

/** Étiquette d'un bucket journalier, ex. « 01 oct. ». */
export function formatBucketDay(bucketStart: string): string {
  return formatUtcDate(new Date(bucketStart), { day: '2-digit', month: 'short' })
}

/**
 * Étiquette d'un bucket hebdomadaire : le préfixe « sem. » évite de faire
 * croire à une mesure quotidienne sur la période de 90 jours.
 */
export function formatBucketWeek(bucketStart: string): string {
  const formatted = formatBucketDay(bucketStart)
  return formatted ? `sem. ${formatted}` : ''
}

/** Horodatage d'un scan récent, ex. « 01/10/2026 14:05 ». */
export function formatScanTimestamp(scannedAt: string): string {
  return formatUtcDate(new Date(scannedAt), { dateStyle: 'short', timeStyle: 'short' })
}
/**
 * Échelle verticale « propre » d'un graphique : 4 graduations au plus, sur des
 * pas lisibles (1, 2, 5, 10, 20, 50…), avec des entiers uniquement puisqu'un
 * nombre de scans n'est jamais fractionnaire.
 */
export function niceScale(maxValue: number): { top: number; ticks: number[] } {
  const max = Number.isFinite(maxValue) && maxValue > 0 ? Math.ceil(maxValue) : 1
  let magnitude = 1
  for (;;) {
    for (const factor of [1, 2, 5]) {
      const step = factor * magnitude
      if (Math.ceil(max / step) <= 4) {
        const top = Math.ceil(max / step) * step
        const ticks: number[] = []
        for (let value = 0; value <= top; value += step) ticks.push(value)
        return { top, ticks }
      }
    }
    magnitude *= 10
  }
}
