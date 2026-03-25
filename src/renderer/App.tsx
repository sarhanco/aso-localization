import React, { useState, useEffect } from 'react'
import { Icon } from '@iconify/react'
import { ALL_LANGUAGES, REGIONS } from './lib/languages'
import { FIELD_TYPE_LABELS } from './lib/platformTemplates'
import { checkCharLimits, checkHyphens, checkBrandNames, checkMissing, type QualityIssue } from './lib/qualityChecks'
import { t, setLanguage, getCurrentLanguage, UI_LANGUAGES } from './lib/i18n'
import type { ViewType } from './lib/types'
import logoImg from './assets/logo.jpg'

declare global {
  interface Window { api: any }
}

const Flag = ({ cc, size = 16 }: { cc: string; size?: number }) => (
  <img src={`https://flagcdn.com/${cc}.svg`}
    width={size} height={Math.round(size * 0.75)}
    alt={cc} style={{ borderRadius: 2, objectFit: 'cover', display: 'inline-block', verticalAlign: 'middle' }} />
)

const I = ({ icon, size = 16, color }: { icon: string; size?: number; color?: string }) => (
  <Icon icon={icon} width={size} height={size} style={color ? { color } : undefined} />
)

const ENGINE_OPTIONS = [
  { id: 'claude', iconName: 'simple-icons:anthropic', models: ['claude-sonnet-4-6', 'claude-haiku-4-5'], needsKey: true },
  { id: 'openai', iconName: 'simple-icons:openai', models: ['gpt-4o', 'gpt-4o-mini'], needsKey: true },
  { id: 'google_free', iconName: 'mdi:translate', models: [], needsKey: false },
  { id: 'google_translate', iconName: 'mdi:google-translate', models: [], needsKey: true },
  { id: 'deepl', iconName: 'simple-icons:deepl', models: [], needsKey: true },
]

