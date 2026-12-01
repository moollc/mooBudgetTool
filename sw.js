/* ========= v1.1 SW: Offline Endurance Cache — full asset precache v2.4 ========= */
 /* LEGAL: UserAgreement.md and PrivacyPolicy.md are explicitly precached for offline access */

var CACHE_NAME = 'mbt-monolith-cache-v24.23';

var PRECACHE_ASSETS = [
    /* --- Shell entry --- */
    './index.html',
    './manifest.json',
    './metadata.json',
    './PrivacyPolicy.md',
    './UserAgreement.md',
    './LICENSE',
    './CREDITS.md',
    './LIBRARY_VERSIONS.md',

    /* --- Vendored libraries --- */
    './src/lib/gridstack.min.css',
    './src/lib/gridstack-all.js',
    './src/lib/lucide.min.js',
    './src/lib/tailwind.min.js',
    './src/lib/mammoth.browser.min.js',
    './src/lib/html2pdf.bundle.min.js',
    './src/lib/Sortable.min.js',
    './src/lib/jspdf.umd.min.js',
    './src/lib/jspdf.plugin.autotable.min.js',
    './src/lib/html2canvas.min.js',
    './src/lib/xlsx.full.min.js',
    './src/lib/marked.min.js',
    './src/lib/dompurify.min.js',
    './src/lib/pdf.min.js',
    './src/lib/pdf.worker.min.js',
    './src/lib/localforage.min.js',
    './src/lib/jszip.min.js',
    './src/lib/supabase.min.js',

    /* --- Core scripts --- */
    './src/scripts/storage.js',
    './src/scripts/migration.js',
    './src/scripts/icons.js',
    './src/scripts/engine/mbtle.js',
    './src/scripts/engine/opengate.js',
    './src/scripts/engine/opengate-api.js',
    './src/scripts/engine/opfs.js',
    './src/scripts/engine/hospital-fallback.js',
    './src/scripts/engine/hospital-lookup.js',
    './src/scripts/engine/backup-consent.js',
    './src/scripts/engine/fix-bugs-backup.js',
    './src/scripts/engine/publisher.js',
    './src/core/logic/DocumentProjection.js',
    './src/core/logic/ShootSchedule.js',
    './src/core/logic/SavedDocs.js',
    './src/core/logic/BlueprintFacts.js',
    './src/core/logic/ProductionMoney.js',
    './src/data/document-field-map.json',

    /* --- Event routing & AI bridge --- */
    './src/core/logic/BudgetSanitize.js',
    './src/core/logic/EventRouter.js',
    './src/core/logic/AIModule.js',
    './src/core/logic/VoiceInput.js',
    './src/core/logic/ContextLedger.js',

    /* --- App CSS --- */
    './public/css/mbt-core.css',
    './public/globals.css',

    /* --- Core UI modules (loaded by monolith) --- */
    './src/core/mBT.assets.js',
    './src/core/mBT.templates.js',
    './src/core/mBT.batch2.js',
    './src/services/budget-history.js',
    './src/services/budget-exchange.js',
    './src/core/ui.settings.js',
    './src/core/logic/BudgetSafety.js',
    './src/core/finance.engine.js',

    /* --- Core services (loaded by monolith) --- */
    './src/core/services/Security.js',
    './src/core/services/mBTAssistant.js',
    './src/core/services/Contacts.js',
    './src/config/ai.js',
    './src/config/supabase.js',
    './src/config/supabase-collab.js',
    './src/services/supabase-sync.js',
    './src/services/collab-client.js',
    './src/services/ai-pattern-recognition.js',
    './src/services/ai-reports.js',
    './src/services/supabase-realtime.js',

    /* --- Core UI components (loaded by monolith) --- */
    './src/core/ui/Calendar.js',
    './src/core/ui/Footer.js',
    './src/core/ui/Toolbar.js',
    './src/core/ui/PartnerDrawer.js',
    './src/core/ui/CalendarBenchmark.js',
    './src/core/components/ToolBridge.js',
    './src/core/components/EmbeddedMode.js',

    /* --- WebAssembly module (canonical tree — optional; install tolerates absence) --- */
    './src/core/wasm/mbt_wasm.js',
    './src/core/wasm/mbt_wasm_bg.wasm',

    /* --- AI context helper (used by monolith + tools; not the retired AI Suite iframe) --- */
    './src/services/ai-context.js',

    /* --- Tool HTML files (dynamically loaded via openTool() iframes) --- */
    /* src/tools/ai/index.html intentionally omitted: retired, openChat is the surface. */
    './src/tools/tools-manifest.json',
    './src/tools/calendar/index.html',
    './src/tools/calendar_benchmark/index.html',
    './src/tools/contacts/index.html',
    './src/tools/db/index.html',
    './src/tools/diff/index.html',
    './src/tools/fringes/index.html',
    './src/tools/po/index.html',
    './src/tools/publisher/index.html',
    './src/tools/publisher/SmartFill.js',
    './src/tools/rsi/index.html',
    './src/tools/rsi/DEBT.json',
    './src/tools/share/index.html',
    './src/tools/stages/index.html',
    './src/tools/supabase/index.html',
    './src/tools/template/index.html',

    /* --- PWA icons (offline-critical for installation) --- */
    './assets/cow-192.png',
    './assets/cow-512.png',
    './assets/og-card-v2.png',
    './assets/mBT.svg',
    './assets/sendana-wallet-qr.png',
    './assets/partners/wavespeed.svg'
];

