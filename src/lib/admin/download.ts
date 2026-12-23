import { editorialCollections, type AdminRecord } from './validation'
import { listRecords } from './repository'

export async function downloadBackup(options: { includePii?: boolean } = {}): Promise<void> {
  const includePii = options.includePii === true
  const names = includePii
    ? editorialCollections
    : editorialCollections.filter((name) => name !== 'reviews')
  const collections = await Promise.all(names.map(async (name) => [
    name,
    (await listRecords(name)).map((record: AdminRecord) => record.data),
  ] as const))
  const payload = {
    exportedAt: new Date().toISOString(),
    includesPersonalData: includePii,
    collections: Object.fromEntries(collections),
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  const suffix = includePii ? 'con-datos-personales' : 'sin-datos-personales'
  link.download = `copia-sitio-${suffix}-${payload.exportedAt.slice(0, 10)}.json`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
