export interface Language {
  code: string
  name: string
  native: string
  flag: string
  cc: string
  region: string
}

export const REGIONS = [
  { id: 'americas', name: 'Americas' },
  { id: 'europe', name: 'Europe' },
  { id: 'asia', name: 'Asia & Pacific' },
  { id: 'middle_east', name: 'Middle East & Africa' },
]

export const ALL_LANGUAGES: Language[] = [
  // Americas
  { code: 'en', name: 'English', native: 'English', flag: '', cc: 'us', region: 'americas' },
  { code: 'es', name: 'Spanish', native: 'Espa\u00F1ol', flag: '', cc: 'es', region: 'americas' },
  { code: 'pt', name: 'Portuguese (Brazil)', native: 'Portugu\u00EAs', flag: '', cc: 'br', region: 'americas' },
  { code: 'fr', name: 'French', native: 'Fran\u00E7ais', flag: '', cc: 'fr', region: 'americas' },

  // Europe
  { code: 'de', name: 'German', native: 'Deutsch', flag: '', cc: 'de', region: 'europe' },
  { code: 'it', name: 'Italian', native: 'Italiano', flag: '', cc: 'it', region: 'europe' },
  { code: 'pt-PT', name: 'Portuguese (Portugal)', native: 'Portugu\u00EAs (PT)', flag: '', cc: 'pt', region: 'europe' },
  { code: 'nl', name: 'Dutch', native: 'Nederlands', flag: '', cc: 'nl', region: 'europe' },
  { code: 'pl', name: 'Polish', native: 'Polski', flag: '', cc: 'pl', region: 'europe' },
  { code: 'tr', name: 'Turkish', native: 'T\u00FCrk\u00E7e', flag: '', cc: 'tr', region: 'europe' },
  { code: 'ru', name: 'Russian', native: '\u0420\u0443\u0441\u0441\u043A\u0438\u0439', flag: '', cc: 'ru', region: 'europe' },
  { code: 'uk', name: 'Ukrainian', native: '\u0423\u043A\u0440\u0430\u0457\u043D\u0441\u044C\u043A\u0430', flag: '', cc: 'ua', region: 'europe' },
  { code: 'sv', name: 'Swedish', native: 'Svenska', flag: '', cc: 'se', region: 'europe' },
  { code: 'da', name: 'Danish', native: 'Dansk', flag: '', cc: 'dk', region: 'europe' },
  { code: 'no', name: 'Norwegian', native: 'Norsk', flag: '', cc: 'no', region: 'europe' },
  { code: 'fi', name: 'Finnish', native: 'Suomi', flag: '', cc: 'fi', region: 'europe' },
  { code: 'el', name: 'Greek', native: '\u0395\u03BB\u03BB\u03B7\u03BD\u03B9\u03BA\u03AC', flag: '', cc: 'gr', region: 'europe' },
  { code: 'cs', name: 'Czech', native: '\u010Ce\u0161tina', flag: '', cc: 'cz', region: 'europe' },
  { code: 'sk', name: 'Slovak', native: 'Sloven\u010Dina', flag: '', cc: 'sk', region: 'europe' },
  { code: 'ro', name: 'Romanian', native: 'Rom\u00E2n\u0103', flag: '', cc: 'ro', region: 'europe' },
  { code: 'hu', name: 'Hungarian', native: 'Magyar', flag: '', cc: 'hu', region: 'europe' },
  { code: 'bg', name: 'Bulgarian', native: '\u0411\u044A\u043B\u0433\u0430\u0440\u0441\u043A\u0438', flag: '', cc: 'bg', region: 'europe' },
  { code: 'hr', name: 'Croatian', native: 'Hrvatski', flag: '', cc: 'hr', region: 'europe' },
  { code: 'sr', name: 'Serbian', native: 'Srpski', flag: '', cc: 'rs', region: 'europe' },
  { code: 'sl', name: 'Slovenian', native: 'Sloven\u0161\u010Dina', flag: '', cc: 'si', region: 'europe' },
  { code: 'lt', name: 'Lithuanian', native: 'Lietuvi\u0173', flag: '', cc: 'lt', region: 'europe' },
  { code: 'lv', name: 'Latvian', native: 'Latvie\u0161u', flag: '', cc: 'lv', region: 'europe' },
  { code: 'et', name: 'Estonian', native: 'Eesti', flag: '', cc: 'ee', region: 'europe' },
  { code: 'ca', name: 'Catalan', native: 'Catal\u00E0', flag: '', cc: 'es', region: 'europe' },
  { code: 'af', name: 'Afrikaans', native: 'Afrikaans', flag: '', cc: 'za', region: 'europe' },

  // Asia & Pacific
  { code: 'zh', name: 'Chinese (Simplified)', native: '\u7B80\u4F53\u4E2D\u6587', flag: '', cc: 'cn', region: 'asia' },
  { code: 'zh-TW', name: 'Chinese (Traditional)', native: '\u7E41\u9AD4\u4E2D\u6587', flag: '', cc: 'tw', region: 'asia' },
  { code: 'ja', name: 'Japanese', native: '\u65E5\u672C\u8A9E', flag: '', cc: 'jp', region: 'asia' },
  { code: 'ko', name: 'Korean', native: '\uD55C\uAD6D\uC5B4', flag: '', cc: 'kr', region: 'asia' },
  { code: 'hi', name: 'Hindi', native: '\u0939\u093F\u0928\u094D\u0926\u0940', flag: '', cc: 'in', region: 'asia' },
  { code: 'id', name: 'Indonesian', native: 'Bahasa Indonesia', flag: '', cc: 'id', region: 'asia' },
  { code: 'ms', name: 'Malay', native: 'Bahasa Melayu', flag: '', cc: 'my', region: 'asia' },
  { code: 'th', name: 'Thai', native: '\u0E44\u0E17\u0E22', flag: '', cc: 'th', region: 'asia' },
  { code: 'vi', name: 'Vietnamese', native: 'Ti\u1EBFng Vi\u1EC7t', flag: '', cc: 'vn', region: 'asia' },
  { code: 'tl', name: 'Filipino', native: 'Filipino', flag: '', cc: 'ph', region: 'asia' },
  { code: 'bn', name: 'Bengali', native: '\u09AC\u09BE\u0982\u09B2\u09BE', flag: '', cc: 'bd', region: 'asia' },
  { code: 'ta', name: 'Tamil', native: '\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD', flag: '', cc: 'in', region: 'asia' },
  { code: 'te', name: 'Telugu', native: '\u0C24\u0C46\u0C32\u0C41\u0C17\u0C41', flag: '', cc: 'in', region: 'asia' },
  { code: 'mr', name: 'Marathi', native: '\u092E\u0930\u093E\u0920\u0940', flag: '', cc: 'in', region: 'asia' },
  { code: 'ur', name: 'Urdu', native: '\u0627\u0631\u062F\u0648', flag: '', cc: 'pk', region: 'asia' },
  { code: 'km', name: 'Khmer', native: '\u1797\u17B6\u179F\u17B6\u1781\u17D2\u1798\u17C2\u179A', flag: '', cc: 'kh', region: 'asia' },
  { code: 'my', name: 'Burmese', native: '\u1017\u1019\u102C', flag: '', cc: 'mm', region: 'asia' },

  // Middle East & Africa
  { code: 'ar', name: 'Arabic', native: '\u0627\u0644\u0639\u0631\u0628\u064A\u0629', flag: '', cc: 'sa', region: 'middle_east' },
  { code: 'he', name: 'Hebrew', native: '\u05E2\u05D1\u05E8\u05D9\u05EA', flag: '', cc: 'il', region: 'middle_east' },
  { code: 'fa', name: 'Persian', native: '\u0641\u0627\u0631\u0633\u06CC', flag: '', cc: 'ir', region: 'middle_east' },
  { code: 'sw', name: 'Swahili', native: 'Kiswahili', flag: '', cc: 'ke', region: 'middle_east' },
  { code: 'am', name: 'Amharic', native: '\u12A0\u121B\u122D\u129B', flag: '', cc: 'et', region: 'middle_east' },
]
