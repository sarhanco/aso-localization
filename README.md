<p align="center">
  <img src="resources/icon.jpg" width="80" height="80" style="border-radius: 16px;" alt="ASO Localization" />
</p>

<h1 align="center">ASO Localization</h1>

<p align="center">
  Free, open-source desktop tool for localizing your App Store & Google Play listings into 52+ languages.
  <br />
  Not just translation. Full localization adapted to each market's culture, search behavior, and app store best practices.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Claude_AI-supported-blue" alt="Claude AI" />
  <img src="https://img.shields.io/badge/OpenAI-supported-green" alt="OpenAI" />
  <img src="https://img.shields.io/badge/Google_Translate-supported-yellow" alt="Google Translate" />
  <img src="https://img.shields.io/badge/DeepL-supported-orange" alt="DeepL" />
  <img src="https://img.shields.io/badge/52+_Languages-ready-purple" alt="52+ Languages" />
  <img src="https://img.shields.io/badge/Apple_App_Store-iOS-black" alt="Apple" />
  <img src="https://img.shields.io/badge/Google_Play-Android-brightgreen" alt="Google Play" />
  <img src="https://img.shields.io/badge/license-MIT-lightgrey" alt="MIT License" />
</p>

<p align="center">
  <img src="screenshots/app-interface.jpg" alt="App Interface" width="100%" />
</p>

## What is ASO Localization?

ASO (App Store Optimization) Localization is the process of adapting your app's store listing for different markets. Unlike simple translation, localization considers:

- How users in each market actually search for apps
- Cultural differences in marketing language
- Platform specific character limits and formatting rules
- Local idioms, expressions, and terminology

This tool automates the entire process using AI powered localization engines.

## Features

- **Multi Engine Support** Choose from Claude AI, OpenAI GPT models, Google Translate (free or API), or DeepL
- **52+ Target Languages** Organized by region (Americas, Europe, Asia & Pacific, Middle East & Africa)
- **Apple + Google Play** Separate field management per platform (App Name, Subtitle, Description, Promotional Text, Short Description)
- **ASO Keywords** Platform specific keyword management optimized for local search behavior
- **Quality Checks** Character limit validation, hyphen detection, brand name protection, missing localization alerts
- **Dashboard** Overview cards with store preview, localization status, and quality metrics
- **Export** Apple .strings, Google Play CSV, JSON (all languages), or folder export for CI/CD
- **Multi Language UI** App interface available in English, Turkish, German, and French
- **Source Language Flexibility** Write your content in any language, not just English
- **Offline & Private** All data stored locally in SQLite. Your API keys never leave your machine
- **Dark Theme** Clean, modern interface with Iconify icons

## App Settings

<p align="center">
  <img src="screenshots/app-settings.jpg" alt="App Settings" width="100%" />
</p>

## Quick Setup & Use (Windows)

1. Download the latest **[ASO Localization Setup](https://github.com/sarhanco/aso-localization/releases)** installer
2. Run the setup and install
3. Launch the app from your desktop shortcut
4. On first launch, a setup wizard will guide you:
   - **Choose your UI language** (English, Turkish, German, or French)
   - **Select a localization engine** (Claude AI, OpenAI, Google Translate Free, Google Translate API, or DeepL)
   - **Enter your API key** (not required for Google Translate Free)
5. Create your first app, fill in your store listing, select target languages, and localize!

> No Node.js or terminal required. Just download, install, and start localizing.

## Getting Started (Developer)

If you want to run from source or contribute:

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- An API key from one of the supported engines (or use Google Translate Free, no key needed)

### Installation

```bash
git clone https://github.com/sarhanco/aso-localization.git
cd aso-localization
npm install
```

### Run

```bash
npm run dev
```

### Build Installer

```bash
npm run dist
```

Built installer will be in the `release/` directory.

## How It Works

1. **Create an app** Select Apple, Google, or both platforms
2. **Fill in your content** Write your store listing in your source language
3. **Add ASO keywords** Separate keyword lists for each platform
4. **Select target languages** Pick from 52+ languages organized by region
5. **Localize** AI adapts your content for each market (not literal translation)
6. **Review** Check quality issues, preview localizations per platform and language
7. **Export** Download as .strings, CSV, JSON, or folder

## Localization Quality

The AI is configured to:

- **Localize, not translate** Adapts content culturally for each target market
- **Professional tone** Corporate, polished language as if a native marketing team wrote it
- **No hyphens or dashes** Strict ASO best practice, sentences are rephrased entirely
- **Brand name protection** Keeps app names, brand names, and technical terms untranslated
- **Character limit compliance** Shortens while preserving core meaning
- **Format preservation** Maintains line breaks, paragraphs, bullet points, and section headers
- **Search optimized keywords** Keywords are localized based on actual search behavior, not literal translation

## Supported Engines

| Engine | Type | API Key Required | Best For |
|--------|------|-----------------|----------|
| Claude AI | AI (Prompt based) | Yes | Nuanced, marketing friendly localizations |
| OpenAI (GPT) | AI (Prompt based) | Yes | Fast, accurate localizations |
| Google Translate (Free) | Direct | No | Quick localizations, no cost |
| Google Translate (API) | Direct | Yes | Reliable, high volume |
| DeepL | Direct | Yes | High quality European languages |

## Tech Stack

- **Electron** + electron-vite
- **React 19** + TypeScript
- **SQLite** (sql.js) Local database, no server needed
- **Anthropic SDK** Claude AI integration
- **OpenAI SDK** GPT model integration
- **Iconify** Icon system
- **flagcdn.com** Country flag images

## Project Structure

```
src/
  main/
    index.ts              Electron main process, IPC handlers
    database.ts           SQLite schema, migrations, CRUD
    engines.ts            Localization engine abstraction (Claude, OpenAI, Google, DeepL)
  preload/
    index.ts              IPC bridge (context isolation)
  renderer/
    App.tsx               Main UI component
    styles.css            Dark theme styling
    lib/
      i18n.ts             Multi language UI system (EN/TR/DE/FR)
      languages.ts        52+ target language definitions
      platformTemplates.ts    Apple/Google field templates
      qualityChecks.ts    Localization quality validation
      types.ts            TypeScript interfaces
```

## License

MIT

## Links

- Website: [mobileapp.wiki](https://mobileapp.wiki)
- GitHub: [github.com/sarhanco](https://github.com/sarhanco)
