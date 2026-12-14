import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { cert, initializeApp, deleteApp, type App } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore, Timestamp, type Firestore } from 'firebase-admin/firestore'
import { chromium, type Browser, type Page } from 'playwright'
import AxeBuilder from '@axe-core/playwright'
import { writeFile, unlink } from 'node:fs/promises'
import { collectionSchemas, type CollectionName } from '../src/data/schemas/registry'
import { validateContentGraph, type ContentGraph } from '../src/data/schemas/graph'
import { checkMediaAvailability } from '../src/lib/admin/media'
import { documentsMatch } from '../src/lib/admin/concurrency'
import { blockMeta, blockTypes } from '../src/components/admin/lib/blocks'

const enabled = process.env.RUN_ADMIN_LIVE === '1'
const baseUrl = 'http://localhost:4321'
const projectId = 'northsideboy-portfolio'
const workerUrl = process.env.PUBLIC_ADMIN_MEDIA_API_URL ?? ''
const productionWorker = /^https:\/\/admin-media\.northsideboy\.dev\/?$/.test(workerUrl)
if (enabled && productionWorker && process.env.ALLOW_PRODUCTION_ADMIN_LIVE !== '1') {
  throw new Error(
    'Refusing to run destructive live-media tests against the production Worker. ' +
    'There is no staging environment; set ALLOW_PRODUCTION_ADMIN_LIVE=1 explicitly to accept production changes.',
  )
}
const editable = [
  'stackGroups', 'technologies', 'experience', 'projects',
  'education', 'certifications', 'articles',
] as const
const collections = ['siteSettings', 'siteSections', ...editable, 'reviews'] as const

