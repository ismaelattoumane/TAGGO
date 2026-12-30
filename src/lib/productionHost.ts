/** Domaines publics de production. Tout autre hôte public (staging, Preview) est « hors production ». */
export const PRODUCTION_HOSTS = ['taggo.space', 'www.taggo.space']

export function isProductionHost(hostname: string): boolean {
  return PRODUCTION_HOSTS.includes(hostname)
}

function isLocalHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
}

/** Staging, Previews et tout domaine inconnu : jamais indexés. Le local n'est pas joignable par les robots. */
export function shouldBlockIndexing(hostname: string): boolean {
  return !isProductionHost(hostname) && !isLocalHost(hostname)
}

/** `admin.taggo.space` (ou tout hôte `admin.…`) : site d'administration seul, à la racine. */
export function isAdminHost(hostname: string): boolean {
  return hostname.startsWith('admin.')
}
