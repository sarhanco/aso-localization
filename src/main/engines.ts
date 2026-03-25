import Anthropic from '@anthropic-ai/sdk'
import OpenAI from 'openai'

// ══════════════════════════════════════════
// Translation Engine Interface
// ══════════════════════════════════════════

export interface TranslationEngine {
  /** AI prompt-based translation — returns raw text (should be JSON) */
  translatePrompt(systemPrompt: string, userPrompt: string, maxTokens: number): Promise<string>
  /** Direct text translation (for Google/DeepL) */
  translateDirect(text: string, targetLang: string, sourceLang?: string): Promise<string>
  /** Whether this engine supports prompt-based translation */
  supportsPrompt: boolean
}

// ══════════════════════════════════════════
// Claude Engine
// ══════════════════════════════════════════

class ClaudeEngine implements TranslationEngine {
  private client: Anthropic
  private model: string
  supportsPrompt = true

  constructor(apiKey: string, model: string) {
    this.client = new Anthropic({ apiKey })
    this.model = model
  }

  async translatePrompt(systemPrompt: string, userPrompt: string, maxTokens: number): Promise<string> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: maxTokens,
      temperature: 0.3,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    })
    const textBlock = response.content.find((b) => b.type === 'text')
    return textBlock?.text?.trim() || ''
  }

  async translateDirect(text: string, targetLang: string): Promise<string> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 1024,
      temperature: 0.1,
      messages: [{ role: 'user', content: `Translate the following text to ${targetLang}. Return ONLY the translated text, nothing else.\n\n${text}` }],
    })
    const textBlock = response.content.find((b) => b.type === 'text')
    return textBlock?.text?.trim() || ''
  }
}

// ══════════════════════════════════════════
// OpenAI Engine
// ══════════════════════════════════════════

class OpenAIEngine implements TranslationEngine {
  private client: OpenAI
  private model: string
  supportsPrompt = true

  constructor(apiKey: string, model: string) {
    this.client = new OpenAI({ apiKey })
    this.model = model
  }

  async translatePrompt(systemPrompt: string, userPrompt: string, maxTokens: number): Promise<string> {
    const response = await this.client.chat.completions.create({
      model: this.model,
      max_tokens: maxTokens,
      temperature: 0.3,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    })
    return response.choices[0]?.message?.content?.trim() || ''
  }

  async translateDirect(text: string, targetLang: string): Promise<string> {
    const response = await this.client.chat.completions.create({
      model: this.model,
      max_tokens: 1024,
      temperature: 0.1,
      messages: [
        { role: 'user', content: `Translate the following text to ${targetLang}. Return ONLY the translated text, nothing else.\n\n${text}` },
      ],
    })
    return response.choices[0]?.message?.content?.trim() || ''
  }
}

// ══════════════════════════════════════════
// Google Translate Engine
// ══════════════════════════════════════════

class GoogleTranslateEngine implements TranslationEngine {
  private apiKey: string
  supportsPrompt = false

  constructor(apiKey: string) {
    this.apiKey = apiKey
  }

  async translatePrompt(_systemPrompt: string, _userPrompt: string, _maxTokens: number): Promise<string> {
    throw new Error('Google Translate does not support prompt-based translation')
  }

  async translateDirect(text: string, targetLang: string, sourceLang: string = 'en'): Promise<string> {
    const url = `https://translation.googleapis.com/language/translation/v2?key=${this.apiKey}`
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        q: text,
        target: targetLang,
        source: sourceLang,
        format: 'text',
      }),
    })

    if (!response.ok) {
      const err = await response.text()
      throw new Error(`Google Translate API error: ${response.status} ${err}`)
    }

    const data = await response.json() as any
    return data.data?.translations?.[0]?.translatedText || ''
  }
}

// ══════════════════════════════════════════
// DeepL Engine
// ══════════════════════════════════════════

// DeepL uses different language codes than ISO 639-1
const DEEPL_LANG_MAP: Record<string, string> = {
  'en': 'EN', 'de': 'DE', 'fr': 'FR', 'es': 'ES', 'it': 'IT', 'nl': 'NL',
  'pl': 'PL', 'pt': 'PT-BR', 'ru': 'RU', 'ja': 'JA', 'zh': 'ZH-HANS',
  'ko': 'KO', 'tr': 'TR', 'ar': 'AR', 'cs': 'CS', 'da': 'DA', 'el': 'EL',
  'fi': 'FI', 'hu': 'HU', 'id': 'ID', 'lt': 'LT', 'lv': 'LV', 'nb': 'NB',
  'ro': 'RO', 'sk': 'SK', 'sl': 'SL', 'sv': 'SV', 'uk': 'UK', 'bg': 'BG',
  'et': 'ET', 'zh-TW': 'ZH-HANT',
}

class DeepLEngine implements TranslationEngine {
  private apiKey: string
  private baseUrl: string
  supportsPrompt = false

