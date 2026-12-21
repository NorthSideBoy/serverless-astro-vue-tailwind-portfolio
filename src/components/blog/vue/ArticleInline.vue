<script lang="ts">
import { defineComponent, Fragment, h, type PropType, type VNodeChild } from 'vue'
import type { InlineNode, InlineTextNode } from '@/data/schemas/article'
import { content, type Locale } from '@/data/content'
import { isExternalHref } from '@/lib/linkTarget'
import { renderMarkedText } from '@/components/ui/vue/inlineMarkup'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

function textNode(node: InlineTextNode): VNodeChild {
  return renderMarkedText(node.text, node.marks)
}

export default defineComponent({
  // Fragment root renderer: see the documented exception in R-VUE-01.
  inheritAttrs: false,
  props: {
    nodes: { type: Array as PropType<InlineNode[]>, required: true },
    locale: { type: String as PropType<Locale>, required: true },
    footnotes: {
      type: Object as PropType<Record<string, number>>,
      required: true,
    },
  },
  setup(props) {
    const parts = (nodes: (InlineNode | InlineTextNode)[]): VNodeChild[] =>
      nodes.map((node) => {
        if (node.type === 'text') return textNode(node)
        if (node.type === 'break') return h('br')
        if (node.type === 'link') {
          const external = isExternalHref(node.href)
          return h(
            'a',
            {
              href: node.href,
              target: external ? '_blank' : undefined,
              rel: external ? 'noopener noreferrer' : undefined,
              class:
                'font-medium text-soft underline decoration-soft/50 decoration-1 underline-offset-4 transition hover:decoration-soft',
            },
            [
              ...parts(node.children),
              ...(external
                ? [
                    h(UiIcon, {
                      name: 'arrow-up-right',
                      size: 11,
                      class: 'mb-0.5 ml-0.5 inline-block',
                    }),
                    h(
                      'span',
                      { class: 'sr-only' },
                      `(${content[props.locale].ui.opensInNewTab})`,
                    ),
                  ]
                : []),
            ],
          )
        }
        const number = props.footnotes[node.id] ?? 0
        return h('sup', { class: 'ml-0.5' }, [
          h(
            'a',
            {
              id: `fnref-${node.id}`,
              href: `#fn-${node.id}`,
              'aria-label': `${content[props.locale].articlePage.footnoteRef} ${number}`,
              class:
                'font-mono text-[0.72em] font-medium text-soft underline decoration-soft/50 underline-offset-2 transition hover:decoration-soft',
            },
            String(number),
          ),
        ])
      })
    return () => h(Fragment, parts(props.nodes))
  },
})
</script>
