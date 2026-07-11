/** Monday-adjacent palette for groups and boards. */
export const GROUP_COLORS = [
  '#579bfc', '#00c875', '#fdab3d', '#e2445c', '#a25ddc',
  '#66ccff', '#ff642e', '#c9a84c', '#037f4c', '#7f5347',
  '#ffcb00', '#784bd1', '#ff158a', '#9cd326', '#225091',
] as const

export const LABEL_COLORS = [
  '#797e93', '#fdab3d', '#a25ddc', '#e2445c', '#00c875',
  '#579bfc', '#66ccff', '#ff642e', '#ffcb00', '#784bd1',
  '#ff158a', '#9cd326', '#037f4c', '#c4c4c4', '#333333',
] as const

export const APP_NAME = 'Unique Tasks'

export function formatFileSize(bytes: number | null): string {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) return parts[0][0] + parts[1][0]
  return name.slice(0, 2)
}
