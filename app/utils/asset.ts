/**
 * Préfixe un chemin du dossier public avec le baseURL de l'app.
 * Nécessaire sur GitHub Pages, où le site vit sous /cour-royale/.
 * Idempotent, et laisse passer les URL externes (https://…).
 */
export function asset(path?: string | null): string {
  if (!path || !path.startsWith('/')) return path ?? ''
  const base = (useRuntimeConfig().app.baseURL || '/').replace(/\/$/, '')
  if (!base || path.startsWith(`${base}/`)) return path
  return `${base}${path}`
}
