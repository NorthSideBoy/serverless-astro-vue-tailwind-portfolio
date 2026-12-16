import { inject, provide, type InjectionKey } from 'vue'

export type PreviewContext = {
  /** True only inside the isolated CMS preview document. */
  active: boolean
}

const previewKey: InjectionKey<PreviewContext> = Symbol('previewContext')

const publicContext: PreviewContext = { active: false }

export function providePreviewContext(context: Partial<PreviewContext> = {}) {
  provide(previewKey, { active: context.active ?? true })
}

export function usePreviewContext(): PreviewContext {
  return inject(previewKey, publicContext)
}
