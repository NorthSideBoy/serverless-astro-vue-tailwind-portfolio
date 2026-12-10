import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { collectionSchemas, type CollectionName } from '../src/data/schemas/registry'
import { validateContentGraph, type ContentGraph } from '../src/data/schemas/graph'

const planPath = process.env.MIGRATION_PLAN

type PlanItem = {
  collection: string
  oldId: string
  id: string
  data: unknown
}

describe.skipIf(!planPath)('schema v2 migration plan', () => {
  it('validates every transformed document and the resulting content graph', () => {
    const plan = JSON.parse(readFileSync(planPath!, 'utf8')) as PlanItem[]
    const graph = Object.fromEntries(
      (Object.keys(collectionSchemas) as CollectionName[]).map((name) => [name, []]),
    ) as unknown as Record<CollectionName, unknown[]>

    for (const item of plan) {
      if (!(item.collection in collectionSchemas)) continue
      const name = item.collection as CollectionName
      const schema = collectionSchemas[name].element
      const parsed = schema.safeParse(item.data)
      expect(
        parsed.success,
        `${name}/${item.oldId}: ${parsed.success ? '' : parsed.error.message}`,
      ).toBe(true)
      graph[name].push(item.data)
    }

    expect(validateContentGraph(graph as ContentGraph)).toEqual([])
  })
})
