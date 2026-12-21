<script lang="ts">
import { defineComponent, Fragment, h, type PropType, type VNodeChild } from 'vue'
import { content, type Locale } from '@/data/content'
import type { SectionInlineNode } from '@/data/schemas/sectionProse'
import { isExternalHref } from '@/lib/linkTarget'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import { renderMarkedText } from './inlineMarkup'

type TextNode = Extract<SectionInlineNode, { type: 'text' }>

function textNode(node: TextNode): VNodeChild {
  return renderMarkedText(node.text, node.marks)
}

function parts(nodes: readonly SectionInlineNode[], locale: Locale): VNodeChild[] {
  return nodes.map((node) => {
    if (node.type === 'text') return textNode(node)
    if (node.type === 'break') return h('br')
    const external = isExternalHref(node.href)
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
  // This render-only fragment is the documented exception to R-VUE-01.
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
