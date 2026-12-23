import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  PUBLISH_REQUESTED_WINDOW_MS,
  describePublishStatus,
  isPublicationInProgress,
  isRecordPendingPublish,
} from '../src/components/admin/lib/publish'
import type { PublishStatus } from '../src/lib/admin/publisherApi'
import type { AdminRecord } from '../src/lib/admin/validation'

const here = path.dirname(fileURLToPath(import.meta.url))
const now = Date.parse('2026-12-15T12:00:00.000Z')

function status(
  pendingChanges: boolean | null,
  state: Partial<PublishStatus['state']> = {},
  overrides: Partial<Omit<PublishStatus, 'pendingChanges' | 'state'>> = {},
): PublishStatus {
  return {
    configured: true,
    pendingChanges,
    ...overrides,
    deployed: overrides.deployed ?? { status: 'unknown', fingerprint: null },
    manualRetryAfterSeconds: overrides.manualRetryAfterSeconds ?? 0,
    state: {
      fingerprint: 'abc',
      checkedAt: '2026-12-15T11:50:00.000Z',
      lastBuildAt: '2026-12-15T11:00:00.000Z',
      lastBuildId: 'build-1',
      lastReason: 'manual',
      ...state,
    },
  }
}

function record(data: Record<string, unknown>): AdminRecord {
  return { id: 'record-1', data }
}

describe('publication UI state model', () => {
  it('starts in checking until the first status arrives', () => {
    const state = describePublishStatus({ status: null, loading: true, error: false, lastSuccessAt: null, now })
    expect(state.kind).toBe('checking')
    expect(state.canPublish).toBe(false)
    expect(state.canRetry).toBe(false)
  })

  it('presents pending changes as the primary action', () => {
    const state = describePublishStatus({ status: status(true), loading: false, error: false, lastSuccessAt: now, now })
    expect(state.kind).toBe('pending')
    expect(state.primary).toBe(true)
    expect(state.canPublish).toBe(true)
    expect(state.canRetry).toBe(false)
    expect(state.detail).toContain('publicación automática')
    expect(state.detail).not.toContain('incluye todo el contenido')
  })

  it('distinguishes a recent publication request from an up-to-date site', () => {
    const recent = describePublishStatus({
      status: status(false, { lastBuildAt: new Date(now - 5 * 60_000).toISOString() }),
      loading: false,
      error: false,
      lastSuccessAt: now,
      now,
    })
    expect(recent.kind).toBe('requested')
    expect(recent.label).toBe('Publicación solicitada hace 5 min')
    expect(recent.primary).toBe(false)
    expect(recent.canPublish).toBe(true)

    const boundary = describePublishStatus({
      status: status(false, { lastBuildAt: new Date(now - PUBLISH_REQUESTED_WINDOW_MS - 1000).toISOString() }),
      loading: false,
      error: false,
      lastSuccessAt: now,
      now,
    })
    expect(boundary.kind).toBe('up-to-date')
    expect(boundary.tone).toBe('live')
    expect(boundary.canRetry).toBe(false)
  })

  it('confirms an up-to-date site from the deployed manifest', () => {
    const state = describePublishStatus({
      status: status(false, { lastBuildAt: new Date(now - 30_000).toISOString() }, {
        deployed: { status: 'current', fingerprint: 'abc' },
      }),
      loading: false,
      error: false,
      lastSuccessAt: now,
      now,
    })
    expect(state.kind).toBe('up-to-date')
    expect(state.label).toBe('Sin cambios pendientes')
    expect(state.detail).toContain('publicado en el sitio público')
    expect(state.canRetry).toBe(false)

    const outdatedFresh = describePublishStatus({
      status: status(false, { lastBuildAt: new Date(now - 60_000).toISOString() }, {
        deployed: { status: 'outdated', fingerprint: 'def' },
      }),
      loading: false,
      error: false,
      lastSuccessAt: now,
      now,
    })
    expect(outdatedFresh.kind).toBe('requested')
    expect(outdatedFresh.detail).toContain('aún no muestra la última publicación')
    expect(outdatedFresh.canRetry).toBe(true)

    const outdatedStale = describePublishStatus({
      status: status(false, { lastBuildAt: new Date(now - PUBLISH_REQUESTED_WINDOW_MS - 1000).toISOString() }, {
        deployed: { status: 'outdated', fingerprint: 'def' },
      }),
      loading: false,
      error: false,
      lastSuccessAt: now,
      now,
    })
    expect(outdatedStale.kind).toBe('outdated')
    expect(outdatedStale.label).toBe('La última publicación no se ha aplicado')
    expect(outdatedStale.primary).toBe(true)
    expect(outdatedStale.canRetry).toBe(true)
    expect(outdatedStale.detail).toContain('Vuelve a intentarlo con Publicar ahora')
  })

  it('only polls while a recent publication is still outdated on the deployed site', () => {
    const fresh = status(false, { lastBuildAt: new Date(now - 60_000).toISOString() }, {
      deployed: { status: 'outdated', fingerprint: 'def' },
    })
    const stale = status(false, { lastBuildAt: new Date(now - PUBLISH_REQUESTED_WINDOW_MS - 1000).toISOString() }, {
      deployed: { status: 'outdated', fingerprint: 'def' },
    })
    const current = status(false, { lastBuildAt: new Date(now - 60_000).toISOString() }, {
      deployed: { status: 'current', fingerprint: 'abc' },
    })
    expect(isPublicationInProgress(fresh, now)).toBe(true)
    expect(isPublicationInProgress(stale, now)).toBe(false)
    expect(isPublicationInProgress(current, now)).toBe(false)
    expect(isPublicationInProgress(null, now)).toBe(false)
  })

  it('offers a retry when the baseline is missing or the live check failed', () => {
    const noBaseline = describePublishStatus({
      status: status(null, { fingerprint: null, lastBuildAt: null, checkedAt: null }),
      loading: false,
      error: false,
      lastSuccessAt: now,
      now,
    })
    expect(noBaseline.kind).toBe('unknown-no-baseline')
    expect(noBaseline.canRetry).toBe(true)
    expect(noBaseline.canPublish).toBe(true)
    expect(noBaseline.detail).toContain('próxima publicación automática')

    const failedCheck = describePublishStatus({
      status: status(null),
      loading: false,
      error: false,
      lastSuccessAt: now,
      now,
    })
    expect(failedCheck.kind).toBe('unknown')
    expect(failedCheck.canRetry).toBe(true)

    const requestFailed = describePublishStatus({
      status: null,
      loading: false,
      error: true,
      lastSuccessAt: null,
      now,
    })
    expect(requestFailed.kind).toBe('unknown')
    expect(requestFailed.primary).toBe(true)
    expect(requestFailed.canRetry).toBe(true)
  })

  it('keeps previous information but labels it as stale after a failed refresh', () => {
    const state = describePublishStatus({
      status: status(false),
      loading: false,
      error: true,
      lastSuccessAt: now - 3 * 60_000,
      now,
    })
    expect(state.kind).toBe('stale')
    expect(state.label).toBe('No se pudo actualizar el estado')
    expect(state.detail).toContain('Última información (hace 3 min)')
    expect(state.detail).toContain('coincidía con la última publicación solicitada')
    expect(state.canRetry).toBe(true)
    expect(state.canPublish).toBe(true)
  })

  it('explains when manual publishing is not configured', () => {
    const state = describePublishStatus({
      status: status(true, {}, { configured: false }),
      loading: false,
      error: false,
      lastSuccessAt: now,
      now,
    })
    expect(state.kind).toBe('unconfigured')
    expect(state.canPublish).toBe(false)
    expect(state.canRetry).toBe(false)
    expect(state.detail).toContain('Hay cambios guardados sin publicar')
    expect(state.detail).toContain('publicación automática')
  })
})

