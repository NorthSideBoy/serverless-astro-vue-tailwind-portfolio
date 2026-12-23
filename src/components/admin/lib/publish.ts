import type { IconName } from '@/components/ui/icon-names'
import type { PublishStatus } from '@/lib/admin/publisherApi'
import type { AdminRecord } from '@/lib/admin/validation'
import { dateValue } from './format'
import { asRecord } from './shared'

/** A publication requested within this window is still shown as in progress. */
export const PUBLISH_REQUESTED_WINDOW_MS = 10 * 60_000

/** Accessible hint for the per-record pending badge. */
export const PENDING_PUBLISH_HINT = 'Guardado después de la última publicación solicitada.'

export type PublishTone = 'pending' | 'live' | 'muted'

export type PublishUiKind =
  | 'checking'
  | 'pending'
  | 'requested'
  | 'outdated'
  | 'up-to-date'
  | 'unknown-no-baseline'
  | 'unknown'
  | 'stale'
  | 'unconfigured'

export type PublishUiState = {
  kind: PublishUiKind
  label: string
  detail: string
  tone: PublishTone
  icon: IconName
  /** Whether publishing should be the primary action in the dashboard masthead. */
  primary: boolean
  canPublish: boolean
  canRetry: boolean
}

export type PublishUiInput = {
  status: PublishStatus | null
  loading: boolean
  error: boolean
  lastSuccessAt: number | null
  now?: number
}

function elapsedLabel(from: number, now: number): string {
  const delta = Math.max(0, now - from)
  const minutes = Math.floor(delta / 60_000)
  if (minutes < 1) return 'ahora mismo'
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  return `hace ${Math.floor(hours / 24)} d`
}

const UNAVAILABLE_LABEL = 'No se pudo comprobar si hay cambios'

/**
 * Translates the raw status response into the editorial states shown across
 * the dashboard and editor. Wording never claims the public site already
 * includes the changes: the Worker only knows when a publication was requested.
 */
