import { app } from 'electron'
import { join } from 'path'
import { existsSync, readFileSync, writeFileSync, copyFileSync } from 'fs'
import initSqlJs, { Database } from 'sql.js'

let db: Database
let dbPath: string

const CURRENT_SCHEMA_VERSION = 7

export async function initDatabase() {
  const SQL = await initSqlJs()
  dbPath = join(app.getPath('userData'), 'aso-localization.db')

  const isNewInstall = !existsSync(dbPath)

  if (!isNewInstall) {
    const backupPath = dbPath + '.backup-' + Date.now()
    try { copyFileSync(dbPath, backupPath) } catch (_) {}
    const buffer = readFileSync(dbPath)
    db = new SQL.Database(buffer)
  } else {
    db = new SQL.Database()
  }

  db.run(`CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)`)

  if (isNewInstall) {
    // Fresh install — create final schema directly
    createFreshSchema()
  } else {
    // Existing install — run incremental migrations
    const versionRows = all("SELECT value FROM meta WHERE key = 'schema_version'")
    const version = versionRows.length > 0 ? parseInt(versionRows[0].value) : 0

    if (version < 1) migrateToV1()
    if (version < 2) migrateToV2()
    if (version < 3) migrateToV3()
    if (version < 4) migrateToV4()
    if (version < 5) migrateToV5()
    if (version < 6) migrateToV6()
    if (version < 7) migrateToV7()
  }

  save()
  console.log(`[db] Database ready at ${dbPath} (v${CURRENT_SCHEMA_VERSION}, ${isNewInstall ? 'fresh' : 'existing'})`)
}

function createFreshSchema() {
  // Apps
  db.run(`CREATE TABLE IF NOT EXISTS apps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    bundle_id TEXT DEFAULT '',
    icon_emoji TEXT DEFAULT '',
    brand_names TEXT DEFAULT '[]',
    source_lang TEXT DEFAULT 'en',
    created_at TEXT DEFAULT (datetime('now'))
  )`)

  // App platforms
  db.run(`CREATE TABLE IF NOT EXISTS app_platforms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    app_id INTEGER NOT NULL,
    platform TEXT NOT NULL,
    UNIQUE(app_id, platform)
  )`)

  // Fields
  db.run(`CREATE TABLE IF NOT EXISTS fields (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    app_id INTEGER NOT NULL,
    platform TEXT NOT NULL DEFAULT 'apple',
    field_type TEXT NOT NULL DEFAULT 'custom',
    key TEXT NOT NULL,
    value TEXT NOT NULL DEFAULT '',
    max_length INTEGER DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  )`)

  // Field translations
  db.run(`CREATE TABLE IF NOT EXISTS field_translations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    field_id INTEGER NOT NULL,
    lang_code TEXT NOT NULL,
    translated_text TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(field_id, lang_code)
  )`)

  // Keywords (with platform)
  db.run(`CREATE TABLE IF NOT EXISTS keywords (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    app_id INTEGER NOT NULL,
    keyword TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    platform TEXT DEFAULT 'apple',
    created_at TEXT DEFAULT (datetime('now'))
  )`)

  // Keyword translations
  db.run(`CREATE TABLE IF NOT EXISTS keyword_translations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    keyword_id INTEGER NOT NULL,
    lang_code TEXT NOT NULL,
    translated_keyword TEXT NOT NULL,
    UNIQUE(keyword_id, lang_code)
  )`)

  // Settings
  db.run(`CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`)

  db.run(`INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', '${CURRENT_SCHEMA_VERSION}')`)
}

function migrateToV1() {
  // Original schema tables
  db.run(`
    CREATE TABLE IF NOT EXISTS workspaces (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)
  db.run(`
    CREATE TABLE IF NOT EXISTS variables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workspace_id INTEGER NOT NULL,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      max_length INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)
  try { db.run('ALTER TABLE variables ADD COLUMN max_length INTEGER DEFAULT 0') } catch (_) {}
  db.run(`
    CREATE TABLE IF NOT EXISTS translations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      variable_id INTEGER NOT NULL,
      lang_code TEXT NOT NULL,
      translated_text TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(variable_id, lang_code)
    )
  `)
  db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', '1')")
}

