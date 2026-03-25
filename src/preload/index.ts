import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('api', {
  // Settings
  getSettings: () => ipcRenderer.invoke('settings:getAll'),
  getSetting: (key: string) => ipcRenderer.invoke('settings:get', key),
  setSetting: (key: string, value: string) => ipcRenderer.invoke('settings:set', key, value),

  // Apps
  getApps: () => ipcRenderer.invoke('db:getApps'),
  createApp: (name: string, platforms: string[], iconEmoji: string, brandNames: string[]) =>
    ipcRenderer.invoke('db:createApp', name, platforms, iconEmoji, brandNames),
  renameApp: (id: number, name: string) => ipcRenderer.invoke('db:renameApp', id, name),
  updateAppBrands: (id: number, brandNames: string[]) => ipcRenderer.invoke('db:updateAppBrands', id, brandNames),
  updateAppSourceLang: (id: number, sourceLang: string) => ipcRenderer.invoke('db:updateAppSourceLang', id, sourceLang),
  deleteApp: (id: number) => ipcRenderer.invoke('db:deleteApp', id),
  getAppDetail: (id: number) => ipcRenderer.invoke('db:getAppDetail', id),

  // Fields
  getFields: (appId: number, platform?: string) => ipcRenderer.invoke('db:getFields', appId, platform),
  addField: (appId: number, platform: string, fieldType: string, key: string, value: string, maxLength: number) =>
    ipcRenderer.invoke('db:addField', appId, platform, fieldType, key, value, maxLength),
  updateField: (id: number, key: string, value: string, maxLength: number) =>
    ipcRenderer.invoke('db:updateField', id, key, value, maxLength),
  deleteField: (id: number) => ipcRenderer.invoke('db:deleteField', id),

  // Field Translations
  getFieldTranslations: (fieldIds: number[]) => ipcRenderer.invoke('db:getFieldTranslations', fieldIds),
  saveFieldTranslations: (translations: any[]) => ipcRenderer.invoke('db:saveFieldTranslations', translations),
  getTranslationProgress: (appId: number) => ipcRenderer.invoke('db:getTranslationProgress', appId),

  // Keywords
  getKeywords: (appId: number, platform?: string) => ipcRenderer.invoke('db:getKeywords', appId, platform),
  addKeyword: (appId: number, keyword: string, platform?: string) => ipcRenderer.invoke('db:addKeyword', appId, keyword, platform),
  updateKeyword: (id: number, keyword: string) => ipcRenderer.invoke('db:updateKeyword', id, keyword),
  deleteKeyword: (id: number) => ipcRenderer.invoke('db:deleteKeyword', id),
  getKeywordTranslations: (keywordIds: number[]) => ipcRenderer.invoke('db:getKeywordTranslations', keywordIds),
  saveKeywordTranslations: (translations: any[]) => ipcRenderer.invoke('db:saveKeywordTranslations', translations),

  // Screenshot Slots
  getScreenshotSlots: (appId: number, platform?: string) => ipcRenderer.invoke('db:getScreenshotSlots', appId, platform),
  addScreenshotSlot: (appId: number, platform: string, name: string, key: string, text: string, maxLen: number) =>
    ipcRenderer.invoke('db:addScreenshotSlot', appId, platform, name, key, text, maxLen),
  updateScreenshotSlot: (id: number, name: string, key: string, text: string, maxLen: number) =>
    ipcRenderer.invoke('db:updateScreenshotSlot', id, name, key, text, maxLen),
  deleteScreenshotSlot: (id: number) => ipcRenderer.invoke('db:deleteScreenshotSlot', id),
  getScreenshotTranslations: (slotIds: number[]) => ipcRenderer.invoke('db:getScreenshotTranslations', slotIds),
  saveScreenshotTranslations: (translations: any[]) => ipcRenderer.invoke('db:saveScreenshotTranslations', translations),

  // AI
  translate: (args: any) => ipcRenderer.invoke('ai:translate', args),
  translateKeywords: (args: any) => ipcRenderer.invoke('ai:translateKeywords', args),
  translateScreenshots: (args: any) => ipcRenderer.invoke('ai:translateScreenshots', args),

  // Export
  exportAppleStrings: (args: any) => ipcRenderer.invoke('export:appleStrings', args),
  exportGoogleCsv: (args: any) => ipcRenderer.invoke('export:googleCsv', args),
  exportJson: (args: any) => ipcRenderer.invoke('export:json', args),
  exportZipAll: (args: any) => ipcRenderer.invoke('export:zipAll', args),

  // Resource window
  openResource: (url: string, title: string) => ipcRenderer.invoke('open:resource', url, title),

  // Progress events (proper cleanup with specific listener reference)
  onTranslateProgress: (cb: (data: any) => void) => {
    const handler = (_: any, data: any) => cb(data)
    ipcRenderer.on('translate:progress', handler)
    return () => ipcRenderer.removeListener('translate:progress', handler)
  },
  onKeywordProgress: (cb: (data: any) => void) => {
    const handler = (_: any, data: any) => cb(data)
    ipcRenderer.on('keyword:progress', handler)
    return () => ipcRenderer.removeListener('keyword:progress', handler)
  },
  onScreenshotProgress: (cb: (data: any) => void) => {
    const handler = (_: any, data: any) => cb(data)
    ipcRenderer.on('screenshot:progress', handler)
    return () => ipcRenderer.removeListener('screenshot:progress', handler)
  },
})