  constructor(apiKey: string) {
    this.apiKey = apiKey
    // Free API keys end with ':fx'
    this.baseUrl = apiKey.endsWith(':fx')
      ? 'https://api-free.deepl.com/v2'
      : 'https://api.deepl.com/v2'
  }

  async translatePrompt(_systemPrompt: string, _userPrompt: string, _maxTokens: number): Promise<string> {
    throw new Error('DeepL does not support prompt-based translation')
  }

  async translateDirect(text: string, targetLang: string): Promise<string> {
    const dlLang = DEEPL_LANG_MAP[targetLang] || targetLang.toUpperCase()

    const response = await fetch(`${this.baseUrl}/translate`, {
      method: 'POST',
      headers: {
        'Authorization': `DeepL-Auth-Key ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: [text],
        target_lang: dlLang,
        source_lang: 'EN',
      }),
    })

    if (!response.ok) {
      const err = await response.text()
      throw new Error(`DeepL API error: ${response.status} ${err}`)
    }

    const data = await response.json() as any
    return data.translations?.[0]?.text || ''
  }
}

// ══════════════════════════════════════════
// Google Translate Free Engine (no API key)
// ══════════════════════════════════════════

class GoogleTranslateFreeEngine implements TranslationEngine {
  supportsPrompt = false

  async translatePrompt(_systemPrompt: string, _userPrompt: string, _maxTokens: number): Promise<string> {
    throw new Error('Google Translate Free does not support prompt-based translation')
  }

  async translateDirect(text: string, targetLang: string, sourceLang: string = 'en'): Promise<string> {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    })

    if (!response.ok) {
      throw new Error(`Google Translate Free error: ${response.status}`)
    }

    const data = await response.json() as any
    // Response format: [[["translated text","original text",null,null,10]],null,"en",...]
    if (Array.isArray(data) && Array.isArray(data[0])) {
      return data[0].map((seg: any) => seg[0]).join('')
    }
    return ''
  }
}

// ══════════════════════════════════════════
// Factory
// ══════════════════════════════════════════

export function createEngine(engine: string, model: string, apiKey: string): TranslationEngine {
  switch (engine) {
    case 'claude':
      return new ClaudeEngine(apiKey, model || 'claude-sonnet-4-6')
    case 'openai':
      return new OpenAIEngine(apiKey, model || 'gpt-4o')
    case 'google_translate':
      return new GoogleTranslateEngine(apiKey)
    case 'google_free':
      return new GoogleTranslateFreeEngine()
    case 'deepl':
      return new DeepLEngine(apiKey)
    default:
      return new ClaudeEngine(apiKey, model || 'claude-sonnet-4-6')
  }
}

// ══════════════════════════════════════════
// Batch Translation Helper
// ══════════════════════════════════════════

/**
 * For AI engines (Claude/OpenAI): sends full prompt, expects JSON back
 * For direct engines (Google/DeepL): translates each field individually, constructs JSON
 */
export async function translateFields(
  engine: TranslationEngine,
  fields: { key: string; value: string; max_length: number }[],
  targetLang: { code: string; name: string },
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number,
): Promise<Record<string, string> | null> {
  if (engine.supportsPrompt) {
    const text = await engine.translatePrompt(systemPrompt, userPrompt, maxTokens)
    const parsed = extractJson(text)
    if (!parsed) console.error('[translateFields] Failed to parse AI response:', text.substring(0, 200))
    return parsed
  }

  // Direct translation: field by field
  const result: Record<string, string> = {}
  for (const f of fields) {
    if (!f.value) continue
    try {
      const translated = await engine.translateDirect(f.value, targetLang.code)
      if (translated) {
        result[f.key] = translated
      }
    } catch (err) {
      console.error(`[translateFields] Direct translation failed for "${f.key}" → ${targetLang.code}:`, err)
    }
  }
  return Object.keys(result).length > 0 ? result : null
}

/**
 * For keywords: AI engines get prompt, direct engines translate individually
 */
export async function translateKeywordsBatch(
  engine: TranslationEngine,
  keywords: { keyword: string }[],
  targetLang: { code: string; name: string },
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number,
): Promise<Record<string, string> | null> {
  if (engine.supportsPrompt) {
    const text = await engine.translatePrompt(systemPrompt, userPrompt, maxTokens)
    return extractJson(text)
  }

  const result: Record<string, string> = {}
  for (const k of keywords) {
    const translated = await engine.translateDirect(k.keyword, targetLang.code)
    if (translated) {
      result[k.keyword] = translated
    }
  }
  return Object.keys(result).length > 0 ? result : null
}

// ── JSON extraction helper (moved from index.ts) ──
export function extractJson(text: string): Record<string, string> | null {
  const start = text.indexOf('{')
  if (start === -1) return null
  let depth = 0
  for (let j = start; j < text.length; j++) {
    if (text[j] === '{') depth++
    else if (text[j] === '}') depth--
    if (depth === 0) {
      try { return JSON.parse(text.slice(start, j + 1)) } catch (_) {}
      break
    }
  }
  return null
}
