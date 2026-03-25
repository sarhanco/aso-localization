import type { Field, Translation } from './types'

export interface QualityIssue {
  type: 'char_limit' | 'hyphen' | 'brand_name' | 'missing'
  severity: 'error' | 'warning'
  fieldId: number
  fieldKey: string
  langCode: string
  message: string
  translated_text?: string
}

export function checkCharLimits(
  fields: Field[],
  translations: Record<number, Record<string, string>>
): QualityIssue[] {
  const issues: QualityIssue[] = []
  for (const f of fields) {
    if (f.max_length <= 0) continue
    const trans = translations[f.id]
    if (!trans) continue
    for (const [lang, text] of Object.entries(trans)) {
      if (text.length > f.max_length) {
        issues.push({
          type: 'char_limit',
          severity: 'error',
          fieldId: f.id,
          fieldKey: f.key,
          langCode: lang,
          message: `${text.length}/${f.max_length} characters`,
          translated_text: text,
        })
      }
    }
  }
  return issues
}

export function checkHyphens(
  fields: Field[],
  translations: Record<number, Record<string, string>>
): QualityIssue[] {
  const issues: QualityIssue[] = []
  const hyphenRegex = /[-\u2013\u2014]/
  for (const f of fields) {
    const trans = translations[f.id]
    if (!trans) continue
    for (const [lang, text] of Object.entries(trans)) {
      if (hyphenRegex.test(text)) {
        issues.push({
          type: 'hyphen',
          severity: 'warning',
          fieldId: f.id,
          fieldKey: f.key,
          langCode: lang,
          message: 'Contains hyphen/dash',
          translated_text: text,
        })
      }
    }
  }
  return issues
}

export function checkBrandNames(
  fields: Field[],
  translations: Record<number, Record<string, string>>,
  brandNames: string[]
): QualityIssue[] {
  if (brandNames.length === 0) return []
  const issues: QualityIssue[] = []
  for (const f of fields) {
    const trans = translations[f.id]
    if (!trans) continue
    // Check which brand names appear in the original
    const presentBrands = brandNames.filter(b => f.value.includes(b))
    if (presentBrands.length === 0) continue
    for (const [lang, text] of Object.entries(trans)) {
      for (const brand of presentBrands) {
        if (!text.includes(brand)) {
          issues.push({
            type: 'brand_name',
            severity: 'error',
            fieldId: f.id,
            fieldKey: f.key,
            langCode: lang,
            message: `Brand "${brand}" missing or modified`,
            translated_text: text,
          })
        }
      }
    }
  }
  return issues
}

export function checkMissing(
  fields: Field[],
  selectedLangs: string[],
  translations: Record<number, Record<string, string>>
): QualityIssue[] {
  const issues: QualityIssue[] = []
  for (const f of fields) {
    if (!f.value) continue // skip empty fields
    for (const lang of selectedLangs) {
      if (!translations[f.id]?.[lang]) {
        issues.push({
          type: 'missing',
          severity: 'error',
          fieldId: f.id,
          fieldKey: f.key,
          langCode: lang,
          message: 'Translation missing',
        })
      }
    }
  }
  return issues
}