function migrateToV2() {
  // ── Apps table ──
  db.run(`
    CREATE TABLE IF NOT EXISTS apps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      bundle_id TEXT DEFAULT '',
      icon_emoji TEXT DEFAULT '📱',
      brand_names TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)

  // ── App platforms ──
  db.run(`
    CREATE TABLE IF NOT EXISTS app_platforms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      app_id INTEGER NOT NULL,
      platform TEXT NOT NULL,
      UNIQUE(app_id, platform)
    )
  `)

  // ── Fields (new variables with platform awareness) ──
  db.run(`
    CREATE TABLE IF NOT EXISTS fields (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      app_id INTEGER NOT NULL,
      platform TEXT NOT NULL DEFAULT 'apple',
      field_type TEXT NOT NULL DEFAULT 'custom',
      key TEXT NOT NULL,
      value TEXT NOT NULL DEFAULT '',
      max_length INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)

  // ── Field translations (reuses same structure) ──
  db.run(`
    CREATE TABLE IF NOT EXISTS field_translations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      field_id INTEGER NOT NULL,
      lang_code TEXT NOT NULL,
      translated_text TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(field_id, lang_code)
    )
  `)

  // ── Keywords ──
  db.run(`
    CREATE TABLE IF NOT EXISTS keywords (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      app_id INTEGER NOT NULL,
      keyword TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)

  db.run(`
    CREATE TABLE IF NOT EXISTS keyword_translations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      keyword_id INTEGER NOT NULL,
      lang_code TEXT NOT NULL,
      translated_keyword TEXT NOT NULL,
      UNIQUE(keyword_id, lang_code)
    )
  `)

  // ── Screenshot slots ──
  db.run(`
    CREATE TABLE IF NOT EXISTS screenshot_slots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      app_id INTEGER NOT NULL,
      platform TEXT NOT NULL DEFAULT 'apple',
      screenshot_name TEXT NOT NULL,
      slot_key TEXT NOT NULL,
      english_text TEXT NOT NULL DEFAULT '',
      max_length INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)

  db.run(`
    CREATE TABLE IF NOT EXISTS screenshot_translations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot_id INTEGER NOT NULL,
      lang_code TEXT NOT NULL,
      translated_text TEXT NOT NULL,
      UNIQUE(slot_id, lang_code)
    )
  `)

  // ── Migrate old data: workspaces → apps, variables → fields ──
  const oldWs = all('SELECT * FROM workspaces')
  for (const ws of oldWs) {
    db.run('INSERT INTO apps (id, name, created_at) VALUES (?, ?, ?)', [ws.id, ws.name, ws.created_at])
    db.run("INSERT OR IGNORE INTO app_platforms (app_id, platform) VALUES (?, 'apple')", [ws.id])
    db.run("INSERT OR IGNORE INTO app_platforms (app_id, platform) VALUES (?, 'google')", [ws.id])

    const oldVars = all('SELECT * FROM variables WHERE workspace_id = ?', [ws.id])
    for (const v of oldVars) {
      db.run(
        "INSERT INTO fields (app_id, platform, field_type, key, value, max_length, sort_order, created_at) VALUES (?, 'apple', 'custom', ?, ?, ?, ?, ?)",
        [ws.id, v.key, v.value, v.max_length || 0, v.sort_order || 0, v.created_at]
      )
      const newFieldId = scalar('SELECT last_insert_rowid() as id', [], 0)
      // Migrate translations
      const oldTrans = all('SELECT * FROM translations WHERE variable_id = ?', [v.id])
      for (const t of oldTrans) {
        db.run(
          `INSERT OR IGNORE INTO field_translations (field_id, lang_code, translated_text, created_at) VALUES (?, ?, ?, ?)`,
          [newFieldId, t.lang_code, t.translated_text, t.created_at]
        )
      }
    }
  }

  db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', '2')")
}

