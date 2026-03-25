export interface App {
  id: number
  name: string
  bundle_id: string
  icon_emoji: string
  brand_names: string
  created_at: string
  platforms: string[]
  field_count: number
  translated_count: number
}

export interface Field {
  id: number
  app_id: number
  platform: 'apple' | 'google'
  field_type: string
  key: string
  value: string
  max_length: number
  sort_order: number
}

export interface Translation {
  id: number
  field_id: number
  lang_code: string
  translated_text: string
}

export interface Keyword {
  id: number
  app_id: number
  keyword: string
  sort_order: number
}

export interface KeywordTranslation {
  id: number
  keyword_id: number
  lang_code: string
  translated_keyword: string
}

export interface ScreenshotSlot {
  id: number
  app_id: number
  platform: 'apple' | 'google'
  screenshot_name: string
  slot_key: string
  english_text: string
  max_length: number
  sort_order: number
}

export interface ScreenshotTranslation {
  id: number
  slot_id: number
  lang_code: string
  translated_text: string
}

export type ViewType = 'dashboard' | 'content' | 'results'
