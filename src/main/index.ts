import { app, BrowserWindow, ipcMain, dialog, nativeImage } from 'electron'
import { join } from 'path'
import { writeFileSync, mkdirSync, existsSync } from 'fs'
import {
  initDatabase,
  getApps, createApp, renameApp, updateAppBrands, updateAppSourceLang, deleteApp, getAppDetail,
  getFields, addField, updateField, deleteField,
  getFieldTranslations, saveFieldTranslations, getTranslationProgress,
  getKeywords, addKeyword, updateKeyword, deleteKeyword,
  getKeywordTranslations, saveKeywordTranslations,
  getScreenshotSlots, addScreenshotSlot, updateScreenshotSlot, deleteScreenshotSlot,
  getScreenshotTranslations, saveScreenshotTranslations,
  getSetting, setSetting, getAllSettings,
} from './database'
import { createEngine, translateFields, translateKeywordsBatch, extractJson } from './engines'

let mainWindow: BrowserWindow | null = null

function getEngineFromSettings() {
  const engine = getSetting('engine') || 'claude'
  const model = getSetting('model') || 'claude-sonnet-4-6'
  const apiKey = getSetting('api_key') || ''
  return { engine, model, apiKey, instance: createEngine(engine, model, apiKey) }
}

function getIconPath() {
  // In dev: project root. In production: app.getAppPath() or process.resourcesPath
  const devPath = join(__dirname, '../../resources/icon.png')
  const prodPath = join(process.resourcesPath || '', 'icon.png')
  return existsSync(devPath) ? devPath : prodPath
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: 'ASO Localization',
    icon: nativeImage.createFromPath(getIconPath()),
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#111111',
      symbolColor: '#888888',
      height: 36,
    },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    backgroundColor: '#0c0c0c',
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  await initDatabase()

  // ══ SETTINGS HANDLERS ══
  ipcMain.handle('settings:getAll', () => getAllSettings())
  ipcMain.handle('settings:get', (_, key: string) => getSetting(key))
  ipcMain.handle('settings:set', (_, key: string, value: string) => setSetting(key, value))

  // ══ APP HANDLERS ══
  ipcMain.handle('db:getApps', () => getApps())
  ipcMain.handle('db:createApp', (_, name: string, platforms: string[], iconEmoji: string, brandNames: string[]) =>
    createApp(name, platforms, iconEmoji, brandNames))
  ipcMain.handle('db:renameApp', (_, id: number, name: string) => renameApp(id, name))
  ipcMain.handle('db:updateAppBrands', (_, id: number, brandNames: string[]) => updateAppBrands(id, brandNames))
  ipcMain.handle('db:updateAppSourceLang', (_, id: number, sourceLang: string) => updateAppSourceLang(id, sourceLang))
  ipcMain.handle('db:deleteApp', (_, id: number) => deleteApp(id))
  ipcMain.handle('db:getAppDetail', (_, id: number) => getAppDetail(id))

  // ══ FIELD HANDLERS ══
  ipcMain.handle('db:getFields', (_, appId: number, platform?: string) => getFields(appId, platform))
  ipcMain.handle('db:addField', (_, appId: number, platform: string, fieldType: string, key: string, value: string, maxLength: number) =>
    addField(appId, platform, fieldType, key, value, maxLength))
  ipcMain.handle('db:updateField', (_, id: number, key: string, value: string, maxLength: number) =>
    updateField(id, key, value, maxLength))
  ipcMain.handle('db:deleteField', (_, id: number) => deleteField(id))

  // ══ FIELD TRANSLATION HANDLERS ══
  ipcMain.handle('db:getFieldTranslations', (_, fieldIds: number[]) => getFieldTranslations(fieldIds))
  ipcMain.handle('db:saveFieldTranslations', (_, translations) => saveFieldTranslations(translations))
  ipcMain.handle('db:getTranslationProgress', (_, appId: number) => getTranslationProgress(appId))

  // ══ KEYWORD HANDLERS ══
  ipcMain.handle('db:getKeywords', (_, appId: number, platform?: string) => getKeywords(appId, platform))
  ipcMain.handle('db:addKeyword', (_, appId: number, keyword: string, platform?: string) => addKeyword(appId, keyword, platform))
  ipcMain.handle('db:updateKeyword', (_, id: number, keyword: string) => updateKeyword(id, keyword))
  ipcMain.handle('db:deleteKeyword', (_, id: number) => deleteKeyword(id))
  ipcMain.handle('db:getKeywordTranslations', (_, keywordIds: number[]) => getKeywordTranslations(keywordIds))
  ipcMain.handle('db:saveKeywordTranslations', (_, translations) => saveKeywordTranslations(translations))

  // ══ SCREENSHOT HANDLERS ══
  ipcMain.handle('db:getScreenshotSlots', (_, appId: number, platform?: string) => getScreenshotSlots(appId, platform))
  ipcMain.handle('db:addScreenshotSlot', (_, appId: number, platform: string, name: string, key: string, text: string, maxLen: number) =>
    addScreenshotSlot(appId, platform, name, key, text, maxLen))
  ipcMain.handle('db:updateScreenshotSlot', (_, id: number, name: string, key: string, text: string, maxLen: number) =>
    updateScreenshotSlot(id, name, key, text, maxLen))
  ipcMain.handle('db:deleteScreenshotSlot', (_, id: number) => deleteScreenshotSlot(id))
  ipcMain.handle('db:getScreenshotTranslations', (_, slotIds: number[]) => getScreenshotTranslations(slotIds))
  ipcMain.handle('db:saveScreenshotTranslations', (_, translations) => saveScreenshotTranslations(translations))

  // ══════════════════════════════════════════
  // AI TRANSLATE (fields)
  // ══════════════════════════════════════════
  ipcMain.handle('ai:translate', async (_, args: {
    fields: { id: number; key: string; value: string; max_length: number; platform?: string }[],
    languages: { code: string; name: string }[],
    platform?: string,
    sourceLang?: string,
  }) => {
    try {
      const { instance: engine } = getEngineFromSettings()
      const allTranslations: { field_id: number; lang_code: string; translated_text: string }[] = []

      // Group fields by platform to avoid duplicate key names
      const platformGroups: Record<string, typeof args.fields> = {}
      for (const f of args.fields) {
        const p = f.platform || args.platform || 'apple'
        if (!platformGroups[p]) platformGroups[p] = []
        platformGroups[p].push(f)
      }

      const platforms = Object.keys(platformGroups)
      const totalSteps = args.languages.length * platforms.length
      let completed = 0

      for (const platform of platforms) {
        const pFields = platformGroups[platform]
        const platformLabel = platform === 'google' ? 'Google Play Store' : 'Apple App Store'

        const systemPrompt = `You are an expert ASO (App Store Optimization) localization specialist. Your localizations will appear on the ${platformLabel}.

CRITICAL RULES:
- Do NOT translate literally. LOCALIZE the content for the target market. Adapt the message to resonate with local users culturally and linguistically.
- Use a professional, corporate, and polished tone. Write as if a native marketing team crafted the text for that specific market.
- NEVER use hyphens (-), en-dashes (\u2013), or em-dashes (\u2014) in any output. Rephrase sentences entirely to avoid them. This is a strict requirement.
- Keep proper nouns, brand names, app names, and technical terms untranslated. Do not transliterate them.
- Adapt idioms, expressions, and cultural references to local equivalents that feel natural.
- If a field has a MAX character limit, the localized text MUST NOT exceed it. Shorten or rephrase while preserving the core meaning.
- PRESERVE the exact formatting structure: keep all line breaks (\\n), paragraph breaks, bullet points, section headers, and spacing exactly as they appear in the source. Do NOT flatten multi-line text into a single paragraph.
- In JSON string values, represent line breaks as \\n to preserve formatting.
- Return ONLY a valid JSON object. No markdown, no code fences, no explanations, no extra text.
- Use the EXACT same keys as provided. Do NOT rename, modify, or convert the keys.`

        for (const lang of args.languages) {
          // Use numbered keys to guarantee uniqueness, then map back
          const fieldMap: Record<string, typeof pFields[0]> = {}
          const fieldList = pFields
            .map((f, idx) => {
              const safeKey = `field_${idx + 1}`
              fieldMap[safeKey] = f
              const limit = f.max_length > 0 ? ` (MAX ${f.max_length} characters!)` : ''
              return `${idx + 1}. [${safeKey}]: "${f.value}"${limit}`
            })
            .join('\n')

          const srcLangName = args.sourceLang && args.sourceLang !== 'en'
            ? args.sourceLang
            : 'English'

          const userPrompt = `Translate these ${platformLabel} listing texts from ${srcLangName} to ${lang.name} (${lang.code}).
Return a JSON object where keys are field_1, field_2, etc. and values are the translated strings.

${fieldList}`

          let parsed: Record<string, string> | null = null
          try {
            parsed = await translateFields(
              engine,
              pFields.map((f, idx) => ({ key: `field_${idx + 1}`, value: f.value, max_length: f.max_length })),
              lang,
              systemPrompt,
              userPrompt,
              8192,
            )
          } catch (langErr: any) {
            console.error(`[ai:translate] Error for ${lang.name} (${platform}):`, langErr.message)
          }

          if (parsed) {
            for (const [safeKey, f] of Object.entries(fieldMap)) {
              if (parsed[safeKey]) {
                allTranslations.push({
                  field_id: f.id,
                  lang_code: lang.code,
                  translated_text: parsed[safeKey],
                })
              }
            }
          }

          completed++
          mainWindow?.webContents.send('translate:progress', {
            completed,
            total: totalSteps,
            currentLang: `${lang.name} (${platform === 'apple' ? 'iOS' : 'Android'})`,
          })
        }
      }

      saveFieldTranslations(allTranslations)
      return { success: true, count: allTranslations.length }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      console.error('[ai:translate] Error:', msg)
      return { success: false, error: msg }
    }
  })

  // ══════════════════════════════════════════
  // AI TRANSLATE KEYWORDS
  // ══════════════════════════════════════════
  ipcMain.handle('ai:translateKeywords', async (_, args: {
    keywords: { id: number; keyword: string }[],
    languages: { code: string; name: string }[],
    sourceLang?: string,
  }) => {
    try {
      const { instance: engine } = getEngineFromSettings()
      const allTranslations: { keyword_id: number; lang_code: string; translated_keyword: string }[] = []
      const srcLangName = args.sourceLang && args.sourceLang !== 'en' ? args.sourceLang : 'English'

      const systemPrompt = `You are an ASO (App Store Optimization) keyword localization specialist.

CRITICAL RULES:
- Do NOT translate keywords literally. LOCALIZE them for the target market's app store search behavior.
- Focus on what REAL USERS in the target locale would actually type when searching for this type of app.
- If the original keyword is commonly searched as-is in that locale (e.g. English tech terms), keep it unchanged.
- Keep keywords short, concise, and search-friendly. Prioritize high-volume search terms.
- NEVER use hyphens (-), en-dashes, or em-dashes in keywords. This is a strict requirement.
- Use professional terminology appropriate for the target market.
- Return ONLY a valid JSON object where keys are the original keywords (from ${srcLangName}) and values are the localized keywords.
- No markdown, no code fences, no explanations.`

      for (let i = 0; i < args.languages.length; i++) {
        const lang = args.languages[i]

        const kwList = args.keywords.map((k, idx) => `${idx + 1}. "${k.keyword}"`).join('\n')

        const userPrompt = `Localize these app store keywords for ${lang.name} (${lang.code}) market:

${kwList}`

        let parsed: Record<string, string> | null = null
        try {
          parsed = await translateKeywordsBatch(
            engine,
            args.keywords.map(k => ({ keyword: k.keyword })),
            lang,
            systemPrompt,
            userPrompt,
            4096,
          )
        } catch (langErr) {
          console.error(`[ai:translateKeywords] Error for ${lang.name}:`, langErr instanceof Error ? langErr.message : langErr)
        }

        if (parsed) {
          for (const k of args.keywords) {
            if (parsed[k.keyword]) {
              allTranslations.push({
                keyword_id: k.id,
                lang_code: lang.code,
                translated_keyword: parsed[k.keyword],
              })
            }
          }
        }

        mainWindow?.webContents.send('keyword:progress', {
          completed: i + 1,
          total: args.languages.length,
          currentLang: lang.name,
        })
      }

      saveKeywordTranslations(allTranslations)
      return { success: true, count: allTranslations.length }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  // ══════════════════════════════════════════
  // AI TRANSLATE SCREENSHOTS
  // ══════════════════════════════════════════
  ipcMain.handle('ai:translateScreenshots', async (_, args: {
    slots: { id: number; slot_key: string; english_text: string; max_length: number }[],
    languages: { code: string; name: string }[],
  }) => {
    try {
      const { instance: engine } = getEngineFromSettings()
      const allTranslations: { slot_id: number; lang_code: string; translated_text: string }[] = []

      const systemPrompt = `You are an expert at localizing app store screenshot marketing text.

RULES:
- These texts appear ON app store screenshots as marketing overlays.
- Keep them punchy, short, and impactful.
- Use marketing-friendly language.
- NEVER use hyphens (-) or dashes (\u2014, \u2013). Rephrase to avoid them.
- If a text has a MAX character limit, NEVER exceed it.
- Keep brand names untranslated.
- Return ONLY a valid JSON object. No markdown, no code fences, no explanations.`

      for (let i = 0; i < args.languages.length; i++) {
        const lang = args.languages[i]

        const slotList = args.slots
          .map((s, idx) => {
            const limit = s.max_length > 0 ? ` (MAX ${s.max_length} characters!)` : ''
            return `${idx + 1}. [${s.slot_key}]: "${s.english_text}"${limit}`
          })
          .join('\n')

        const userPrompt = `Translate these screenshot overlay texts to ${lang.name} (${lang.code}).
Return a JSON object where keys are the slot keys and values are translated strings.

${slotList}`

        const parsed = await translateFields(
          engine,
          args.slots.map(s => ({ key: s.slot_key, value: s.english_text, max_length: s.max_length })),
          lang,
          systemPrompt,
          userPrompt,
          4096,
        )

        if (parsed) {
          for (const s of args.slots) {
            if (parsed[s.slot_key]) {
              allTranslations.push({
                slot_id: s.id,
                lang_code: lang.code,
                translated_text: parsed[s.slot_key],
              })
            }
          }
        }

        mainWindow?.webContents.send('screenshot:progress', {
          completed: i + 1,
          total: args.languages.length,
          currentLang: lang.name,
        })
      }

      saveScreenshotTranslations(allTranslations)
      return { success: true, count: allTranslations.length }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  // ══════════════════════════════════════════
  // EXPORT
  // ══════════════════════════════════════════
  ipcMain.handle('export:appleStrings', async (_, args: {
    fields: { key: string; translated_text: string }[],
    langCode: string,
  }) => {
    const result = await dialog.showSaveDialog(mainWindow!, {
      defaultPath: `${args.langCode}.strings`,
      filters: [{ name: 'Strings File', extensions: ['strings'] }],
    })
    if (result.canceled || !result.filePath) return { success: false }
    const content = args.fields.map(f => `"${f.key}" = "${f.translated_text.replace(/"/g, '\\"')}";`).join('\n')
    writeFileSync(result.filePath, content, 'utf-8')
    return { success: true, path: result.filePath }
  })

  ipcMain.handle('export:googleCsv', async (_, args: {
    fields: { key: string; translated_text: string }[],
    langCode: string,
  }) => {
    const result = await dialog.showSaveDialog(mainWindow!, {
      defaultPath: `${args.langCode}.csv`,
      filters: [{ name: 'CSV File', extensions: ['csv'] }],
    })
    if (result.canceled || !result.filePath) return { success: false }
    const header = 'locale,field,value'
    const rows = args.fields.map(f => `${args.langCode},"${f.key}","${f.translated_text.replace(/"/g, '""')}"`)
    writeFileSync(result.filePath, [header, ...rows].join('\n'), 'utf-8')
    return { success: true, path: result.filePath }
  })

  ipcMain.handle('export:json', async (_, args: {
    data: Record<string, any>,
    defaultName: string,
  }) => {
    const result = await dialog.showSaveDialog(mainWindow!, {
      defaultPath: args.defaultName || 'translations.json',
      filters: [{ name: 'JSON File', extensions: ['json'] }],
    })
    if (result.canceled || !result.filePath) return { success: false }
    writeFileSync(result.filePath, JSON.stringify(args.data, null, 2), 'utf-8')
    return { success: true, path: result.filePath }
  })

  ipcMain.handle('export:zipAll', async (_, args: {
    format: 'strings' | 'csv' | 'json',
    languages: Record<string, { key: string; translated_text: string }[]>,
    appName: string,
  }) => {
    const result = await dialog.showSaveDialog(mainWindow!, {
      defaultPath: `${args.appName}-translations.zip`,
      filters: [{ name: 'ZIP File', extensions: ['zip'] }],
    })
    if (result.canceled || !result.filePath) return { success: false }

    const outDir = result.filePath.replace('.zip', '')
    mkdirSync(outDir, { recursive: true })

    for (const [langCode, fields] of Object.entries(args.languages)) {
      let content = ''
      let ext = ''
      if (args.format === 'strings') {
        ext = 'strings'
        content = fields.map(f => `"${f.key}" = "${f.translated_text.replace(/"/g, '\\"')}";`).join('\n')
      } else if (args.format === 'csv') {
        ext = 'csv'
        const header = 'locale,field,value'
        const rows = fields.map(f => `${langCode},"${f.key}","${f.translated_text.replace(/"/g, '""')}"`)
        content = [header, ...rows].join('\n')
      } else {
        ext = 'json'
        const obj: Record<string, string> = {}
        for (const f of fields) obj[f.key] = f.translated_text
        content = JSON.stringify(obj, null, 2)
      }
      writeFileSync(join(outDir, `${langCode}.${ext}`), content, 'utf-8')
    }

    return { success: true, path: outDir }
  })

  // ══ OPEN RESOURCE WINDOW ══
  ipcMain.handle('open:resource', (_, url: string, title: string) => {
    const resourceWin = new BrowserWindow({
      width: 1000,
      height: 700,
      minWidth: 600,
      minHeight: 400,
      title,
      icon: nativeImage.createFromPath(getIconPath()),
      backgroundColor: '#ffffff',
      autoHideMenuBar: true,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
      },
    })
    resourceWin.loadURL(url)
  })

  createWindow()
})

app.on('window-all-closed', () => {
  app.quit()
})