function migrateToV4() {
  // Add platform column to keywords table
  try { db.run("ALTER TABLE keywords ADD COLUMN platform TEXT DEFAULT 'apple'") } catch (_) {}
  // Remove old Keywords fields from Apple (now handled by ASO Keywords section)
  const kwFields = all("SELECT id FROM fields WHERE field_type = 'keywords'")
  for (const f of kwFields) {
    db.run('DELETE FROM field_translations WHERE field_id = ?', [f.id])
  }
  db.run("DELETE FROM fields WHERE field_type = 'keywords'")
  db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', '4')")
}

function migrateToV7() {
  const whatsNewFields = all("SELECT id FROM fields WHERE field_type = 'whats_new'")
  for (const f of whatsNewFields) {
    db.run('DELETE FROM field_translations WHERE field_id = ?', [f.id])
  }
  db.run("DELETE FROM fields WHERE field_type = 'whats_new'")
  db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', '7')")
}

function migrateToV6() {
  try { db.run("ALTER TABLE apps ADD COLUMN source_lang TEXT DEFAULT 'en'") } catch (_) {}
  db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', '6')")
}

function migrateToV5() {
  // Remove Keywords fields from all apps (handled by ASO Keywords section now)
  const kwFields = all("SELECT id FROM fields WHERE field_type = 'keywords'")
  for (const f of kwFields) {
    db.run('DELETE FROM field_translations WHERE field_id = ?', [f.id])
  }
  db.run("DELETE FROM fields WHERE field_type = 'keywords'")
  db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', '5')")
}

