<p align="center"><img src="assets/cow-512.png" alt="mBT" width="160"></p>
<h1 align="center">mBT (mooBudgetTool)</h1>

## User Guide

**Film Production Budget Manager**

> [!WARNING]
> **BETA VERSION**: This software is still being tested. While we try to be 100% accurate, bugs can happen. **Always check your final totals yourself** before showing your budget to investors or signing off on final paperwork. 

---

## Getting Started

### Open on Desktop
1. Download or clone the repository
2. Serve the folder with any static file server (e.g. `npx http-server . -p 3000`)
3. Open `http://localhost:3000/index.html`. After the first load, it works offline.

Opening `index.html` straight from disk works for a quick look, but offline caching and app installation need it served over HTTP.

### Install as Desktop App (Chrome / Edge)
1. Open the served `index.html` in Chrome or Edge
2. Look for the install icon in the address bar or go to **menu → Install app**
3. After installation, mBT opens in a standalone window.

### Install on Android (Add to Home Screen)
1. Open the served `index.html` in **Chrome for Android**
2. Tap the three-dot menu → **Add to Home Screen**
3. Tap **Add** to put mBT on your home screen.
4. Works fully offline after the first load

### Install on iPhone / iPad (iOS Safari)
1. Open the served `index.html` in **Safari**
2. Tap the **Share** button (box with arrow)
3. Scroll down → **Add to Home Screen**
4. Tap **Add** to put the app icon on your home screen.

---

## Navigation

mBT uses a floating dock at the bottom of the screen for Stages, Docs, Crew, Undo/Redo, Settings, Calendar, Publish and Support.

- **Auto-Hide Nav** (Settings → General) slides the dock away when idle. Tap anywhere to bring it back.
- **Navigation Visibility → Manage** (Settings → General) lets you show or hide individual dock buttons

---

## Feature Tour

### Database (DB)
The document builder. Select a template from the left panel, fill in the editor, preview on the right.

**How to use:**
1. Click any template card on the left (e.g. "Call Sheet")
2. Fill in the sections, times, crew and locations
3. Click **Preview** to see the rendered document
4. Click **PDF** to export or **Save** to keep the document in your project

**Export options in the toolbar:**
- **PDF** renders a print-quality document with html2pdf.
- **PDF (Alt)** uses jsPDF with auto-table for a spreadsheet-style layout.
- **XLSX** exports an Excel-compatible spreadsheet.
- **Package** exports all financial documents with a cover page.

### Budget
New budgets start from the project picker (template or blank) through the setup wizard. You can also duplicate an existing budget.

When you set shoot days during setup or duplicate a budget that already has shoot days, mBT applies that count to the PROD stage and to every Day-unit line quantity. Hour, Week and Flat lines are unchanged.

### Stages
Model your production budget by phase.

1. Create stages: Pre-roll, Principal, Post/Wrap (or your own)
2. Set a budget per stage
3. As you allocate, the burn ring shows utilization
4. Variance tracker highlights over/under

### Publisher
The export hub. Access all 20 templates and export formats in one place.

- **Professional PDF** exports a formatted budget document.
- **Excel / XLSX** exports an editable spreadsheet.
- **Standalone HTML** saves a self-contained file you can email or archive.
- **Save .moo** saves a project backup file.

### Contacts
Crew and vendor registry.

- Add crew with name, department, role, rate, phone, email
- Filter by department tab
- Print a full directory (toolbar → Print)
- Rate lookup syncs with the OpenGate database

### OpenGate
Jamaica industry rate reference with hourly, daily and weekly rates by department.

Use it to sanity-check quoted rates or populate crew deal memos.

### AI Assistant
One Assistant chat, opened from the budget dock **AI** button. There is no separate AI tool in the tools list.

**Before you start**
1. Load a project (Assistant refuses an empty picker).
2. Add a provider in **Settings → Connections** (cloud providers need an API key; LM Studio can run locally with no key).

**In chat**
- **Expanded** or **picture-in-picture** layout (header toggle)
- Provider and model in the header; free-form questions about rates, logistics or risks
- **Context** panel: budget summary, sections, funding gap, indexed artifacts
- Quick actions: **Analytics** (budget analysis), **Generate** (blueprint from template), rescan or purge context
- **Settings** (gear): house rules, remember conversations, inject budget context, model picks
- Suggested budget edits preview in chat before you apply them