self.addEventListener('install', function(event) {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(function(cache) {
                /* Map absolute bypass to installation assets to defeat old-SW interception.
                   Individual .add() + .catch() ensures one failing asset never aborts install —
                   missed assets are fetched from network on first use and cached at that point. */
                var requests = PRECACHE_ASSETS.map(function(url) {
                    return new Request(url, { cache: 'no-store' });
                });
                var promises = requests.map(function(req) {
                    return cache.add(req).catch(function() {
                        /* Non-fatal: log miss, SW install continues */
                    });
                });
                return Promise.all(promises);
            })
    );
});

self.addEventListener('activate', function(event) {
    event.waitUntil(
        caches.keys().then(function(cacheNames) {
            return Promise.all(
                cacheNames
                    .filter(function(name) { return name !== CACHE_NAME; })
                    .map(function(name) { return caches.delete(name); })
            );
        }).then(function() { return self.clients.claim(); })
    );
});

self.addEventListener('fetch', function(event) {
    /* Only cache GET requests */
    if (event.request.method !== 'GET') return;

    /* === BINDING: third-party GETs never enter this SW (2026-07-20 Call Sheet weather flake) ===
       Nominatim / Open-Meteo / Overpass / OpenRouter / etc. must hit the network directly.
       Do NOT: event.respondWith on cross-origin; cache.put third-party; strip search on APIs;
       ignoreSearch for API URLs. Removing this early-return re-poisons geocode/weather.
       Guard marker (hooks/agents): MBT_SW_SAME_ORIGIN_ONLY */
    var reqUrl;
    try {
        reqUrl = new URL(event.request.url);
    } catch (e) {
        return;
    }
    if (reqUrl.origin !== self.location.origin) {
        return; /* MBT_SW_SAME_ORIGIN_ONLY — third-party: network direct, never cache */
    }

    /* --- Cache-first strategy: SAME-ORIGIN assets only (including navigate) ---
       Offline shell resilience. Network fetches only when: (1) not in cache, or (2) SW update.
       ignoreSearch + strip query are OK here ONLY because cross-origin already returned —
       they exist so ?v= bumps still match precached asset keys. Never apply that pattern
       to third-party APIs. */
    event.respondWith(
        caches.match(event.request, { ignoreSearch: true }).then(function(cachedResponse) {
            /* 1. If cached, return immediately for zero-latency UX */
            if (cachedResponse) {
                return cachedResponse;
            }

            /* 2. Not in cache — fetch from network */
            return fetch(event.request, { cache: 'no-cache' }).then(function(networkResponse) {
                /* 3. Cache successful same-origin basics only (never opaque / cors cross-origin) */
                if (networkResponse && networkResponse.status === 200 &&
                    networkResponse.type === 'basic') {
                    var clone = networkResponse.clone();
                    caches.open(CACHE_NAME).then(function(cache) {
                        var cleanUrl = new URL(event.request.url);
                        cleanUrl.search = ''; /* asset ?v= alias — same-origin only */
                        return cache.put(cleanUrl.toString(), clone);
                    });
                }
                return networkResponse;
            }).catch(function() {
                /* 4. Network failed and nothing in cache — fallback for navigation.
                   Resolve against self.registration.scope (absolute, unambiguous) instead of
                   a bare relative string, which can fail to match the precached entry if the
                   two resolution contexts (install-time page URL vs runtime SW URL) ever
                   diverge — that mismatch causes caches.match() to return undefined, which
                   makes respondWith() reject and Chrome show ERR_FAILED instead of the app. */
                if (event.request.mode === 'navigate') {
                    var shellUrl = new URL('index.html', self.registration.scope).href;
                    return caches.match(shellUrl, { ignoreSearch: true }).then(function (shellResponse) {
                        if (shellResponse) return shellResponse;
                        /* Last-resort: scan the cache directly for the app shell specifically —
                           NOT any index.html, since each tool under src/tools has its own
                           index.html that is also precached, and would serve the wrong page
                           (e.g. Contacts tool) as the offline shell if matched loosely. Only
                           accept an entry whose path equals the root index.html. */
                        return caches.open(CACHE_NAME).then(function (cache) {
                            return cache.keys().then(function (requests) {
                                var scopePath = new URL(self.registration.scope).pathname;
                                var match = requests.filter(function (r) {
                                    var p = new URL(r.url).pathname;
                                    return p === scopePath + 'index.html' || p === scopePath;
                                })[0];
                                return match ? cache.match(match) : new Response('Offline and no cached shell available.', { status: 503, statusText: 'Offline' });
                            });
                        });
                    });
                }
                /* Non-navigation miss: return empty 503 so respondWith gets a valid Response */
                return new Response('', { status: 503, statusText: 'Offline' });
            });
        })
    );
});