function migrateToV3() {
  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `)
  db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', '3')")
}

function save() {
  const data = db.export()
  writeFileSync(dbPath, Buffer.from(data))
}

function all(sql: string, params: any[] = []): Record<string, any>[] {
  try {
    const stmt = db.prepare(sql)
    if (params.length) stmt.bind(params)
    const results: Record<string, any>[] = []
    while (stmt.step()) {
      results.push(stmt.getAsObject())
    }
    stmt.free()
    return results
  } catch (err) {
    console.error('[db:all] SQL error:', err)
    return []
  }
}

function scalar(sql: string, params: any[] = [], defaultVal: any = 0): any {
  const rows = all(sql, params)
  if (rows.length === 0) return defaultVal
  const keys = Object.keys(rows[0])
  return keys.length > 0 ? rows[0][keys[0]] : defaultVal
}

function run(sql: string, params: any[] = []) {
  try {
    db.run(sql, params)
    save()
  } catch (err) {
    console.error('[db:run] SQL error:', err)
  }
}

// ══════════════════════════════════════════
// APPS
// ══════════════════════════════════════════

export function getApps() {
  const apps = all('SELECT * FROM apps ORDER BY created_at DESC')
  return apps.map(a => {
    const platforms = all('SELECT platform FROM app_platforms WHERE app_id = ?', [a.id]).map(p => p.platform)
    const fieldCount = scalar('SELECT COUNT(*) as cnt FROM fields WHERE app_id = ? AND value != ""', [a.id], 0)
    return { ...a, platforms, field_count: fieldCount }
  })
}

export function createApp(name: string, platforms: string[], iconEmoji: string = '📱', brandNames: string[] = []) {
  // Don't use run() here — it calls save() which can reset last_insert_rowid()
  db.run('INSERT INTO apps (name, icon_emoji, brand_names) VALUES (?, ?, ?)', [name, iconEmoji, JSON.stringify(brandNames)])
  const appId = scalar('SELECT last_insert_rowid() as id', [], 0)

  for (const platform of platforms) {
    db.run('INSERT INTO app_platforms (app_id, platform) VALUES (?, ?)', [appId, platform])
  }

  // Auto-create template fields
  createTemplateFields(appId, platforms)

  // Single save at the end — after everything is inserted
  save()

  return { id: appId, name }
}

function createTemplateFields(appId: number, platforms: string[]) {
  const appleFields = [
    { field_type: 'app_name', key: 'App Name', max_length: 30 },
    { field_type: 'subtitle', key: 'Subtitle', max_length: 30 },
    { field_type: 'description', key: 'Description', max_length: 4000 },
    { field_type: 'promotional_text', key: 'Promotional Text', max_length: 170 },
  ]
  const googleFields = [
    { field_type: 'app_name', key: 'App Name', max_length: 30 },
    { field_type: 'short_description', key: 'Short Description', max_length: 80 },
    { field_type: 'description', key: 'Description', max_length: 4000 },
  ]

  let order = 0
  if (platforms.includes('apple')) {
    for (const f of appleFields) {
      order++
      db.run(
        'INSERT INTO fields (app_id, platform, field_type, key, value, max_length, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [appId, 'apple', f.field_type, f.key, '', f.max_length, order]
      )
    }
  }
  if (platforms.includes('google')) {
    for (const f of googleFields) {
      order++
      db.run(
        'INSERT INTO fields (app_id, platform, field_type, key, value, max_length, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [appId, 'google', f.field_type, f.key, '', f.max_length, order]
      )
    }
  }
  // save() called by parent createApp()
}

export function renameApp(id: number, name: string) {
  run('UPDATE apps SET name = ? WHERE id = ?', [name, id])
}

export function updateAppBrands(id: number, brandNames: string[]) {
  run('UPDATE apps SET brand_names = ? WHERE id = ?', [JSON.stringify(brandNames), id])
}

export function updateAppSourceLang(id: number, sourceLang: string) {
  run('UPDATE apps SET source_lang = ? WHERE id = ?', [sourceLang, id])
}

export function deleteApp(id: number) {
  // Manual cascade
  const fields = all('SELECT id FROM fields WHERE app_id = ?', [id])
  for (const f of fields) {
    db.run('DELETE FROM field_translations WHERE field_id = ?', [f.id])
  }
  const kws = all('SELECT id FROM keywords WHERE app_id = ?', [id])
  for (const k of kws) {
    db.run('DELETE FROM keyword_translations WHERE keyword_id = ?', [k.id])
  }
  const slots = all('SELECT id FROM screenshot_slots WHERE app_id = ?', [id])
  for (const s of slots) {
    db.run('DELETE FROM screenshot_translations WHERE slot_id = ?', [s.id])
  }
  db.run('DELETE FROM fields WHERE app_id = ?', [id])
  db.run('DELETE FROM keywords WHERE app_id = ?', [id])
  db.run('DELETE FROM screenshot_slots WHERE app_id = ?', [id])
  db.run('DELETE FROM app_platforms WHERE app_id = ?', [id])
  run('DELETE FROM apps WHERE id = ?', [id])
}

export function getAppDetail(id: number) {
  const apps = all('SELECT * FROM apps WHERE id = ?', [id])
  if (apps.length === 0) return null
  const a = apps[0]
  const platforms = all('SELECT platform FROM app_platforms WHERE app_id = ?', [id]).map(p => p.platform)
  return { ...a, platforms }
}

// ══════════════════════════════════════════
// FIELDS
// ══════════════════════════════════════════

export function getFields(appId: number, platform?: string) {
  if (platform) {
    return all('SELECT * FROM fields WHERE app_id = ? AND platform = ? ORDER BY sort_order, id', [appId, platform])
  }
  return all('SELECT * FROM fields WHERE app_id = ? ORDER BY platform, sort_order, id', [appId])
}

export function addField(appId: number, platform: string, fieldType: string, key: string, value: string, maxLength: number = 0) {
  const order = (scalar('SELECT MAX(sort_order) as m FROM fields WHERE app_id = ? AND platform = ?', [appId, platform], 0) || 0) + 1
  run('INSERT INTO fields (app_id, platform, field_type, key, value, max_length, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [appId, platform, fieldType, key, value, maxLength, order])
  const id = scalar('SELECT last_insert_rowid() as id', [], 0)
  return { id, app_id: appId, platform, field_type: fieldType, key, value, max_length: maxLength, sort_order: order }
}

export function updateField(id: number, key: string, value: string, maxLength: number = 0) {
  run('UPDATE fields SET key = ?, value = ?, max_length = ? WHERE id = ?', [key, value, maxLength, id])
}

export function deleteField(id: number) {
  db.run('DELETE FROM field_translations WHERE field_id = ?', [id])
  run('DELETE FROM fields WHERE id = ?', [id])
}

// ══════════════════════════════════════════
// FIELD TRANSLATIONS
// ══════════════════════════════════════════

export function getFieldTranslations(fieldIds: number[]) {
  if (fieldIds.length === 0) return []
  const placeholders = fieldIds.map(() => '?').join(',')
  return all(
    `SELECT * FROM field_translations WHERE field_id IN (${placeholders}) ORDER BY field_id, lang_code`,
    fieldIds
  )
}

export function saveFieldTranslations(translations: { field_id: number; lang_code: string; translated_text: string }[]) {
  for (const t of translations) {
    db.run(
      `INSERT INTO field_translations (field_id, lang_code, translated_text)
       VALUES (?, ?, ?)
       ON CONFLICT(field_id, lang_code) DO UPDATE SET
         translated_text = excluded.translated_text,
         created_at = datetime('now')`,
      [t.field_id, t.lang_code, t.translated_text]
    )
  }
  save()
}

export function getTranslationProgress(appId: number) {
  // Returns { lang_code, translated, total } for each language that has at least one translation
  const totalFields = scalar('SELECT COUNT(*) as cnt FROM fields WHERE app_id = ? AND value != ""', [appId], 0)
  const progress = all(`
    SELECT ft.lang_code, COUNT(*) as translated
    FROM field_translations ft
    JOIN fields f ON f.id = ft.field_id
    WHERE f.app_id = ? AND f.value != ''
    GROUP BY ft.lang_code
    ORDER BY ft.lang_code
  `, [appId])
  return progress.map(p => ({ ...p, total: totalFields }))
}

// ══════════════════════════════════════════
// KEYWORDS
// ══════════════════════════════════════════

export function getKeywords(appId: number, platform?: string) {
  if (platform) {
    return all('SELECT * FROM keywords WHERE app_id = ? AND platform = ? ORDER BY sort_order, id', [appId, platform])
  }
  return all('SELECT * FROM keywords WHERE app_id = ? ORDER BY platform, sort_order, id', [appId])
}

export function addKeyword(appId: number, keyword: string, platform: string = 'apple') {
  const order = (scalar('SELECT MAX(sort_order) as m FROM keywords WHERE app_id = ? AND platform = ?', [appId, platform], 0) || 0) + 1
  run('INSERT INTO keywords (app_id, keyword, sort_order, platform) VALUES (?, ?, ?, ?)', [appId, keyword, order, platform])
  const id = scalar('SELECT last_insert_rowid() as id', [], 0)
  return { id, app_id: appId, keyword, sort_order: order, platform }
}

export function updateKeyword(id: number, keyword: string) {
  run('UPDATE keywords SET keyword = ? WHERE id = ?', [keyword, id])
}

export function deleteKeyword(id: number) {
  db.run('DELETE FROM keyword_translations WHERE keyword_id = ?', [id])
  run('DELETE FROM keywords WHERE id = ?', [id])
}

export function getKeywordTranslations(keywordIds: number[]) {
  if (keywordIds.length === 0) return []
  const placeholders = keywordIds.map(() => '?').join(',')
  return all(
    `SELECT * FROM keyword_translations WHERE keyword_id IN (${placeholders}) ORDER BY keyword_id, lang_code`,
    keywordIds
  )
}

export function saveKeywordTranslations(translations: { keyword_id: number; lang_code: string; translated_keyword: string }[]) {
  for (const t of translations) {
    db.run(
      `INSERT INTO keyword_translations (keyword_id, lang_code, translated_keyword)
       VALUES (?, ?, ?)
       ON CONFLICT(keyword_id, lang_code) DO UPDATE SET
         translated_keyword = excluded.translated_keyword`,
      [t.keyword_id, t.lang_code, t.translated_keyword]
    )
  }
  save()
}

// ══════════════════════════════════════════
// SCREENSHOT SLOTS
// ══════════════════════════════════════════

export function getScreenshotSlots(appId: number, platform?: string) {
  if (platform) {
    return all('SELECT * FROM screenshot_slots WHERE app_id = ? AND platform = ? ORDER BY sort_order, id', [appId, platform])
  }
  return all('SELECT * FROM screenshot_slots WHERE app_id = ? ORDER BY platform, sort_order, id', [appId])
}

export function addScreenshotSlot(appId: number, platform: string, screenshotName: string, slotKey: string, englishText: string, maxLength: number = 0) {
  const order = (scalar('SELECT MAX(sort_order) as m FROM screenshot_slots WHERE app_id = ?', [appId], 0) || 0) + 1
  run('INSERT INTO screenshot_slots (app_id, platform, screenshot_name, slot_key, english_text, max_length, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [appId, platform, screenshotName, slotKey, englishText, maxLength, order])
  const id = scalar('SELECT last_insert_rowid() as id', [], 0)
  return { id, app_id: appId, platform, screenshot_name: screenshotName, slot_key: slotKey, english_text: englishText, max_length: maxLength, sort_order: order }
}

export function updateScreenshotSlot(id: number, screenshotName: string, slotKey: string, englishText: string, maxLength: number = 0) {
  run('UPDATE screenshot_slots SET screenshot_name = ?, slot_key = ?, english_text = ?, max_length = ? WHERE id = ?',
    [screenshotName, slotKey, englishText, maxLength, id])
}

export function deleteScreenshotSlot(id: number) {
  db.run('DELETE FROM screenshot_translations WHERE slot_id = ?', [id])
  run('DELETE FROM screenshot_slots WHERE id = ?', [id])
}

export function getScreenshotTranslations(slotIds: number[]) {
  if (slotIds.length === 0) return []
  const placeholders = slotIds.map(() => '?').join(',')
  return all(
    `SELECT * FROM screenshot_translations WHERE slot_id IN (${placeholders}) ORDER BY slot_id, lang_code`,
    slotIds
  )
}

export function saveScreenshotTranslations(translations: { slot_id: number; lang_code: string; translated_text: string }[]) {
  for (const t of translations) {
    db.run(
      `INSERT INTO screenshot_translations (slot_id, lang_code, translated_text)
       VALUES (?, ?, ?)
       ON CONFLICT(slot_id, lang_code) DO UPDATE SET
         translated_text = excluded.translated_text`,
      [t.slot_id, t.lang_code, t.translated_text]
    )
  }
  save()
}

// ══════════════════════════════════════════
// SETTINGS
// ══════════════════════════════════════════

export function getSetting(key: string): string | null {
  const rows = all('SELECT value FROM settings WHERE key = ?', [key])
  return rows.length > 0 ? rows[0].value : null
}

export function setSetting(key: string, value: string) {
  run("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", [key, value])
}

export function getAllSettings(): Record<string, string> {
  const rows = all('SELECT key, value FROM settings')
  const result: Record<string, string> = {}
  for (const r of rows) result[r.key] = r.value
  return result
}

// ══════════════════════════════════════════
// LEGACY COMPAT (keep old translation functions working during migration)
// ══════════════════════════════════════════

export function getTranslations(variableIds: number[]) {
  return getFieldTranslations(variableIds)
}

export function saveTranslations(translations: { variable_id: number; lang_code: string; translated_text: string }[]) {
  saveFieldTranslations(translations.map(t => ({ field_id: t.variable_id, lang_code: t.lang_code, translated_text: t.translated_text })))
}