**LM Studio setup (free, local):**
1. Download LM Studio from lmstudio.ai
2. Download any GGUF model (Llama, Mistral, Phi, etc.)
3. Start the local server (default: `http://localhost:1234`)
4. In **Settings → Connections**, choose LM Studio and set endpoint to `http://localhost:1234/v1/chat/completions`
5. Leave API key blank

### Settings
- **Currency** sets the display currency (JMD, USD, GBP, etc.).
- **Dark Mode** switches between the dark and light themes.
- **Auto-Hide Nav / Navigation Visibility** controls when the dock appears and which buttons it shows.
- **Put new lines in their department's section** (Settings → General, this budget only) is on by default. New lines go into their department's section, such as Above The Line or Camera. mBT creates the section if needed. Turn this setting off to keep new lines in the section you add them from. You can change the department when adding a line or later from the line itself. Fringes set for a section apply to that section.
- **Cloud Sync** connects to Supabase for cross-device backup.
- **AI Settings** configures the LLM endpoint and API key.

---

## Data & Storage

Your browser saves your data in **IndexedDB**. It stays on your device unless you sync, export or use an AI feature.

**When AI features send data out:** AI is off until you add your own API key. Once you do, the questions you ask and the budget details needed to answer them are sent to that provider (OpenAI, Gemini, Anthropic, OpenRouter, etc.) along with your key. Rate guides, templates and all other budget work stay local. If you want AI without anything leaving your machine, point Settings → AI at a local LM Studio endpoint.

**To back up your data:**
- Publisher → Save `.moo` file to your computer
- Settings → Cloud Sync (requires a Supabase account)

**To restore:**
- Drag a `.moo` file onto the app or use Publisher → Import

**Storage location:** browser storage for the domain/file path you opened mBT from. If you move the folder to a different path, you start fresh (IndexedDB is path-scoped on `file://`).

---

## Cloud Sync (Supabase)

mBT can sync to a free Supabase project for backup and cross-device access.

1. Create a project in your Supabase account.
2. Open **Settings → Cloud Sync** in mBT and enter your Supabase project URL and anon key.

Row Level Security controls which data each user can see. Learn what mBT stores and syncs in the [data and cloud sync guide](docs/SECURITY_AND_DATA.md).

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Blank white screen on open | Make sure you're opening `index.html` directly (not a subfolder). Try Chrome or Edge. |
| Data not saving | IndexedDB must be available. Extract the app from the zip archive before opening it. |
| App shows old version after update | Go to browser Settings → Clear site data for the file path, then reopen |
| Assistant cannot reach provider | If you use LM Studio, confirm the local server is running. In Settings → Connections, verify endpoint URL and API key. |
| PDF export is blank or cut off | Make sure you're on the Preview tab before exporting. Try the PDF (Alt) button for tables. |
| Icons not showing | Open from the repository root, not a renamed or partial copy. Relative paths must resolve. |
| Bottom dock missing | Open Settings → General → Navigation Visibility → Manage or disable Auto-Hide Nav. |
| Installed PWA opens wrong page | Uninstall the app, clear browser cache, reinstall from the current `index.html` location |

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Enter` | Send AI message |
| `Enter` (in table row) | Confirm edit |
| Browser zoom (`Ctrl +/-`) | Scale the interface |

---

## Mobile Tips (Note 20 / Android)

- Use **landscape mode** in the Database Builder to give the tables more room.
- Bottom navigation collapses after 8 seconds. Tap anywhere to expand it again.
- Touch and hold on table rows to scroll horizontally
- Rotate to landscape for more room in AI chat.
- Once the app loads, you can work offline on set.

---

## Requirements

- Chrome 90+, Edge 90+, Firefox 88+ or Safari 14+
- IndexedDB API (available in all modern browsers)
- ~50MB free browser storage for projects
- For Assistant, run LM Studio locally or add an API key for a cloud provider in Settings → Connections.

---

## License

GNU General Public License v3.0. Copyright (c) 2026 moollc.
