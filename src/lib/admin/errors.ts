/**
 * Firestore errors reach the browser verbatim. The panel is private and
 * Spanish-only, so translate the common codes and keep the original message
 * when it is already specific (validation, missing document, offline).
 */
export function describeAdminError(cause: unknown, fallback: string): string {
  const message = cause instanceof Error ? cause.message : ''
  const code = typeof (cause as { code?: unknown })?.code === 'string'
    ? String((cause as { code: string }).code)
    : ''

  if (code === 'permission-denied' || /insufficient permissions/i.test(message)) {
    return 'No tienes permiso para esta operación. Vuelve a iniciar sesión o revisa la configuración de acceso.'
  }
  if (code === 'unauthenticated' || /not authenticated/i.test(message)) {
    return 'La sesión ya no es válida. Vuelve a iniciar sesión para continuar.'
  }
  if (code === 'unavailable' || /network|offline/i.test(message)) {
    return 'No hay conexión. Revisa la red y vuelve a intentarlo.'
  }
  if (code === 'failed-precondition' && message) return message
  return message || fallback
}