export default function App() {
  // ── Global state ──
  const [apps, setApps] = useState<any[]>([])
  const [activeAppId, setActiveAppId] = useState<number | null>(null)
  const [activeApp, setActiveApp] = useState<any>(null)
  const [view, setView] = useState<ViewType>('dashboard')

  // ── App creation modal ──
  const [showCreateApp, setShowCreateApp] = useState(false)
  const [newAppName, setNewAppName] = useState('')
  const [newAppApple, setNewAppApple] = useState(true)
  const [newAppGoogle, setNewAppGoogle] = useState(true)
  const [newAppBrands, setNewAppBrands] = useState('')

  // ── Fields ──
  const [fields, setFields] = useState<any[]>([])
  const [platformTab, setPlatformTab] = useState<'apple' | 'google'>('apple')

  // ── Section collapse ──
  const [sectionsOpen, setSectionsOpen] = useState({ fields: true, keywords: true })
  const toggleSection = (key: 'fields' | 'keywords') =>
    setSectionsOpen(prev => ({ ...prev, [key]: !prev[key] }))

  // ── Translate ──
  const [selectedLangs, setSelectedLangs] = useState<Set<string>>(() => {
    const saved = localStorage.getItem('tpp_langs')
    try { return saved ? new Set(JSON.parse(saved)) : new Set<string>() } catch { return new Set<string>() }
  })
  const [translations, setTranslations] = useState<Record<number, Record<string, string>>>({})
  const [translating, setTranslating] = useState(false)
  const [progress, setProgress] = useState({ current: 0, total: 0, lang: '' })
  const [activeLangTab, setActiveLangTab] = useState<string | null>(null)
  const [retranslatingId, setRetranslatingId] = useState<string | null>(null)

  // ── Keywords (per platform) ──
  const [keywordsByPlatform, setKeywordsByPlatform] = useState<Record<string, any[]>>({})
  const [newKwByPlatform, setNewKwByPlatform] = useState<Record<string, string>>({})
  const [kwTranslations, setKwTranslations] = useState<Record<number, Record<string, string>>>({})
  const [kwTranslating, setKwTranslating] = useState(false)
  const [kwProgress, setKwProgress] = useState({ current: 0, total: 0, lang: '' })
  const [kwLangTab, setKwLangTab] = useState<string | null>(null)
  // Flat keywords list for backward compat (all platforms combined)
  const keywords = Object.values(keywordsByPlatform).flat()


  // ── Shared ──
  const [status, setStatus] = useState({ text: '', type: '' })
  const [copiedCell, setCopiedCell] = useState('')
  const [langSearch, setLangSearch] = useState('')

  // ── Setup Modal ──
  const [showSetup, setShowSetup] = useState(false)
  const [isFirstSetup, setIsFirstSetup] = useState(true)
  const [setupStep, setSetupStep] = useState(1)
  const [setupLang, setSetupLang] = useState('en')
  const [setupEngine, setSetupEngine] = useState('claude')
  const [setupModel, setSetupModel] = useState('claude-sonnet-4-6')
  const [setupApiKey, setSetupApiKey] = useState('')
  const [settingsLoaded, setSettingsLoaded] = useState(false)
  const [activeEngine, setActiveEngine] = useState('claude')
  const [showExportModal, setShowExportModal] = useState(false)
  const [exportLang, setExportLang] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [settingsForm, setSettingsForm] = useState({ ui_language: 'en', engine: 'claude', model: 'claude-sonnet-4-6', api_key: '' })
  const [showApiKey, setShowApiKey] = useState(false)
  const [settingsCopied, setSettingsCopied] = useState(false)
  const [dashPreviewLang, setDashPreviewLang] = useState<Record<string, string>>({}) // platform -> langCode
  const [deleteAppId, setDeleteAppId] = useState<number | null>(null)
  const [retranslateConfirm, setRetranslateConfirm] = useState<{ field: any; langCode: string } | null>(null)
  const [sourceLang, setSourceLang] = useState('en')
  const handleSourceLangChange = async (lang: string) => {
    setSourceLang(lang)
    if (activeAppId) await window.api.updateAppSourceLang(activeAppId, lang)
  }
  // Force re-render when language changes
  const [, setLangTick] = useState(0)

  // ── Persist lang selection ──
  useEffect(() => { localStorage.setItem('tpp_langs', JSON.stringify([...selectedLangs])) }, [selectedLangs])

  // ── Load settings + apps ──
  useEffect(() => {
    window.api.getSettings().then((settings: Record<string, string>) => {
      if (!settings.setup_complete) {
        setShowSetup(true)
        setIsFirstSetup(true)
      } else {
        setLanguage(settings.ui_language || 'en')
        setActiveEngine(settings.engine || 'claude')
        setLangTick(n => n + 1)
      }
      setSettingsLoaded(true)
    }).catch(() => setSettingsLoaded(true))

    window.api.getApps().then((a: any[]) => {
      setApps(a)
      if (a.length > 0 && !activeAppId) setActiveAppId(a[0].id)
    }).catch(() => {})
  }, [])

  // ── Load app detail when active app changes ──
  useEffect(() => {
    if (!activeAppId) return
    window.api.getAppDetail(activeAppId).then((a: any) => {
      if (!a) return
      setActiveApp(a)
      if (a.platforms?.length > 0) setPlatformTab(a.platforms[0])
      setSourceLang(a.source_lang || 'en')
    }).catch(() => {})
    window.api.getFields(activeAppId).then(async (f: any[]) => {
      setFields(f)
      // Auto-load translations
      const filled = f.filter((x: any) => x.value)
      if (filled.length > 0) {
        const ids = filled.map((x: any) => x.id)
        const trans = await window.api.getFieldTranslations(ids)
        const map: Record<number, Record<string, string>> = {}
        for (const tr of trans) {
          if (!map[tr.field_id]) map[tr.field_id] = {}
          map[tr.field_id][tr.lang_code] = tr.translated_text
        }
        setTranslations(map)
      } else {
        setTranslations({})
      }
    })
    // Load keywords per platform
    window.api.getAppDetail(activeAppId).then(async (appDetail: any) => {
      if (!appDetail) return
      const kwMap: Record<string, any[]> = {}
      const allKws: any[] = []
      for (const p of (appDetail.platforms || [])) {
        const pKws = await window.api.getKeywords(activeAppId, p)
        kwMap[p] = pKws
        allKws.push(...pKws)
      }
      setKeywordsByPlatform(kwMap)
      if (allKws.length > 0) {
        const trans = await window.api.getKeywordTranslations(allKws.map((k: any) => k.id))
        const map: Record<number, Record<string, string>> = {}
        for (const tr of trans) {
          if (!map[tr.keyword_id]) map[tr.keyword_id] = {}
          map[tr.keyword_id][tr.lang_code] = tr.translated_keyword
        }
        setKwTranslations(map)
      } else {
        setKwTranslations({})
      }
    })
  }, [activeAppId])

  // ── Progress listeners ──
  useEffect(() => {
    const c1 = window.api.onTranslateProgress((d: any) => setProgress({ current: d.completed, total: d.total, lang: d.currentLang }))
    const c2 = window.api.onKeywordProgress((d: any) => setKwProgress({ current: d.completed, total: d.total, lang: d.currentLang }))
    return () => { c1(); c2() }
  }, [])

  const refreshApps = async () => { setApps(await window.api.getApps()) }
  const refreshFields = async () => { if (activeAppId) setFields(await window.api.getFields(activeAppId)) }
  const refreshKeywords = async () => {
    if (!activeAppId || !activeApp) return
    const map: Record<string, any[]> = {}
    for (const p of (activeApp.platforms || [])) {
      map[p] = await window.api.getKeywords(activeAppId, p)
    }
    setKeywordsByPlatform(map)
  }

  const copyCell = (id: string, text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedCell(id)
    setTimeout(() => setCopiedCell(''), 1200)
  }

  // ══════════════════════════════════════════
  // SETUP
  // ══════════════════════════════════════════
  const handleSetupComplete = async () => {
    await window.api.setSetting('ui_language', setupLang)
    await window.api.setSetting('engine', setupEngine)
    await window.api.setSetting('model', setupModel)
    await window.api.setSetting('api_key', setupApiKey)
    await window.api.setSetting('setup_complete', 'true')
    setLanguage(setupLang)
    setActiveEngine(setupEngine)
    setLangTick(n => n + 1)
    setShowSetup(false)
    setIsFirstSetup(false)
  }

  const openSettings = async () => {
    const settings = await window.api.getSettings()
    setSettingsForm({
      ui_language: settings.ui_language || 'en',
      engine: settings.engine || 'claude',
      model: settings.model || 'claude-sonnet-4-6',
      api_key: settings.api_key || '',
    })
    setShowApiKey(false)
    setSettingsCopied(false)
    setShowSettings(true)
  }

  const handleSaveSettings = async () => {
    await window.api.setSetting('ui_language', settingsForm.ui_language)
    await window.api.setSetting('engine', settingsForm.engine)
    await window.api.setSetting('model', settingsForm.model)
    await window.api.setSetting('api_key', settingsForm.api_key)
    await window.api.setSetting('setup_complete', 'true')
    setLanguage(settingsForm.ui_language)
    setActiveEngine(settingsForm.engine)
    setLangTick(n => n + 1)
    setShowSettings(false)
  }

  // ══════════════════════════════════════════
  // APP CRUD
  // ══════════════════════════════════════════
  const handleCreateApp = async () => {
    if (!newAppName.trim()) return
    const platforms: string[] = []
    if (newAppApple) platforms.push('apple')
    if (newAppGoogle) platforms.push('google')
    if (platforms.length === 0) return
    const brands = newAppBrands.split(',').map(b => b.trim()).filter(Boolean)
    const result = await window.api.createApp(newAppName.trim(), platforms, '', brands)
    setNewAppName(''); setNewAppBrands(''); setShowCreateApp(false)
    await refreshApps()
    setActiveAppId(result.id)
  }

  const handleDeleteApp = async (id: number) => {
    await window.api.deleteApp(id)
    await refreshApps()
    if (activeAppId === id) {
      const remaining = apps.filter(a => a.id !== id)
      setActiveAppId(remaining.length > 0 ? remaining[0].id : null)
    }
  }

  // ══════════════════════════════════════════
  // FIELD CRUD
  // ══════════════════════════════════════════
  const handleUpdateField = async (id: number, key: string, value: string, maxLength: number) => {
    await window.api.updateField(id, key, value, maxLength)
    await refreshFields()
  }

  const handleDeleteField = async (id: number) => {
    await window.api.deleteField(id)
    await refreshFields()
  }

  const platformFields = fields.filter(f => f.platform === platformTab)

  // ══════════════════════════════════════════
  // TRANSLATE
  // ══════════════════════════════════════════
  const loadAllFieldTranslations = async () => {
    const allFields = fields.filter(f => f.value)
    if (allFields.length === 0) return
    const ids = allFields.map(f => f.id)
    const trans = await window.api.getFieldTranslations(ids)
    const map: Record<number, Record<string, string>> = {}
    for (const t of trans) {
      if (!map[t.field_id]) map[t.field_id] = {}
      map[t.field_id][t.lang_code] = t.translated_text
    }
    setTranslations(map)
  }

  const handleTranslate = async () => {
    const toTranslate = fields.filter(f => f.value)
    if (toTranslate.length === 0) return setStatus({ text: t('status.fillFields'), type: 'err' })
    if (selectedLangs.size === 0) return setStatus({ text: t('status.selectLangs'), type: 'err' })
    const langs = ALL_LANGUAGES.filter(l => selectedLangs.has(l.code))
    setTranslating(true)
    setProgress({ current: 0, total: langs.length, lang: '' })
    setStatus({ text: '', type: '' })

    const res = await window.api.translate({
      fields: toTranslate.map(f => ({ id: f.id, key: f.key, value: f.value, max_length: f.max_length || 0, platform: f.platform })),
      languages: langs.map(l => ({ code: l.code, name: l.name })),
      sourceLang,
    })

    if (res.success) {
      // Also translate keywords automatically
      if (keywords.length > 0) {
        setStatus({ text: t('translate.translatingKw'), type: '' })
        const kwRes = await window.api.translateKeywords({
          keywords: keywords.map((k: any) => ({ id: k.id, keyword: k.keyword })),
          languages: langs.map(l => ({ code: l.code, name: l.name })),
          sourceLang,
        })
        setTranslating(false)
        const totalCount = res.count + (kwRes.success ? kwRes.count : 0)
        setStatus({ text: t('status.translationsSaved', { count: totalCount }), type: 'ok' })
      } else {
        setTranslating(false)
        setStatus({ text: t('status.translationsSaved', { count: res.count }), type: 'ok' })
      }
      await loadAllFieldTranslations()
      await loadKwTranslations()
      setView('results')
    } else {
      setTranslating(false)
      setStatus({ text: res.error || t('status.failed'), type: 'err' })
    }
  }

  const handleRetranslate = async (field: any, langCode: string) => {
    const rid = `${field.id}-${langCode}`
    setRetranslatingId(rid)
    const langInfo = ALL_LANGUAGES.find(l => l.code === langCode)
    if (!langInfo) {
      setRetranslatingId(null)
      return
    }
    try {
      const res = await window.api.translate({
        fields: [{ id: field.id, key: field.key, value: field.value, max_length: field.max_length || 0, platform: field.platform }],
        languages: [{ code: langInfo.code, name: langInfo.name }],
        sourceLang,
      })
      setRetranslatingId(null)
      if (res.success) {
        await loadAllFieldTranslations()
        await loadKwTranslations()
        setStatus({ text: t('status.retranslated', { field: field.key, lang: langInfo.native }), type: 'ok' })
      } else {
        setStatus({ text: res.error || t('status.failed'), type: 'err' })
      }
    } catch (err: any) {
      setRetranslatingId(null)
      setStatus({ text: err.message || t('status.failed'), type: 'err' })
    }
  }

  // ══════════════════════════════════════════
  // KEYWORDS
  // ══════════════════════════════════════════
  const handleAddKeyword = async (platform: string) => {
    const kw = newKwByPlatform[platform]?.trim()
    if (!activeAppId || !kw) return
    await window.api.addKeyword(activeAppId, kw, platform)
    setNewKwByPlatform(prev => ({ ...prev, [platform]: '' }))
    await refreshKeywords()
  }

  const handleDeleteKeyword = async (id: number) => {
    await window.api.deleteKeyword(id)
    await refreshKeywords()
  }

  const loadKwTranslations = async () => {
    if (keywords.length === 0) return
    const trans = await window.api.getKeywordTranslations(keywords.map((k: any) => k.id))
    const map: Record<number, Record<string, string>> = {}
    for (const t of trans) {
      if (!map[t.keyword_id]) map[t.keyword_id] = {}
      map[t.keyword_id][t.lang_code] = t.translated_keyword
    }
    setKwTranslations(map)
  }

  const handleTranslateKeywords = async () => {
    if (keywords.length === 0) return setStatus({ text: t('status.addKeywords'), type: 'err' })
    if (selectedLangs.size === 0) return setStatus({ text: t('status.selectLangs'), type: 'err' })
    const langs = ALL_LANGUAGES.filter(l => selectedLangs.has(l.code))
    setKwTranslating(true)
    setKwProgress({ current: 0, total: langs.length, lang: '' })

    const res = await window.api.translateKeywords({
      keywords: keywords.map((k: any) => ({ id: k.id, keyword: k.keyword })),
      languages: langs.map(l => ({ code: l.code, name: l.name })),
      sourceLang,
    })

    setKwTranslating(false)
    if (res.success) {
      setStatus({ text: t('status.kwSaved', { count: res.count }), type: 'ok' })
      await loadAllFieldTranslations()
      await loadKwTranslations()
      setView('results')
    } else {
      setStatus({ text: res.error || t('status.failed'), type: 'err' })
    }
  }

  // ══════════════════════════════════════════
  // QUALITY
  // ══════════════════════════════════════════
  const getQualityIssues = (): QualityIssue[] => {
    const allFields = fields.filter(f => f.value)
    let brands: string[] = []
    try { brands = activeApp?.brand_names ? JSON.parse(activeApp.brand_names) : [] } catch { /* ignore */ }
    const langCodes = [...selectedLangs]
    return [
      ...checkCharLimits(allFields, translations),
      ...checkHyphens(allFields, translations),
      ...checkBrandNames(allFields, translations, brands),
      ...checkMissing(allFields, langCodes, translations),
    ]
  }

  // ══════════════════════════════════════════
  // EXPORT
  // ══════════════════════════════════════════
  const handleExport = async (format: 'strings' | 'csv' | 'json' | 'zip') => {
    const exportFields = fields.filter(f => f.value)
    const fieldIds = exportFields.map(f => f.id)
    const trans = await window.api.getFieldTranslations(fieldIds)
    const transMap: Record<number, Record<string, string>> = {}
    for (const t of trans) {
      if (!transMap[t.field_id]) transMap[t.field_id] = {}
      transMap[t.field_id][t.lang_code] = t.translated_text
    }

    if (format === 'json') {
      const data: Record<string, Record<string, string>> = {}
      for (const f of exportFields) {
        if (transMap[f.id]) data[f.key] = transMap[f.id]
      }
      await window.api.exportJson({ data, defaultName: `${activeApp?.name || 'app'}-translations.json` })
      setStatus({ text: t('status.jsonExported'), type: 'ok' })
    } else if (format === 'zip') {
      const langCodes = new Set<string>()
      for (const tr of trans) langCodes.add(tr.lang_code)
      const languages: Record<string, { key: string; translated_text: string }[]> = {}
      for (const code of langCodes) {
        languages[code] = exportFields
          .filter(f => transMap[f.id]?.[code])
          .map(f => ({ key: f.key, translated_text: transMap[f.id][code] }))
      }
      await window.api.exportZipAll({ format: 'json', languages, appName: activeApp?.name || 'app' })
      setStatus({ text: t('status.filesExported'), type: 'ok' })
    } else {
      const langToExport = exportLang || activeLangTab
      if (!langToExport) return setStatus({ text: t('status.selectLangTab'), type: 'err' })
      const langFields = exportFields
        .filter(f => transMap[f.id]?.[langToExport])
        .map(f => ({ key: f.key, translated_text: transMap[f.id][langToExport] }))

      if (format === 'strings') {
        await window.api.exportAppleStrings({ fields: langFields, langCode: langToExport })
      } else {
        await window.api.exportGoogleCsv({ fields: langFields, langCode: langToExport })
      }
      setStatus({ text: t('status.exported', { format }), type: 'ok' })
    }
  }

  // ── Filtered languages ──
  const filteredLangs = langSearch
    ? ALL_LANGUAGES.filter(l =>
        l.name.toLowerCase().includes(langSearch.toLowerCase()) ||
        l.native.toLowerCase().includes(langSearch.toLowerCase()) ||
        l.code.toLowerCase().includes(langSearch.toLowerCase())
      )
    : ALL_LANGUAGES

  const filledFields = fields.filter(f => f.value)

  const engineLabel = t(`engine.${activeEngine}`)
  const currentEngineOpt = ENGINE_OPTIONS.find(e => e.id === setupEngine)

  // ══════════════════════════════════════════
  // RENDER
  // ══════════════════════════════════════════
  return (
    <div className="app">

      {/* ═══════════════ SETUP MODAL ═══════════════ */}
      {showSetup && (
        <div className="setup-overlay">
          <div className="setup-modal">
            <div className="setup-header">
              {!isFirstSetup && (
                <button className="setup-close" onClick={() => setShowSetup(false)}>&times;</button>
              )}
              <img src={logoImg} alt="logo" style={{ width: 60, height: 60, borderRadius: 16, marginBottom: 12 }} />
              <div className="setup-title">{isFirstSetup ? t('setup.welcome') : t('settings.title')}</div>
              <div className="setup-desc">{isFirstSetup ? t('setup.welcomeDesc') : ''}</div>
            </div>

            {/* Step dots */}
            <div className="setup-steps">
              {[1, 2, 3].map(s => (
                <div key={s} className={`setup-dot ${setupStep === s ? 'active' : s < setupStep ? 'done' : ''}`} />
              ))}
            </div>

            {/* Step 1: UI Language */}
            {setupStep === 1 && (
              <>
                <div className="setup-section-title">{t('setup.step1Title')}</div>
                <div className="setup-section-desc">{t('setup.step1Desc')}</div>
                <div className="setup-grid">
                  {UI_LANGUAGES.map(lang => (
                    <div key={lang.code}
                      className={`setup-card ${setupLang === lang.code ? 'selected' : ''}`}
                      onClick={() => setSetupLang(lang.code)}>
                      <div className="setup-card-flag"><Flag cc={lang.cc} size={28} /></div>
                      <div className="setup-card-name">{lang.native}</div>
                      <div className="setup-card-desc">{lang.name}</div>
                    </div>
                  ))}
                </div>
                <div className="setup-actions">
                  <button className="setup-btn-next" onClick={() => setSetupStep(2)}>
                    {t('setup.next')} &rarr;
                  </button>
                </div>
              </>
            )}

            {/* Step 2: Engine */}
            {setupStep === 2 && (
              <>
                <div className="setup-section-title">{t('setup.step2Title')}</div>
                <div className="setup-section-desc">{t('setup.step2Desc')}</div>
                <div className="setup-grid">
                  {ENGINE_OPTIONS.map(eng => (
                    <div key={eng.id}
                      className={`setup-card ${setupEngine === eng.id ? 'selected' : ''}`}
                      onClick={() => {
                        setSetupEngine(eng.id)
                        if (eng.models.length > 0) setSetupModel(eng.models[0])
                      }}>
                      <div className="setup-card-icon"><I icon={eng.iconName} size={24} /></div>
                      <div className="setup-card-name">{t(`engine.${eng.id}`)}</div>
                      <div className="setup-card-desc">{t(`engine.${eng.id}Desc`)}</div>
                    </div>
                  ))}
                </div>
                <div className="setup-actions">
                  <button className="setup-btn-back" onClick={() => setSetupStep(1)}>{t('setup.back')}</button>
                  <button className="setup-btn-next" onClick={() => setSetupStep(3)}>
                    {t('setup.next')} &rarr;
                  </button>
                </div>
              </>
            )}

            {/* Step 3: Model + API Key */}
            {setupStep === 3 && (
              <>
                <div className="setup-section-title">{t('setup.step3Title')}</div>
                <div className="setup-section-desc">{t('setup.step3Desc')}</div>

                {currentEngineOpt && currentEngineOpt.models.length > 0 && (
                  <div className="setup-form-group">
                    <label className="setup-label">{t('setup.model')}</label>
                    <select className="setup-select" value={setupModel}
                      onChange={e => setSetupModel(e.target.value)}>
                      {currentEngineOpt.models.map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                )}

                {currentEngineOpt?.needsKey ? (
                  <div className="setup-form-group">
                    <label className="setup-label">{t('setup.apiKey')}</label>
                    <input className="setup-key-input" type="password"
                      placeholder={t('setup.apiKeyPlaceholder')}
                      value={setupApiKey} onChange={e => setSetupApiKey(e.target.value)} autoFocus />
                  </div>
                ) : (
                  <div style={{ padding: '20px', textAlign: 'center', color: 'rgba(255,255,255,0.4)', fontSize: 12, lineHeight: 1.6 }}>
                    {t(`engine.${setupEngine}Desc`)}
                  </div>
                )}

                <div className="setup-actions">
                  <button className="setup-btn-back" onClick={() => setSetupStep(2)}>{t('setup.back')}</button>
                  <button className="setup-btn-next" onClick={handleSetupComplete}
                    disabled={currentEngineOpt?.needsKey && !setupApiKey.trim()}>
                    {t('setup.getStarted')} &rarr;
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Titlebar */}
      <div className="titlebar">
        <div className="tb-left">
          <img src={logoImg} alt="logo" className="tb-logo" style={{ width: 22, height: 22, borderRadius: 8 }} />
          <span className="tb-name">{t('tb.title')}</span>
        </div>
        <div className="tb-right">
          <span style={{ fontSize: 10, color: '#555' }}>{engineLabel}</span>
          <div className="api-dot on" />
        </div>
      </div>

      <div className="layout">
        {/* ── Sidebar ── */}
        <div className="sidebar">
          <div className="sidebar-brand">
            <img src={logoImg} alt="logo" style={{ width: 28, height: 28, borderRadius: 8 }} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#fff' }}>ASO Localization</div>
              <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.2)' }}>by mobileapp.wiki</div>
            </div>
          </div>
          <div className="sidebar-header">
            <span className="sidebar-title">{t('sidebar.myApps')}</span>
            <button className="sidebar-add-btn" onClick={() => setShowCreateApp(true)}>+</button>
          </div>
          <div className="app-list">
            {apps.map(a => (
              <div key={a.id} className={`app-item ${activeAppId === a.id ? 'active' : ''}`}
                onClick={() => { setActiveAppId(a.id); setView('dashboard') }}>
                <span className="app-item-name">{a.name}</span>
                <div className="app-item-right">
                  <span className="app-item-platforms">
                    {(a.platforms || []).map((p: string) => p === 'apple' ? 'iOS' : 'Android').join(' + ')}
                  </span>
                  <button className="app-item-del" onClick={e => { e.stopPropagation(); setDeleteAppId(a.id) }}>&times;</button>
                </div>
              </div>
            ))}
          </div>
          <div className="sidebar-resources">
            <div className="sidebar-header">
              <span className="sidebar-title">{t('resources.title')}</span>
            </div>
            <div className="sidebar-links">
              <button className="sidebar-link" onClick={() => window.api.openResource('https://mobileapp.wiki/en/aso/app-title-subtitle-optimization', 'Title & Subtitle Optimization')}>
                <I icon="mdi:format-title" size={13} /> {t('resources.titleSubtitle')}
              </button>
              <button className="sidebar-link" onClick={() => window.api.openResource('https://mobileapp.wiki/en/aso/app-icon-design-guide', 'App Icon Design Guide')}>
                <I icon="mdi:palette-outline" size={13} /> {t('resources.iconDesign')}
              </button>
              <button className="sidebar-link" onClick={() => window.api.openResource('https://mobileapp.wiki/en/aso/app-category-selection', 'App Category Selection')}>
                <I icon="mdi:shape-outline" size={13} /> {t('resources.categorySelection')}
              </button>
              <button className="sidebar-link" onClick={() => window.api.openResource('https://mobileapp.wiki/en/aso/app-localization-guide', 'App Localization Guide')}>
                <I icon="mdi:translate" size={13} /> {t('resources.localizationGuide')}
              </button>
            </div>
          </div>
          <div className="sidebar-footer">
            <button className="sidebar-settings-btn" onClick={openSettings}>
              <I icon="mdi:cog-outline" size={14} />
              <span>{t('settings.title')}</span>
            </button>
          </div>
        </div>

        {/* ── New App Modal ── */}
        {showCreateApp && (
          <div className="setup-overlay">
            <div className="setup-modal" style={{ width: 440 }}>
              <div className="setup-header">
                <button className="setup-close" onClick={() => setShowCreateApp(false)}>&times;</button>
                <div className="setup-title">{t('create.title')}</div>
                <div className="setup-desc">{t('empty.noAppDesc')}</div>
              </div>

              <div className="setup-form-group">
                <label className="setup-label">{t('create.appName')}</label>
                <input className="setup-key-input" placeholder={t('create.placeholder')} value={newAppName}
                  onChange={e => setNewAppName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleCreateApp()} autoFocus
                  style={{ fontFamily: "'Inter', sans-serif", letterSpacing: 'normal' }} />
              </div>

              <div className="setup-form-group">
                <label className="setup-label">{t('create.platforms')}</label>
                <div className="setup-grid">
                  <div className={`setup-card ${newAppApple ? 'selected' : ''}`}
                    onClick={() => setNewAppApple(!newAppApple)} style={{ padding: '14px' }}>
                    <div className="setup-card-icon"><I icon="mdi:apple" size={24} /></div>
                    <div className="setup-card-name">iOS</div>
                    <div className="setup-card-desc">Apple App Store</div>
                  </div>
                  <div className={`setup-card ${newAppGoogle ? 'selected' : ''}`}
                    onClick={() => setNewAppGoogle(!newAppGoogle)} style={{ padding: '14px' }}>
                    <div className="setup-card-icon"><I icon="mdi:android" size={24} /></div>
                    <div className="setup-card-name">Android</div>
                    <div className="setup-card-desc">Google Play Store</div>
                  </div>
                </div>
              </div>

              <div className="setup-form-group">
                <label className="setup-label">{t('create.brands')}</label>
                <input className="setup-key-input" placeholder={t('create.brandsPlaceholder')} value={newAppBrands}
                  onChange={e => setNewAppBrands(e.target.value)}
                  style={{ fontFamily: "'Inter', sans-serif", letterSpacing: 'normal' }} />
              </div>

              <div className="setup-actions">
                <button className="setup-btn-back" onClick={() => setShowCreateApp(false)}>&times; {t('create.cancel')}</button>
                <button className="setup-btn-next" onClick={() => { handleCreateApp(); }}
                  disabled={!newAppName.trim() || (!newAppApple && !newAppGoogle)}>
                  {t('create.btn')} &rarr;
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Main ── */}
        <div className="main">
          {!activeAppId || !activeApp ? (
            <div className="empty" style={{ flex: 1 }}>
              <div className="empty-icon"><I icon="mdi:cellphone" size={40} /></div>
              <div className="empty-title">{t('empty.noApp')}</div>
              <div className="empty-desc">{t('empty.noAppDesc')}</div>
            </div>
          ) : (
            <>
              {/* ── Page Header ── */}
              <div className="page-header">
                <div className="page-header-inner">
                <div className="page-header-left">
                  <div className="page-header-title">{activeApp.name}</div>
                  <div className="page-header-desc">
                    {view === 'dashboard' && t('page.dashboardDesc')}
                    {view === 'content' && t('page.contentDesc')}
                    {view === 'results' && t('page.resultsDesc')}
                  </div>
                </div>
                <div className="page-header-actions">
                  <button className={`page-nav-btn ${view === 'dashboard' ? 'active' : ''}`}
                    onClick={() => { setView('dashboard'); loadAllFieldTranslations(); loadKwTranslations() }} title="Dashboard">
                    <I icon="mdi:home-outline" size={13} />
                  </button>
                  <button className={`page-nav-btn ${view === 'content' ? 'active' : ''}`}
                    onClick={() => setView('content')}>
                    <I icon="mdi:translate" size={12} /> {t('nav.startLocalizing')}
                  </button>
                  <button className={`page-nav-btn ${view === 'results' ? 'active' : ''}`}
                    onClick={() => { setView('results'); loadAllFieldTranslations(); loadKwTranslations() }}>
                    <I icon="mdi:file-document-check-outline" size={12} /> {t('nav.results')}
                  </button>
                </div>
                </div>
              </div>

              {/* ═══════════════ STEP 1: CONTENT ═══════════════ */}
              {view === 'content' && (
                <div className="scroll-area">

                  {/* Source language selector card */}
                  <div className="section" style={{ marginBottom: 8 }}>
                    <div className="section-head" style={{ cursor: 'default' }}>
                      <span className="section-icon"><I icon="mdi:pencil-outline" size={18} /></span>
                      <div className="section-info">
                        <div className="section-title">{t('source.title')}</div>
                        <div className="section-desc">{t('source.desc')}</div>
                      </div>
                      <select value={sourceLang} onChange={e => handleSourceLangChange(e.target.value)}
                        style={{ padding: '6px 14px', background: '#0c0c0c', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, color: '#e5e5e5', fontSize: 12, fontFamily: "'Inter', sans-serif", outline: 'none', cursor: 'pointer', minWidth: 160 }}>
                        {ALL_LANGUAGES.map(l => (
                          <option key={l.code} value={l.code}>{l.name} ({l.native})</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* ── 2-column layout: Apple | Google ── */}
                  <div className="content-columns">
                    {/* Platform columns */}
                    {activeApp.platforms.map((platform: string) => {
                      const pFields = fields.filter(f => f.platform === platform)
                      // Sort fields by template order
                      const sortOrder = platform === 'apple'
                        ? ['app_name', 'subtitle', 'description', 'promotional_text']
                        : ['app_name', 'short_description', 'description']
                      const sorted = [...pFields].sort((a, b) => {
                        const ai = sortOrder.indexOf(a.field_type)
                        const bi = sortOrder.indexOf(b.field_type)
                        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
                      })
                      const pFilled = pFields.filter(f => f.value)
                      return (
                        <div key={platform} className="content-col">
                          <div className="section" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                            <div className="section-head" style={{ cursor: 'default' }}>
                              <span className="section-icon">
                                <I icon={platform === 'apple' ? 'mdi:apple' : 'mdi:android'} size={18} />
                              </span>
                              <div className="section-info">
                                <div className="section-title">{platform === 'apple' ? t('platform.appleStore') : t('platform.googlePlay')}</div>
                                <div className="section-desc">{platform === 'apple' ? t('platform.appleDesc') : t('platform.googleDesc')}</div>
                              </div>
                              <span className="section-badge">{pFilled.length}/{pFields.length}</span>
                            </div>
                            <div className="section-body" style={{ flex: 1, overflow: 'auto', maxHeight: 'calc(100vh - 320px)' }}>
                              {sorted.map(f => (
                                <div key={f.id} className="field-row">
                                  <div className="field-header">
                                    <span className="field-label">{FIELD_TYPE_LABELS[f.field_type] || f.field_type}</span>
                                    {f.max_length > 0 && (
                                      <span className={`field-limit ${f.value.length > f.max_length ? 'over' : ''}`}>
                                        {f.value.length}/{f.max_length}
                                      </span>
                                    )}
                                  </div>
                                  {f.field_type === 'description' ? (
                                    <textarea className="field-input textarea"
                                      value={f.value} placeholder={t('content.writeIn', { field: (FIELD_TYPE_LABELS[f.field_type] || f.key).toLowerCase() })}
                                      onChange={e => handleUpdateField(f.id, f.key, e.target.value, f.max_length || 0)}
                                      style={{ minHeight: platform === 'google' ? 400 : 300 }} />
                                  ) : (
                                    <input className="field-input" value={f.value}
                                      placeholder={t('content.writeIn', { field: (FIELD_TYPE_LABELS[f.field_type] || f.key).toLowerCase() })}
                                      onChange={e => handleUpdateField(f.id, f.key, e.target.value, f.max_length || 0)} />
                                  )}
                                </div>
                              ))}
                            </div>

                            {/* Keywords footer */}
                            <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', padding: '12px 20px', background: 'rgba(255,255,255,0.02)', flexShrink: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                                <I icon="mdi:key-variant" size={13} color="rgba(255,255,255,0.3)" />
                                <span style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '0.3px' }}>{t('content.keywords')}</span>
                                <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.15)', marginLeft: 'auto' }}>{(keywordsByPlatform[platform] || []).length}</span>
                              </div>
                              <div className="kw-add-row">
                                <input className="field-input" placeholder={t('content.keywordPlaceholder')}
                                  value={newKwByPlatform[platform] || ''}
                                  onChange={e => setNewKwByPlatform(prev => ({ ...prev, [platform]: e.target.value }))}
                                  onKeyDown={e => e.key === 'Enter' && handleAddKeyword(platform)}
                                  style={{ flex: 1, padding: '6px 10px', fontSize: 11 }} />
                                <button className="btn-sm" style={{ fontSize: 10, padding: '5px 12px' }} onClick={() => handleAddKeyword(platform)}>{t('content.keywordAdd')}</button>
                              </div>
                              {(keywordsByPlatform[platform] || []).length > 0 && (
                                <div className="kw-list-scroll">
                                  {(keywordsByPlatform[platform] || []).map((k: any) => (
                                    <div key={k.id} className="kw-row">
                                      <span className="kw-text">{k.keyword}</span>
                                      <button className="del-btn" onClick={() => handleDeleteKeyword(k.id)}>
                                        <I icon="mdi:close" size={12} />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}

                  </div>
                  <div style={{ height: 8 }} />
                  {/* ── Language selection (full width) ── */}
                  <div className="section" style={{ display: 'flex', flexDirection: 'column' }}>
                        <div className="section-head" style={{ cursor: 'default' }}>
                          <span className="section-icon"><I icon="mdi:translate" size={18} /></span>
                          <div className="section-info">
                            <div className="section-title">{t('translate.targetLangs')}</div>
                            <div className="section-desc">{t('translate.readyDesc')}</div>
                          </div>
                          <span className="section-badge">{selectedLangs.size}/{ALL_LANGUAGES.length}</span>
                        </div>

                        {/* Search + Select All */}
                        <div style={{ display: 'flex', gap: 6, padding: '8px 16px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                          <input className="field-input" placeholder={t('translate.searchLangs')} value={langSearch}
                            onChange={e => setLangSearch(e.target.value)} style={{ flex: 1, padding: '6px 10px', fontSize: 11 }} />
                          <button className="btn-sm" style={{ fontSize: 9, padding: '4px 10px' }} onClick={() => setSelectedLangs(prev =>
                            prev.size === ALL_LANGUAGES.length ? new Set() : new Set(ALL_LANGUAGES.map(l => l.code)))}>
                            {selectedLangs.size === ALL_LANGUAGES.length ? t('translate.clearAll') : t('translate.selectAll')}
                          </button>
                        </div>

                        {/* Language list */}
                        <div style={{ flex: 1, overflow: 'auto' }}>
                          {REGIONS.map(region => {
                            const regionLangs = filteredLangs.filter(l => l.region === region.id)
                            if (regionLangs.length === 0) return null
                            const regionSelected = regionLangs.filter(l => selectedLangs.has(l.code)).length
                            return (
                              <div key={region.id}>
                                <div className="lang-region-head" style={{ padding: '6px 16px' }}
                                  onClick={() => {
                                    const codes = regionLangs.map(l => l.code)
                                    setSelectedLangs(prev => {
                                      const n = new Set(prev)
                                      const allOn = codes.every(c => n.has(c))
                                      codes.forEach(c => allOn ? n.delete(c) : n.add(c))
                                      return n
                                    })
                                  }}>
                                  <span className="lang-region-name">{region.name}</span>
                                  <span className="lang-region-count">{regionSelected}/{regionLangs.length}</span>
                                </div>
                                <div className="lang-region-grid">
                                  {regionLangs.map(l => {
                                    const on = selectedLangs.has(l.code)
                                    return (
                                      <div key={l.code} className={`lang-row ${on ? 'on' : ''}`}
                                        onClick={() => setSelectedLangs(prev => { const n = new Set(prev); n.has(l.code) ? n.delete(l.code) : n.add(l.code); return n })}>
                                        <span className="lang-row-check"><I icon={on ? 'mdi:checkbox-marked' : 'mdi:checkbox-blank-outline'} size={13} /></span>
                                        <span className="lang-row-flag"><Flag cc={l.cc} size={14} /></span>
                                        <span className="lang-row-name">{l.name}</span>
                                        <span className="lang-row-code">{l.code}</span>
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>
                            )
                          })}
                        </div>

                        {/* Translate button footer */}
                        <div style={{ padding: '12px 16px', borderTop: '1px solid rgba(255,255,255,0.05)', background: 'rgba(255,255,255,0.02)' }}>
                          <button className="btn-translate" style={{ width: '100%', justifyContent: 'center' }}
                            onClick={handleTranslate} disabled={translating || filledFields.length === 0 || selectedLangs.size === 0}>
                            {translating ? (<><span className="spin" /> {progress.lang || t('translate.starting')} ({progress.current}/{progress.total})</>) :
                              (<><I icon="mdi:translate" size={14} /> {t('translate.buttonLabel')} ({filledFields.length} fields, {keywords.length} kw \u2192 {selectedLangs.size} langs)</>)}
                          </button>
                          {(translating || kwTranslating) && (
                            <div className="progress-bar" style={{ marginTop: 6 }}><div className="progress-fill" style={{ width: `${((translating ? progress.current : kwProgress.current) / Math.max((translating ? progress.total : kwProgress.total), 1)) * 100}%` }} /></div>
                          )}
                          {status.text && !translating && !kwTranslating && (
                            <div className={`status-msg ${status.type}`} style={{ marginTop: 6, textAlign: 'center' }}>{status.text}</div>
                          )}
                          <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.1)', marginTop: 6, textAlign: 'center' }}>
                            Powered by <span style={{ color: 'rgba(255,255,255,0.2)', fontWeight: 600 }}>mobileapp.wiki</span>
                          </div>
                        </div>
                  </div>
                </div>
              )}

              {/* ═══════════════ STEP 3: RESULTS ═══════════════ */}
              {/* ── Retranslate Confirmation Modal ── */}
              {retranslateConfirm && (
                <div className="setup-overlay">
                  <div className="setup-modal" style={{ width: 380 }}>
                    <div className="setup-header">
                      {!retranslatingId && <button className="setup-close" onClick={() => setRetranslateConfirm(null)}>&times;</button>}
                      <div style={{ marginBottom: 12 }}><I icon="mdi:refresh" size={32} color="rgba(255,255,255,0.5)" /></div>
                      <div className="setup-title">{retranslatingId ? t('results.retranslating') : t('results.retranslate')}</div>
                      <div className="setup-desc">
                        {retranslatingId
                          ? <><span className="spin-sm" style={{ marginRight: 6 }} /> Translating <strong>{retranslateConfirm.field.key}</strong> to <strong>{ALL_LANGUAGES.find(l => l.code === retranslateConfirm.langCode)?.name}</strong>...</>
                          : <>{t('results.retranslateDesc', { field: retranslateConfirm.field.key, lang: ALL_LANGUAGES.find(l => l.code === retranslateConfirm.langCode)?.name || retranslateConfirm.langCode })}</>
                        }
                      </div>
                    </div>
                    {!retranslatingId && (
                      <div className="setup-actions" style={{ justifyContent: 'center' }}>
                        <button className="setup-btn-back" onClick={() => setRetranslateConfirm(null)}>Cancel</button>
                        <button className="setup-btn-next" onClick={async () => {
                          await handleRetranslate(retranslateConfirm.field, retranslateConfirm.langCode)
                          setRetranslateConfirm(null)
                        }}>
                          <I icon="mdi:refresh" size={14} /> {t('results.retranslate')}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {view === 'results' && (
                <div className="scroll-area">

                  {/* ── Quality Check (TOP) ── */}
                  {(() => {
                    const issues = getQualityIssues()
                    const charIssues = issues.filter(i => i.type === 'char_limit')
                    const hyphenIssues = issues.filter(i => i.type === 'hyphen')
                    const brandIssues = issues.filter(i => i.type === 'brand_name')
                    const missingIssues = issues.filter(i => i.type === 'missing')

                    return (
                      <div className="section">
                        <div className="section-head" style={{ cursor: 'default' }}>
                          <span className="section-icon"><I icon="mdi:check-circle-outline" size={18} /></span>
                          <div className="section-info">
                            <div className="section-title">{t('export.qualityTitle')}</div>
                            <div className="section-desc">{t('export.qualityDesc')}</div>
                          </div>
                          <span className="section-badge">{issues.length === 0 ? t('export.allClear') : `${issues.length} ${t('export.issues')}`}</span>
                        </div>
                        <div className="section-body">
                          <div className="qa-summary">
                            <div className={`qa-card ${charIssues.length > 0 ? 'bad' : 'good'}`}>
                              <div className="qa-num">{charIssues.length}</div>
                              <div className="qa-label">{t('export.overLimit')}</div>
                              <div className="qa-sublabel">{t('export.overLimitSub')}</div>
                            </div>
                            <div className={`qa-card ${hyphenIssues.length > 0 ? 'bad' : 'good'}`}>
                              <div className="qa-num">{hyphenIssues.length}</div>
                              <div className="qa-label">{t('export.hyphens')}</div>
                              <div className="qa-sublabel">{t('export.hyphensSub')}</div>
                            </div>
                            <div className={`qa-card ${brandIssues.length > 0 ? 'bad' : 'good'}`}>
                              <div className="qa-num">{brandIssues.length}</div>
                              <div className="qa-label">{t('export.brand')}</div>
                              <div className="qa-sublabel">{t('export.brandSub')}</div>
                            </div>
                            <div className={`qa-card ${missingIssues.length > 0 ? 'bad' : 'good'}`}>
                              <div className="qa-num">{missingIssues.length}</div>
                              <div className="qa-label">{t('export.missing')}</div>
                              <div className="qa-sublabel">{t('export.missingSub')}</div>
                            </div>
                          </div>
                          {issues.length > 0 && (
                            <div className="qa-issues">
                              {issues.slice(0, 50).map((issue, idx) => {
                                const li = ALL_LANGUAGES.find(l => l.code === issue.langCode)
                                const issueField = fields.find(f => f.id === issue.fieldId)
                                return (
                                  <div key={idx} className={`qa-row ${issue.severity}`}>
                                    <span className="qi-type"><I icon={issue.type === 'char_limit' ? 'mdi:ruler' : issue.type === 'hyphen' ? 'mdi:minus' : issue.type === 'brand_name' ? 'mdi:tag-outline' : 'mdi:close-circle'} size={14} /></span>
                                    <span className="qi-field">{issue.fieldKey}</span>
                                    <span className="qi-lang" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                      {li ? <Flag cc={li.cc} size={12} /> : null}
                                      {li?.name || issue.langCode}
                                    </span>
                                    <span className="qi-msg">{issue.message}</span>
                                    {issueField && (
                                      <button className="res-btn-always" style={{ marginLeft: 'auto' }}
                                        onClick={() => setRetranslateConfirm({ field: issueField, langCode: issue.langCode })}
                                        title={t('results.retranslate')}>
                                        <I icon="mdi:refresh" size={11} />
                                      </button>
                                    )}
                                  </div>
                                )
                              })}
                              {issues.length > 50 && (
                                <div style={{ textAlign: 'center', padding: '8px', fontSize: 11, color: '#444' }}>
                                  {t('export.moreIssues', { count: issues.length - 50 })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })()}

                  {/* ── Field Translation Results (per platform, independent lang tabs) ── */}
                  {Object.keys(translations).length > 0 && (() => {
                    const platforms = activeApp?.platforms || []
                    // Gather all translated lang codes
                    const allLangCodes = new Set<string>()
                    for (const f of filledFields) {
                      if (translations[f.id]) Object.keys(translations[f.id]).forEach(c => allLangCodes.add(c))
                    }
                    if (allLangCodes.size === 0) return null

                    return (
                      <>
                        {/* Export bar */}
                        <div className="section" style={{ marginBottom: 8 }}>
                          <div className="section-head" style={{ cursor: 'default' }}>
                            <span className="section-icon"><I icon="mdi:text-box-outline" size={18} /></span>
                            <div className="section-info">
                              <div className="section-title">{t('results.storeListing')}</div>
                              <div className="section-desc">{t('results.reviewDesc')}</div>
                            </div>
                            <button className="btn-translate-sec" onClick={() => setShowExportModal(true)} style={{ padding: '8px 18px' }}>
                              <I icon="mdi:export" size={14} /> Export
                            </button>
                          </div>
                        </div>

                        {/* Platform columns with independent lang selection */}
                        <div className="content-columns" style={{ marginBottom: 8 }}>
                          {platforms.map((platform: string) => {
                            const pFields = filledFields.filter(f => f.platform === platform)
                            if (pFields.length === 0) return null

                            // Per-platform lang codes
                            const pLangCodes = new Set<string>()
                            for (const f of pFields) {
                              if (translations[f.id]) Object.keys(translations[f.id]).forEach(c => pLangCodes.add(c))
                            }
                            const sorted = [...pLangCodes].sort()
                            const stateTab = platform === 'apple' ? activeLangTab : kwLangTab
                            const current = stateTab && pLangCodes.has(stateTab) ? stateTab : sorted[0]
                            const setTab = platform === 'apple'
                              ? (code: string) => setActiveLangTab(code)
                              : (code: string) => setKwLangTab(code)

                            return (
                              <div key={platform} className="content-col">
                                <div className="results-card">
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.05)', background: 'rgba(255,255,255,0.02)' }}>
                                    <I icon={platform === 'apple' ? 'mdi:apple' : 'mdi:android'} size={16} color="rgba(255,255,255,0.4)" />
                                    <span style={{ fontSize: 12, fontWeight: 700, color: 'rgba(255,255,255,0.5)' }}>{platform === 'apple' ? t('platform.appleStore') : t('platform.googlePlay')}</span>
                                  </div>
                                  <div className="lang-tabs">
                                    {sorted.map(code => {
                                      const li = ALL_LANGUAGES.find(l => l.code === code)
                                      return <button key={code} className={`lang-tab ${current === code ? 'active' : ''}`}
                                        onClick={() => setTab(code)}>
                                        <span className="lang-tab-flag">{li ? <Flag cc={li.cc} size={14} /> : ''}</span>
                                        <span className="lang-tab-name">{li?.native || code}</span>
                                      </button>
                                    })}
                                  </div>
                                  {current && pFields.map(f => {
                                    const text = translations[f.id]?.[current]
                                    if (!text) return null
                                    const cid = `${f.id}-${current}`
                                    const maxLen = f.max_length || 0
                                    const over = maxLen > 0 && text.length > maxLen
                                    return (
                                      <div className="res-row" key={f.id}>
                                        <div className="res-head">
                                          <button className="res-btn-always" onClick={() => setRetranslateConfirm({ field: f, langCode: current })} disabled={retranslatingId !== null} title={t('results.retranslate')}>
                                            {retranslatingId === cid ? <span className="spin-sm" /> : <I icon="mdi:refresh" size={11} />}
                                          </button>
                                          <button className="res-btn-always" onClick={() => copyCell(cid, text)} title={copiedCell === cid ? t('results.copied') : t('settings.copy')}>
                                            <I icon={copiedCell === cid ? 'mdi:check' : 'mdi:content-copy'} size={11} color={copiedCell === cid ? '#22c55e' : undefined} />
                                          </button>
                                          <span className="res-key" style={{ flex: 1 }}>{f.key}</span>
                                          {maxLen > 0 && <span className={`res-char-badge ${over ? 'over' : 'ok'}`}>{text.length}/{maxLen}</span>}
                                        </div>
                                        <div className="res-text-row">
                                          <span style={{ whiteSpace: 'pre-wrap' }}>{text}</span>
                                        </div>
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </>
                    )
                  })()}

                  {/* ── Keyword Translation Results ── */}
                  {Object.keys(kwTranslations).length > 0 && (() => {
                    const langCodes = new Set<string>()
                    for (const k of keywords) {
                      if (kwTranslations[k.id]) Object.keys(kwTranslations[k.id]).forEach(c => langCodes.add(c))
                    }
                    const sorted = [...langCodes].sort()
                    const current = kwLangTab && langCodes.has(kwLangTab) ? kwLangTab : sorted[0]
                    if (sorted.length === 0) return null
                    const allKwForLang = keywords.map((k: any) => kwTranslations[k.id]?.[current || '']).filter(Boolean)
                    const joined = allKwForLang.join(', ')
                    const charCount = joined.length

                    return (
                      <div className="results-card">
                        <div className="results-title"><span className="results-title-icon"><I icon="mdi:key-variant" size={16} /></span> {t('results.keywords')}</div>
                        <div className="lang-tabs">
                          {sorted.map(code => {
                            const li = ALL_LANGUAGES.find(l => l.code === code)
                            return <button key={code} className={`lang-tab ${current === code ? 'active' : ''}`}
                              onClick={() => setKwLangTab(code)}>
                              <span className="lang-tab-flag">{li ? <Flag cc={li.cc} size={14} /> : ''}</span>
                              <span className="lang-tab-name">{li?.native || code}</span>
                            </button>
                          })}
                        </div>
                        <div className="kw-meter">
                          <span className="kw-meter-label">{t('results.kwLimit')}</span>
                          <div className="kw-meter-bar">
                            <div className={`kw-meter-fill ${charCount > 100 ? 'over' : ''}`}
                              style={{ width: `${Math.min((charCount / 100) * 100, 100)}%` }} />
                          </div>
                          <span className={`kw-meter-count ${charCount > 100 ? 'over' : ''}`}>{charCount}/100</span>
                        </div>
                        <div className="kw-preview">
                          <span className="kw-preview-label">{t('results.kwPreview')}</span>
                          <span className="kw-preview-text">{joined}</span>
                          <button className={`res-copy ${copiedCell === 'kw-all' ? 'copied' : ''}`} style={{ opacity: 1 }}
                            onClick={() => copyCell('kw-all', joined)}>{copiedCell === 'kw-all' ? t('results.copied') : t('results.copy')}</button>
                        </div>
                        {current && keywords.map((k: any) => {
                          const text = kwTranslations[k.id]?.[current]
                          if (!text) return null
                          const cid = `kw-${k.id}-${current}`
                          return (
                            <div className="res-row" key={k.id}>
                              <div className="res-head"><span className="res-key">{k.keyword}</span></div>
                              <div className="res-text-row">
                                <span>{text}</span>
                                <button className={`res-copy ${copiedCell === cid ? 'copied' : ''}`}
                                  onClick={() => copyCell(cid, text)}>{copiedCell === cid ? t('results.copied') : t('results.copy')}</button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )
                  })()}

                  {/* Empty state */}
                  {Object.keys(translations).length === 0 && Object.keys(kwTranslations).length === 0 && (
                    <div className="empty">
                      <div className="empty-icon"><I icon="mdi:translate" size={40} /></div>
                      <div className="empty-title">{t('translate.emptyTitle')}</div>
                      <div className="empty-desc">{t('results.emptyDesc')}</div>
                    </div>
                  )}
                </div>
              )}

              {/* ═══════════════ DASHBOARD ═══════════════ */}
              {view === 'dashboard' && (
                <div className="scroll-area">
                  {(() => {
                    const platforms = activeApp?.platforms || []
                    const translatedLangs = new Set<string>()
                    let totalTranslations = 0
                    for (const fId of Object.keys(translations)) {
                      const lm = translations[Number(fId)] || {}
                      Object.keys(lm).forEach(c => translatedLangs.add(c))
                      totalTranslations += Object.keys(lm).length
                    }
                    const issues = getQualityIssues()
                    const filledCount = fields.filter(f => f.value).length

                    return (
                      <>
                        {/* Overview stats */}
                        <div className="dash-grid">
                          <div className="dash-card">
                            <div className="dash-card-content">
                              <div className="dash-card-value">{filledCount}<span className="dash-card-total">/{fields.length}</span></div>
                              <div className="dash-card-label">{t('dash.storeFields')}</div>
                              <div className="dash-card-sub">{Math.round((filledCount / Math.max(fields.length, 1)) * 100)}{t('dash.complete')}</div>
                            </div>
                            <div className="dash-card-icon"><I icon="mdi:text-box-multiple-outline" size={40} /></div>
                          </div>
                          <div className="dash-card">
                            <div className="dash-card-content">
                              <div className="dash-card-value">{keywords.length}</div>
                              <div className="dash-card-label">{t('dash.asoKeywords')}</div>
                              <div className="dash-card-sub">{platforms.map((p: string) => `${(keywordsByPlatform[p] || []).length} ${p === 'apple' ? 'iOS' : 'Android'}`).join(' | ')}</div>
                            </div>
                            <div className="dash-card-icon"><I icon="mdi:key-variant" size={40} /></div>
                          </div>
                          <div className="dash-card">
                            <div className="dash-card-content">
                              <div className="dash-card-value">{translatedLangs.size}</div>
                              <div className="dash-card-label">{t('dash.languages')}</div>
                              <div className="dash-card-sub">{totalTranslations} {t('dash.translations')}</div>
                            </div>
                            <div className="dash-card-icon"><I icon="mdi:translate" size={40} /></div>
                          </div>
                          <div className="dash-card">
                            <div className="dash-card-content">
                              <div className="dash-card-value" style={issues.length > 0 ? { color: '#ef4444' } : { color: '#22c55e' }}>{issues.length}</div>
                              <div className="dash-card-label">{t('dash.quality')}</div>
                              <div className="dash-card-sub">{issues.length === 0 ? (translatedLangs.size > 0 ? t('dash.allClear') : t('dash.noData')) : `${issues.length} ${t('dash.issues')}`}</div>
                            </div>
                            <div className="dash-card-icon"><I icon={issues.length > 0 ? 'mdi:alert-circle-outline' : 'mdi:shield-check-outline'} size={40} /></div>
                          </div>
                        </div>

                        {/* Phone preview cards */}
                        <div className="content-columns">
                          {platforms.map((platform: string) => {
                            const pFields = fields.filter(f => f.platform === platform)
                            const pFilled = pFields.filter(f => f.value)
                            const appName = pFields.find(f => f.field_type === 'app_name')
                            const subtitle = pFields.find(f => f.field_type === 'subtitle')
                            const shortDesc = pFields.find(f => f.field_type === 'short_description')
                            const desc = pFields.find(f => f.field_type === 'description')
                            const promoText = pFields.find(f => f.field_type === 'promotional_text')
                            const pIssues = issues.filter(i => pFields.some(f => f.key === i.fieldKey))
                            const pKws = keywordsByPlatform[platform] || []

                            const pLangCodes = new Set<string>()
                            for (const f of pFields) {
                              if (translations[f.id]) Object.keys(translations[f.id]).forEach(c => pLangCodes.add(c))
                            }
                            const previewLang = dashPreviewLang[platform] || ''
                            const showTranslated = previewLang && pLangCodes.has(previewLang)
                            const getVal = (f: any) => {
                              if (!f) return ''
                              if (showTranslated && translations[f.id]?.[previewLang]) return translations[f.id][previewLang]
                              return f.value || ''
                            }

                            return (
                              <div key={platform} className="content-col">
                                <div className="dash-phone">
                                  {/* Phone notch */}
                                  <div className="dash-phone-notch">
                                    <div className="dash-phone-notch-bar" />
                                  </div>

                                  {/* Status bar */}
                                  <div className="dash-phone-status">
                                    <I icon={platform === 'apple' ? 'mdi:apple' : 'mdi:android'} size={12} color="rgba(255,255,255,0.4)" />
                                    <span style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.4)' }}>{platform === 'apple' ? t('platform.appleStoreShort') : t('platform.googlePlayShort')}</span>
                                    <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
                                      {pIssues.length > 0 && (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 3, cursor: 'pointer' }} onClick={() => setView('results')}>
                                          <I icon="mdi:alert-circle" size={11} color="#ef4444" />
                                          <span style={{ fontSize: 9, fontWeight: 700, color: '#ef4444' }}>{pIssues.length}</span>
                                        </div>
                                      )}
                                      {pIssues.length === 0 && pFilled.length > 0 && translatedLangs.size > 0 && (
                                        <I icon="mdi:check-circle" size={11} color="#22c55e" />
                                      )}
                                      <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.2)' }}>{pFilled.length}/{pFields.length}</span>
                                    </div>
                                  </div>

                                  {/* Phone content */}
                                  <div className="dash-phone-body">
                                    {pFilled.length === 0 ? (
                                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 8, padding: '0 20px' }}>
                                        <I icon="mdi:translate-off" size={40} color="rgba(255,255,255,0.06)" />
                                        <div style={{ fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.15)' }}>{t('dash.noLocalization')}</div>
                                        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.1)', textAlign: 'center', lineHeight: 1.5 }}>
                                          {t('dash.noLocalizationDesc')}
                                        </div>
                                      </div>
                                    ) : (
                                      <>
                                        {/* App icon + name */}
                                        <div style={{ display: 'flex', gap: 10, marginBottom: 12, alignItems: 'center' }}>
                                          <div style={{ width: 44, height: 44, borderRadius: 10, background: '#0c0c0c', border: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                            <I icon={platform === 'apple' ? 'mdi:apple' : 'mdi:android'} size={20} color="rgba(255,255,255,0.12)" />
                                          </div>
                                          <div style={{ minWidth: 0, flex: 1 }}>
                                            <div style={{ fontSize: 14, fontWeight: 800, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                              {getVal(appName) || 'App Name'}
                                            </div>
                                            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                              {getVal(subtitle || shortDesc) || (platform === 'apple' ? 'Subtitle' : 'Short Description')}
                                            </div>
                                          </div>
                                        </div>

                                        {/* Screenshot placeholders */}
                                        <div style={{ display: 'flex', gap: 6, marginBottom: 12, overflow: 'hidden' }}>
                                          {[1,2,3].map(i => (
                                            <div key={i} style={{ width: 60, height: 106, borderRadius: 8, background: '#0c0c0c', border: '1px solid rgba(255,255,255,0.04)', flexShrink: 0 }} />
                                          ))}
                                        </div>

                                        {/* Description */}
                                        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)', lineHeight: 1.6, marginBottom: 10, whiteSpace: 'pre-wrap' }}>
                                          {getVal(desc) ? (getVal(desc).substring(0, 300) + (getVal(desc).length > 300 ? '...' : '')) : ''}
                                        </div>

                                        {/* Promo text */}
                                        {promoText && getVal(promoText) && (
                                          <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.2)', fontStyle: 'italic', marginBottom: 8, padding: '6px 8px', background: 'rgba(255,255,255,0.02)', borderRadius: 8 }}>
                                            {getVal(promoText)}
                                          </div>
                                        )}

                                        {/* Keywords */}
                                        {pKws.length > 0 && (
                                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                                            <I icon="mdi:key-variant" size={10} color="rgba(255,255,255,0.15)" />
                                            {pKws.slice(0, 5).map((k: any) => (
                                              <span key={k.id} style={{ fontSize: 9, color: 'rgba(255,255,255,0.2)', padding: '2px 6px', background: 'rgba(255,255,255,0.03)', borderRadius: 8 }}>{k.keyword}</span>
                                            ))}
                                            {pKws.length > 5 && <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.15)' }}>+{pKws.length - 5}</span>}
                                          </div>
                                        )}
                                      </>
                                    )}
                                  </div>

                                  {/* Language switcher footer */}
                                  {pLangCodes.size > 0 && (
                                    <div className="dash-phone-footer">
                                      <button onClick={() => setDashPreviewLang(prev => ({ ...prev, [platform]: '' }))}
                                        style={{ padding: '3px 8px', borderRadius: 10, fontSize: 9, fontWeight: 600, border: 'none', background: !previewLang ? 'rgba(255,255,255,0.1)' : 'transparent', color: !previewLang ? '#fff' : 'rgba(255,255,255,0.2)', cursor: 'pointer' }}>
                                        {t('dash.original')}
                                      </button>
                                      {[...pLangCodes].sort().map(code => {
                                        const li = ALL_LANGUAGES.find(l => l.code === code)
                                        const isActive = previewLang === code
                                        return (
                                          <button key={code}
                                            onClick={() => setDashPreviewLang(prev => ({ ...prev, [platform]: code }))}
                                            style={{ display: 'flex', alignItems: 'center', gap: 3, padding: '3px 8px', borderRadius: 10, fontSize: 9, border: 'none', background: isActive ? 'rgba(255,255,255,0.1)' : 'transparent', color: isActive ? '#fff' : 'rgba(255,255,255,0.2)', cursor: 'pointer' }}>
                                            {li && <Flag cc={li.cc} size={9} />}
                                            {li?.name || code}
                                          </button>
                                        )
                                      })}
                                    </div>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>

                      </>
                    )
                  })()}
                </div>
              )}

              {/* ═══════════════ EXPORT MODAL ═══════════════ */}
              {showExportModal && (() => {
                // Gather available languages
                const exportLangs = new Set<string>()
                for (const fId of Object.keys(translations)) {
                  Object.keys(translations[Number(fId)] || {}).forEach(c => exportLangs.add(c))
                }
                const sortedExportLangs = [...exportLangs].sort()
                const currentExportLang = exportLang || sortedExportLangs[0] || ''

                return (
                  <div className="setup-overlay">
                    <div className="setup-modal" style={{ width: 480 }}>
                      <div className="setup-header">
                        <button className="setup-close" onClick={() => setShowExportModal(false)}>&times;</button>
                        <div style={{ marginBottom: 12 }}><I icon="mdi:export" size={32} color="rgba(255,255,255,0.5)" /></div>
                        <div className="setup-title">{t('export.title')}</div>
                        <div className="setup-desc">{t('export.desc')}</div>
                      </div>

                      {/* Language selector for single-lang exports */}
                      <div className="setup-form-group" style={{ padding: '0 0 12px' }}>
                        <label className="setup-label">{t('settings.exportLang')}</label>
                        <select className="setup-select" value={currentExportLang}
                          onChange={e => setExportLang(e.target.value)}>
                          {sortedExportLangs.map(code => {
                            const li = ALL_LANGUAGES.find(l => l.code === code)
                            return <option key={code} value={code}>{li?.name || code}</option>
                          })}
                        </select>
                      </div>

                      <div className="export-grid">
                        <div className="export-card" onClick={() => { setExportLang(currentExportLang); handleExport('strings'); setShowExportModal(false) }}>
                          <div className="export-icon"><I icon="mdi:apple" size={28} /></div>
                          <div className="export-title">{t('export.appleStrings')}</div>
                          <div className="export-desc">{t('export.appleDesc')}</div>
                        </div>
                        <div className="export-card" onClick={() => { setExportLang(currentExportLang); handleExport('csv'); setShowExportModal(false) }}>
                          <div className="export-icon"><I icon="mdi:android" size={28} /></div>
                          <div className="export-title">{t('export.googleCsv')}</div>
                          <div className="export-desc">{t('export.googleDesc')}</div>
                        </div>
                        <div className="export-card" onClick={() => { handleExport('json'); setShowExportModal(false) }}>
                          <div className="export-icon"><I icon="mdi:code-json" size={28} /></div>
                          <div className="export-title">{t('export.jsonAll')}</div>
                          <div className="export-desc">{t('export.jsonDesc')}</div>
                        </div>
                        <div className="export-card" onClick={() => { handleExport('zip'); setShowExportModal(false) }}>
                          <div className="export-icon"><I icon="mdi:folder-outline" size={28} /></div>
                          <div className="export-title">{t('export.folderAll')}</div>
                          <div className="export-desc">{t('export.folderDesc')}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })()}

              {/* ═══════════════ SETTINGS MODAL ═══════════════ */}
              {showSettings && (() => {
                const engOpt = ENGINE_OPTIONS.find(e => e.id === settingsForm.engine)
                return (
                  <div className="setup-overlay">
                    <div className="setup-modal" style={{ width: 480 }}>
                      <div className="setup-header">
                        <button className="setup-close" onClick={() => setShowSettings(false)}>&times;</button>
                        <div style={{ marginBottom: 12 }}><I icon="mdi:cog-outline" size={32} color="rgba(255,255,255,0.5)" /></div>
                        <div className="setup-title">{t('settings.title')}</div>
                        <div className="setup-desc">{t('settings.desc')}</div>
                      </div>

                      {/* UI Language */}
                      <div className="setup-form-group">
                        <label className="setup-label">{t('settings.interfaceLang')}</label>
                        <select className="setup-select" value={settingsForm.ui_language}
                          onChange={e => setSettingsForm(prev => ({ ...prev, ui_language: e.target.value }))}>
                          {UI_LANGUAGES.map(l => (
                            <option key={l.code} value={l.code}>{l.native} ({l.name})</option>
                          ))}
                        </select>
                      </div>

                      {/* Engine */}
                      <div className="setup-form-group">
                        <label className="setup-label">{t('settings.engine')}</label>
                        <select className="setup-select" value={settingsForm.engine}
                          onChange={e => {
                            const eng = ENGINE_OPTIONS.find(o => o.id === e.target.value)
                            setSettingsForm(prev => ({
                              ...prev,
                              engine: e.target.value,
                              model: eng?.models?.[0] || prev.model,
                            }))
                          }}>
                          {ENGINE_OPTIONS.map(e => (
                            <option key={e.id} value={e.id}>{t(`engine.${e.id}`)}</option>
                          ))}
                        </select>
                      </div>

                      {/* Model */}
                      {engOpt && engOpt.models.length > 0 && (
                        <div className="setup-form-group">
                          <label className="setup-label">{t('settings.aiModel')}</label>
                          <select className="setup-select" value={settingsForm.model}
                            onChange={e => setSettingsForm(prev => ({ ...prev, model: e.target.value }))}>
                            {engOpt.models.map(m => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* API Key */}
                      {engOpt?.needsKey && (
                        <div className="setup-form-group">
                          <label className="setup-label">API Key</label>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <input className="setup-key-input" style={{ flex: 1 }}
                              type={showApiKey ? 'text' : 'password'}
                              value={settingsForm.api_key}
                              onChange={e => setSettingsForm(prev => ({ ...prev, api_key: e.target.value }))}
                              placeholder={t('setup.apiKeyPlaceholder')} />
                            <button className="res-btn-always" style={{ width: 32, height: 32, borderRadius: 10 }}
                              onClick={() => setShowApiKey(!showApiKey)} title={showApiKey ? t('settings.hide') : t('settings.show')}>
                              <I icon={showApiKey ? 'mdi:eye-off-outline' : 'mdi:eye-outline'} size={14} />
                            </button>
                            <button className="res-btn-always" style={{ width: 32, height: 32, borderRadius: 10 }}
                              onClick={() => {
                                navigator.clipboard.writeText(settingsForm.api_key)
                                setSettingsCopied(true)
                                setTimeout(() => setSettingsCopied(false), 1500)
                              }} title="Copy">
                              <I icon={settingsCopied ? 'mdi:check' : 'mdi:content-copy'} size={14} color={settingsCopied ? '#22c55e' : undefined} />
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="setup-actions">
                        <button className="setup-btn-back" onClick={() => setShowSettings(false)}>{t('settings.cancel')}</button>
                        <button className="setup-btn-next" onClick={handleSaveSettings}>
                          <I icon="mdi:check" size={14} /> {t('settings.save')}
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })()}

              {/* ═══════════════ DELETE CONFIRM MODAL ═══════════════ */}
              {deleteAppId !== null && (
                <div className="setup-overlay">
                  <div className="setup-modal" style={{ width: 380 }}>
                    <div className="setup-header">
                      <div style={{ marginBottom: 12 }}><I icon="mdi:delete-outline" size={32} color="#ef4444" /></div>
                      <div className="setup-title">{t('delete.title')}</div>
                      <div className="setup-desc">
                        {t('delete.desc', { name: apps.find(a => a.id === deleteAppId)?.name || '' })}
                      </div>
                    </div>
                    <div className="setup-actions" style={{ justifyContent: 'center' }}>
                      <button className="setup-btn-back" onClick={() => setDeleteAppId(null)}>{t('settings.cancel')}</button>
                      <button className="setup-btn-next" onClick={() => { handleDeleteApp(deleteAppId); setDeleteAppId(null) }}
                        style={{ background: '#ef4444', color: '#fff' }}>
                        <I icon="mdi:delete-outline" size={14} /> {t('delete.btn')}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