export function describePublishStatus(input: PublishUiInput): PublishUiState {
  const { status, loading, error, lastSuccessAt } = input
  const now = input.now ?? Date.now()

  if (loading && !status) {
    return {
      kind: 'checking',
      label: 'Comprobando cambios…',
      detail: 'Comprobando si hay cambios sin publicar.',
      tone: 'muted',
      icon: 'refresh-cw',
      primary: false,
      canPublish: false,
      canRetry: false,
    }
  }

  if (status && error) {
    const previous = status.pendingChanges === true
      ? 'había cambios guardados sin publicar'
      : status.pendingChanges === false
        ? 'todo lo guardado coincidía con la última publicación solicitada'
        : 'no se pudo comprobar si había cambios'
    const when = lastSuccessAt ? ` (${elapsedLabel(lastSuccessAt, now)})` : ''
    return {
      kind: 'stale',
      label: 'No se pudo actualizar el estado',
      detail: `Última información${when}: ${previous}. Revisa la conexión e inténtalo de nuevo.`,
      tone: 'muted',
      icon: 'circle-exclamation-point',
      primary: false,
      canPublish: status.configured !== false,
      canRetry: true,
    }
  }

  if (status && status.configured === false) {
    return {
      kind: 'unconfigured',
      label: 'Publicación manual no disponible',
      detail: status.pendingChanges === true
        ? 'Hay cambios guardados sin publicar. La publicación manual no está disponible en este entorno; la publicación automática los aplicará en hasta 10 minutos.'
        : 'La publicación manual no está disponible en este entorno. La publicación automática sigue activa cada 10 minutos.',
      tone: 'muted',
      icon: 'circle-exclamation-point',
      primary: false,
      canPublish: false,
      canRetry: false,
    }
  }

  if (status && status.pendingChanges === true) {
    return {
      kind: 'pending',
      label: 'Cambios guardados sin publicar',
      detail: 'Hay cambios guardados después de la última publicación solicitada. Publica ahora o espera a la publicación automática (cada 10 minutos).',
      tone: 'pending',
      icon: 'circle-dot',
      primary: true,
      canPublish: true,
      canRetry: false,
    }
  }

  if (status && status.pendingChanges === false) {
    const lastBuildAt = dateValue(status.state.lastBuildAt)
    const recentRequest = Boolean(lastBuildAt && now - lastBuildAt.getTime() < PUBLISH_REQUESTED_WINDOW_MS)
    const requested = (detail: string): PublishUiState => {
      const when = lastBuildAt ? elapsedLabel(lastBuildAt.getTime(), now) : 'ahora mismo'
      return {
        kind: 'requested',
        label: when === 'ahora mismo' ? 'Publicación solicitada' : `Publicación solicitada ${when}`,
        detail,
        tone: 'pending',
        icon: 'upload',
        primary: false,
        canPublish: true,
        canRetry: true,
      }
    }

    if (status.deployed.status === 'current') {
      return {
        kind: 'up-to-date',
        label: 'Sin cambios pendientes',
        detail: 'Todo lo guardado está publicado en el sitio público.',
        tone: 'live',
        icon: 'circle-check',
        primary: false,
        canPublish: true,
        canRetry: false,
      }
    }

    if (status.deployed.status === 'outdated') {
      if (recentRequest) {
        return requested('El sitio público aún no muestra la última publicación solicitada. Puede tardar unos minutos en actualizarse.')
      }
      return {
        kind: 'outdated',
        label: 'La última publicación no se ha aplicado',
        detail: 'El sitio público todavía no incluye los cambios guardados. Vuelve a intentarlo con Publicar ahora.',
        tone: 'pending',
        icon: 'circle-exclamation-point',
        primary: true,
        canPublish: true,
        canRetry: true,
      }
    }

    // Unknown deployment: an older Worker or an unreachable manifest. Keep the
    // legacy time-based presentation without claiming the site is up to date.
    if (recentRequest) {
      return requested('Los cambios guardados están incluidos en la última publicación solicitada. El sitio público puede tardar unos minutos en actualizarse.')
    }
    return {
      kind: 'up-to-date',
      label: 'Sin cambios pendientes',
      detail: 'Todo lo guardado coincide con la última publicación solicitada.',
      tone: 'live',
      icon: 'circle-check',
      primary: false,
      canPublish: true,
      canRetry: false,
    }
  }

  if (status && status.pendingChanges === null) {
    if (!status.state.fingerprint) {
      return {
        kind: 'unknown-no-baseline',
        label: 'Aún no hay una publicación de referencia',
        detail: 'La próxima publicación automática registrará el estado actual. También puedes publicar ahora.',
        tone: 'muted',
        icon: 'circle-exclamation-point',
        primary: true,
        canPublish: true,
        canRetry: true,
      }
    }
    return {
      kind: 'unknown',
      label: UNAVAILABLE_LABEL,
      detail: 'Revisa la conexión e inténtalo de nuevo. Puedes publicar igualmente.',
      tone: 'muted',
      icon: 'circle-exclamation-point',
      primary: true,
      canPublish: true,
      canRetry: true,
    }
  }

  if (error) {
    return {
      kind: 'unknown',
      label: UNAVAILABLE_LABEL,
      detail: 'Revisa la conexión e inténtalo de nuevo. Puedes publicar igualmente.',
      tone: 'muted',
      icon: 'circle-exclamation-point',
      primary: true,
      canPublish: true,
      canRetry: true,
    }
  }

  return {
    kind: 'checking',
    label: 'Comprobando cambios…',
    detail: 'Comprobando si hay cambios sin publicar.',
    tone: 'muted',
    icon: 'refresh-cw',
    primary: false,
    canPublish: false,
    canRetry: false,
  }
}

/**
 * True while a requested publication is still not visible on the deployed
 * site, so the dashboard can re-check the status without user interaction.
 */
export function isPublicationInProgress(status: PublishStatus | null, now = Date.now()): boolean {
  if (!status || status.pendingChanges !== false || status.deployed.status !== 'outdated') return false
  const lastBuildAt = dateValue(status.state.lastBuildAt)
  return Boolean(lastBuildAt && now - lastBuildAt.getTime() < PUBLISH_REQUESTED_WINDOW_MS)
}

/** Last editorial timestamp stored on a record, whether ISO or Firestore Timestamp. */
export function recordUpdatedAt(row: AdminRecord): Date | null {
  const data = asRecord(row.data)
  return dateValue(data.updatedAt) ?? dateValue(data.contentUpdatedAt) ?? null
}

/**
 * Approximate per-record marker: the record was saved after the reference
 * publication time. The authoritative pending state remains the live fingerprint.
 */
export function isRecordPendingPublish(row: AdminRecord, status: PublishStatus | null): boolean {
  if (!status || status.pendingChanges !== true) return false
  const data = asRecord(row.data)
  if (data.status === 'draft') return false
  const updated = recordUpdatedAt(row)
  if (!updated) return false
  const reference = dateValue(status.state.lastBuildAt) ?? dateValue(status.state.checkedAt)
  if (!reference) return true
  return updated.getTime() > reference.getTime()
}
