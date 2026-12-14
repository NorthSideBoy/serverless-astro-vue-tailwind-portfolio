declare module 'flowbite-datepicker/Datepicker' {
  export default class Datepicker {
    static locales: Record<string, Record<string, unknown>>
    config: Record<string, unknown>
    picker: {
      active: boolean
      element: HTMLElement
      place: () => void
    }
    pickerElement: HTMLElement
    dates: number[]
    active: boolean
    constructor(element: HTMLInputElement | HTMLElement, options?: Record<string, unknown>)
    setDate(...args: unknown[]): void
    getDate(format?: string): Date | undefined
    setOptions(options: Record<string, unknown>): void
    refresh(target?: 'picker' | 'input', forceRender?: boolean): void
    show(): void
    hide(): void
    destroy(): void
  }
}
