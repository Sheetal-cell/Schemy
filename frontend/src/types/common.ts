export type { SupportedLanguage } from '@/utils/constants'

export type DataSourceMode = 'live' | 'mock' | 'unavailable'

export interface RouteMeta {
  titleKey: string
  path: string
}
