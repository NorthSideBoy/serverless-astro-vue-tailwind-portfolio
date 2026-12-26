import { describe, expect, it } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import RatingInput from '../src/components/reviews/vue/RatingInput.vue'

async function renderRating(modelValue: number | null): Promise<string> {
  return renderToString(createSSRApp(RatingInput, {
    modelValue,
    label: 'Valoración',
    hint: 'Elige de 1 a 5 estrellas.',
    optionLabel: '{n} de 5 estrellas',
  }))
}

describe('RatingInput', () => {
  it('fills the selected star and every star before it', async () => {
    const html = await renderRating(4)
    expect(html.match(/fill-current text-soft/g)).toHaveLength(4)
    expect(html.match(/>star<\/svg>|data-icon="star"/g)).toHaveLength(5)
    expect(html.match(/<input[^>]*checked/g)).toHaveLength(1)
    expect(html).toContain('value="4"')
    expect(html).toContain('aria-label="4 de 5 estrellas"')
  })

  it('leaves every star empty when no rating is selected', async () => {
    const html = await renderRating(null)
    expect(html).not.toContain('fill-current')
    expect(html.match(/text-muted/g)?.length).toBeGreaterThanOrEqual(5)
  })
})
