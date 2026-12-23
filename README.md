<p align="center"><img src="assets/cow-512.png" alt="mBT" width="160"></p>
<h1 align="center">mBT (mooBudgetTool)</h1>

**Offline-first film production budget management. No server. No account. Just open and work.**

mBT is a Progressive Web App for film producers, line producers and production managers. It runs from a single folder without installation or a subscription. After the first load, it works offline.

![mBT Dashboard](docs/img/dashboard.png)

---

## Quick Start

1. Clone or download this repository
2. Serve the folder with any static file server:

   ```
   npx http-server . -p 3000
   ```

3. Open the Budget Editor at `http://localhost:3000/index.html`.
4. To install mBT as a PWA, choose "Install app" or "Add to Home Screen" from the browser menu. It opens as a standalone app that works offline.

Opening `index.html` directly from disk works for a quick look, but offline caching (service worker) and PWA install require serving over HTTP.

---

## Features

### Budget Management
- **Database Builder** includes 21 document templates for top sheets, detail budgets, call sheets, purchase orders, petty cash, shooting schedules, script breakdowns, continuity logs, movement orders, storyboards and funding pitch decks.
- **Stages** models production phases (Pre-roll, Principal, Post/Wrap), allocates budgets per stage and tracks variance.
- **Calendar** builds a Gantt timeline from stage days, tracks milestones and exports `.ics` files.
- **Publisher** exports documents as PDF, Excel (XLSX), standalone HTML or `.moo` project files.
- **Export Package** exports all financial documents with a cover page in one click.

### Crew & Rates
- **Contacts** lists crew and vendors by department with rate tracking, dietary and allergy fields and a catering summary.
- **OpenGate** is an open industry rate reference. It uses Jamaican base rates (JMD) with regional multipliers for the Caribbean, UK, USA, Canada and Australia. It takes its name from opening the camera gate to see what was actually captured. The project makes industry rates, processes and documentation standards accessible.

### Intelligence
- **AI Analytics** analyzes burn rate, forecasts, risk, cost-saving opportunities and spending patterns locally. It also generates an executive summary. No API key required.
- **LLM Chat** connects to LM Studio (local), OpenAI-compatible endpoints or the Claude API for natural language queries with project context included automatically.

### Platform
- **Offline-first** storage keeps all data on your device and works without internet.
- **Supabase Sync** provides optional cloud backup and cross-device sync (Settings → Cloud Sync).
- **PWA** installation is available on Android and desktop. Browser refreshes and restarts preserve your data.
- **Dark mode** switches the app to a dark theme.
- **Compact mode** reduces row padding and hides drag handles and variance columns for dense data entry.
- **Mobile-responsive** layouts use bottom navigation, safe-area insets and touch-sized targets.

---

## Architecture

mBT is two separate apps that share tools and data:

| App | Entry Point | Storage | Purpose |
|-----|-------------|---------|---------|
| **Budget Editor** | `index.html` (~9,880 lines) | `localforage` (`prodBudget_v5_*` keys) | Main budget editor. All reconcile, rate and render logic is inline. Only loads `src/lib/*.js` + `src/scripts/engine/publisher.js` from `src/`. |
| **App Shell** | `src/core/index.html` | IndexedDB (`mBTMonolithDB`) | Navigation hub. Loads `mBT.core.js` and `src/` services. Routes to tools via hash. |

Tools in `src/tools/` are shared between both apps. They receive a `?projectKey=` URL param and read/write budget data via `localforage` directly.

```
mBT/
├── index.html              # Budget Editor (standalone)
├── sw.js                   # Service worker (offline cache)
├── manifest.json           # PWA manifest
├── src/
│   ├── core/
│   │   ├── index.html      # App Shell (nav hub, routes to tools)
│   │   ├── mBT.core.js     # Hash router, theme, nav, settings
│   │   └── services/       # OpenGate.js, Contacts.js, Security.js
│   ├── scripts/
│   │   ├── storage.js      # IndexedDB layer (Shell only)
│   │   └── engine/
│   │       ├── mbtle.js     # Math & currency engine (mBTLE)
│   │       ├── opengate.js  # Shared rate/contact/template engine (mBTOG)
│   │       ├── publisher.js # 21-template document engine (mBTPublisher)
│   │       └── totalizer.js # Budget reconciliation
│   ├── tools/
│   │   ├── ai/             # AI analytics + LLM chat
│   │   ├── calendar/       # Gantt timeline + .ics export (mBTCalendar)
│   │   ├── contacts/       # Crew registry
│   │   ├── db/             # Document Builder (mBTDB)
│   │   ├── publisher/      # Export hub
│   │   ├── rsi/            # RSI health engine + DEBT tracker
│   │   └── stages/         # Stage modelling (mBTStageStudio)
│   ├── config/             # AI config, Supabase config
│   ├── services/           # AI context, patterns, reports, sync
│   └── lib/                # Vendored libraries (offline, no CDN)
├── docs/
│   └── supabase/           # SQL schemas and migrations
└── tests/                  # Math/storage test suites + browser runner
```

