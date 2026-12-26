/**
 * Canonical icon vocabulary. Names match the Lucide kebab-case names so
 * `lucide.dev/icons/<name>` is the reference for every UI glyph.
 *
 * Adding an icon:
 *   1. add the name here;
 *   2. import the component and add it to
 *      `components/ui/astro/icon-map.ts` and
 *      `components/ui/vue/icon-map.ts`;
 *   3. run `npm run check`.
 *
 * `phone` and `globe` are not part of the current icon set. Add them back here
 * if a real use appears.
 */
export const uiIconNames = [
  'arrow-down',
  'arrow-left',
  'arrow-right',
  'arrow-up',
  'arrow-up-right',
  'calendar-days',
  'chart-column',
  'check',
  'check-check',
  'chevron-down',
  'chevron-left',
  'chevron-right',
  'chevron-up',
  'circle-check',
  'circle-dot',
  'circle-exclamation-point',
  'clock',
  'cloud',
  'code',
  'copy',
  'database',
  'download',
  'ellipsis',
  'external-link',
  'eye',
  'file',
  'file-text',
  'folder',
  'gallery-horizontal',
  'grip-vertical',
  'hard-drive',
  'heading-2',
  'image',
  'inbox',
  'languages',
  'layers',
  'layout-dashboard',
  'link',
  'list',
  'log-out',
  'mail',
  'menu',
  'message-square',
  'moon',
  'pencil',
  'plus',
  'plug',
  'quote',
  'redo-2',
  'refresh-cw',
  'rotate-ccw',
  'rotate-ccw-clock',
  'save',
  'search',
  'separator-horizontal',
  'shield-check',
  'star',
  'sun',
  'table',
  'terminal',
  'trash',
  'triangle-exclamation-point',
  'type',
  'undo-2',
  'upload',
  'user',
  'video',
  'webhook',
  'x',
] as const

export type UiIconName = (typeof uiIconNames)[number]

/** Brand marks are imported directly from Simple Icons, not Lucide. */
export const brandIconNames = ['github', 'google', 'whatsapp'] as const

export type BrandIconName = (typeof brandIconNames)[number]

export type IconName = UiIconName | BrandIconName