describe('per-record pending publication marker', () => {
  it('compares against the last publication request and respects drafts', () => {
    const current = status(true, { lastBuildAt: '2026-12-15T10:00:00.000Z' })
    expect(isRecordPendingPublish(record({ updatedAt: '2026-12-15T11:00:00.000Z' }), current)).toBe(true)
    expect(isRecordPendingPublish(record({ updatedAt: '2026-12-15T09:00:00.000Z' }), current)).toBe(false)
    expect(isRecordPendingPublish(record({ status: 'draft', updatedAt: '2026-12-15T11:00:00.000Z' }), current)).toBe(false)
    expect(isRecordPendingPublish(record({ updatedAt: '2026-12-15T11:00:00.000Z' }), { ...current, pendingChanges: false })).toBe(false)
    expect(isRecordPendingPublish(record({ updatedAt: '2026-12-15T11:00:00.000Z' }), null)).toBe(false)
  })

  it('falls back to the baseline check time when no build was requested yet', () => {
    const baseline = status(true, { lastBuildAt: null, checkedAt: '2026-12-15T10:00:00.000Z' })
    expect(isRecordPendingPublish(record({ updatedAt: '2026-12-15T11:00:00.000Z' }), baseline)).toBe(true)
    expect(isRecordPendingPublish(record({ updatedAt: '2026-12-15T09:00:00.000Z' }), baseline)).toBe(false)
  })

  it('marks eligible records when pending changes are known but there is no reference time', () => {
    const unknownReference = status(true, { lastBuildAt: null, checkedAt: null })
    expect(isRecordPendingPublish(record({ updatedAt: '2026-12-15T11:00:00.000Z' }), unknownReference)).toBe(true)
    expect(isRecordPendingPublish(record({ status: 'draft', updatedAt: '2026-12-15T11:00:00.000Z' }), unknownReference)).toBe(false)
    expect(isRecordPendingPublish(record({}), unknownReference)).toBe(false)
  })
})

describe('publication UI copy', () => {
  const overview = readFileSync(path.join(here, '../src/components/admin/vue/AdminOverview.vue'), 'utf8')
  const editor = readFileSync(path.join(here, '../src/components/admin/vue/AdminEditorShell.vue'), 'utf8')
  const surfaces = `${overview}\n${editor}`

  it('uses the canonical publish action and avoids implementation jargon', () => {
    expect(surfaces).toContain('Publicar ahora')
    expect(surfaces).not.toContain('Publicar de todos modos')
    expect(surfaces).not.toContain('compilación')
    expect(surfaces).not.toContain('El sitio público incluye todo el contenido guardado')
  })

  it('labels timestamps as a request or an automatic review', () => {
    expect(overview).toContain('Última publicación solicitada')
    expect(overview).toContain('Última revisión automática')
    expect(overview).not.toContain('Última comprobación')
  })
})