**Stack:** Vanilla JS. No framework, no package.json, no build tools required to run. Libraries (jsPDF, html2pdf, XLSX, localforage, Tailwind, Supabase) are vendored in `src/lib/`.

**Data:** Budget Editor uses `localforage` with key prefix `prodBudget_v5_*`. App Shell uses IndexedDB (`mBTMonolithDB`). Optional Supabase sync via Row Level Security policies (see `docs/supabase/`).

**Naming convention:** All JS namespace objects must be prefixed with `mBT` (e.g. `mBTCalendar`, `mBTStageStudio`, `mBTLE`).

---

## Document Templates

| Category | Templates |
|----------|-----------|
| Financial | Top Sheet, Detail Budget, Cost Report, Purchase Order, Petty Cash |
| Production | Call Sheet, Day Out of Days, Location Agreement, Kit Rental Agreement, Deal Memo |
| Scheduling | Script Breakdown, Shooting Schedule, Continuity Log, Movement Order, Storyboard |
| Legal/Admin | Release Form, NDA, Permit Request, Insurance Summary |
| Funding | Funding Pitch Deck |
| Reference | Production Bible |

You can edit all templates inline, preview them in the browser and export them to PDF via html2pdf.

---

## Supabase Sync (Optional)

mBT works 100% offline. Supabase sync is optional for cloud backup or multi-device use.

Configure a Supabase project in **Settings → Cloud Sync**. See the [data and cloud sync guide](docs/SECURITY_AND_DATA.md) for details on what mBT stores and syncs.

---

## AI Features

### Local Analytics (no API key needed)
Open the AI tool and use quick commands:
- `budget` shows the total, amount spent, amount remaining and utilization.
- `forecast` shows a 7-day projection with its trend.
- `risk` shows the risk level and critical flags.
- `suggest` compares spending with industry benchmarks to find savings.
- `patterns` identifies spending patterns and anomalies.
- `executive` generates a one-page executive summary.

### LLM Chat (requires provider)
Switch to the **LLM Chat** tab, select a provider:
- **LM Studio** runs GGUF models locally at `localhost:1234`.
- **OpenAI-compatible** providers accept the OpenAI chat format.
- **Claude API** uses an API key to connect to Anthropic’s Claude models.

Budget context (project name, total, stage breakdown) is injected as the system prompt automatically.

---

## Browser Support

| Browser | Supported |
|---------|-----------|
| Chrome 90+ | Full |
| Edge 90+ | Full |
| Firefox 88+ | Full |
| Safari 14+ | Full (PWA install via Share → Add to Home Screen) |

Requires IndexedDB API. Works on Android Chrome, iOS Safari and desktop browsers.

---

## Contributing

mBT is open-source under the GNU GPL v3.0. Issues and PRs welcome.

**Before contributing:**
- No framework dependencies, vanilla JS only
- No CDN references, all libs must be in `src/lib/`
- `var`/`function` not `const`/`let`/`=>` (codebase consistency)
- All JS namespace objects prefixed with `mBT` (e.g. `mBTCalendar`, not `CAL`)
- XSS: all user-controlled strings through `esc()` before DOM insertion
- No emoji in UI, inline SVGs only
- No hardcoded API keys, read from `localStorage`

---

## Credits and data sources

Open-source libraries, typography and the union, guild and film commission
sources behind Open Gate's rate data are acknowledged in
[CREDITS.md](CREDITS.md).

Open Gate rates are calibrated against published rate cards. They are a planning
reference, not a substitute for current union scale. Confirm with the relevant
union or guild before contracting.

---

## License

See the [GNU General Public License v3.0](LICENSE).

Copyright (c) 2026 moollc