/* --- Task 13: SKIP_WAITING bridge — client sends this to activate a waiting SW immediately --- */
self.addEventListener('message', function(event) {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

/* --- Phase 92.9: Background Sync — Activity Log Replay --- */
self.addEventListener('sync', function(event) {
    if (event.tag === 'mbt-activity-sync') {
        event.waitUntil(_swDrainActivityQueue());
    }
});

function _swDrainActivityQueue() {
    return new Promise(function(resolve) {
        var req = indexedDB.open('mBT_DB', 3);
        req.onerror = resolve;
        req.onsuccess = function(e) {
            var db = e.target.result;
            /* Read SW credentials */
            var tx = db.transaction(['mbt_generic'], 'readonly');
            var cfgReq = tx.objectStore('mbt_generic').get('mbt_supabase_config_for_sw');
            cfgReq.onerror = resolve;
            cfgReq.onsuccess = function(cfgE) {
                var cfgRecord = cfgE.target.result;
                if (!cfgRecord || !cfgRecord.value || !cfgRecord.value.api_url || !cfgRecord.value.auth_token) {
                    resolve(); return;
                }
                var cfg = cfgRecord.value;
                /* Read activity queue */
                var tx2 = db.transaction(['mbt_generic'], 'readonly');
                var qReq = tx2.objectStore('mbt_generic').get('activity_offline_queue');
                qReq.onerror = resolve;
                qReq.onsuccess = function(qE) {
                    var qRecord = qE.target.result;
                    var entries = (qRecord && Array.isArray(qRecord.value)) ? qRecord.value : [];
                    if (!entries.length) { resolve(); return; }
                    var posts = entries.map(function(entry) {
                        return fetch(cfg.api_url + '/rest/v1/mbt_activity_log', {
                            method: 'POST',
                            headers: {
                                'Content-Type':  'application/json',
                                'apikey':        cfg.anon_key || '',
                                'Authorization': 'Bearer ' + cfg.auth_token,
                                'Prefer':        'return=minimal'
                            },
                            body: JSON.stringify(entry)
                        });
                    });
                    Promise.all(posts).then(function() {
                        /* Clear queue on full success */
                        var writeTx = db.transaction(['mbt_generic'], 'readwrite');
                        var delReq  = writeTx.objectStore('mbt_generic').delete('activity_offline_queue');
                        delReq.onsuccess = resolve;
                        delReq.onerror   = resolve;
                    }).catch(resolve); /* Leave queue intact — SW will retry on next sync event */
                };
            };
        };
    });
}
