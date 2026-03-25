# ASO Localization

AI-powered App Store & Google Play listing localization tool. Translate your app's metadata to 55+ languages with Claude AI, complete with quality checks and export options.

## Features

- **Apple + Google Play** field templates (App Name, Subtitle, Description, Keywords, What's New, Promotional Text, Short Description)
- **55 languages** with native names and flags
- **Claude AI** translations (natural, marketing-friendly, not literal)
- **Quality checks** - Character limit validation, brand name protection, hyphen/dash detection, missing translation alerts
- **Keyword localization** - Separate keyword management optimized for local search behavior
- **Multi-app support** - Manage multiple apps in one place
- **Export** - Apple .strings, Google CSV, JSON, or bulk ZIP
- **Offline** - All data stored locally in SQLite, no cloud dependency
- **Dark theme** - Clean, minimal UI

## Setup

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and add your Anthropic API key:
   ```bash
   cp .env.example .env
   ```
4. Get your API key from [console.anthropic.com](https://console.anthropic.com/)

5. Run in development:
   ```bash
   npm run dev
   ```

## Build

```bash
npm run build
```

Built files will be in the `out/` directory.

## How It Works

1. **Create an app** - Select Apple, Google, or both platforms
2. **Fill in your content** - Write your English metadata (title, description, keywords)
3. **Select languages** - Pick from 55+ languages
4. **Translate** - Claude AI translates everything with app store context
5. **Review** - Check quality issues (character limits, brand names, missing translations)
6. **Export** - Download as .strings, CSV, JSON, or ZIP

## Tech Stack

- Electron + electron-vite
- React 19 + TypeScript
- SQLite (sql.js) - local database
- Claude AI (Anthropic SDK) - translations
- Inter font - clean typography

## Translation Quality

The AI is configured to:
- Translate naturally for each locale (not word-by-word)
- Use marketing-friendly language appropriate for app stores
- Never use hyphens or dashes (common ASO best practice)
- Keep brand names and technical terms untranslated
- Respect character limits (shortens while preserving meaning)
- Adapt idioms to local equivalents

## License

MIT