describe.skipIf(!enabled)('admin local UI against live Firestore and R2', () => {
  let app: App
  let db: Firestore
  let browser: Browser
  let page: Page
  let auditUid: string
  let auditId: string
  const originals = new Map<string, FirebaseFirestore.DocumentData>()
  const created: { collection: string; id: string }[] = []
  const results: string[] = []

  async function record(collection: string, id: string) {
    return db.collection(collection).doc(id).get()
  }

  async function waitForRecord(collection: string, id: string, exists: boolean) {
    await expect.poll(async () => (await record(collection, id)).exists, { timeout: 20_000 }).toBe(exists)
  }

  /** Auth calls can time out after the server already applied the change. */
  async function retryAuth<T>(operation: () => Promise<T>, attempts = 2): Promise<T> {
    let last: unknown
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await operation()
      } catch (error) {
        last = error
        if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, 1_500))
      }
    }
    throw last
  }

  async function sectionDocumentId(sectionId: string): Promise<string> {
    const snapshot = await db.collection('siteSections').where('sectionId', '==', sectionId).limit(1).get()
    expect(snapshot.empty, `siteSections/${sectionId}`).toBe(false)
    return snapshot.docs[0]!.id
  }

  async function openEditor(collection: string, id?: string) {
    const params = new URLSearchParams({ modulo: collection })
    if (id) params.set('id', id)
    else params.set('nuevo', '1')
    await page.goto(`${baseUrl}/admin/?${params}`, { waitUntil: 'domcontentloaded' })
    await page.locator('[data-editor-title]').waitFor({ timeout: 30_000 })
  }

  async function rasterImage() {
    const projects = await db.collection('projects').get()
    const path = projects.docs.flatMap((doc) => {
      const media = doc.data().media as Record<string, any> | undefined
      return media?.type === 'logo' ? [media.src] : media?.type === 'cover' ? [media.light, media.dark] : []
    }).find((value) => typeof value === 'string' && /\.(png|jpe?g|webp|avif)$/i.test(value))
    expect(path, 'La prueba necesita un proyecto con una imagen raster existente').toBeTruthy()
    const response = await fetch(`https://storage.northsideboy.dev${path}`)
    expect(response.ok).toBe(true)
    const mimeType = path!.endsWith('.png') ? 'image/png'
      : path!.endsWith('.webp') ? 'image/webp'
        : path!.endsWith('.avif') ? 'image/avif' : 'image/jpeg'
    return { path: path!, image: Buffer.from(await response.arrayBuffer()), mimeType }
  }

  async function removeTestMedia(path: string) {
    return page.evaluate(async ({ worker, path }) => {
      const browserImport = new Function('path', 'return import(path)') as (path: string) => Promise<any>
      const { getFirebaseAuth } = await browserImport('/src/lib/firebase/client.ts')
      const token = await (await getFirebaseAuth()).currentUser.getIdToken()
      const response = await fetch(`${worker}/assets?path=${encodeURIComponent(path)}`, {
        method: 'DELETE',
        headers: { origin: location.origin, authorization: `Bearer ${token}` },
      })
      return response.status
    }, { worker: process.env.PUBLIC_ADMIN_MEDIA_API_URL!, path })
  }

  async function applyJson(data: unknown) {
    const menu = page.locator('details').filter({ has: page.getByLabel('Más acciones') })
    if ((await menu.getAttribute('open')) === null) await page.getByLabel('Más acciones').click()
    await page.getByRole('button', { name: 'Editor JSON avanzado' }).click()
    const dialog = page.getByRole('dialog', { name: 'Editor JSON avanzado' })
    await dialog.locator('textarea').fill(JSON.stringify(data))
    await dialog.getByRole('button', { name: 'Aplicar al borrador' }).click()
  }

  async function save() {
    const confirmation = page.getByRole('status').filter({ hasText: 'Guardado.' })
    while (await confirmation.count()) {
      await confirmation.first().getByRole('button', { name: 'Descartar aviso' }).click()
    }
    await page.locator('section[aria-label="Editor"] header').first().getByRole('button', { name: 'Guardar', exact: true }).click()
    try {
      await confirmation.first().waitFor({ timeout: 15_000 })
    } catch (cause) {
      const alerts = await page.locator('[role="alert"]').allTextContents()
      const invalid = await page.locator('[data-invalid="true"]').allTextContents()
      throw new Error(`Guardado fallido: ${JSON.stringify({ url: page.url(), alerts, invalid })}`, { cause })
    }
  }

  async function snapshot(name: string, id: string) {
    const doc = await record(name, id)
    expect(doc.exists).toBe(true)
    originals.set(`${name}/${id}`, doc.data()!)
    await writeFile(
      `/tmp/opencode/admin-live-${auditId}-backup.json`,
      JSON.stringify(Object.fromEntries(originals), null, 2),
      { mode: 0o600 },
    )
    return doc.data()!
  }

  beforeAll(async () => {
    if (process.env.ADMIN_LIVE_PROJECT_ID !== projectId
      || process.env.ADMIN_LIVE_BASE_URL !== baseUrl) {
      throw new Error('Para pruebas reales, confirma ADMIN_LIVE_PROJECT_ID y ADMIN_LIVE_BASE_URL.')
    }
    const response = await fetch(`${baseUrl}/admin/`)
    if (!response.ok) throw new Error('El servidor local /admin/ no está disponible.')
    const key = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
    if (!key || !process.env.FIREBASE_CLIENT_EMAIL) throw new Error('Faltan credenciales de respaldo.')
    app = initializeApp({
      projectId,
      credential: cert({ projectId, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: key }),
    }, `audit-${Date.now()}`)
    db = getFirestore(app)
    auditId = `audit-${Date.now()}`
    auditUid = `cms-${auditId}`
    browser = await chromium.launch({ headless: true })
    page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await retryAuth(() => getAuth(app).createUser({ uid: auditUid, email: `${auditId}@example.com`, displayName: 'CMS Audit' }))
      .catch((error: { code?: string }) => {
        if (error.code !== 'auth/uid-already-exists') throw error
      })
    await retryAuth(() => getAuth(app).setCustomUserClaims(auditUid, { admin: true }))
    const token = await retryAuth(() => getAuth(app).createCustomToken(auditUid))
    await page.goto(`${baseUrl}/admin/`, { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Continuar con Google' }).waitFor()
    await page.evaluate(async (customToken) => {
      const browserImport = new Function('path', 'return import(path)') as (path: string) => Promise<any>
      const { getFirebaseAuth } = await browserImport('/src/lib/firebase/client.ts')
      const { signInWithCustomToken } = await browserImport('/node_modules/.vite/deps/firebase_auth.js')
      await signInWithCustomToken(await getFirebaseAuth(), customToken)
    }, token)
    await page.getByRole('heading', { name: 'Estado del contenido' }).waitFor({ timeout: 30_000 })
  }, 90_000)

  afterAll(async () => {
    const failures: string[] = []
    // The restore pass runs even when an assertion fails. Never delete a row
    // unless its audit-prefixed ID belongs to this specific run.
    if (db) {
      for (const [key, data] of originals) {
        try {
          const [collection, id] = key.split('/')
          const current = await record(collection!, id!)
          if (!current.exists || !documentsMatch(current.data(), data)) {
            await db.collection(collection!).doc(id!).set(data)
          }
          if (!collectionSchemas[collection as CollectionName].element.safeParse((await record(collection!, id!)).data()).success) {
            failures.push(`${key}: restauración no válida`)
          }
        } catch (error) {
          failures.push(`${key}: ${String(error)}`)
        }
      }
      for (const { collection, id } of created.reverse()) {
        if (!id.startsWith(`${auditId}-`)) continue
        try { await db.collection(collection).doc(id).delete() } catch (error) {
          failures.push(`${collection}/${id}: ${String(error)}`)
        }
      }
    }
    if (page) await page.close()
    if (browser) await browser.close()
    if (auditUid && app) {
      try { await getAuth(app).deleteUser(auditUid) } catch (error) {
        if ((error as { code?: string }).code !== 'auth/user-not-found') {
          failures.push(`Cuenta temporal: ${String(error)}`)
        }
      }
    }
    if (app) await deleteApp(app)
    if (failures.length) throw new Error(`Limpieza incompleta: ${failures.join('; ')}`)
    if (originals.size) await unlink(`/tmp/opencode/admin-live-${auditId}-backup.json`)
    console.info(`Admin live: ${results.join(' | ')}`)
  }, 90_000)

  it('validates every stored editorial document and referenced R2 object', async () => {
    const graph = {} as ContentGraph
    let count = 0
    const paths = new Set<string>()
    for (const name of collections) {
      const snapshot = await db.collection(name).get()
      const data = snapshot.docs.map((doc) => {
        const raw = doc.data()
        expect(raw.id).toBe(doc.id)
        const parsed = collectionSchemas[name].element.safeParse(raw)
        expect(parsed.success, `${name}/${doc.id}: ${parsed.success ? '' : parsed.error.message}`).toBe(true)
        count++
        return parsed.data
      })
      Object.assign(graph, { [name]: name === 'reviews' ? data.filter((row) => row && 'approved' in row && row.approved === true) : data })
      const media = await import('../src/lib/admin/media')
      for (const path of media.referencedMediaPaths(data)) paths.add(path)
    }
    expect(validateContentGraph(graph)).toEqual([])
    const errors = await checkMediaAvailability(
      [...paths].map((path) => ({ src: path })),
      { resolveUrl: (path) => `https://storage.northsideboy.dev${path}` },
    )
    expect(errors).toEqual([])
    results.push(`${count} documentos válidos; ${paths.size} medios R2 accesibles`)
  }, 60_000)

  it('creates, edits and deletes one record in every creatable module through the local UI', async () => {
    for (const name of editable) {
      const baseline = await db.collection(name).limit(1).get()
      const source = baseline.docs[0]!.data()
      const id = crypto.randomUUID()
      const ordered = await db.collection(name).get()
      const order = Math.max(-1, ...ordered.docs.map((row) => Number(row.data().order ?? -1))) + 1
      const draft: Record<string, any> = { ...source, id, order, schemaVersion: 2 }
      if (name === 'projects') {
        draft.visibility = 'private'
        delete draft.repos
      }
      if (name === 'articles') {
        draft.slug = `${auditId}-${name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
        draft.status = 'draft'
        if (draft.translations?.es) draft.translations.es.title = `${auditId} prueba de auditoría`
      }
      created.push({ collection: name, id })

      await openEditor(name)
      await applyJson(draft)
      await save()
      const savedId = new URL(page.url()).searchParams.get('id')
      if (savedId && savedId !== id) {
        created.push({ collection: name, id: savedId })
      }
      expect(savedId, `${name}: el editor debe conservar el ID explícito`).toBe(id)
      await waitForRecord(name, id, true)
      expect((await record(name, id)).data()?.id).toBe(id)

      const changed = { ...draft }
      if (name === 'technologies') changed.name = 'CMS Audit (editado)'
      else if (name === 'experience') changed.org = 'CMS Audit (editado)'
      else if (name === 'certifications') changed.provider = 'CMS Audit (editado)'
      else if (name === 'education') changed.institution = 'CMS Audit (editado)'
      else if (name === 'projects') changed.context = { es: 'Prueba editada', en: 'Edited test' }
      else if (name === 'stackGroups') changed.description = { es: 'Prueba editada', en: 'Edited test' }
      else if (name === 'articles') changed.translations = {
        ...draft.translations,
        es: { ...draft.translations.es, title: 'Prueba editada' },
      }
      await applyJson(changed)
      await save()
      expect(collectionSchemas[name].element.safeParse((await record(name, id)).data()).success).toBe(true)

      const menu = page.locator('details').filter({ has: page.getByLabel('Más acciones') })
      if ((await menu.getAttribute('open')) === null) await page.getByLabel('Más acciones').click()
      await page.getByRole('button', { name: 'Eliminar registro' }).click()
      await page.getByRole('dialog', { name: new RegExp('Eliminar') })
        .getByRole('button', { name: 'Eliminar definitivamente' }).click()
      await waitForRecord(name, id, false)
      results.push(`${name}: crear/editar/eliminar OK`)
    }
  }, 300_000)

  it('edits and restores a fixed section, then deletes and restores an existing certification', async () => {
    const reviewsSectionId = await sectionDocumentId('reviews')
    const section = await snapshot('siteSections', reviewsSectionId)
    await openEditor('siteSections', reviewsSectionId)
    const changed = structuredClone(section)
    changed.copy.es.lead += ` [${auditId}]`
    await applyJson(changed)
    await save()
    expect((await record('siteSections', reviewsSectionId)).data()?.copy.es.lead).toContain(auditId)
    await applyJson(section)
    await save()
    expect((await record('siteSections', reviewsSectionId)).data()).toEqual(section)

    const settingsId = (await db.collection('siteSettings').limit(1).get()).docs[0]!.id
    const settings = await snapshot('siteSettings', settingsId)
    await openEditor('siteSettings', settingsId)
    const changedSettings = structuredClone(settings)
    changedSettings.identity.personName += ` [${auditId}]`
    await applyJson(changedSettings)
    await save()
    expect((await record('siteSettings', settingsId)).data()?.identity.personName).toContain(auditId)
    await applyJson(settings)
    await save()
    expect((await record('siteSettings', settingsId)).data()).toEqual(settings)

    const certificate = (await db.collection('certifications').limit(1).get()).docs[0]!
    await snapshot('certifications', certificate.id)
    await openEditor('certifications', certificate.id)
    const menu = page.locator('details').filter({ has: page.getByLabel('Más acciones') })
    if ((await menu.getAttribute('open')) === null) await page.getByLabel('Más acciones').click()
    await page.getByRole('button', { name: 'Eliminar registro' }).click()
    await page.getByRole('dialog', { name: new RegExp('Eliminar') })
      .getByRole('button', { name: 'Eliminar definitivamente' }).click()
    await waitForRecord('certifications', certificate.id, false)
    await db.collection('certifications').doc(certificate.id).set(certificate.data())
    await waitForRecord('certifications', certificate.id, true)
    results.push('sección fija editada/restaurada; certificación existente eliminada/restaurada')
  }, 90_000)

  it('blocks invalid fields, missing R2 images and conflicting updates without overwriting Firestore', async () => {
    const name = 'articles'
    const id = crypto.randomUUID()
    const slug = `${auditId}-checks`.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const source = (await db.collection(name).limit(1).get()).docs[0]!.data()
    const ordered = await db.collection(name).get()
    const order = Math.max(...ordered.docs.map((row) => Number(row.data().order ?? -1))) + 1
    const draft: Record<string, any> = {
      ...source, id, slug, order, schemaVersion: 2, status: 'draft',
      translations: {
        ...source.translations,
        es: { ...source.translations.es, title: `${auditId} comprobaciones` },
      },
    }
    created.push({ collection: name, id })
    await db.collection(name).doc(id).create(draft)
    await openEditor(name, id)

    await applyJson({
      ...draft,
      translations: { ...draft.translations, es: { ...draft.translations.es, title: '' } },
    })
    await page.locator('section[aria-label="Editor"] header').first().getByRole('button', { name: 'Guardar', exact: true }).click()
    await page.getByText(/problema de validación/).first().waitFor()
    expect((await record(name, id)).data()).toEqual(draft)

    const missing = `/images/${auditId}-not-found.png`
    await applyJson({ ...draft, cover: { ...draft.cover, src: missing } })
    await page.locator('section[aria-label="Editor"] header').first().getByRole('button', { name: 'Guardar', exact: true }).click()
    await page.getByRole('alert').filter({ hasText: `${missing}:` }).first().waitFor({ timeout: 20_000 })
    expect((await record(name, id)).data()).toEqual(draft)
    results.push('campos inválidos y medios 404: no se guardan')

    await applyJson({ ...draft, translations: {
      ...draft.translations, es: { ...draft.translations.es, title: `${auditId} edición concurrente` },
    } })
    const concurrentTitle = `${auditId} actualizado en otra sesión`
    await db.collection(name).doc(id).update({
      'translations.es.title': concurrentTitle,
    })
    await page.locator('section[aria-label="Editor"] header').first().getByRole('button', { name: 'Guardar', exact: true }).click()
    await page.getByRole('alert').filter({ hasText: 'cambió en otra sesión' }).first().waitFor({ timeout: 20_000 })
    expect((await record(name, id)).data()?.translations.es.title).toBe(concurrentTitle)
    results.push('conflicto concurrente: bloqueado sin sobrescribir')
  }, 90_000)

  it('checks approval, quote permissions and return to pending on a temporary review', async () => {
    const id = crypto.randomUUID()
    const review = {
      id, schemaVersion: 2, anchorId: `${auditId}-r`, source: 'editorial', authorUid: null,
      approved: false, locale: 'es',
      author: { provider: 'Google', name: 'Auditoría temporal', email: `${auditId}@example.com`, roles: ['Editor'] },
      quote: 'Esta reseña temporal permite verificar la moderación del panel sin cambiar opiniones de visitantes reales.',
      experienceIds: [], projectIds: [],
      createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
    }
    expect(collectionSchemas.reviews.element.safeParse(review).success).toBe(true)
    created.push({ collection: 'reviews', id })
    await db.collection('reviews').doc(id).create(review)
    await page.goto(`${baseUrl}/admin/?modulo=reviews&id=${id}`)
    await page.getByRole('button', { name: 'Aprobar reseña' }).waitFor({ timeout: 30_000 })
    await page.getByRole('button', { name: 'Aprobar reseña' }).click()
    try {
      await expect.poll(async () => (await record('reviews', id)).data()?.approved, { timeout: 12_000 }).toBe(true)
    } catch (cause) {
      throw new Error(`No se aprobó: ${JSON.stringify(await page.locator('[role="alert"]').allTextContents())}`, { cause })
    }
    const directEdit = await page.evaluate(async (reviewId) => {
      const browserImport = new Function('path', 'return import(path)') as (path: string) => Promise<any>
      const { getFirestoreDatabase } = await browserImport('/src/lib/firebase/client.ts')
      const repositoryModule = await (await fetch('/src/lib/admin/repository.ts')).text()
      const sdkPath = repositoryModule.match(/\/node_modules\/\.vite\/deps\/firebase_firestore_lite\.js\?v=[\da-f]+/)?.[0]
      if (!sdkPath) throw new Error('No se pudo resolver el SDK de Firestore del servidor local.')
      const { doc, updateDoc } = await browserImport(sdkPath)
      try {
        await updateDoc(doc(await getFirestoreDatabase(), 'reviews', reviewId), {
          quote: 'Una edición directa de una reseña aprobada debe ser rechazada por las reglas de Firestore.',
        })
        return { code: 'allowed', message: '' }
      } catch (error) {
        return { code: (error as { code?: string }).code ?? 'unknown', message: String(error) }
      }
    }, id)
    expect(directEdit, 'Una reseña aprobada no debe editarse sin volver a pendientes')
      .toEqual({ code: 'permission-denied', message: expect.any(String) })
    await page.goto(`${baseUrl}/admin/?modulo=reviews&id=${id}`)
    const quote = `${review.quote} La edición exige una nueva aprobación.`
    await page.getByRole('textbox', { name: 'Texto' }).fill(quote)
    const experienceId = (await db.collection('experience').limit(1).get()).docs[0]!.id
    await page.getByRole('group', { name: 'Experiencias' }).locator('select').selectOption(experienceId)
    await page.getByRole('button', { name: 'Guardar cambios' }).click()
    await page.getByRole('dialog', { name: 'Devolver a pendientes' })
      .getByRole('button', { name: 'Guardar y devolver' }).click()
    try {
      await expect.poll(async () => (await record('reviews', id)).data()?.approved, { timeout: 12_000 }).toBe(false)
    } catch (cause) {
      throw new Error(`Edición tras despliegue fallida: ${JSON.stringify(await page.locator('[role="alert"]').allTextContents())}`, { cause })
    }
    expect((await record('reviews', id)).data()?.quote).toBe(quote)
    expect((await record('reviews', id)).data()?.experienceIds).toEqual([experienceId])
    results.push('reseñas: aprobación/edición de texto y relaciones/devolución OK')
  }, 90_000)

  it('shows every project stored media exactly as Firestore stores it', async () => {
    const projects = await db.collection('projects').get()
    expect(projects.size).toBeGreaterThan(0)
    for (const doc of projects.docs) {
      const media = doc.data().media as Record<string, any>
      await openEditor('projects', doc.id)
      await expect.poll(async () => page.locator('[data-media-type]').getAttribute('data-media-type')).toBe(media.type)
      const typeLabel = media.type === 'cover' ? 'Portada' : media.type === 'logo' ? 'Logo' : 'Monograma'
      expect(await page.getByRole('button', { name: new RegExp(`^${typeLabel}`) }).getAttribute('aria-pressed')).toBe('true')
      if (media.type === 'cover') {
        expect(await page.locator('[data-field-label="Imagen para tema claro"] [data-media-path]').textContent()).toBe(media.light)
        expect(await page.locator('[data-field-label="Imagen para tema oscuro"] [data-media-path]').textContent()).toBe(media.dark)
        await expect.poll(async () => page.locator('[data-field-label="Imagen para tema claro"] img').count()).toBe(1)
        await expect.poll(async () => page.locator('[data-field-label="Imagen para tema oscuro"] img').count()).toBe(1)
      } else if (media.type === 'logo') {
        expect(await page.locator('[data-field-label="Archivo del logo"] [data-media-path]').textContent()).toBe(media.src)
        await expect.poll(async () => page.locator('[data-field-label="Archivo del logo"] img').count()).toBe(1)
      } else {
        expect(await page.locator('[data-field-label="Iniciales del monograma"] input').inputValue()).toBe(media.label)
        expect(await page.locator('[data-field-label="Iniciales del monograma"] img').count()).toBe(0)
      }
    }
    results.push('proyectos: tipo y rutas guardadas visibles en los cinco registros')
  }, 120_000)

  it('does not lose a cover draft when switching media type and warns about an incomplete preview', async () => {
    const projects = await db.collection('projects').get()
    const project = projects.docs.find((doc) => (doc.data().media as Record<string, any> | undefined)?.type === 'cover')
    expect(project, 'La prueba necesita un proyecto con portada').toBeDefined()
    const original = project!.data().media as Record<string, any>
    await openEditor('projects', project!.id)
    const light = await page.locator('[data-field-label="Imagen para tema claro"] [data-media-path]').textContent()
    const dark = await page.locator('[data-field-label="Imagen para tema oscuro"] [data-media-path]').textContent()
    expect(light).toBe(original.light)
    expect(dark).toBe(original.dark)

    await page.getByRole('button', { name: /^Logo/ }).click()
    await expect.poll(async () => page.locator('[data-media-type]').getAttribute('data-media-type')).toBe('logo')
    expect(await page.locator('[data-field-label="Archivo del logo"] [data-media-path]').count()).toBe(0)

    await page.getByRole('button', { name: /^Portada/ }).click()
    await expect.poll(async () => page.locator('[data-media-type]').getAttribute('data-media-type')).toBe('cover')
    expect(await page.locator('[data-field-label="Imagen para tema claro"] [data-media-path]').textContent()).toBe(light)
    expect(await page.locator('[data-field-label="Imagen para tema oscuro"] [data-media-path]').textContent()).toBe(dark)

    await page.getByRole('button', { name: /^Logo/ }).click()
    await page.getByRole('button', { name: 'Vista previa' }).click()
    const warning = page.locator('[data-preview-media-issue]')
    await warning.waitFor({ timeout: 10_000 })
    expect(await warning.textContent()).toContain('El logo necesita un archivo.')
    await page.getByRole('button', { name: 'Cerrar vista previa' }).click()
    await page.getByRole('button', { name: /^Portada/ }).click()
    await expect.poll(async () => page.locator('[data-media-type]').getAttribute('data-media-type')).toBe('cover')
    expect(await page.locator('[data-field-label="Imagen para tema claro"] [data-media-path]').textContent()).toBe(light)
    await page.getByRole('button', { name: 'Vista previa' }).click()
    await expect.poll(async () => page.locator('[data-preview-media-issue]').count()).toBe(0)
    await page.getByRole('button', { name: 'Cerrar vista previa' }).click()

    await page.getByRole('button', { name: /^Monograma/ }).click()
    await expect.poll(async () => page.locator('[data-media-type]').getAttribute('data-media-type')).toBe('monogram')
    const monogram = page.locator('[data-field-label="Iniciales del monograma"] input')
    expect(await monogram.inputValue()).toBe('')
    await monogram.fill('SL')
    await page.getByRole('button', { name: 'Vista previa' }).click()
    await expect.poll(async () => page.locator('[data-preview-media-issue]').count()).toBe(0)
    await expect.poll(async () => page
      .locator('[aria-label="Vista previa del contenido"]')
      .getByText('SL', { exact: true })
      .count()).toBeGreaterThan(0)
    await page.getByRole('button', { name: 'Cerrar vista previa' }).click()
    await page.getByRole('button', { name: /^Portada/ }).click()
    await expect.poll(async () => page.locator('[data-media-type]').getAttribute('data-media-type')).toBe('cover')
    expect(await page.locator('[data-field-label="Imagen para tema claro"] [data-media-path]').textContent()).toBe(light)
    expect((await record('projects', project!.id)).data()?.media).toEqual(original)
    results.push('proyectos: cambio de medio sin pérdida y vista previa incompleta señalada')
  }, 120_000)

  it('uploads a project logo through the CMS, saves its R2 path and removes the test object', async () => {
    const projects = await db.collection('projects').get()
    const source = projects.docs[0]!.data()
    const { path: placeholder, image, mimeType } = await rasterImage()

    const id = crypto.randomUUID()
    const order = Math.max(-1, ...projects.docs.map((row) => Number(row.data().order ?? -1))) + 1
    const draft = {
      ...source,
      id,
      schemaVersion: 2,
      order,
      visibility: 'private',
      media: { type: 'logo', src: placeholder, width: 1, height: 1 },
    }
    Reflect.deleteProperty(draft, 'repos')
    created.push({ collection: 'projects', id })
    await db.collection('projects').doc(id).create(draft)
    let uploaded = ''
    try {
      await openEditor('projects', id)
      await page.locator('[data-field-label="Archivo del logo"] input[type="file"]').setInputFiles({
        name: `smoke.${placeholder.split('.').at(-1)}`,
        mimeType,
        buffer: image,
      })
      await page.getByRole('button', { name: 'Subir y vincular' }).click()
      const path = page.locator('[data-field-label="Archivo del logo"] [data-media-path]')
      await expect.poll(async () => path.textContent(), { timeout: 20_000 })
        .toMatch(/^\/images\/projects\/[a-f0-9]{32}\.png$/)
      uploaded = (await path.textContent())!
      await save()
      const savedMedia = (await record('projects', id)).data()?.media as Record<string, any>
      expect(savedMedia).toMatchObject({ type: 'logo', src: uploaded })
      expect(savedMedia.width).toBeGreaterThan(0)
      expect(savedMedia.height).toBeGreaterThan(0)
      results.push('medios: subida real desde el CMS, guardado en Firestore y objeto público OK')
    } finally {
      await db.collection('projects').doc(id).delete().catch(() => {})
      if (uploaded) expect(await removeTestMedia(uploaded)).toBe(200)
    }
  }, 90_000)

  it('changes an approved editorial photo, returns it to pending and cleans the test object', async () => {
    const { path: placeholder, image, mimeType } = await rasterImage()
    const source = (await db.collection('reviews').limit(1).get()).docs[0]!.data()
    const id = crypto.randomUUID()
    const review = {
      ...source,
      id,
      schemaVersion: 2,
      anchorId: `${auditId}-photo`,
      source: 'editorial',
      authorUid: null,
      approved: true,
      locale: 'es',
      author: { ...source.author, photo: placeholder, photoUrl: null },
      experienceIds: [],
      projectIds: [],
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    }
    Reflect.deleteProperty(review, 'order')
    created.push({ collection: 'reviews', id })
    await db.collection('reviews').doc(id).create(review)
    let uploaded = ''
    try {
      await page.goto(`${baseUrl}/admin/?modulo=reviews&id=${id}`, { waitUntil: 'domcontentloaded' })
      await page.getByRole('button', { name: 'Devolver a pendientes' }).waitFor({ timeout: 30_000 })
      await page.locator('[data-field-label="Foto editorial"] input[type="file"]').setInputFiles({
        name: `smoke.${placeholder.split('.').at(-1)}`,
        mimeType,
        buffer: image,
      })
      await page.getByRole('button', { name: 'Subir y vincular' }).click()
      const path = page.locator('[data-field-label="Foto editorial"] [data-media-path]')
      await expect.poll(async () => path.textContent(), { timeout: 20_000 })
        .toMatch(/^\/images\/reviews\/[a-f0-9]{32}\.png$/)
      uploaded = (await path.textContent())!
      await page.getByRole('button', { name: 'Guardar cambios' }).click()
      await page.getByRole('dialog', { name: 'Devolver a pendientes' })
        .getByRole('button', { name: 'Guardar y devolver' }).click()
      await expect.poll(async () => (await record('reviews', id)).data()?.approved, { timeout: 15_000 }).toBe(false)
      expect((await record('reviews', id)).data()?.author.photo).toBe(uploaded)
      results.push('reseñas: foto editorial subida, guardada y devuelta a pendientes OK')
    } finally {
      await db.collection('reviews').doc(id).delete().catch(() => {})
      if (uploaded) expect(await removeTestMedia(uploaded)).toBe(200)
    }
  }, 90_000)

  it('labels conditional requirements and saves an article alt text with one language', async () => {
    const ongoing = (await db.collection('experience').where('endMonth', '==', null).limit(1).get()).docs[0]
    expect(ongoing, 'La prueba necesita una experiencia en curso').toBeDefined()
    await openEditor('experience', ongoing!.id)
    const period = page.locator('[data-field-label="Periodo"]')
    const current = period.getByRole('switch', { name: 'Trabajo aquí actualmente' })
    await expect.poll(() => current.isChecked()).toBe(true)
    expect(await period.locator('.admin-date-input').first().getAttribute('aria-required')).toBe('true')
    expect(await period.locator('.admin-date-input').first().inputValue()).toMatch(/^\d{4}\/\d{2}$/)
    const finish = period.locator('[data-field-label="Fin"] .admin-date-input')
    expect(await finish.isDisabled()).toBe(true)
    expect(await finish.getAttribute('placeholder')).toBe('Sin fecha de fin')
    await period.locator('.admin-flowbite-toggle').click()
    expect(await period.locator('[data-field-label="Fin"]').getAttribute('data-requirement')).toBe('optional')
    expect(await finish.isDisabled()).toBe(false)
    await period.locator('.admin-flowbite-toggle').click()
    expect(await finish.isDisabled()).toBe(true)

    const project = (await db.collection('projects').limit(1).get()).docs[0]!
    await openEditor('projects', project.id)
    const optionalSections = page.locator('section[data-requirement="optional"]')
    for (const title of ['Enlaces', 'Detalles']) {
      await expect.poll(async () => optionalSections.filter({ hasText: title }).count()).toBe(1)
    }
    if (project.data()?.startMonth) {
      const projectPeriod = page.locator('[data-field-label="Periodo"]').first()
      expect(await projectPeriod.locator('.admin-date-input').count()).toBeGreaterThan(0)
      expect(await projectPeriod.locator('.admin-date-input').first().inputValue()).toMatch(/^\d{4}\/\d{2}$/)
    }

    const source = (await db.collection('articles').limit(1).get()).docs[0]!.data()
    const articleId = crypto.randomUUID()
    const articleSlug = `${auditId}-alt`.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const ordered = await db.collection('articles').get()
    const order = Math.max(...ordered.docs.map((row) => Number(row.data().order ?? -1))) + 1
    const article: Record<string, any> = {
      ...source,
      id: articleId,
      slug: articleSlug,
      schemaVersion: 2,
      order,
      status: 'draft',
      cover: { ...source.cover, alt: { es: 'Texto alternativo de auditoría', en: 'Audit alt text' } },
      translations: {
        ...source.translations,
        es: { ...source.translations.es, title: `${auditId} texto alternativo` },
      },
    }
    created.push({ collection: 'articles', id: articleId })
    await db.collection('articles').doc(articleId).create(article)
    await openEditor('articles', articleId)

    const altGroup = page.locator('fieldset[data-field-label="Texto alternativo"][data-languages="one"]')
    await expect.poll(async () => altGroup.getAttribute('data-requirement')).toBe('required')
    expect(await altGroup.getAttribute('data-requirement-detail')).toBe('al menos un idioma')
    const altInput = altGroup.getByRole('textbox')
    await page.locator('[data-language="en"]').click()
    expect(await altInput.inputValue()).toBe('Audit alt text')
    await altInput.fill('')
    await save()
    const oneLanguage = (await record('articles', articleId)).data()!
    expect(oneLanguage.cover.alt).toEqual({ es: 'Texto alternativo de auditoría' })
    expect(oneLanguage.cover.alt).not.toHaveProperty('en')

    await page.locator('[data-language="es"]').click()
    expect(await altInput.inputValue()).toBe('Texto alternativo de auditoría')
    await altInput.fill('')
    await page.locator('section[aria-label="Editor"] header').first().getByRole('button', { name: 'Guardar', exact: true }).click()
    await page.getByText('El texto alternativo necesita al menos un idioma.').first().waitFor({ timeout: 15_000 })
    expect((await record('articles', articleId)).data()?.cover.alt).toEqual({ es: 'Texto alternativo de auditoría' })
    results.push('contrato de campos: periodo en curso, secciones opcionales y alt de un solo idioma OK')
  }, 120_000)

  it('reads messages and toggles read state only in local storage, leaving Firestore untouched', async () => {
    const before = await db.collection('forms').limit(1).get()
    const original = before.docs[0]!
    await page.goto(`${baseUrl}/admin/?modulo=forms&id=${original.id}`)
    await page.getByRole('button', { name: 'Marcar como no leído' }).waitFor({ timeout: 30_000 })
    await page.getByRole('button', { name: 'Marcar como no leído' }).click()
    await page.getByRole('button', { name: 'Marcar como leído' }).click()
    const after = await record('forms', original.id)
    expect(after.data()).toEqual(original.data())
    expect(after.updateTime?.isEqual(original.updateTime!)).toBe(true)
    results.push('mensajes: lectura y estado local sin escrituras')
  }, 60_000)

  it('denies a non-admin account both the workbench and private Firestore collection reads', async () => {
    const uid = `cms-${auditId}-no-claim`
    let visitor: Page | undefined
    await getAuth(app).createUser({ uid, email: `${auditId}-visitor@example.com` })
    try {
      const token = await getAuth(app).createCustomToken(uid)
      visitor = await browser.newPage()
      await visitor.goto(`${baseUrl}/admin/?modulo=forms`)
      await visitor.getByRole('button', { name: 'Continuar con Google' }).waitFor()
      await visitor.evaluate(async (customToken) => {
        const browserImport = new Function('path', 'return import(path)') as (path: string) => Promise<any>
        const { getFirebaseAuth } = await browserImport('/src/lib/firebase/client.ts')
        const { signInWithCustomToken } = await browserImport('/node_modules/.vite/deps/firebase_auth.js')
        await signInWithCustomToken(await getFirebaseAuth(), customToken)
      }, token)
      await visitor.getByRole('alert').filter({ hasText: 'Esta cuenta no tiene acceso' }).waitFor({ timeout: 20_000 })
      expect(await visitor.locator('[data-editor-title]').count()).toBe(0)
      const codes = await visitor.evaluate(async () => {
        const browserImport = new Function('path', 'return import(path)') as (path: string) => Promise<any>
        const { getFirestoreDatabase } = await browserImport('/src/lib/firebase/client.ts')
        const repositoryModule = await (await fetch('/src/lib/admin/repository.ts')).text()
        const sdkPath = repositoryModule.match(/\/node_modules\/\.vite\/deps\/firebase_firestore_lite\.js\?v=[\da-f]+/)?.[0]
        if (!sdkPath) throw new Error('No se pudo resolver el SDK de Firestore del servidor local.')
        const { collection, getDocs } = await browserImport(sdkPath)
        const db = await getFirestoreDatabase()
        return Promise.all(['forms', 'reviews', 'articles'].map(async (name) => {
          try { await getDocs(collection(db, name)); return 'allowed' } catch (error) {
            return (error as { code?: string }).code ?? 'unknown'
          }
        }))
      })
      expect(codes).toEqual(['permission-denied', 'permission-denied', 'permission-denied'])
      results.push('cuenta sin claim: panel y colecciones privadas denegados')
    } finally {
      await visitor?.close()
      await getAuth(app).deleteUser(uid)
    }
  }, 60_000)

  it('navigates lists, filters, order dialog and all thirteen article block controls without writing', async () => {
    await page.goto(`${baseUrl}/admin/?modulo=projects`)
    await page.getByRole('heading', { name: 'Proyectos' }).first().waitFor()
    const count = await db.collection('projects').count().get()
    await page.getByRole('searchbox', { name: 'Buscar registros' }).fill(`${auditId}-sin-resultados`)
    await page.getByText('Ningún registro coincide').waitFor()
    await page.getByRole('button', { name: 'Limpiar filtros' }).first().click()
    await page.getByRole('combobox', { name: 'Visibilidad' }).selectOption('private')
    await page.getByRole('button', { name: 'Limpiar filtros' }).first().click()
    await page.getByRole('button', { name: 'Cambiar orden' }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Orden de publicación' })
    await dialog.getByRole('list', { name: 'Proyectos en orden de publicación' }).waitFor()
    expect(await dialog.getByRole('listitem').count()).toBe(count.data().count)
    await dialog.getByRole('button', { name: 'Cancelar' }).click()
    await page.getByRole('button', { name: 'Nuevo' }).click()
    await page.locator('[data-editor-title]').waitFor()
    expect(new URL(page.url()).searchParams.get('nuevo')).toBe('1')
    await page.getByRole('button', { name: 'Cancelar', exact: true }).last().click()
    expect((await db.collection('projects').count().get()).data().count).toBe(count.data().count)

    await openEditor('articles')
    for (const type of blockTypes) {
      await page.getByRole('button', { name: 'Añadir bloque', exact: true }).first().click()
      await page.locator('[data-block-picker]').getByRole('button', {
        name: new RegExp(blockMeta[type].label),
      }).click()
    }
    expect(await page.locator('[data-block-index]').count()).toBe(13)
    results.push('listas/filtros/orden y 13 controles de bloques: comprobados sin escritura')
  }, 90_000)

  it('switches bilingual editors without writing', async () => {
    const snapshot = await db.collection('projects').limit(1).get()
    expect(snapshot.empty).toBe(false)
    const project = snapshot.docs[0]!
    const title = project.data().title as { es?: string; en?: string }
    await page.goto(`${baseUrl}/admin/?modulo=projects&id=${project.id}`, { waitUntil: 'domcontentloaded' })
    await page.locator('[data-editor-title]').waitFor({ timeout: 30_000 })
    const language = page.getByRole('group', { name: 'Idioma del contenido' })
    const titleInput = page.locator('fieldset[data-field-label="Título"] input').first()
    expect(await titleInput.inputValue()).toBe(title.es ?? '')
    await language.getByRole('button', { name: /English/ }).click()
    expect(await titleInput.inputValue()).toBe(title.en ?? '')
    expect(await language.getByRole('button', { name: /English/ }).getAttribute('aria-pressed')).toBe('true')
    await language.getByRole('button', { name: /Español/ }).click()
    expect(await titleInput.inputValue()).toBe(title.es ?? '')
    results.push('selector ES/EN: campos bilingües conmutados sin escritura')
  }, 60_000)

  it('has no serious accessibility violations in the login shell and core workbench views', async () => {
    const previousTheme = await page.evaluate(() => localStorage.getItem('sl-theme'))
    const audit = async (label: string) => {
      const report = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .exclude('astro-dev-toolbar')
        .analyze()
      const blockers = report.violations.filter((violation) => violation.impact === 'critical' || violation.impact === 'serious')
      expect(blockers, `${label}: ${blockers.map((item) => item.id).join(', ')}`).toEqual([])
    }
    const setTheme = async (theme: 'light' | 'dark') => {
      await page.evaluate((value) => localStorage.setItem('sl-theme', value), theme)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.getByRole('heading', { name: 'Estado del contenido' }).waitFor({ timeout: 30_000 })
    }
    const nav = async (label: string) => {
      await page.getByRole('navigation', { name: 'Módulos del panel' })
        .getByRole('link', { name: new RegExp(`^${label}`) })
        .click()
      await page.waitForTimeout(500)
    }

    try {
      await page.goto(`${baseUrl}/admin/`, { waitUntil: 'domcontentloaded' })
      await page.getByRole('heading', { name: 'Estado del contenido' }).waitFor({ timeout: 30_000 })
      await audit('overview dark')
      await setTheme('light')
      await audit('overview light')

      await nav('Artículos')
      await audit('articles list light')
      if (await page.locator('section[aria-label="Lista de registros"] a.admin-row').count()) {
        await page.locator('section[aria-label="Lista de registros"] a.admin-row').first().click()
        await page.locator('[data-editor-title]').waitFor({ timeout: 30_000 })
        await audit('article editor light')
      }

      await nav('Reseñas')
      if (await page.locator('section[aria-label="Cola de reseñas"] a.admin-row').count()) {
        await page.locator('section[aria-label="Cola de reseñas"] a.admin-row').first().click()
        await page.waitForTimeout(400)
        await audit('review queue light')
      }

      await nav('Mensajes')
      if (await page.locator('section[aria-label="Mensajes recibidos"] a.admin-row').count()) {
        await page.locator('section[aria-label="Mensajes recibidos"] a.admin-row').first().click()
        await page.waitForTimeout(400)
        await audit('messages light')
      }

      await nav('Ajustes')
      await page.locator('[data-editor-title]').waitFor({ timeout: 30_000 })
      await audit('settings light')

      await page.keyboard.press('Control+k')
      await page.getByRole('dialog', { name: 'Buscar en el panel' }).waitFor()
      await audit('command palette light')
      await page.keyboard.press('Escape')

      await setTheme('dark')
      await audit('overview dark again')
      results.push('axe: login, listas, editores, reseñas, mensajes, ajustes y paleta sin violaciones graves')
    } finally {
      await page.evaluate((value) => {
        if (value === null) localStorage.removeItem('sl-theme')
        else localStorage.setItem('sl-theme', value)
      }, previousTheme)
    }
  }, 120_000)
})
