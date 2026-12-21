import { h, type VNodeChild } from 'vue'

export const markSpecs: Record<string, readonly [string, string]> = {
  strong: ['strong', 'font-semibold text-ink'],
  em: ['em', 'italic text-ink'],
  underline: ['u', 'underline decoration-1 underline-offset-4'],
  strike: ['s', 'line-through'],
  code: [
    'code',
    'rounded-[3px] border border-line bg-sunken px-1.5 py-0.5 font-mono text-[0.86em] text-cyan',
  ],
}

export function renderMarkedText(
  text: string,
  marks: readonly string[] | undefined,
): VNodeChild {
  return (marks ?? []).reduce<VNodeChild>((child, mark) => {
    const spec = markSpecs[mark]
    return spec ? h(spec[0], { class: spec[1] }, child ?? undefined) : child
  }, text)
}
