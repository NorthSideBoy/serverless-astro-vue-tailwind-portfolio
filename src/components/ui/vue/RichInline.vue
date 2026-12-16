<script lang="ts">
import { defineComponent, Fragment, h, type PropType, type VNodeChild } from 'vue'
import { content, type Locale } from '@/data/content'
import type { SectionInlineNode } from '@/data/schemas/sectionProse'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

type TextNode = Extract<SectionInlineNode, { type: 'text' }>

const markSpec: Record<string, [string, string]> = {
  strong: ['strong', 'font-semibold text-ink'],
  em: ['em', 'italic text-ink'],
  underline: ['u', 'underline decoration-1 underline-offset-4'],
  strike: ['s', 'line-through'],
  code: ['code', 'rounded-[3px] border border-line bg-sunken px-1.5 py-0.5 font-mono text-[0.86em] text-cyan'],
}

function textNode(node: TextNode): VNodeChild {
  return (node.marks ?? []).reduce<VNodeChild>((child, mark) => {
    const spec = markSpec[mark]
    return spec ? h(spec[0], { class: spec[1] }, child) : child
  }, node.text)
}

function parts(nodes: readonly SectionInlineNode[], locale: Locale): VNodeChild[] {
  return nodes.map((node) => {
    if (node.type === 'text') return textNode(node)
    if (node.type === 'break') return h('br')
    const external = node.href.startsWith('https://')
    return h(
      'a',
      {
        href: node.href,
        target: external ? '_blank' : undefined,
        rel: external ? 'noopener noreferrer' : undefined,
        class: 'font-medium text-soft underline decoration-soft/50 decoration-1 underline-offset-4 transition hover:decoration-soft',
      },
      [
        ...parts(node.children, locale),
        ...(external
          ? [
              h(UiIcon, { name: 'arrow-up-right', size: 11, class: 'mb-0.5 ml-0.5 inline-block' }),
              h('span', { class: 'sr-only' }, `(${content[locale].ui.opensInNewTab})`),
            ]
          : []),
      ],
    )
  })
}

export default defineComponent({
  // Root is a fragment of inline nodes, so attributes such as Astro's
  // data-astro-cid-* on the island tag cannot be inherited onto one element.
  inheritAttrs: false,
  props: {
    nodes: { type: Array as PropType<SectionInlineNode[]>, required: true },
    locale: { type: String as PropType<Locale>, required: true },
  },
  setup(props) {
    return () => h(Fragment, parts(props.nodes, props.locale))
  },
})
</script>
