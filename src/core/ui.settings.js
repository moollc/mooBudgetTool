/**
 * © 2026 Jayson Moo-Young <moo@moo.llc>
 * Part of the mBT (mooBudgetTool) Ecosystem.
 * License: MIT
 */

(function (window) {
    'use strict';

    function _mBTJsString(str) {
        return String(str || '')
            .replace(/\\/g, '\\\\')
            .replace(/'/g, '\\\'')
            .replace(/\r/g, '\\r')
            .replace(/\n/g, '\\n')
            .replace(/\u2028/g, '\\u2028')
            .replace(/\u2029/g, '\\u2029');
    }

    function esc(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    /* Row actions for a rate list entry. Add is always available; Edit and
       Delete are only offered on rows the user owns (source !== 'default').
       Default card rates stay read only here, editing one opens the same
       modal but writes a new user override rather than mutating the card. */
    function _mBTRateRowActions(r, esc, dispRate, dispCurr) {
        var safeRate = parseFloat(dispRate);
        if (!isFinite(safeRate)) safeRate = 0;
        var actions = [{
            icon: mBTAssets.plus, title: 'Add', color: 'blue',
            act: 'rate-add', arg1: r.description, arg2: safeRate, arg3: r.unit, arg4: dispCurr
        }];
        if (r.source !== 'default') {
            actions.push({
                icon: mBTAssets.edit, title: 'Edit', color: 'slate',
                act: 'rate-edit', arg1: r.description
            });
            actions.push({
                icon: mBTAssets.trash, title: 'Delete', color: 'rose',
                act: 'rate-delete', arg1: r.description
            });
        } else {
            actions.push({
                icon: mBTAssets.edit, title: 'Edit (creates your override)', color: 'slate',
                act: 'rate-edit', arg1: r.description
            });
        }
        return actions;
    }

    /* Dense 56px list row for Database panels (replaces tall RenderEngine.listRow p-4) */
    function _mBTDbDenseRow(opts) {
        var esc = opts.esc || function (s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
        var title = opts.title || '';
        var subtitle = opts.subtitle || '';
        var icon = opts.icon || '';
        var iconCls = opts.iconCls || 'w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 shrink-0 text-[10px] leading-4';
        var titleCls = opts.titleCls || 'text-[10px] leading-4 font-black uppercase text-slate-700 truncate';
        var subCls = opts.subCls || 'text-[9px] leading-4 text-slate-400 font-bold truncate';
        var rowExtra = opts.rowExtra || '';
        var actions = opts.actions || [];
        var actionHtml = actions.map(function (a) {
            /* Actions carry their arguments as data-* and are run by the delegated
               listener at the bottom of this file. The argument values never enter
               an executable string, so a rate description or contact name holding a
               quote is inert data rather than code. */
            var attrs = ' data-mbt-act="' + esc(a.act || '') + '"';
            if (a.arg1 != null) attrs += ' data-mbt-a1="' + esc(a.arg1) + '"';
            if (a.arg2 != null) attrs += ' data-mbt-a2="' + esc(a.arg2) + '"';
            if (a.arg3 != null) attrs += ' data-mbt-a3="' + esc(a.arg3) + '"';
            if (a.arg4 != null) attrs += ' data-mbt-a4="' + esc(a.arg4) + '"';
            return '<button type="button" aria-label="' + esc(a.title || 'Action') + '"' + attrs + ' class="shrink-0 h-8 px-2 text-[8px] leading-4 font-black uppercase text-' + (a.color || 'blue') + '-600 hover:opacity-80 transition-opacity" title="' + esc(a.title || '') + '">' +
                (a.label ? esc(a.label) : (a.icon || '')) +
                '</button>';
        }).join('');
        return '<div class="settings-row flex items-center gap-3 px-3 ' + rowExtra + '">' +
            (icon ? ('<div class="' + iconCls + '">' + icon + '</div>') : '') +
            '<div class="min-w-0 flex-1">' +
                '<div class="flex items-center gap-1 min-w-0"><div class="' + titleCls + '">' + esc(title) + '</div>' +
                (opts.badge ? '<span class="shrink-0 text-[8px] leading-4 font-black uppercase tracking-widest px-1.5 rounded bg-amber-50 text-amber-700">' + esc(opts.badge) + '</span>' : '') +
                '</div>' +
                (subtitle ? ('<div class="' + subCls + '">' + esc(subtitle) + '</div>') : '') +
            '</div>' +
            (actionHtml ? ('<div class="flex items-center gap-1 shrink-0">' + actionHtml + '</div>') : '') +
            '</div>';
    }

    var _mBTDeletedContacts = [];
    function _mBTContactRows(contacts, query) {
        query = String(query || '').toLowerCase();
        var dark = localStorage.getItem('mbt_active_theme') === 'dark';
        return (contacts || []).filter(function (c) {
            return [c.name, c.role, c.department, c.email].join(' ').toLowerCase().indexOf(query) !== -1;
        }).map(function (c) {
            var actions = [{ title: 'View', label: 'View', act: 'contact-view', arg1: c.id }];
            if (!c.readOnly) {
                actions.push({ title: 'Edit', label: 'Edit', act: 'contact-edit', arg1: c.id });
                actions.push({ title: 'Delete', label: 'Delete', color: 'rose', act: 'contact-delete', arg1: c.id });
            }
            return _mBTDbDenseRow({ esc: esc, icon: mBTAssets.user || '', title: c.name || 'Unnamed contact', subtitle: c.role || c.department || '', actions: actions, titleCls: 'text-[10px] leading-4 font-black uppercase truncate ' + (dark ? 'text-slate-100' : 'text-slate-700') });
        }).join('') || '<p class="p-4 text-xs text-slate-500">No matching contacts.</p>';
    }
    function _mBTContactUndoHtml() {
        return _mBTDeletedContacts.map(function (c) {
            return '<div class="flex items-center justify-between gap-2 px-3 py-2 bg-amber-50 text-amber-800 text-xs"><span>' + esc(c.name) + ' deleted. Undo is available until you reload.</span><button type="button" data-mbt-act="contact-undo" data-mbt-a1="' + esc(c.id) + '" class="shrink-0 h-8 px-2 rounded-lg bg-amber-100 font-bold">Undo</button></div>';
        }).join('');
    }
    window.mBT_UI_Settings_refreshContacts = function () {
        return mBTStorage.getAllContacts().then(function (all) {
            if (!Array.isArray(mBTOG.contacts)) mBTOG.contacts = [];
            mBTOG.contacts.length = 0;
            all.forEach(function (c) { mBTOG.contacts.push(c); });
            /* Keep the existing legacy projection in step with the canonical pool. */
            return mBTOG.saveContacts().then(function () {
                var list = document.getElementById('contactsListBody'), search = document.getElementById('contactsSearchInput');
                if (list) list.innerHTML = _mBTContactRows(all, search && search.value);
                var undo = document.getElementById('dbContactUndo');
                if (undo) undo.innerHTML = _mBTContactUndoHtml();
                return all;
            });
        });
    };
    window.mBT_UI_Settings_bindContactSearch = function () {
        var input = document.getElementById('contactsSearchInput');
        if (input) input.oninput = function () { document.getElementById('contactsListBody').innerHTML = _mBTContactRows(mBTOG.contacts, input.value); };
        window.mBT_UI_Settings_refreshContacts().catch(function () { mBTME.alert('Contacts', 'Could not load contacts. Try again.'); });
    };
    window.mBT_UI_Settings_openContactTool = function (id, action) {
        mBTME.close('dbContactModal');
        mBTME.close('settingsModal');
        setTimeout(function () {
            var b = window.budget || {};
            openTool('./src/tools/contacts/index.html?projectKey=' + encodeURIComponent('prodBudget_v5_' + (b.projectName || '')) + '&currency=' + encodeURIComponent(b.displayCurrency || b.currency || 'JMD') + '&highlightId=' + encodeURIComponent(id || '') + '&contactAction=' + encodeURIComponent(action));
        }, 400);
    };
    window.mBT_UI_Settings_deleteContact = function (id) {
        mBTStorage.getContactById(id).then(function (c) {
            if (!c || c.readOnly) throw new Error('This contact is unavailable or read-only.');
            mBTME.confirm('Delete contact', 'Delete ' + c.name + ' from the Contacts pool? Existing budget items and payment records will remain.', function () {
                mBTStorage.deleteContact(id).then(function () {
                    _mBTDeletedContacts.push(c);
                    mBTME.close('dbContactModal');
                    return window.mBT_UI_Settings_refreshContacts();
                }).catch(function () { mBTME.alert('Contacts', 'Could not delete the contact or refresh the list. Reopen Contacts to check the saved state.'); });
            });
        }).catch(function (err) { mBTME.alert('Contacts', err.message); });
    };
    function _mBTContactView(id) {
        mBTStorage.getContactById(id).then(function (c) {
            if (!c) throw new Error('This contact is no longer in the Contacts pool.');
            var fields = [['Name', c.name], ['Role', c.role], ['Department', c.department], ['Email', c.email], ['Phone', c.phone], ['Rate', c.rate == null ? '' : c.rate + ' ' + (c.currency || '')], ['Diet', c.dietaryRestrictions], ['Allergies', c.allergies], ['Wallet', c.walletType], ['Wallet address', c.walletAddress]];
            var html = '<div class="p-4 space-y-3 overflow-y-auto min-h-0"><dl class="space-y-2">' + fields.filter(function (f) { return f[1] != null && f[1] !== ''; }).map(function (f) { return '<div><dt class="text-[9px] font-black uppercase text-slate-400">' + esc(f[0]) + '</dt><dd class="text-xs break-words">' + esc(f[1]) + '</dd></div>'; }).join('') + '</dl>';
            if (c.portfolio && c.portfolio.length) html += '<p class="text-xs">Portfolio: ' + c.portfolio.length + ' saved ' + (c.portfolio.length === 1 ? 'item.' : 'items.') + '</p>';
            if (!c.readOnly) html += '<div class="flex gap-2"><button type="button" data-mbt-act="contact-edit" data-mbt-a1="' + esc(id) + '" class="h-8 px-3 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold">Edit</button><button type="button" data-mbt-act="contact-delete" data-mbt-a1="' + esc(id) + '" class="h-8 px-3 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold">Delete</button></div>';
            mBTME.open('dbContact', 'Contact', html + '</div>', 'max-w-md');
        }).catch(function (err) { mBTME.alert('Contacts', err.message); });
    }

    function _mBTTierShort(name) {
        if (name === 'Standard') return 'STD';
        if (name === 'Indie') return 'Indie';
        if (name === 'Studio') return 'Studio';
        return name || '';
    }
    function _mBTRegionShort(name) {
        var codes = {
            Jamaica: 'JM', USA: 'US', UK: 'UK', Canada: 'CA', Australia: 'AU',
            Trinidad: 'TT', Barbados: 'BB', Guyana: 'GY', India: 'IN', Thailand: 'TH',
            Philippines: 'PH', Vietnam: 'VN', Poland: 'PL', Mexico: 'MX', Brazil: 'BR',
            Colombia: 'CO', 'South Africa': 'ZA'
        };
        if (codes[name]) return codes[name];
        var raw = String(name || '');
        if (!raw) return '';
        return raw.length <= 3 ? raw.toUpperCase() : raw.slice(0, 2).toUpperCase();
    }
    /* Short closeable notes. Every sentence is what contributeBudget or syncFromCloud does. */
    window._mBTDbExplain = function (which) {
        var title = which === 'share' ? 'Share' : 'Sync';
        var message = which === 'share'
            ? 'While Share is on, you are signed in, and online, saving a budget or syncing a shared budget can send each price you typed. That send happens once, and only for a line that is still in use.\n\nThe send is the price id, your user id, the budget id or project name, and the line id. It also sends the role, department, item type, supplier category, unit, rate, currency, and the Database region.\n\nThere is no name, email, or phone field. A line whose role is exactly the crew or contact name is skipped. A name typed into the role, the description, or the project name is sent as typed.'
            : 'While Sync is on and online, this Database reads OpenGate community rates and the averages for the selected region, and leaves prices unchanged when offline.\n\nA matching catalog row is given the OpenGate rate unless you added it or its source is override, missing rows are added, and a rate you added is never changed by Sync.\n\nYour budget lines only take OpenGate rates for the Database region, in your budget\'s currency, matched by description and unit. Prices you typed, locked, fixed or set in Stages are never changed.';
        if (window.mBTME) mBTME.alert(title, message);
    };
    /* Share follows the stored key contributeBudget reads, not a stale cache. */
    window._mBTSyncShareFromStore = function () {
        var on = localStorage.getItem('moo_og_share') === 'true';
        if (window.mBTOG && mBTOG.settings) mBTOG.settings.optInSharing = on;
        var btn = document.querySelector('.db-bar-share');
        if (!btn) return;
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        var pair = btn.parentNode;
        if (pair && pair.classList) {
            if (on) pair.classList.add('is-on');
            else pair.classList.remove('is-on');
        }
    };
    window._mBTToggleShare = function () {
        var on = localStorage.getItem('moo_og_share') === 'true';
        localStorage.setItem('moo_og_share', on ? 'false' : 'true');
        window._mBTSyncShareFromStore();
    };
    function renderDbView(subTab) {
        function esc(str) { return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
        var og = window.mBTOG || { rates: [], contacts: [], templates: [], settings: { location: 'Jamaica', optInSharing: false } };
        var isDark = localStorage.getItem('mbt_active_theme') === 'dark';
        var _shell = isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
        var _toolbarBg = isDark ? 'bg-slate-900/40' : 'bg-slate-50';
        var _contactsTb = isDark ? 'bg-indigo-950/40' : 'bg-indigo-50';
        var _search = isDark ? 'bg-slate-900 text-white border-slate-600' : 'bg-white border-slate-200';
        var _searchIndigo = isDark ? 'bg-slate-900 text-white border-indigo-800' : 'bg-white border-indigo-200';
        var _btnMuted = isDark ? 'bg-slate-700 border-slate-600 text-slate-200' : 'bg-white border-slate-200 text-slate-600';
        var _btnIndigo = isDark ? 'bg-indigo-900/50 text-indigo-200' : 'bg-indigo-200 text-indigo-800';
        var _select = isDark ? 'bg-slate-900 text-slate-200 border-slate-600' : 'bg-white text-slate-600 border-slate-200';
        var _txt = isDark ? 'text-slate-100' : 'text-slate-700';
        var _muted = isDark ? 'text-slate-400' : 'text-slate-400';
        var _empty = isDark ? 'text-slate-500' : 'text-slate-300';
        var _footBorder = isDark ? 'border-slate-700' : 'border-slate-100';
        var _amberBar = isDark ? 'bg-amber-950/40 text-amber-300 border-amber-900/50' : 'bg-amber-50 text-amber-700 border-amber-100';

        if (subTab === 'contacts') {
            var contacts = og.contacts || [];
            var listContent = _mBTContactRows(contacts, '');

            return '<div class="flex flex-col h-full overflow-hidden rounded-xl border ' + _shell + ' settings-db-panel">' +
                '<input type="file" id="csvImportInput" accept=".csv" class="hidden" onchange="importContactsCSV(this)">' +
                '<div class="db-toolbar ' + _contactsTb + ' shrink-0 z-10">' +
                    '<input type="text" id="contactsSearchInput" placeholder="SEARCH PERSONNEL.." class="db-toolbar-search ' + _searchIndigo + ' rounded-lg px-2 text-[10px] leading-4 font-black uppercase tracking-widest outline-none">' +
                    '<div class="db-toolbar-actions">' +
                        '<button type="button" onclick="mBT.features.settings.openAddContactModal()" class="h-8 px-2 rounded-lg text-[9px] leading-4 font-black uppercase tracking-widest ' + _btnIndigo + ' flex items-center gap-1">' + (mBTAssets.plus || '') + ' Add</button>' +
                        '<button type="button" onclick="document.getElementById(\'csvImportInput\').click()" class="h-8 px-2 rounded-lg text-[9px] leading-4 font-black uppercase tracking-widest ' + _btnIndigo + ' flex items-center gap-1">' + (mBTAssets.plus || '') + ' Import CSV</button>' +
                    '</div>' +
                '</div>' +
                '<div id="dbContactUndo" class="shrink-0 overflow-y-auto" style="max-height:128px">' + _mBTContactUndoHtml() + '</div>' +
                '<div id="contactsListBody" class="flex-grow overflow-y-auto no-scrollbar relative min-h-0">' + listContent + '</div>' +
            '</div>';
        }

        if (subTab === 'lineItems') {
            var region = (og.settings && og.settings.location) || 'Jamaica';
            var isSharing = localStorage.getItem('moo_og_share') === 'true';
            if (og.settings) og.settings.optInSharing = isSharing;
            var cloudSyncOn = localStorage.getItem('moo_og_cloud_sync') === 'true';
            var lastSyncRaw = localStorage.getItem('moo_og_last_sync');
            var lastSyncLabel = lastSyncRaw ? new Date(lastSyncRaw).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Never';

            var rates = (og.rates || []).slice().sort(function (a, b) {
                var da = (a.description || '').toLowerCase();
                var db = (b.description || '').toLowerCase();
                if (da < db) return -1;
                if (da > db) return 1;
                return 0;
            });
            var avgsRaw = localStorage.getItem('moo_og_rate_averages');
            var avgs = {};
            try { avgs = avgsRaw ? JSON.parse(avgsRaw) : {}; } catch (e) { }

            var rateRows = rates.length ? rates.map(function (r) {
                var custom = r.source === 'user';
                var key = (r.description || '').toLowerCase() + '|' + region.toLowerCase();
                var avg = avgs[key];
                var dispRate = r.rate;
                var dispCurr = r.currency || ((window.budget && window.budget.currency) || 'JMD');

                if (!custom && avg && avg.avg_rate > 0) {
                    dispRate = avg.avg_rate;
                    dispCurr = avg.currency || r.currency || ((window.budget && window.budget.currency) || 'JMD');
                }

                var sub = dispRate.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ' ' + dispCurr + ' / ' + r.unit;
                if (avg && avg.contributor_count > 0) sub += ' [Research: ' + avg.contributor_count + ']';

                var actions = _mBTRateRowActions(r, esc, dispRate, dispCurr).map(function (a) {
                    return {
                        title: a.title,
                        color: a.color,
                        act: a.act,
                        arg1: a.arg1,
                        arg2: a.arg2,
                        arg3: a.arg3,
                        arg4: a.arg4,
                        icon: a.icon,
                        label: a.title === 'Add' ? 'Apply' : (a.title && a.title.indexOf('Edit') === 0 ? 'Edit' : (a.title === 'Delete' ? 'Del' : ''))
                    };
                });

                return _mBTDbDenseRow({
                    esc: esc,
                    icon: '$',
                    title: r.description,
                    badge: custom ? 'Custom' : '',
                    subtitle: sub,
                    titleCls: 'text-[10px] leading-4 font-black uppercase ' + _txt + ' truncate',
                    subCls: 'text-[9px] leading-4 ' + _muted + ' font-bold truncate',
                    iconCls: isDark
                        ? 'w-8 h-8 rounded-lg bg-emerald-900/40 flex items-center justify-center text-emerald-400 shrink-0 text-[10px] leading-4 font-black'
                        : 'w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0 text-[10px] leading-4 font-black',
                    actions: actions
                });
            }).join('') : '<div class="p-8 text-center ' + _empty + ' text-[9px] leading-4 font-black uppercase tracking-widest">No Rates Loaded</div>';

            /* Short labels in this bar only. The option value stays the real tier or region name. */
            var regionOpts = (og.RATE_REGIONS ? Object.keys(og.RATE_REGIONS) : [])
                .map(function (r) { return '<option value="' + esc(r) + '"' + (region === r ? ' selected' : '') + '>' + esc(_mBTRegionShort(r)) + '</option>'; }).join('');
            var currentTier = (og.settings && typeof og.settings.getMarketTier === 'function') ? og.settings.getMarketTier() : (localStorage.getItem('moo_og_market_tier') || 'Standard');
            var tierList = (og.MARKET_TIERS && og.MARKET_TIERS.length) ? og.MARKET_TIERS : ['Standard', 'Indie', 'Studio'];
            var tierOpts = tierList.map(function (t) {
                return '<option value="' + esc(t) + '"' + (currentTier === t ? ' selected' : '') + '>' + esc(_mBTTierShort(t)) + '</option>';
            }).join('');

            var citation = (typeof og._getRegionIntelligence === 'function') ? og._getRegionIntelligence(region) : '';
            var syncPair = cloudSyncOn ? ' db-bar-pair is-on' : ' db-bar-pair';
            var sharePair = isSharing ? ' db-bar-pair is-on' : ' db-bar-pair';

            return '<div class="flex flex-col h-full overflow-hidden rounded-xl border ' + _shell + ' settings-db-panel">' +
                '<div class="db-bar' + (isDark ? ' db-bar-dark' : '') + ' shrink-0 z-10">' +
                    '<button type="button" class="db-bar-plus" aria-label="Add rate" onclick="mBT.features.settings.openAddRateFromSearch()">' + mBTAssets.plus + '</button>' +
                    '<label class="db-bar-search">' + mBTAssets.search +
                        '<input type="text" id="dbSearchInput" placeholder="Search global rates..." aria-label="Search global rates">' +
                    '</label>' +
                    '<div class="db-bar-tools">' +
                    '<div class="db-bar-syncshare">' +
                    '<span class="db-bar-divider" aria-hidden="true"></span>' +
                    '<div class="' + syncPair + '">' +
                        '<button type="button" class="db-bar-toggle" aria-pressed="' + (cloudSyncOn ? 'true' : 'false') + '" onclick="mBT.features.settings.toggleCloudSync()">' + mBTAssets.sync + ' Sync</button>' +
                        '<button type="button" class="db-bar-bang" aria-label="How Sync works" onclick="window._mBTDbExplain(\'sync\')">!</button>' +
                    '</div>' +
                    '<div class="' + sharePair + '">' +
                        '<button type="button" class="db-bar-toggle db-bar-share" aria-pressed="' + (isSharing ? 'true' : 'false') + '" onclick="window._mBTToggleShare()">' + mBTAssets.cloud + ' Share</button>' +
                        '<button type="button" class="db-bar-bang" aria-label="How Share works" onclick="window._mBTDbExplain(\'share\')">!</button>' +
                    '</div>' +
                    '</div>' +
                    '<div class="db-bar-tierapply">' +
                    '<span class="db-bar-divider" aria-hidden="true"></span>' +
                    '<label class="db-bar-choice">' + (mBTAssets.layers || '') +
                        '<select aria-label="Tier" title="' + esc(currentTier) + '" onchange="if(window.mBTOG&&mBTOG.settings)mBTOG.settings.setMarketTier(this.value).then(function(){ _mBTRefreshDbRates(); if(window._mBTRefreshApplyRatesBar)window._mBTRefreshApplyRatesBar(); });">' +
                            tierOpts +
                        '</select>' +
                        '<span class="db-bar-chevron" aria-hidden="true">' + mBTAssets.chevronDown + '</span>' +
                    '</label>' +
                    '<label class="db-bar-choice">' + mBTAssets.mapPin +
                        '<select aria-label="Region" title="' + esc(region) + '" onchange="if(window.mBTOG&&mBTOG.settings)mBTOG.settings.setLocation(this.value).then(function(){ _mBTRefreshDbRates(); if(window._mBTRefreshApplyRatesBar)window._mBTRefreshApplyRatesBar(); });">' +
                            regionOpts +
                        '</select>' +
                        '<span class="db-bar-chevron" aria-hidden="true">' + mBTAssets.chevronDown + '</span>' +
                    '</label>' +
                    '<button type="button" class="db-bar-apply" onclick="window._mBTOpenApplyRatesConfirm()">Apply</button>' +
                    '</div>' +
                    '</div>' +
                '</div>' +
                _mBTApplyRatesBarHtml() +
                '<div id="dbListBody" class="flex-grow overflow-y-auto no-scrollbar relative min-h-0">' + rateRows + '</div>' +
                (citation
                    ? '<div class="px-2 py-2 shrink-0 border-t ' + _footBorder + ' space-y-0"><p class="text-[8px] leading-4 font-medium text-blue-500">' + esc(citation.replace(/^INTELLIGENCE:\s*/i, '')) + '</p><p class="text-[8px] leading-4 ' + _muted + ' font-medium">Last sync: ' + lastSyncLabel + '</p></div>'
                    : '<div class="px-2 py-2 shrink-0 border-t ' + _footBorder + '"><p class="text-[8px] leading-4 ' + _muted + ' font-medium">Last sync: ' + lastSyncLabel + '</p></div>') +
            '</div>';
        }

        if (subTab === 'templates') {
            var templates = og.templates || [];
            var tRows = templates.length ? templates.map(function (t) {
                return _mBTDbDenseRow({
                    esc: esc,
                    title: t.label || t.name || 'Template',
                    subtitle: t.cat || 'General',
                    titleCls: 'text-[10px] leading-4 font-black uppercase ' + _txt + ' truncate',
                    subCls: 'text-[9px] leading-4 ' + _muted + ' font-bold truncate'
                });
            }).join('') : '<div class="p-8 text-center ' + _empty + ' text-[9px] leading-4 font-black uppercase tracking-widest">No Templates</div>';

            return '<div class="flex flex-col h-full overflow-hidden rounded-xl border ' + _shell + ' settings-db-panel">' +
                '<div class="db-toolbar db-toolbar--solo ' + _contactsTb + ' shrink-0">' +
                    '<input type="text" id="templateSearchInput" placeholder="Search Templates.." class="db-toolbar-search ' + _searchIndigo + ' rounded-lg px-2 text-[10px] leading-4 font-black uppercase tracking-widest outline-none">' +
                '</div>' +
                '<div class="flex-grow overflow-y-auto no-scrollbar min-h-0">' + tRows + '</div>' +
            '</div>';
        }

        if (subTab === 'trash') {
            var trashRaw = null;
            try { trashRaw = JSON.parse(localStorage.getItem('moo_og_trash') || 'null'); } catch (e) {}
            var trashItems = Array.isArray(trashRaw) ? trashRaw : [];
            var trRows = trashItems.length ? trashItems.map(function (item, idx) {
                return _mBTDbDenseRow({
                    esc: esc,
                    title: item.description || item.name || 'Item',
                    subtitle: item.deletedAt ? new Date(item.deletedAt).toLocaleDateString() : '',
                    titleCls: 'text-[10px] leading-4 font-black uppercase ' + _txt + ' truncate',
                    subCls: 'text-[9px] leading-4 ' + _muted + ' font-bold truncate',
                    rowExtra: isDark ? 'hover:bg-rose-950/20' : 'hover:bg-rose-50',
                    actions: [{
                        label: 'Remove',
                        title: 'Remove',
                        color: 'rose',
                        act: 'trash-remove', arg1: idx
                    }]
                });
            }).join('') : '<div class="p-8 text-center ' + _empty + ' text-[9px] leading-4 font-black uppercase tracking-widest">Bin is Empty</div>';

            return '<div class="flex flex-col h-full overflow-hidden rounded-xl border ' + _shell + ' settings-db-panel">' +
                '<div class="flex-grow overflow-y-auto no-scrollbar min-h-0">' + trRows + '</div>' +
            '</div>';
        }

        return '<div class="p-8 text-center ' + _empty + ' text-[9px] leading-4 font-black uppercase tracking-widest">View Not Found</div>';
    }

    /* Re-renders only the rates list body — no modal reset */
    function _mBTRefreshDbRates() {
        var body = document.getElementById('dbListBody');
        if (!body) return;
        var og = window.mBTOG || { rates: [], settings: { location: 'Jamaica' } };
        function esc(str) { return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
        var region = (og.settings && og.settings.location) || 'Jamaica';
        var rates = (og.rates || []).slice().sort(function (a, b) {
            var da = (a.description || '').toLowerCase();
            var db = (b.description || '').toLowerCase();
            if (da < db) return -1;
            if (da > db) return 1;
            return 0;
        });
        var avgsRaw = localStorage.getItem('moo_og_rate_averages');
        var avgs = {};
        try { avgs = avgsRaw ? JSON.parse(avgsRaw) : {}; } catch (e) {}
        var isDarkR = localStorage.getItem('mbt_active_theme') === 'dark';
        var _txtR = isDarkR ? 'text-slate-100' : 'text-slate-700';
        var _mutedR = isDarkR ? 'text-slate-400' : 'text-slate-400';
        var _emptyR = isDarkR ? 'text-slate-500' : 'text-slate-300';
        var rateRows = rates.length ? rates.map(function (r) {
            var custom = r.source === 'user';
            var key = (r.description || '').toLowerCase() + '|' + region.toLowerCase();
            var avg = avgs[key];
            var dispRate = r.rate;
            var dispCurr = r.currency || ((window.budget && window.budget.currency) || 'JMD');
            if (!custom && avg && avg.avg_rate > 0) { dispRate = avg.avg_rate; dispCurr = avg.currency || r.currency || ((window.budget && window.budget.currency) || 'JMD'); }
            var sub = dispRate.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ' ' + dispCurr + ' / ' + r.unit;
            if (avg && avg.contributor_count > 0) sub += ' [Research: ' + avg.contributor_count + ']';
            var actions = _mBTRateRowActions(r, esc, dispRate, dispCurr).map(function (a) {
                return {
                    title: a.title,
                    color: a.color,
                    act: a.act,
                    arg1: a.arg1,
                    arg2: a.arg2,
                    arg3: a.arg3,
                    arg4: a.arg4,
                    icon: a.icon,
                    label: a.title === 'Add' ? 'Apply' : (a.title && a.title.indexOf('Edit') === 0 ? 'Edit' : (a.title === 'Delete' ? 'Del' : ''))
                };
            });
            return _mBTDbDenseRow({
                esc: esc,
                icon: '$',
                title: r.description,
                badge: custom ? 'Custom' : '',
                subtitle: sub,
                titleCls: 'text-[10px] leading-4 font-black uppercase ' + _txtR + ' truncate',
                subCls: 'text-[9px] leading-4 ' + _mutedR + ' font-bold truncate',
                iconCls: isDarkR
                    ? 'w-8 h-8 rounded-lg bg-emerald-900/40 flex items-center justify-center text-emerald-400 shrink-0 text-[10px] leading-4 font-black'
                    : 'w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0 text-[10px] leading-4 font-black',
                actions: actions
            });
        }).join('') : '<div class="p-8 text-center ' + _emptyR + ' text-[9px] leading-4 font-black uppercase tracking-widest">No Rates Loaded</div>';
        body.innerHTML = rateRows;
    }
    window._mBTRefreshDbRates = _mBTRefreshDbRates;

    /* ── Apply Rates ──────────────────────────────────────────────────────
       Settings > Database > Rates. Bar under search/scale/region shows the
       current scope; Apply Rates opens an inline confirm pane with a per
       item diff, never writes straight away. Manually edited budget items
       are protected by default. Undo restores every rate in one step.
       Mirrors AIModule.js: _findItem matching (exact, then normalized, then
       a single unambiguous partial), and the snapshot/restore undo shape
       used by _commitSuggestion / undoLastSuggestion. Totals are always
       recomputed through mBTLE.reconcile(), never written by hand. */

    function _mBTEsc(str) { return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }

    /* Mirrors AIModule._normalizeName so matching behaves the same way. */
    function _mBTNormalizeName(s) {
        return String(s || '')
            .toLowerCase()
            .replace(/&/g, ' and ')
            .replace(/[^a-z0-9]+/g, ' ')
            .replace(/^\s+|\s+$/g, '');
    }

    /* Mirrors AIModule._findItem: exact match, then normalized, then a
       single unambiguous partial. Never guesses between two candidates. */
    function _mBTFindBudgetItem(items, wanted) {
        var i;
        for (i = 0; i < items.length; i++) {
            if ((items[i].description || '') === wanted) return items[i];
        }
        var want = _mBTNormalizeName(wanted);
        if (!want) return null;
        for (i = 0; i < items.length; i++) {
            if (_mBTNormalizeName(items[i].description) === want) return items[i];
        }
        var hits = [];
        for (i = 0; i < items.length; i++) {
            var d = _mBTNormalizeName(items[i].description);
            if (d.indexOf(want) !== -1 || want.indexOf(d) !== -1) hits.push(items[i]);
        }
        return hits.length === 1 ? hits[0] : null;
    }

    /* Every line item across every section, flattened for matching. */
    function _mBTAllBudgetItems() {
        var budget = window.budget;
        var out = [];
        if (!budget || !budget.sections) return out;
        var keys = Object.keys(budget.sections);
        var i, items, j;
        for (i = 0; i < keys.length; i++) {
            items = (budget.sections[keys[i]] && budget.sections[keys[i]].items) || [];
            for (j = 0; j < items.length; j++) out.push(items[j]);
        }
        return out;
    }

    /* A line item counts as manually edited when the user hand set its rate
       (item.rateSource === 'custom', the same flag index.html sets on a
       direct rate edit) or the row is explicitly locked (rateType ===
       'fixed'). Both are existing signals already in the codebase, used
       instead of inventing a new one. */
    function _mBTItemIsEdited(item) {
        if (!item) return false;
        return window.mBTBatch2 ? mBTBatch2.protectedPrice(item) : (item.rateSource === 'custom' || item.rateType === 'fixed');
    }

    /* Convert a card rate (in its own currency) into the budget's currency,
       the same helper addRateToBudget uses. */
    function _mBTConvertToBudgetCurrency(rate, fromCurrency) {
        var budget = window.budget;
        var budgetCurr = (budget && budget.currency) || window.displayCurrency || 'JMD';
        return mBT.le.convertCurrencyOrNull(Number(rate) || 0, fromCurrency || budgetCurr, budgetCurr, budget);
    }

    /* Build the diff between every scoped card rate and any budget item
       whose description matches it. Only description-matched rows appear;
       quantity, unit and actual are never inspected or touched. */
    function _mBTBuildRateDiff() {
        var og = window.mBTOG || { rates: [], settings: { location: 'Jamaica' } };
        var rates = og.rates || [];
        var allItems = _mBTAllBudgetItems();
        var rows = [];
        var i;
        /* Iterate LINE ITEMS, not card rates. Walking the card the other way
           let several cards claim the same item ("Director" and "Director of
           Photography (DP)" both matched one DP line, proposing two different
           rates), and let a loose partial hand an item a rate belonging to a
           different role. One item resolves to at most one card, or none. */
        for (i = 0; i < allItems.length; i++) {
            var item = allItems[i];
            var desc = item && item.description;
            if (!desc) continue;
            var card = _mBTFindCardForItem(rates, desc);
            if (!card) continue;
            /* Write the price at the open budget's own tier, the same number the picker and a new budget row use. */
            var priced = card;
            if (window.budget && budget.productionTier && og.rateForTier) priced = og.rateForTier(card, budget.productionTier);
            var newRate = _mBTConvertToBudgetCurrency(priced.rate, priced.currency);
            var curRate = parseFloat(item.rate) || 0;
            rows.push({
                itemId: item.id,
                description: item.description,
                current: curRate,
                proposed: newRate,
                sourceRate: priced.rate,
                sourceCurrency: priced.currency || ((window.budget && budget.currency) || 'JMD'),
                edited: _mBTItemIsEdited(item),
                /* The same rule the write uses (following on, price not typed or locked). */
                eligible: !!(window.mBTBatch2 && mBTBatch2.eligible(item))
            });
        }
        return rows;
    }

    /* Resolve one line item description to a single card rate: exact, then
       normalized, then a single unambiguous partial. Returns null when two or
       more cards could match, so an ambiguous name is never silently guessed.
       Mirrors AIModule._findItem's resolution order. */
    function _mBTFindCardForItem(rates, description) {
        var target = String(description || '');
        var norm = _mBTNormalizeName(target);
        var i, card, hit;
        if (!norm) return null;

        for (i = 0; i < rates.length; i++) {
            if (String(rates[i].description || '') === target) return rates[i];
        }
        for (i = 0; i < rates.length; i++) {
            if (_mBTNormalizeName(rates[i].description) === norm) return rates[i];
        }
        /* Partial: accept only when exactly one card is a candidate. */
        hit = null;
        for (i = 0; i < rates.length; i++) {
            card = rates[i];
            var cn = _mBTNormalizeName(card.description);
            if (!cn) continue;
            if (cn.indexOf(norm) > -1 || norm.indexOf(cn) > -1) {
                if (hit && _mBTNormalizeName(hit.description) !== cn) return null;
                if (!hit) hit = card;
            }
        }
        return hit;
    }

    function _mBTFormatMoney(n, cur) {
        var v = (typeof n === 'number' && !isNaN(n)) ? n : 0;
        return v.toLocaleString(undefined, { maximumFractionDigits: 0 }) + ' ' + (cur || '');
    }

    /* The bar under search/scale/region: scope (rate count, scale/region,
       currency) and how many budget line items match it right now. */
    function _mBTApplyRatesBarHtml() {
        var og = window.mBTOG || { rates: [], settings: { location: 'Jamaica' } };
        var region = (og.settings && og.settings.location) || 'Jamaica';
        var tier = (og.settings && typeof og.settings.getMarketTier === 'function') ? og.settings.getMarketTier() : (localStorage.getItem('moo_og_market_tier') || 'Standard');
        /* Apply Rates writes the open budget's tier, so say that one. */
        if (window.budget && budget.productionTier) tier = budget.productionTier;
        var rates = og.rates || [];
        var cur = (window.budget && budget.currency) || 'JMD';
        var diff = _mBTBuildRateDiff();

        var isDarkBar = localStorage.getItem('mbt_active_theme') === 'dark';
        var barCls = isDarkBar
            ? 'px-2 py-2 border-b border-amber-900/50 bg-amber-950/40 text-[8px] leading-4 font-bold text-amber-300 uppercase tracking-widest text-center truncate shrink-0'
            : 'px-2 py-2 border-b border-amber-100 bg-amber-50 text-[8px] leading-4 font-bold text-amber-700 uppercase tracking-widest text-center truncate shrink-0';
        var paneBorder = isDarkBar ? 'border-slate-700' : 'border-slate-100';
        var paneBg = isDarkBar ? 'bg-slate-800' : 'bg-white';
        var doneBg = isDarkBar ? 'bg-emerald-950/40 border-emerald-900/50' : 'bg-emerald-50 border-emerald-100';
        return '<div id="applyRatesBar" class="' + barCls + '">' +
                '<span id="applyRatesScopeCount">' + rates.length + '</span> rates &middot; ' +
                '<span id="applyRatesScopeLabel">' + _mBTEsc(tier + ' / ' + region) + '</span> &middot; ' +
                '<span id="applyRatesCurLabel">' + _mBTEsc(cur) + '</span> &middot; ' +
                '<span id="applyRatesMatchLabel">' + diff.length + ' of ' + rates.length + ' line items match</span>' +
            '</div>' +
            '<div id="applyRatesConfirmPane" class="hidden px-3 py-2 ' + paneBg + ' border-b ' + paneBorder + ' shrink-0"></div>' +
            '<div id="applyRatesDonePane" class="hidden px-3 py-2 border-b items-center gap-3 shrink-0 ' + doneBg + '"></div>';
    }

    /* Re-render just the bar (region/tier changes call this alongside the
       list refresh, without a full modal repaint). Any open confirm pane
       is closed first, since its diff was built against the old scope. */
    function _mBTRefreshApplyRatesBar() {
        var barWrap = document.getElementById('applyRatesBar');
        if (!barWrap || !barWrap.parentNode) return;
        window._mBTApplyRatesState = null;
        var container = barWrap.parentNode;
        var confirmPane = document.getElementById('applyRatesConfirmPane');
        var donePane = document.getElementById('applyRatesDonePane');
        if (confirmPane) { confirmPane.parentNode.removeChild(confirmPane); }
        if (donePane) { donePane.parentNode.removeChild(donePane); }
        container.removeChild(barWrap);
        var tmp = document.createElement('div');
        tmp.innerHTML = _mBTApplyRatesBarHtml();
        var nodes = [];
        while (tmp.firstChild) nodes.push(tmp.removeChild(tmp.firstChild));
        var listBody = document.getElementById('dbListBody');
        var i;
        for (i = 0; i < nodes.length; i++) {
            if (nodes[i].nodeType === 1) container.insertBefore(nodes[i], listBody || null);
        }
    }
    window._mBTRefreshApplyRatesBar = _mBTRefreshApplyRatesBar;

    /* Render the confirm pane's diff rows. keepEdited = true excludes rows
       tagged EDITED (the default, protecting hand set rates). */
    /* The lines a replace will really change: eligible by the write's own rule, and with a different price. */
    function _mBTDiffVisible(diff, keepEdited) {
        return diff.filter(function (d) { return d.proposed !== null && d.eligible && d.proposed !== d.current && !(keepEdited && d.edited); });
    }
    /* Why nothing qualifies, in plain words. */
    function _mBTNoneReason(diff) {
        if (!diff.length) return 'No line in this budget matches a rate in this list.';
        var following = !!(window.mBTBatch2 && mBTBatch2.following());
        if (!following) return 'Sync is off, so no line prices are replaced. Turn it on in the Database tab, then try again.';
        /* Say every reason that applies: typed or locked lines are named even when other lines already match. */
        var lockedCount = diff.filter(function (d) { return d.edited; }).length;
        var sameCount = diff.filter(function (d) { return !d.edited && d.eligible && d.proposed === d.current; }).length;
        var parts = [];
        var missingCount = diff.filter(function (d) { return d.proposed === null; }).length;
        if (missingCount) parts.push(missingCount + ' matching prices have no exchange rate. No rate was added; sources keep their own currencies.');
        if (lockedCount) parts.push((lockedCount === 1 ? '1 matching line has a price you typed or locked and is left alone' : lockedCount + ' matching lines have a price you typed or locked and are left alone') + '.');
        if (sameCount) parts.push((sameCount === 1 ? '1 other matching line already has' : sameCount + ' other matching lines already have') + ' this price.');
        return parts.length ? parts.join(' ') : 'No matching line can be replaced.';
    }
    /* Keeps the confirm pane open and says why nothing was written. */
    function _mBTPaneNotice(reason, rebuild) {
        var pane = document.getElementById('applyRatesConfirmPane');
        if (!pane) return;
        var html = '';
        if (rebuild) {
            var fresh = _mBTBuildRateDiff();
            window._mBTApplyRatesState = { diff: fresh, keepEdited: true };
            html = _mBTRenderDiffRows(fresh, true).html;
            if (!_mBTDiffVisible(fresh, true).length) reason = _mBTNoneReason(fresh);
        }
        var note = '<div role="alert" class="mb-2 px-2 py-1.5 rounded-lg bg-amber-50 text-[9px] font-bold text-amber-700 leading-relaxed">' + _mBTEsc(reason) + '</div>';
        if (rebuild) pane.innerHTML = note + html;
        else { var old = pane.querySelector('[role="alert"]'); if (old && old.parentNode) old.parentNode.removeChild(old); pane.insertAdjacentHTML('afterbegin', note); }
        pane.classList.remove('hidden');
    }
    function _mBTRenderDiffRows(diff, keepEdited) {
        var og = window.mBTOG || { rates: [], settings: { location: 'Jamaica' } };
        var region = (og.settings && og.settings.location) || 'Jamaica';
        var rates = og.rates || [];
        var cur = (window.budget && budget.currency) || 'JMD';
        var visible = _mBTDiffVisible(diff, keepEdited);

        var rowsHtml = visible.map(function (d, idx) {
            var delta = d.proposed - d.current;
            var up = delta > 0;
            var col = up ? 'text-rose-600' : (delta < 0 ? 'text-emerald-600' : 'text-slate-400');
            var sign = up ? '+' : '';
            return '<tr class="border-t border-slate-50">' +
                '<td class="p-1.5"><input type="checkbox" checked data-diff-idx="' + idx + '" class="applyRatesRowCheck w-3.5 h-3.5 accent-blue-600"></td>' +
                '<td class="p-1.5 text-[10px] font-bold text-slate-700 truncate">' + _mBTEsc(d.description) + (d.edited ? ' <span class="text-[8px] text-amber-600 font-black">EDITED</span>' : '') + '</td>' +
                '<td class="p-1.5 text-right text-[10px] text-slate-500">' + _mBTEsc(_mBTFormatMoney(d.current, cur)) + '</td>' +
                '<td class="p-1.5 text-right text-[10px] font-black text-slate-700">' + _mBTEsc(_mBTFormatMoney(d.proposed, cur)) + '</td>' +
                '<td class="p-1.5 pr-2 text-right text-[10px] ' + col + '">' + sign + _mBTEsc(_mBTFormatMoney(delta, cur)) + '</td>' +
            '</tr>';
        }).join('');

        var editedCount = diff.filter(function (d) { return d.edited; }).length;

        return {
            html:
                (diff.some(function (d) { return d.proposed === null; }) ? '<p class="text-amber-700 text-[10px]">No exchange rate; these source prices are left out and no rate was added: ' + diff.filter(function (d) { return d.proposed === null; }).map(function (d) { return _mBTEsc(d.description) + ' ' + _mBTEsc(_mBTFormatMoney(d.sourceRate, d.sourceCurrency)); }).join('; ') + '.</p>' : '') +
                '<div class="text-[10px] font-black uppercase tracking-widest text-slate-700 mb-1">' + (visible.length ? 'Replace rates on ' + visible.length + ' line items?' : 'No rates to replace') + '</div>' +
                '<p class="text-[10px] font-bold text-slate-500 mb-3 leading-relaxed">' +
                    'Only items whose description matches a rate in this list change. Quantities, units and ' +
                    'actuals are untouched. Items you have edited by hand are listed below, uncheck any you want to keep.' +
                '</p>' +
                '<div class="rounded-xl border border-slate-100 overflow-hidden mb-3 max-h-56 overflow-y-auto no-scrollbar">' +
                    '<table class="w-full">' +
                        '<thead class="bg-slate-50 text-slate-400">' +
                            '<tr>' +
                                '<th class="text-left p-1.5 w-6"></th>' +
                                '<th class="text-left p-1.5 text-[9px] font-black uppercase tracking-widest">Line item</th>' +
                                '<th class="text-right p-1.5 text-[9px] font-black uppercase tracking-widest">Current</th>' +
                                '<th class="text-right p-1.5 text-[9px] font-black uppercase tracking-widest">New</th>' +
                                '<th class="text-right p-1.5 pr-2 text-[9px] font-black uppercase tracking-widest">Change</th>' +
                            '</tr>' +
                        '</thead>' +
                        '<tbody id="applyRatesDiffBody">' + (rowsHtml || '<tr><td colspan="5" class="p-3 text-center text-[9px] font-black uppercase tracking-widest text-slate-400">' + _mBTEsc(_mBTNoneReason(diff)) + '</td></tr>') + '</tbody>' +
                    '</table>' +
                '</div>' +
                '<div class="flex items-center gap-2 mb-3 px-1">' +
                    '<p class="text-[9px] font-bold text-slate-600">User-entered and locked prices stay unchanged (' + editedCount + ' items).</p>' +
                '</div>' +
                '<div class="flex gap-2">' +
                    '<button onclick="window._mBTCancelApplyRates()" class="flex-1 py-2 rounded-xl bg-slate-50 text-[9px] font-black uppercase tracking-widest text-slate-600">Cancel</button>' +
                    '<button' + (visible.length ? '' : ' disabled') + ' onclick="window._mBTCommitApplyRates()" class="flex-1 py-2 rounded-xl bg-blue-600 text-white text-[9px] font-black uppercase tracking-widest hover:bg-blue-500 transition-all' + (visible.length ? '' : ' opacity-40 cursor-not-allowed') + '">' + (visible.length ? 'Replace ' + visible.length + (visible.length === 1 ? ' rate' : ' rates') : 'Nothing to replace') + '</button>' +
                '</div>',
            count: visible.length
        };
    }

    /* Session state for the open confirm pane. Not persisted; Cancel or a
       fresh Apply click both discard it. */
    window._mBTApplyRatesState = null;

    window._mBTOpenApplyRatesConfirm = function () {
        var pane = document.getElementById('applyRatesConfirmPane');
        var donePane = document.getElementById('applyRatesDonePane');
        if (!pane) return;
        var diff = _mBTBuildRateDiff();
        window._mBTApplyRatesState = { diff: diff, keepEdited: true };
        var built = _mBTRenderDiffRows(diff, true);
        pane.innerHTML = built.html;
        pane.classList.remove('hidden');
        if (donePane) { donePane.classList.add('hidden'); donePane.innerHTML = ''; }
    };

    window._mBTToggleKeepEdited = function (checked) {
        if (!window._mBTApplyRatesState) return;
        window._mBTApplyRatesState.keepEdited = true;
        var pane = document.getElementById('applyRatesConfirmPane');
        if (!pane) return;
        var built = _mBTRenderDiffRows(window._mBTApplyRatesState.diff, window._mBTApplyRatesState.keepEdited);
        pane.innerHTML = built.html;
    };

    window._mBTCancelApplyRates = function () {
        window._mBTApplyRatesState = null;
        var pane = document.getElementById('applyRatesConfirmPane');
        if (pane) { pane.classList.add('hidden'); pane.innerHTML = ''; }
    };

    /* Commit: only the checked, non excluded rows are written. Rate and
       baseRate are updated on the matched item; quantity, unit and actual
       are never touched. Totals are recomputed through mBTLE.reconcile(),
       never written by hand. A full pre-apply backup is kept for Undo. */
    window._mBTCommitApplyRates = function () {
        var mBTME = window.mBTME;
        var state = window._mBTApplyRatesState;
        if (!state || !window.budget) return;

        var pane = document.getElementById('applyRatesConfirmPane');
        var checks = pane ? pane.querySelectorAll('.applyRatesRowCheck') : [];
        var visible = _mBTDiffVisible(state.diff, state.keepEdited);
        var checkedIds = {};
        var i;
        for (i = 0; i < checks.length; i++) {
            if (checks[i].checked) {
                var idx = parseInt(checks[i].getAttribute('data-diff-idx'), 10);
                if (visible[idx]) checkedIds[visible[idx].itemId] = true;
            }
        }

        var toApply = visible.filter(function (d) { return checkedIds[d.itemId]; });
        if (!toApply.length) {
            _mBTPaneNotice(visible.length ? 'No line is ticked, so nothing was replaced. Tick the lines you want, then press Replace.' : _mBTNoneReason(state.diff), false);
            return;
        }

        var backup;
        try {
            backup = JSON.stringify({ id: window.budget.id, projectName: window.budget.projectName,
                collab_project_id: window.budget.collab_project_id, sections: window.budget.sections });
        } catch (e) { backup = null; }
        if (!backup) return mBTME.alert('Rates Not Applied', 'Could not create a safe undo record. No rates were changed.');

        var allItems = _mBTAllBudgetItems();
        var beforeTotal = (typeof window.budget.grandTotal === 'number') ? window.budget.grandTotal : null;
        var applied = 0;
        var j, k;
        for (j = 0; j < toApply.length; j++) {
            var target = null;
            for (k = 0; k < allItems.length; k++) {
                if (allItems[k].id === toApply[j].itemId) { target = allItems[k]; break; }
            }
            if (!target || !window.mBTBatch2 || !mBTBatch2.eligible(target)) continue;
            target.rate = toApply[j].proposed;
            target.baseRate = toApply[j].proposed;
            applied++;
        }

        if (!applied) {
            /* The write checks the rule again just now (for example Follow OpenGate was turned off while this pane was open). */
            _mBTPaneNotice('Nothing was replaced. Follow OpenGate may have been turned off, or the lines changed, so the list below is updated.', true);
            return;
        }

        if (typeof window.saveBudget === 'function') window.saveBudget();
        if (window.mBTLE && typeof window.mBTLE.reconcile === 'function') window.mBTLE.reconcile();
        window._mBTApplyRatesLastBackup = JSON.stringify(mBTBudgetSafety.capture(JSON.parse(backup), window.budget, ['sections']));
        if (typeof window.forceSectionRebuild === 'function') window.forceSectionRebuild();
        if (typeof window.render === 'function') window.render();

        var afterTotal = (typeof window.budget.grandTotal === 'number') ? window.budget.grandTotal : null;
        var cur = window.budget.currency || window.displayCurrency || 'JMD';

        window._mBTApplyRatesState = null;
        if (pane) { pane.classList.add('hidden'); pane.innerHTML = ''; }

        var donePane = document.getElementById('applyRatesDonePane');
        if (donePane) {
            var msg = applied + (applied === 1 ? ' rate' : ' rates') + ' replaced.';
            if (beforeTotal != null && afterTotal != null) {
                msg += ' Grand total moved from ' + _mBTEsc(_mBTFormatMoney(beforeTotal, cur)) + ' to ' + _mBTEsc(_mBTFormatMoney(afterTotal, cur)) + '.';
            }
            donePane.innerHTML =
                '<div class="flex-1 text-[10px] font-bold text-emerald-800">' + msg + '</div>' +
                '<button onclick="window._mBTUndoApplyRates()" class="shrink-0 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 text-[9px] font-black uppercase tracking-widest text-emerald-700">Undo</button>';
            donePane.classList.remove('hidden');
            donePane.classList.add('flex');
        }

        if (typeof window._mBTRefreshDbRates === 'function') window._mBTRefreshDbRates();
        if (mBTME && typeof mBTME.toast === 'function') mBTME.toast(applied + ' rate(s) applied.');
    };

    /* Restore every rate touched by the last Apply Rates commit in one
       step. Independent of AIModule's undo (window._mbtAILastBackup) so
       the two features never step on each other's history. */
    window._mBTUndoApplyRates = function () {
        var mBTME = window.mBTME;
        if (!window._mBTApplyRatesLastBackup || !window.budget) return;
        var prev = JSON.parse(window._mBTApplyRatesLastBackup);
        var restored = mBTBudgetSafety.restore(prev, window.budget);
        if (!restored.ok) return mBTME.alert('Undo Not Applied', restored.message);
        window._mBTApplyRatesLastBackup = null;

        if (typeof window.saveBudget === 'function') window.saveBudget();
        if (window.mBTLE && typeof window.mBTLE.reconcile === 'function') window.mBTLE.reconcile();
        if (typeof window.forceSectionRebuild === 'function') window.forceSectionRebuild();
        if (typeof window.render === 'function') window.render();

        var donePane = document.getElementById('applyRatesDonePane');
        if (donePane) { donePane.classList.add('hidden'); donePane.classList.remove('flex'); donePane.innerHTML = ''; }

        if (typeof window._mBTRefreshDbRates === 'function') window._mBTRefreshDbRates();
        if (mBTME && typeof mBTME.toast === 'function') mBTME.toast('Rates restored.');
    };

    window.mBT_UI_Settings_setThemeSegment = function (mode) {
        var themeEl = document.getElementById('themeToggle');
        var classicEl = document.getElementById('classicThemeToggle');
        if (mode === 'premium') {
            mBT.ui.setTheme('dark');
            if (window.budget) {
                if (!window.budget.settings) window.budget.settings = {};
                window.budget.settings.classicTheme = false;
            }
        } else if (mode === 'light') {
            mBT.ui.setTheme('light');
            if (window.budget) {
                if (!window.budget.settings) window.budget.settings = {};
                window.budget.settings.classicTheme = false;
            }
        } else if (mode === 'classic') {
            mBT.ui.setTheme('light');
            if (window.budget) {
                if (!window.budget.settings) window.budget.settings = {};
                window.budget.settings.classicTheme = true;
            }
        }
        if (themeEl) themeEl.checked = (mode === 'premium');
        if (classicEl) classicEl.checked = (mode === 'classic');
        if (window.budget && window.budget.settings) {
            if (typeof saveBudget === 'function') saveBudget();
            if (typeof render === 'function' && window.budget.sections) render();
        }
        if (typeof window.mBT_UI_Settings_updateThemeSegUi === 'function') {
            window.mBT_UI_Settings_updateThemeSegUi(mode);
        }
        var bodyEl = document.getElementById('settingsTabBody');
        if (bodyEl && bodyEl.querySelector('.settings-general-panel') && typeof window.mBT_UI_Settings_getTabContent === 'function') {
            bodyEl.innerHTML = window.mBT_UI_Settings_getTabContent('general');
            if (mBT.features.settings && typeof mBT.features.settings._attachListeners === 'function') {
                mBT.features.settings._attachListeners('general');
            }
        }
    };

    window.mBT_UI_Settings_updateThemeSegUi = function (mode) {
        var isDarkNow = localStorage.getItem('mbt_active_theme') === 'dark';
        var onCls = isDarkNow ? 'bg-slate-600 text-white shadow-sm' : 'bg-white text-blue-700 shadow-sm';
        var offCls = isDarkNow ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-800';
        var wrap = document.getElementById('themeSegWrap');
        if (wrap) {
            wrap.className = 'flex gap-1 p-0 h-8 rounded-lg shrink-0 items-center ' + (isDarkNow ? 'bg-slate-700' : 'bg-slate-100');
        }
        var btns = document.querySelectorAll('[data-theme-seg]');
        var i, b, m;
        for (i = 0; i < btns.length; i++) {
            b = btns[i];
            m = b.getAttribute('data-theme-seg');
            b.className = 'seg h-8 px-2 flex items-center rounded-md text-[9px] leading-4 font-black uppercase tracking-widest ' + (m === mode ? onCls : offCls);
        }
    };

    window.mBT_UI_Settings_getTabContent = function (tabName, subTab) {
        subTab = subTab || 'lineItems';
        function esc(str) { return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
        var budget = window.budget || { settings: {}, aiContext: {} };
        if (tabName === 'general') {
            var isDark = localStorage.getItem('mbt_active_theme') === 'dark';
            var _sw = isDark ? 'bg-slate-600' : 'bg-slate-200';
            var _inp = isDark ? 'bg-slate-700 text-white' : 'bg-slate-50 text-slate-800';
            var _btnBg = isDark ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' : 'bg-slate-100 text-slate-600 hover:bg-slate-200';
            var _btnRose = isDark ? 'bg-rose-900/30 text-rose-400 hover:bg-rose-900/50' : 'bg-rose-50 text-rose-600 hover:bg-rose-100';
            var currentDateFormat = getProjectDateFormat();
            var currentSeparator = getProjectNameSeparator();
            var isCompact = (budget.settings && budget.settings.compactMode) || false;
            var isClassic = (budget.settings && budget.settings.classicTheme) || false;
            var allowZoom = (budget.settings && budget.settings.allowZoom) || false;
            /* Off unless switched on: a new budget starts locked (batch 3). */
            var autoFetchRates = localStorage.getItem(storageKeyPrefix + 'auto_fetch_rates') === 'true';
            var autoHideNav = localStorage.getItem('mBT_autoHideNav') === 'true';
            var showBackupReminders = localStorage.getItem('mbt_show_backup_reminders') !== 'false';
            var decimalPlaces = (budget.settings && budget.settings.decimalPlaces != null) ? budget.settings.decimalPlaces : 0;

            var _ring = isDark ? 'ring-slate-600' : 'ring-slate-200';
            var themeSeg = isClassic ? 'classic' : (isDark ? 'premium' : 'light');
            var _segWrap = isDark ? 'bg-slate-700' : 'bg-slate-100';
            var _segOn = isDark ? 'bg-slate-600 text-white shadow-sm' : 'bg-white text-blue-700 shadow-sm';
            var _segOff = isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-800';
            var _fieldCls = 'w-full text-[11px] leading-4 font-bold rounded-lg outline-none border-0 ring-1 ring-inset ' + _ring + ' ' + _inp;

            return '<div class="h-full overflow-y-auto no-scrollbar p-4 settings-general-panel animate-in fade-in duration-300">' +
                        '<section>' +
                            '<h3 class="settings-section-heading font-black uppercase tracking-widest settings-text-muted px-0.5">Company</h3>' +
                            '<div class="settings-card settings-card-group overflow-hidden">' +
                                '<label class="settings-format-cell">' +
                                    '<span class="text-[8px] leading-4 font-black uppercase tracking-widest settings-text-muted">Company name</span>' +
                                    '<input type="text" id="companyNameInput" value="' + esc(budget.company === 'Independent' ? '' : (budget.company || '')) + '" placeholder="Production company" onchange="budget.company = this.value; saveBudget(); if (typeof render === \'function\') render();" class="' + _fieldCls + '">' +
                                '</label>' +
                            '</div>' +
                        '</section>' +
                        '<section>' +
                            '<h3 class="settings-section-heading font-black uppercase tracking-widest settings-text-muted px-0.5">Formatting</h3>' +
                            '<div class="settings-card settings-card-group overflow-hidden">' +
                                '<div class="settings-format-grid">' +
                                    '<label class="settings-format-cell">' +
                                        '<span class="text-[8px] leading-4 font-black uppercase tracking-widest settings-text-muted">Date format</span>' +
                                        '<select id="dateFormatSelect" class="' + _fieldCls + ' cursor-pointer">' +
                                            '<option value="YYYYMMDD" ' + (currentDateFormat === 'YYYYMMDD' ? 'selected' : '') + '>YYYY-MM-DD</option>' +
                                            '<option value="MMDDYYYY" ' + (currentDateFormat === 'MMDDYYYY' ? 'selected' : '') + '>MM-DD-YYYY</option>' +
                                        '</select>' +
                                    '</label>' +
                                    '<label class="settings-format-cell">' +
                                        '<span class="text-[8px] leading-4 font-black uppercase tracking-widest settings-text-muted">Name separator</span>' +
                                        '<input type="text" id="separatorInput" maxlength="1" value="' + esc(currentSeparator) + '" class="' + _fieldCls + ' text-center">' +
                                    '</label>' +
                                    '<label class="settings-format-cell">' +
                                        '<span class="text-[8px] leading-4 font-black uppercase tracking-widest settings-text-muted">Decimals</span>' +
                                        '<select id="decimalPlacesSelect" class="' + _fieldCls + ' cursor-pointer">' +
                                            '<option value="0" ' + (decimalPlaces === 0 ? 'selected' : '') + '>0 \u2014 1,500</option>' +
                                            '<option value="1" ' + (decimalPlaces === 1 ? 'selected' : '') + '>1 \u2014 1,500.0</option>' +
                                            '<option value="2" ' + (decimalPlaces === 2 ? 'selected' : '') + '>2 \u2014 1,500.00</option>' +
                                        '</select>' +
                                    '</label>' +
                                '</div>' +
                            '</div>' +
                        '</section>' +
                        '<section>' +
                            '<h3 class="settings-section-heading font-black uppercase tracking-widest settings-text-muted px-0.5">Appearance</h3>' +
                            '<div class="settings-card settings-card-group">' +
                                '<div class="settings-row settings-theme-row flex items-center justify-between gap-4 px-2">' +
                                    '<div class="min-w-0">' +
                                        '<div class="text-[11px] leading-4 font-black settings-text-primary">Theme</div>' +
                                        '<div class="text-[9px] leading-4 font-bold settings-text-muted">Premium, Light, or Classic</div>' +
                                    '</div>' +
                                    '<div id="themeSegWrap" class="flex gap-1 p-0 h-8 rounded-lg shrink-0 items-center ' + _segWrap + '">' +
                                        '<input type="checkbox" id="themeToggle" class="sr-only" tabindex="-1" aria-hidden="true" ' + (localStorage.getItem('mbt_active_theme') === 'dark' ? 'checked' : '') + ' onchange="mBT.ui.setTheme(this.checked ? \'dark\' : \'light\');">' +
                                        '<input type="checkbox" id="classicThemeToggle" class="sr-only" tabindex="-1" aria-hidden="true" ' + (isClassic ? 'checked' : '') + ' onchange="if(!budget.settings) budget.settings={}; budget.settings.classicTheme = this.checked; saveBudget(); render();">' +
                                        '<button type="button" data-theme-seg="premium" onclick="mBT_UI_Settings_setThemeSegment(\'premium\')" class="seg h-8 px-2 flex items-center rounded-md text-[9px] leading-4 font-black uppercase tracking-widest ' + (themeSeg === 'premium' ? _segOn : _segOff) + '">Premium</button>' +
                                        '<button type="button" data-theme-seg="light" onclick="mBT_UI_Settings_setThemeSegment(\'light\')" class="seg h-8 px-2 flex items-center rounded-md text-[9px] leading-4 font-black uppercase tracking-widest ' + (themeSeg === 'light' ? _segOn : _segOff) + '">Light</button>' +
                                        '<button type="button" data-theme-seg="classic" onclick="mBT_UI_Settings_setThemeSegment(\'classic\')" class="seg h-8 px-2 flex items-center rounded-md text-[9px] leading-4 font-black uppercase tracking-widest ' + (themeSeg === 'classic' ? _segOn : _segOff) + '">Classic</button>' +
                                    '</div>' +
                                '</div>' +
                                '<div class="settings-row flex items-center justify-between gap-4 px-2">' +
                                    '<div class="min-w-0">' +
                                        '<div class="text-[11px] leading-4 font-black settings-text-primary">Compact view</div>' +
                                        '<div class="text-[9px] leading-4 font-bold settings-text-muted">Denser layout for small screens</div>' +
                                    '</div>' +
                                    '<label class="relative inline-flex items-center cursor-pointer shrink-0">' +
                                        '<input type="checkbox" id="compactModeToggle" ' + (isCompact ? 'checked' : '') + ' onchange="if(!budget.settings) budget.settings={}; budget.settings.compactMode = this.checked; saveBudget(); render();" class="sr-only peer">' +
                                        '<div class="w-11 h-6 ' + _sw + ' peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[\'\'] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>' +
                                    '</label>' +
                                '</div>' +
                                '<div class="settings-row flex items-center justify-between gap-4 px-2">' +
                                    '<div class="min-w-0">' +
                                        '<div class="text-[11px] leading-4 font-black settings-text-primary">Allow page zoom</div>' +
                                        '<div class="text-[9px] leading-4 font-bold settings-text-muted">Enable pinch-to-zoom gestures</div>' +
                                    '</div>' +
                                    '<label class="relative inline-flex items-center cursor-pointer shrink-0">' +
                                        '<input type="checkbox" id="zoomToggle" ' + (allowZoom ? 'checked' : '') + ' onchange="if(!budget.settings) budget.settings={}; budget.settings.allowZoom = this.checked; saveBudget(); mBT.ui.updateViewport();" class="sr-only peer">' +
                                        '<div class="w-11 h-6 ' + _sw + ' peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[\'\'] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>' +
                                    '</label>' +
                                '</div>' +
                            '</div>' +
                        '</section>' +
                        '<section>' +
                            '<h3 class="settings-section-heading font-black uppercase tracking-widest settings-text-muted px-0.5">Navigation</h3>' +
                            '<div class="settings-card settings-card-group">' +
                                '<div class="settings-row flex items-center justify-between gap-4 px-2">' +
                                    '<div class="min-w-0">' +
                                        '<div class="text-[11px] leading-4 font-black settings-text-primary">Auto-hide nav</div>' +
                                        '<div class="text-[9px] leading-4 font-bold settings-text-muted">HUD slides away when idle</div>' +
                                    '</div>' +
                                    '<label class="relative inline-flex items-center cursor-pointer shrink-0">' +
                                        '<input type="checkbox" id="autoHideNavToggle" ' + (autoHideNav ? 'checked' : '') + ' onchange="localStorage.setItem(\'mBT_autoHideNav\', this.checked); if(typeof mBTNavHUD !== \'undefined\') mBTNavHUD.apply();" class="sr-only peer">' +
                                        '<div class="w-11 h-6 ' + _sw + ' peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[\'\'] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-violet-600"></div>' +
                                    '</label>' +
                                '</div>' +
                                '<div class="settings-row flex items-center justify-between gap-4 px-2">' +
                                    '<div class="min-w-0">' +
                                        '<div class="text-[11px] leading-4 font-black settings-text-primary">Navigation visibility</div>' +
                                        '<div class="text-[9px] leading-4 font-bold settings-text-muted">Show / hide individual HUD buttons</div>' +
                                    '</div>' +
                                    '<button type="button" onclick="mBT.features.settings.openFooterVisModal()" class="inline-flex items-center gap-2 px-2 h-8 rounded-lg ' + _btnBg + ' text-[9px] leading-4 font-black uppercase tracking-widest shrink-0">' + mBTAssets.eye + ' Manage</button>' +
                                '</div>' +
                                '<div class="settings-row flex items-center justify-between gap-4 px-2">' +
                                    '<div class="min-w-0">' +
                                        '<div class="text-[11px] leading-4 font-black settings-text-primary">Show funding bar</div>' +
                                        '<div class="text-[9px] leading-4 font-bold settings-text-muted">Display the Secured / Gap funding meter</div>' +
                                    '</div>' +
                                    '<label class="relative inline-flex items-center cursor-pointer shrink-0">' +
                                        '<input type="checkbox" ' + ((budget.settings && budget.settings.showFundingBar === false) ? '' : 'checked') + ' onchange="if(!budget.settings) budget.settings={}; budget.settings.showFundingBar = this.checked; saveBudget(); mBT.ui.toolbar.update();" class="sr-only peer">' +
                                        '<div class="w-11 h-6 ' + _sw + ' peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[\'\'] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>' +
                                    '</label>' +
                                '</div>' +
                                '<div class="settings-row flex items-center justify-between gap-4 px-2">' +
                                    '<div class="min-w-0">' +
                                        '<div class="text-[11px] leading-4 font-black settings-text-primary">Show timeline bar</div>' +
                                        '<div class="text-[9px] leading-4 font-bold settings-text-muted">Display the Stages sparkline HUD</div>' +
                                    '</div>' +
                                    '<label class="relative inline-flex items-center cursor-pointer shrink-0">' +
                                        '<input type="checkbox" ' + ((budget.settings && budget.settings.showTimelineBar === false) ? '' : 'checked') + ' onchange="if(!budget.settings) budget.settings={}; budget.settings.showTimelineBar = this.checked; saveBudget(); mBT.ui.toolbar.update();" class="sr-only peer">' +
                                        '<div class="w-11 h-6 ' + _sw + ' peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[\'\'] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>' +
                                    '</label>' +
                                '</div>' +
                            '</div>' +
                        '</section>' +
                        '<section>' +
                            '<h3 class="settings-section-heading font-black uppercase tracking-widest settings-text-muted px-0.5">Budget lines</h3>' +
                            '<div class="settings-card settings-card-group">' +
                                '<div class="settings-row flex items-center justify-between gap-4 px-2">' +
                                    '<div class="min-w-0">' +
                                        '<div class="text-[11px] leading-4 font-black settings-text-primary">Put new lines in their department\'s section</div>' +
                                        '<div class="text-[9px] leading-4 font-bold settings-text-muted">This budget only. On: a new line goes into the section for its department (Above The Line, Camera, Sound and so on), and the section is created if it is missing. Off: a new line stays in the section you add it from. You can always change a line\'s department.</div>' +
                                    '</div>' +
                                    '<label class="relative inline-flex items-center cursor-pointer shrink-0">' +
                                        '<input type="checkbox" id="deptSectionsToggle" ' + ((budget.settings && budget.settings.deptSections === false) ? '' : 'checked') + ' onchange="if(!budget.settings) budget.settings={}; budget.settings.deptSections = this.checked; saveBudget();" class="sr-only peer">' +
                                        '<div class="w-11 h-6 ' + _sw + ' peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[\'\'] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>' +
                                    '</label>' +
                                '</div>' +
                            '</div>' +
                        '</section>' +
                        '<section>' +
                            '<h3 class="settings-section-heading font-black uppercase tracking-widest settings-text-muted px-0.5">Data</h3>' +
                            '<div class="settings-card settings-card-group">' +
                                '<div class="settings-row flex items-center justify-between gap-4 px-2">' +
                                    '<div class="min-w-0">' +
                                        '<div class="text-[11px] leading-4 font-black settings-text-primary">New budgets start with live rates</div>' +
                                        '<div class="text-[9px] leading-4 font-bold settings-text-muted">Off: a new budget starts locked at its creation rates and nothing is pulled automatically. On: a new budget starts with live rates on. Each budget can still switch its own live option from the currency menu, and existing budgets keep their own setting.</div>' +
                                    '</div>' +
                                    '<label class="relative inline-flex items-center cursor-pointer shrink-0">' +
                                        '<input type="checkbox" id="autoFetchRatesToggle" ' + (autoFetchRates ? 'checked' : '') + ' class="sr-only peer">' +
                                        '<div class="w-11 h-6 ' + _sw + ' peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[\'\'] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>' +
                                    '</label>' +
                                '</div>' +
                                '<div class="settings-row flex items-center justify-between gap-4 px-2">' +
                                    '<div class="min-w-0">' +
                                        '<div class="text-[11px] leading-4 font-black settings-text-primary">Show backup reminders</div>' +
                                        '<div class="text-[9px] leading-4 font-bold settings-text-muted">When you are not signed in, remind you to download a .moo backup after enough edits or when the last backup is old.</div>' +
                                    '</div>' +
                                    '<label class="relative inline-flex items-center cursor-pointer shrink-0">' +
                                        '<input type="checkbox" id="backupRemindersToggle" ' + (showBackupReminders ? 'checked' : '') + ' onchange="mBT.features.settings.toggleBackupReminders(this.checked);" class="sr-only peer">' +
                                        '<div class="w-11 h-6 ' + _sw + ' peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[\'\'] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>' +
                                    '</label>' +
                                '</div>' +
                            '</div>' +
                        '</section>' +
                        '<div class="settings-actions">' +
                             '<button onclick="hardResetApp()" class="flex items-center justify-center gap-2 px-3 h-8 ' + _btnRose + ' rounded-xl font-black text-[9px] leading-4 uppercase tracking-widest transition-colors">' + mBTAssets.zap + ' Fix Bugs</button>' +
                             '<button onclick="mBTME.close(\'settingsModal\'); if(window.mBTRouter&&typeof window.mBTRouter.showCoffeeWidget===\'function\')window.mBTRouter.showCoffeeWidget();" class="flex items-center justify-center gap-2 px-3 h-8 bg-[#FFDD00] text-black rounded-xl font-black text-[9px] leading-4 uppercase tracking-widest hover:opacity-90 transition-opacity">' + mBTAssets.coffee + ' Support</button>' +
                        '</div>' +
                        '<div class="grid grid-cols-2 gap-2 mt-2">' +
                            '<button onclick="mBT.ui.showLegalDoc(\'UserAgreement.md\')" class="py-1.5 ' + _btnBg + ' rounded-lg text-[8px] font-black uppercase tracking-widest transition-colors">User Agreement</button>' +
                            '<button onclick="mBT.ui.showLegalDoc(\'PrivacyPolicy.md\')" class="py-1.5 ' + _btnBg + ' rounded-lg text-[8px] font-black uppercase tracking-widest transition-colors">Privacy Policy</button>' +
                        '</div>' +
                        '<div id="storageHealthCard" class="settings-card mt-2">' +
                            '<div class="flex justify-between items-center mb-1.5">' +
                                '<h4 class="text-[10px] font-black uppercase tracking-widest settings-text-primary">Storage Health</h4>' +
                                '<span id="storageHealthPct" class="text-[9px] font-black settings-text-muted">Checking...</span>' +
                            '</div>' +
                            '<div class="w-full ' + _sw + ' rounded-full h-1.5 mb-1.5">' +
                                '<div id="storageHealthBar" class="h-1.5 rounded-full bg-emerald-500 transition-all" style="width:0%"></div>' +
                            '</div>' +
                            '<p id="storageHealthDetail" class="text-[8px] settings-text-muted font-bold">Calculating local storage usage...</p>' +
                        '</div>' +
                    '</div>';
        }
        if (tabName === 'connections') {
            /* Webhook lives only in assistant settings sheet (AIModule openChat).
               Same key: storageKeyPrefix + cloudWebhook. Do not reintroduce a card here. */
            var isDark = localStorage.getItem('mbt_active_theme') === 'dark';
            var _card = isDark ? 'bg-slate-800 border border-slate-700' : 'bg-white border border-slate-100';
            var _sep = isDark ? 'border-slate-700' : 'border-slate-100';
            var _headingMuted = isDark ? 'text-slate-500' : 'text-slate-400';
            var _stripBg = isDark ? 'bg-slate-900/40' : 'bg-slate-50/60';
            var _meta = isDark ? 'text-slate-400' : 'text-slate-500';
            var _metaLight = isDark ? 'text-slate-500' : 'text-slate-400';
            var _inpWhite = isDark ? 'bg-slate-800 border border-slate-600 text-white' : 'bg-white border border-slate-200 text-slate-800';
            var _recheckBtn = isDark ? 'bg-slate-700 text-white hover:bg-slate-600' : 'bg-slate-900 text-white hover:bg-black';
            var _addRowBg = isDark ? 'bg-slate-900/30' : 'bg-slate-50';
            var _hint = isDark ? 'text-slate-500' : 'text-slate-400';
            var _link = isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-500';
            var ma = window.mBTAssistant;
            var aiProvidersCardBody = '';

            if (!ma) {
                aiProvidersCardBody = '<div class="settings-card settings-card-group overflow-hidden ' + _card + ' p-4 text-center ' + _hint + ' text-[10px] leading-4 font-black uppercase tracking-widest">AI Service Unavailable</div>';
            } else {
                var providerKeys = Object.keys(ma.ENDPOINTS || {});
                var activeProvider = ma.getProvider();
                var connStatusMap = (window.mBT && window.mBT.registry && window.mBT.registry.connStatus) || {};
                var checkedTs = (window.mBT && window.mBT.registry && window.mBT.registry.connStatusTs) || 0;

                var liveN = 0, downN = 0, notSetN = 0;
                var pi, pk, st, hasKey;
                for (pi = 0; pi < providerKeys.length; pi++) {
                    pk = providerKeys[pi];
                    hasKey = !!(mBT.features.ai.getStoredApiKey(pk));
                    if (pk === 'lmstudio') hasKey = true;
                    st = connStatusMap[pk];
                    if (!hasKey && pk !== 'lmstudio') {
                        notSetN++;
                    } else if (st && st.state === 'live') {
                        liveN++;
                    } else if (st && st.state === 'rejected') {
                        downN++;
                    } else if (st && st.state === 'nokey') {
                        notSetN++;
                    }
                }

                var checkedLabel = checkedTs
                    ? ('Checked ' + esc(_mBTConnFormatTime(checkedTs)) + ' \u00b7 free endpoint')
                    : 'Checking \u00b7 free endpoint';

                var headerStrip =
                    '<div class="settings-row flex items-center gap-4 px-2 border-b ' + _sep + ' ' + _stripBg + '">' +
                        '<div class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-emerald-500"></span><span id="connCountLive" class="text-[9px] leading-4 font-black uppercase tracking-widest ' + _meta + '">' + liveN + ' live</span></div>' +
                        '<div class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-rose-500"></span><span id="connCountDown" class="text-[9px] leading-4 font-black uppercase tracking-widest ' + _meta + '">' + downN + ' down</span></div>' +
                        '<div class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-slate-300"></span><span id="connCountNotSet" class="text-[9px] leading-4 font-black uppercase tracking-widest ' + _metaLight + '">' + notSetN + ' not set</span></div>' +
                        '<div class="flex-1"></div>' +
                        '<span id="connCheckedAt" class="text-[9px] leading-4 font-bold ' + _metaLight + '">' + checkedLabel + '</span>' +
                        '<button type="button" onclick="window.mBT_UI_Conn_recheck()" class="h-8 px-2 ' + _recheckBtn + ' rounded-lg text-[9px] leading-4 font-black uppercase tracking-widest transition-all shrink-0">Recheck</button>' +
                    '</div>';

                var rowsHtml = '';
                for (pi = 0; pi < providerKeys.length; pi++) {
                    pk = providerKeys[pi];
                    rowsHtml += _mBTConnBuildRowHtml(pk, ma, activeProvider, connStatusMap[pk], esc);
                }

                var datalistOpts = providerKeys.map(function (p) {
                    return '<option value="' + esc(ma.getProviderLabel(p)) + '">';
                }).join('');

                var firstKeyLink = KEY_DASHBOARDS[activeProvider] || KEY_DASHBOARDS.openai || '#';

                var addRow =
                    '<div class="border-t ' + _sep + ' ' + _addRowBg + '">' +
                        '<div class="settings-row settings-row--single flex items-center gap-2 px-2">' +
                            '<button type="button" onclick="window.mBT_UI_Conn_add()" class="w-8 h-8 shrink-0 rounded-lg bg-blue-600 text-white text-[12px] leading-4 font-black flex items-center justify-center hover:bg-blue-500 active:scale-95 transition-all" title="Save provider key">+</button>' +
                            '<div class="w-[140px] shrink-0"><input id="connAddProvider" list="connProviderList" placeholder="Provider name" class="w-full h-8 ' + _inpWhite + ' rounded-lg px-2 text-[10px] leading-4 font-bold outline-none focus:ring-2 focus:ring-blue-100 placeholder:text-slate-300 box-border"><datalist id="connProviderList">' + datalistOpts + '</datalist></div>' +
                            '<div class="flex-1 min-w-0"><input id="connAddKey" type="password" placeholder="API key" class="w-full h-8 ' + _inpWhite + ' rounded-lg px-2 text-[10px] leading-4 font-bold outline-none focus:ring-2 focus:ring-blue-100 placeholder:text-slate-300 box-border"></div>' +
                            '<a id="connGetKeyLink" href="' + esc(firstKeyLink) + '" target="_blank" rel="noopener" class="shrink-0 text-[8px] leading-4 font-black uppercase tracking-widest ' + _link + ' px-1">Get key \u2197</a>' +
                        '</div>' +
                        '<div class="settings-row settings-row--single flex items-center px-2">' +
                            '<p class="text-[9px] leading-4 font-bold ' + _hint + ' ml-8 truncate">Stored on this device only. Sent to the provider when you use chat, fill or generation.</p>' +
                        '</div>' +
                    '</div>';

                aiProvidersCardBody =
                    '<div class="settings-card settings-card-group overflow-hidden ' + _card + '">' +
                        headerStrip +
                        '<div id="connProviderRows" class="overflow-y-auto no-scrollbar" style="max-height:250px;">' +
                            rowsHtml +
                        '</div>' +
                        addRow +
                    '</div>';

                /* Kick status checks after paint. Do not block render. */
                setTimeout(function () {
                    if (window.mBT_UI_Conn_runStatusChecks) {
                        window.mBT_UI_Conn_runStatusChecks(false);
                    }
                }, 0);
            }

            return '<div class="h-full overflow-y-auto no-scrollbar p-4 settings-connections-panel animate-in fade-in duration-300">' +
                        '<section>' +
                            '<h3 class="settings-section-heading font-black uppercase tracking-widest px-0.5 ' + _headingMuted + '">AI providers</h3>' +
                            aiProvidersCardBody +
                        '</section>' +
                    '</div>';
        }
        if (tabName === 'cloud') {
            var isDark = localStorage.getItem('mbt_active_theme') === 'dark';
            var _i = isDark ? 'bg-slate-900 text-white ring-1 ring-inset ring-slate-600' : 'bg-slate-50 text-slate-800 ring-1 ring-inset ring-slate-200';
            var _sep = isDark ? 'border-slate-700' : 'border-slate-100';
            var _sw = isDark ? 'bg-slate-600' : 'bg-slate-200';
            var _card = isDark ? 'bg-slate-800 border border-slate-700' : 'bg-white border border-slate-200';
            var _headingMuted = isDark ? 'text-slate-500' : 'text-slate-400';
            var _txt = isDark ? 'text-slate-100' : 'text-slate-800';
            var _muted = isDark ? 'text-slate-400' : 'text-slate-400';
            var _mutedStrong = isDark ? 'text-slate-400' : 'text-slate-500';
            var _pill = isDark ? 'bg-slate-700 text-slate-400' : 'bg-slate-100 text-slate-400';
            var _pillDot = isDark ? 'bg-slate-500' : 'bg-slate-300';
            var _signOut = isDark
                ? 'h-8 px-2 shrink-0 text-slate-400 rounded-lg border border-slate-600 font-black text-[9px] leading-4 uppercase tracking-widest hover:text-rose-400 hover:border-rose-500 transition-all'
                : 'h-8 px-2 shrink-0 text-slate-400 rounded-lg border border-slate-200 font-black text-[9px] leading-4 uppercase tracking-widest hover:text-rose-500 hover:border-rose-300 transition-all';
            var _pwBtn = isDark
                ? 'text-[9px] leading-4 font-black text-slate-400 uppercase tracking-widest hover:text-slate-200 transition-colors'
                : 'text-[9px] leading-4 font-black text-slate-400 uppercase tracking-widest hover:text-slate-600 transition-colors';
            var _pwSubmit = isDark
                ? 'w-full h-8 bg-slate-700 text-slate-200 rounded-lg font-black text-[9px] leading-4 uppercase tracking-widest hover:bg-slate-600 transition-all active:scale-95'
                : 'w-full h-8 bg-slate-100 text-slate-600 rounded-lg font-black text-[9px] leading-4 uppercase tracking-widest hover:bg-slate-200 transition-all active:scale-95';
            var _avatar = isDark
                ? 'w-8 h-8 rounded-full bg-emerald-900/40 flex items-center justify-center text-emerald-400 text-[10px] leading-4 font-black border border-emerald-800 shrink-0 uppercase'
                : 'w-8 h-8 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600 text-[10px] leading-4 font-black border border-emerald-100 shrink-0 uppercase';
            var ogCloudOn = localStorage.getItem('moo_og_cloud_sync') === 'true';
            var isSignedIn = !!(localStorage.getItem('mbt_supabase_auth_token'));
            var signedInEmail = localStorage.getItem('mbt_supabase_user_email') || '';
            var profileName = localStorage.getItem('mbt_profile_display_name') || '';
            var profileRegion = localStorage.getItem('mbt_profile_region') || 'Jamaica';
            var profileRole = localStorage.getItem('mbt_profile_role') || '';
            var syncOnReconnect = localStorage.getItem('mbt_supabase_sync_on_reconnect') === 'true';
            var ogShareContacts = JSON.parse(localStorage.getItem('moo_og_share_contacts') || 'false');
            var contributeFacility = (window.mBTBackupConsent && typeof mBTBackupConsent.contributeFacilityEnabled === 'function')
                ? !!mBTBackupConsent.contributeFacilityEnabled(localStorage)
                : !!ogShareContacts;

            /* Data-driven home markets from OpenGate RATE_REGIONS (not demo hardcode) */
            var _regionMap = (window.mBTOG && mBTOG.RATE_REGIONS) ? mBTOG.RATE_REGIONS : {};
            var regionOpts = Object.keys(_regionMap).map(function (r) {
                return '<option value="' + r + '"' + (profileRegion === r ? ' selected' : '') + '>' + r + '</option>';
            }).join('');

            var fieldCls = 'w-full px-2 ' + _i + ' border-none rounded-lg text-[10px] leading-4 font-bold outline-none box-border';
            var toggleTrack = 'w-11 h-6 ' + _sw + ' peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[\'\'] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all';

            var authSectionHtml = isSignedIn ?
                ('<div class="settings-row settings-row--account flex items-center justify-between gap-4 px-2">' +
                    '<div class="flex items-center gap-2 flex-1 min-w-0">' +
                        '<div class="' + _avatar + '">' + esc(signedInEmail.charAt(0) || '?') + '</div>' +
                        '<div class="min-w-0 flex flex-col gap-2">' +
                            '<div class="text-[10px] leading-4 font-black ' + _txt + ' truncate">' + esc(signedInEmail) + '</div>' +
                            '<div class="flex items-center gap-2 min-w-0">' +
                                '<span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0 animate-pulse"></span>' +
                                '<span class="text-[8px] leading-4 ' + _muted + ' uppercase tracking-widest font-black truncate">Connected to Cloud</span>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                    /* Account-affecting — keep explicit Sign Out affordance (handler unchanged) */
                    '<button type="button" onclick="mBT.features.settings.cloudSignOut()" class="' + _signOut + '">Sign Out</button>' +
                '</div>') :
                ('<div class="px-2 py-2">' +
                    '<p class="text-[10px] leading-4 font-bold ' + _muted + ' mb-2">Sign in to sync your projects and collaborate on shared budgets.</p>' +
                    '<button type="button" onclick="window.mBTShowCollabAuth(function(){ mBT.features.settings.open(\'cloud\'); });" class="w-full h-8 bg-blue-600 text-white rounded-lg font-black text-[10px] leading-4 uppercase tracking-widest hover:bg-blue-700 transition-all active:scale-95">Sign In / Create Account</button>' +
                '</div>');

            return '<div class="h-full overflow-y-auto no-scrollbar p-4 settings-cloud-panel animate-in fade-in duration-300">' +

                        '<section>' +
                            '<h3 class="settings-section-heading font-black uppercase tracking-widest ' + _headingMuted + ' px-0.5">Account</h3>' +
                            '<div class="settings-card settings-card-group rounded-xl overflow-hidden ' + _card + ' transition-all duration-300">' +
                                authSectionHtml +
                            '</div>' +
                        '</section>' +

                        (isSignedIn ?
                        ('<section>' +
                            '<h3 class="settings-section-heading font-black uppercase tracking-widest ' + _headingMuted + ' px-0.5">Profile identity</h3>' +
                            '<div class="settings-card settings-card-group rounded-xl overflow-hidden ' + _card + '">' +
                                '<div class="settings-intro-row">' +
                                    '<p class="text-[9px] leading-4 ' + _muted + ' font-bold truncate">Public identity used for community database contributions.</p>' +
                                '</div>' +
                                '<div class="settings-field-row">' +
                                    '<span class="text-[8px] leading-4 font-black ' + _muted + ' uppercase tracking-widest">Display name</span>' +
                                    '<input type="text" id="profileDisplayName" placeholder="e.g. Maverick J." value="' + esc(profileName) + '" class="' + fieldCls + '">' +
                                '</div>' +
                                '<div class="settings-field-grid grid grid-cols-2">' +
                                    '<div class="settings-field-row">' +
                                        '<span class="text-[8px] leading-4 font-black ' + _muted + ' uppercase tracking-widest">Home market</span>' +
                                        '<select id="profileRegion" class="' + fieldCls + ' cursor-pointer">' + regionOpts + '</select>' +
                                    '</div>' +
                                    '<div class="settings-field-row">' +
                                        '<span class="text-[8px] leading-4 font-black ' + _muted + ' uppercase tracking-widest">Standard role</span>' +
                                        '<input type="text" id="profileRole" placeholder="Producer / DP" value="' + esc(profileRole) + '" class="' + fieldCls + '">' +
                                    '</div>' +
                                '</div>' +
                                '<div class="settings-row settings-row--single flex items-center px-2 border-t ' + _sep + '">' +
                                    /* Account-affecting — secondary link style, still requires explicit click + existing confirm in handler */
                                    '<button type="button" onclick="var el=document.getElementById(\'passwordChangeSect\'); el.classList.toggle(\'hidden\');" class="' + _pwBtn + '">Change Password?</button>' +
                                '</div>' +
                                '<div id="passwordChangeSect" class="hidden px-2 pb-2 space-y-2 animate-in slide-in-from-top-2 duration-300">' +
                                    '<input type="password" id="newPasswordInput" placeholder="New Secret Password" class="' + fieldCls + '">' +
                                    '<button type="button" onclick="mBT.features.settings.cloudChangePassword()" class="' + _pwSubmit + '">Update Security</button>' +
                                '</div>' +
                                '<div class="settings-row settings-row--button flex items-center px-2 border-t ' + _sep + '">' +
                                    '<button type="button" onclick="mBT.features.settings.saveProfile()" class="w-full h-8 bg-slate-900 text-white rounded-lg font-black text-[10px] leading-4 uppercase tracking-widest hover:bg-black transition-all active:scale-95">Synchronize Profile</button>' +
                                '</div>' +
                            '</div>' +
                        '</section>') : '') +

                        '<section>' +
                            '<h3 class="settings-section-heading font-black uppercase tracking-widest ' + _headingMuted + ' px-0.5">Community rates</h3>' +
                            '<div class="settings-card settings-card-group rounded-xl overflow-hidden ' + _card + '">' +
                                '<div class="settings-intro-row">' +
                                    '<p class="text-[9px] leading-4 ' + _muted + ' font-bold truncate">Pull updated industry rates from the shared community database. No account required.</p>' +
                                '</div>' +
                                '<div class="settings-row settings-row--single flex items-center justify-between gap-4 px-2">' +
                                    '<span class="text-[9px] leading-4 font-bold ' + _mutedStrong + ' uppercase tracking-widest">Keep OpenGate rates online</span>' +
                                    '<label class="relative inline-flex items-center cursor-pointer shrink-0">' +
                                        '<input type="checkbox" id="ogCloudSyncToggle" ' + (ogCloudOn ? 'checked' : '') + ' onchange="mBT.features.settings.toggleCloudSync(this.checked);" class="sr-only peer">' +
                                        '<div class="' + toggleTrack + ' peer-checked:bg-emerald-600"></div>' +
                                    '</label>' +
                                '</div>' +
                                '<div class="settings-row settings-row--button flex items-center px-2">' +
                                    '<button type="button" onclick="if(window.mBTOG && mBTOG.syncFromCloud){ mBTOG.syncFromCloud().then(function(n){ mBTME.alert(\'DATABASE\', (n.status === \'disabled\' ? \'Rate following is off.\' : n.status === \'offline\' ? \'Offline. No update was made.\' : n.updated + \' rate values refreshed.\')); mBT.features.settings.open(\'cloud\'); }).catch(function(e){ console.error(\'Sync Failed:\', e); mBTME.alert(\'Sync Error\', \'Failed to sync rates from community.\'); }); } else { mBTME.alert(\'DATABASE\', \'Engine not available.\'); }" class="w-full h-8 bg-emerald-600 text-white rounded-lg font-black text-[9px] leading-4 uppercase tracking-widest hover:bg-emerald-500 transition-all">Sync Rates Now</button>' +
                                '</div>' +
                            '</div>' +
                        '</section>' +

                        '<section>' +
                            '<h3 class="settings-section-heading font-black uppercase tracking-widest ' + _headingMuted + ' px-0.5">Background sync</h3>' +
                            '<div class="settings-card settings-card-group rounded-xl overflow-hidden ' + _card + '">' +
                                '<div class="settings-row settings-row--single flex items-center justify-between gap-4 px-2">' +
                                    '<span class="text-[10px] leading-4 font-black uppercase tracking-widest ' + _txt + '">Status</span>' +
                                    '<div id="sync-heartbeat-pill" class="inline-flex items-center gap-2 h-8 px-2 rounded-full text-[8px] leading-4 font-black uppercase ' + _pill + '">' +
                                        '<span class="w-2 h-2 rounded-full ' + _pillDot + '"></span>' +
                                        'Status Check...' +
                                    '</div>' +
                                '</div>' +
                                '<div class="settings-intro-row">' +
                                    '<p class="text-[9px] leading-4 ' + _muted + ' font-bold truncate">Automatically sync your projects, stages, and rates to the cloud for cross-device access.</p>' +
                                '</div>' +
                                '<div class="settings-row settings-row--single flex items-center justify-between gap-4 px-2">' +
                                    '<span class="text-[9px] leading-4 font-bold ' + _mutedStrong + ' uppercase tracking-widest">Auto-sync changes</span>' +
                                    '<label class="relative inline-flex items-center cursor-pointer shrink-0">' +
                                        '<input type="checkbox" id="syncOnReconnectToggle" ' + (syncOnReconnect ? 'checked' : '') + ' onchange="localStorage.setItem(\'mbt_supabase_sync_on_reconnect\', this.checked ? \'true\' : \'false\');" class="sr-only peer">' +
                                        '<div class="' + toggleTrack + ' peer-checked:bg-blue-600"></div>' +
                                    '</label>' +
                                '</div>' +
                                '<div class="settings-row settings-row--button flex items-center px-2">' +
                                    '<button type="button" onclick="if(window.mBTSync && localStorage.getItem(\'mbt_supabase_auth_token\')){ mBTSync.pushAll().then(function(r){ mBTME.alert(\'Backup\', r.synced + \' records pushed, \' + r.errors + \' errors.\'); }); } else { mBTME.alert(\'Backup\', \'You must be signed in to force push data.\'); }" class="w-full h-8 bg-blue-600 text-white rounded-lg font-black text-[9px] leading-4 uppercase tracking-widest hover:bg-blue-500 transition-all">Force Push Data Now</button>' +
                                '</div>' +
                            '</div>' +
                        '</section>' +

                        '<section>' +
                            '<h3 class="settings-section-heading font-black uppercase tracking-widest ' + _headingMuted + ' px-0.5">Contact sharing</h3>' +
                            '<div class="settings-card settings-card-group rounded-xl overflow-hidden ' + _card + '">' +
                                '<div class="settings-intro-row">' +
                                    '<p class="text-[9px] leading-4 ' + _muted + ' font-bold truncate">Allow contacts you mark as shared to be published to the OpenGate community roster. Only contacts with sharing enabled are affected.</p>' +
                                '</div>' +
                                '<div class="settings-row settings-row--single flex items-center justify-between gap-4 px-2">' +
                                    '<span class="text-[9px] leading-4 font-bold ' + _mutedStrong + ' uppercase tracking-widest">Publish shared contacts</span>' +
                                    '<label class="relative inline-flex items-center cursor-pointer shrink-0">' +
                                        '<input type="checkbox" id="ogShareContactsToggle" ' + (ogShareContacts ? 'checked' : '') + ' onchange="mBT.features.settings.toggleContactSharing(this.checked);" class="sr-only peer">' +
                                        '<div class="' + toggleTrack + ' peer-checked:bg-violet-600"></div>' +
                                    '</label>' +
                                '</div>' +
                                '<div class="settings-row settings-row--single flex items-center justify-between gap-4 px-2">' +
                                    '<span class="text-[9px] leading-4 font-bold ' + _mutedStrong + ' uppercase tracking-widest">Contribute public facility info to Open Gate</span>' +
                                    '<label class="relative inline-flex items-center cursor-pointer shrink-0">' +
                                        '<input type="checkbox" id="ogFacilityContributeToggle" ' + (contributeFacility ? 'checked' : '') + ' onchange="mBT.features.settings.toggleFacilityContribute(this.checked);" class="sr-only peer">' +
                                        '<div class="' + toggleTrack + ' peer-checked:bg-violet-600"></div>' +
                                    '</label>' +
                                '</div>' +
                            '</div>' +
                        '</section>' +

                    '</div>';
        }
        if (tabName === 'database') {
            var dbSubTab = subTab || 'contacts';
            var dbTabs = [
                { id: 'contacts', label: 'Contacts' },
                { id: 'lineItems', label: 'Rates' },
                { id: 'templates', label: 'Templates' },
                { id: 'trash', label: 'Bin' }
            ];
            var dbIsDark = localStorage.getItem('mbt_active_theme') === 'dark';
            var navBg = dbIsDark ? 'bg-slate-900/50 border-slate-700' : 'bg-slate-50/50 border-slate-100';
            var nav = '<div class="flex border-b ' + navBg + ' rounded-t-xl select-none">' +
                dbTabs.map(function (t) {
                    var isActive = t.id === dbSubTab;
                    var cls = isActive
                        ? (dbIsDark ? 'bg-slate-800 text-blue-400 border-b-2 border-blue-500 shadow-sm' : 'bg-white text-blue-600 border-b-2 border-blue-600 shadow-sm')
                        : (dbIsDark ? 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/50' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100/50');
                    /* py-2 + leading-4 = 32px sub-tab buttons (demo db-sub-tab) */
                    return '<button type="button" data-action="nav-settings-db" data-tab="' + t.id + '" class="db-sub-tab flex-1 py-2 text-[10px] leading-4 font-black uppercase tracking-widest transition-all ' + cls + '">' + t.label + '</button>';
                }).join('') +
                '</div>';

            return '<div class="flex flex-col h-full p-2 pb-0 space-y-0.5">' +
                    nav +
                    '<div class="flex-grow flex flex-col min-h-0 overflow-hidden">' +
                        renderDbView(dbSubTab) +
                    '</div>' +
                '</div>';
        }
        if (tabName === 'updates') {
            var isDark = localStorage.getItem('mbt_active_theme') === 'dark';
            var _card = isDark ? 'bg-slate-800 border border-slate-700' : 'bg-white border border-slate-100';
            var _divider = isDark ? 'border-t border-slate-700' : 'border-t border-slate-100';
            var _headingMuted = isDark ? 'text-slate-500' : 'text-slate-400';
            var _update = isDark ? 'bg-amber-900/30 text-amber-300' : 'bg-amber-50 text-amber-600';
            var _checking = isDark ? 'bg-blue-900/30 text-blue-300' : 'bg-blue-50 text-blue-600';
            var _ok = isDark ? 'bg-emerald-900/30 text-emerald-300' : 'bg-emerald-50 text-emerald-600';
            var updateStatus = (window.mBT && window.mBT.registry && window.mBT.registry.updateStatus) || {};
            var updateAvailable = updateStatus.available || false;
            var isChecking = updateStatus.checking || false;
            /* Derive from the running build, never a hardcoded literal — a stale
               literal here reports the wrong version to every user forever. */
            var currentVersion = updateStatus.localVersion ||
                (typeof window.APP_VERSION !== 'undefined' ? 'v' + window.APP_VERSION : 'unknown');

            var statusRowCls = '';
            var statusInner = '';
            if (isChecking) {
                statusRowCls = _divider + ' ' + _checking;
                statusInner = '<p class="text-[9px] leading-4 font-bold text-center">Checking for updates..</p>';
            } else if (updateAvailable) {
                statusRowCls = _divider + ' ' + _update;
                statusInner = '<p class="text-[9px] leading-4 font-bold text-center">Update ready \u2014 reload to activate the latest version</p>';
            } else {
                statusRowCls = _divider + ' ' + _ok;
                statusInner = '<p class="text-[9px] leading-4 font-bold text-center">You are on the latest version (' + esc(currentVersion) + ')</p>';
            }

            return '<div class="h-full overflow-y-auto no-scrollbar p-4 settings-updates-panel animate-in fade-in duration-300">' +
                        '<section>' +
                            '<h3 class="settings-section-heading font-black uppercase tracking-widest px-0.5 ' + _headingMuted + '">Updates</h3>' +
                            '<div class="settings-card settings-card-group overflow-hidden ' + _card + '">' +
                                '<div class="settings-row settings-row--single flex items-center justify-center px-2 ' + statusRowCls + '">' +
                                    statusInner +
                                '</div>' +
                            '</div>' +
                        '</section>' +
                    '</div>';
        }
        return '<div class="p-8 text-center text-slate-300 font-bold uppercase tracking-widest">Logic Stream Not Found</div>';
    };

    /* --- mBT UI Theme Logic (Bridge Implementation) ---
       Tokens live under .mbt-theme-dark on <html> (mbt-core.css). Both
       documentElement and body must carry the theme class; never leave
       light/dark coexisting or stale bg-gray-100 next to bg-slate-950. */
    mBT.ui = mBT.ui || {};
    mBT.ui.applyThemeClasses = function (themeName) {
        themeName = (themeName === 'dark') ? 'dark' : 'light';
        var themeClass = 'mbt-theme-' + themeName;
        var roots = [document.documentElement, document.body];
        var i, el, cn;
        for (i = 0; i < roots.length; i++) {
            el = roots[i];
            if (!el) continue;
            cn = String(el.className || '');
            /* Strip all mbt-theme-* and light/dark body surface utilities */
            cn = cn.replace(/\bmbt-theme-\S+/g, ' ');
            cn = cn.replace(/\bbg-gray-100\b/g, ' ');
            cn = cn.replace(/\bbg-slate-50\b/g, ' ');
            cn = cn.replace(/\bbg-slate-950\b/g, ' ');
            cn = cn.replace(/\btext-slate-900\b/g, ' ');
            cn = cn.replace(/\btext-slate-100\b/g, ' ');
            cn = cn.replace(/\s+/g, ' ').trim();
            el.className = cn;
            if (el.classList) {
                el.classList.add(themeClass);
            } else {
                el.className = (el.className ? el.className + ' ' : '') + themeClass;
            }
        }
        /* Body surface utilities — pair toggled cleanly every switch */
        if (document.body && document.body.classList) {
            if (themeName === 'dark') {
                document.body.classList.add('bg-slate-950');
                document.body.classList.add('text-slate-100');
            } else {
                document.body.classList.add('bg-gray-100');
                document.body.classList.add('text-slate-900');
            }
        }
    };
    mBT.ui.setTheme = function (themeName) {
        themeName = themeName || 'dark';
        if (themeName !== 'dark' && themeName !== 'light') themeName = 'light';
        localStorage.setItem('mbt_active_theme', themeName);
        mBT.ui.applyThemeClasses(themeName);
        window.dispatchEvent(new CustomEvent('mbt:theme-changed', { detail: { theme: themeName } }));
    };


    /* --- Phase 180: UI Setting Event Handlers (Anti-Injection) --- */
    window.mBT_UI_Settings_handleProviderChange = function (p) {
        var keyLinks = {
            'gemini':      'https://aistudio.google.com/app/apikey',
            'openai':      'https://platform.openai.com/api-keys',
            'deepseek':    'https://platform.deepseek.com/api_keys',
            'grok':        'https://console.x.ai/',
            'anthropic':   'https://console.anthropic.com/settings/keys',
            'openrouter':  'https://openrouter.ai/keys',
            'lmstudio':    '#'
        };
        mBT.features.ai.saveSelectedProvider(p);
        var link = document.getElementById('apiKeyLink');
        if (link) {
            link.href = keyLinks[p] || '#';
            link.style.visibility = (p === 'lmstudio') ? 'hidden' : 'visible';
        }
        var ki = document.getElementById('apiKeyInput');
        if (ki) ki.value = mBT.features.ai.getStoredApiKey(p);

        var apiRow = document.getElementById('apiCredRow');
        var lmFields = document.getElementById('lmstudioFields');
        if (apiRow) apiRow.style.display = (p === 'lmstudio') ? 'none' : 'block';
        if (lmFields) lmFields.style.display = (p === 'lmstudio') ? 'block' : 'none';

        var cached = [];
        try { cached = JSON.parse(localStorage.getItem('mbt_cached_chat_models_' + p) || '[]'); } catch (e) {}
        var cSel = document.getElementById('chatModelSelect');
        var saved = localStorage.getItem('mbt_ai_chat_model_' + p) || '';
        if (cSel) {
            if (cached.length) {
                cSel.innerHTML = cached.map(function (m) {
                    var id = String(m.id || m);
                    var lbl = String(m.name || m.id || m);
                    return '<option value="' + esc(id) + '"' + (saved === id ? ' selected' : '') + '>' + esc(lbl) + '</option>';
                }).join('');
            } else {
                cSel.innerHTML = saved ? '<option value="' + esc(saved) + '" selected>' + esc(saved) + '</option>' : '<option value="" disabled selected>— fetch models —</option>';
            }
        }
    };

    window.mBT_UI_Settings_handleChatModelChange = function (m) {
        try {
            if (!m || !String(m).trim()) { console.warn('[Settings] Chat model value is empty; ignoring.'); return; }
            var pSel = document.getElementById('aiProviderSelect');
            var p = pSel ? pSel.value : 'openai';
            var val = String(m).trim();
            var ma = window.mBTAssistant;
            if (ma && typeof ma.setChatModel === 'function') {
                ma.setChatModel(p, val);
            } else {
                localStorage.setItem('mbt_ai_chat_model_' + p, val);
                if (p === 'openrouter') {
                    localStorage.setItem('mbt_openrouter_model', val);
                }
            }
        } catch (err) {
            console.error('[Settings] Failed to persist chat model:', err);
        }
    };

    window.mBT_UI_Settings_handleImgModelChange = function (m) {
        if (!m) return;
        localStorage.setItem('mbt_ai_image_model', m);
        var ma = window.mBTAssistant || (window.mBT && window.mBT.features && window.mBT.features.ai);
        if (ma && typeof ma.setImageModel === 'function') {
            ma.setImageModel(m);
        }
    };
    
    /* Cost-tier sort for providers whose APIs return no pricing data */
    function _tierSort(models, provider) {
        function tier(id) {
            var s = (id || '').toLowerCase();
            if (provider === 'openai') {
                if (s.indexOf('o3-mini') !== -1)          return 4;
                if (s.indexOf('o3') !== -1)               return 6;
                if (s.indexOf('o1-mini') !== -1)          return 5;
                if (s.indexOf('o1') !== -1)               return 6;
                if (s.indexOf('gpt-4o-mini') !== -1)      return 1;
                if (s.indexOf('gpt-4o') !== -1)           return 2;
                if (s.indexOf('gpt-4-turbo') !== -1)      return 3;
                if (s.indexOf('gpt-4') !== -1)            return 3;
                if (s.indexOf('gpt-3') !== -1)            return 0;
                return 5;
            }
            if (provider === 'anthropic') {
                if (s.indexOf('haiku') !== -1)  return 0;
                if (s.indexOf('sonnet') !== -1) return 1;
                if (s.indexOf('opus') !== -1)   return 2;
                return 1;
            }
            if (provider === 'deepseek') {
                if (s.indexOf('chat') !== -1)     return 0;
                if (s.indexOf('reasoner') !== -1) return 1;
                return 0;
            }
            if (provider === 'grok') {
                if (s.indexOf('grok-2') !== -1 && s.indexOf('mini') !== -1) return 0;
                if (s.indexOf('grok-2') !== -1)  return 1;
                if (s.indexOf('grok-3') !== -1 && s.indexOf('mini') !== -1) return 2;
                if (s.indexOf('grok-3') !== -1)  return 3;
                return 2;
            }
            return 99;
        }
        models.sort(function (a, b) {
            var ta = tier(a.id), tb = tier(b.id);
            if (ta !== tb) return ta - tb;
            return (a.id || '').localeCompare(b.id || '');
        });
    }

    var KEY_DASHBOARDS = {
        gemini:     'https://aistudio.google.com/app/apikey',
        openai:     'https://platform.openai.com/api-keys',
        openrouter: 'https://openrouter.ai/keys',
        deepseek:   'https://platform.deepseek.com/api_keys',
        grok:       'https://console.x.ai/',
        anthropic:  'https://console.anthropic.com/settings/keys'
    };

    /* ---- Connections panel (row status, caps, free model-list ping) ---- */
    var CONN_MODELS_URLS = {
        openai:    'https://api.openai.com/v1/models',
        deepseek:  'https://api.deepseek.com/models',
        grok:      'https://api.x.ai/v1/models',
        anthropic: 'https://api.anthropic.com/v1/models',
        openrouter:'https://openrouter.ai/api/v1/models',
        lmstudio:  'http://localhost:1234/v1/models'
    };

    var CONN_CAP_PATTERNS = [
        { re: /grok-4|grok-3|grok-2-vision|grok-beta/i, caps: { chat: true, image: true, video: true } },
        { re: /grok.*image|grok-2-image|aurora/i, caps: { chat: false, image: true, video: false } },
        { re: /grok.*video|sora|veo|runway|kling|luma/i, caps: { chat: false, image: false, video: true } },
        { re: /imagen|dall-e|flux|stable-diffusion|sdxl|pollinations|gpt-image/i, caps: { chat: false, image: true, video: false } },
        { re: /gemini-.*-image|gemini.*flash-image/i, caps: { chat: true, image: true, video: false } },
        { re: /gemini/i, caps: { chat: true, image: false, video: false } },
        { re: /claude|anthropic|deepseek|gpt-4|gpt-3|gpt-5|o1|o3|o4/i, caps: { chat: true, image: false, video: false } }
    ];

    function _mBTConnEsc(str) {
        if (window.mBT && window.mBT.ui && window.mBT.ui.render && typeof window.mBT.ui.render.esc === 'function') {
            return window.mBT.ui.render.esc(str);
        }
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _mBTConnJsEsc(str) {
        return String(str == null ? '' : str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    }

    function _mBTConnFormatTime(ts) {
        try {
            var d = new Date(ts);
            var h = d.getHours();
            var m = d.getMinutes();
            return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
        } catch (e) {
            return '';
        }
    }

    function _mBTConnEnsureRegistry() {
        window.mBT = window.mBT || {};
        window.mBT.registry = window.mBT.registry || {};
        if (!window.mBT.registry.connStatus) window.mBT.registry.connStatus = {};
        return window.mBT.registry;
    }

    function _mBTConnLoadCapOverrides(provider) {
        try {
            return JSON.parse(localStorage.getItem('mbt_model_caps_' + provider) || '{}') || {};
        } catch (e) {
            return {};
        }
    }

    function _mBTConnSaveCapOverrides(provider, map) {
        try {
            localStorage.setItem('mbt_model_caps_' + provider, JSON.stringify(map || {}));
        } catch (e) {}
    }

    /* Resolve caps for a model: overrides > response meta > pattern table > chat only */
    function _mBTConnResolveCaps(provider, modelId, modelMeta) {
        var id = String(modelId || '');
        var overrides = _mBTConnLoadCapOverrides(provider);
        if (overrides[id] && typeof overrides[id] === 'object') {
            return {
                chat: !!overrides[id].chat,
                image: !!overrides[id].image,
                video: !!overrides[id].video
            };
        }
        var meta = modelMeta || null;
        if (meta && meta.architecture && meta.architecture.modality) {
            var mod = String(meta.architecture.modality).toLowerCase();
            var hasText = mod.indexOf('text') !== -1 || mod.indexOf('chat') !== -1;
            var hasImage = mod.indexOf('image') !== -1;
            var hasVideo = mod.indexOf('video') !== -1;
            return {
                chat: hasText || (!hasImage && !hasVideo),
                image: hasImage,
                video: hasVideo
            };
        }
        if (meta && meta.capabilities) {
            return {
                chat: meta.capabilities.chat !== false,
                image: !!(meta.capabilities.image || meta.capabilities.vision),
                video: !!meta.capabilities.video
            };
        }
        /* OpenAI often tags image models by id only */
        if (meta && Array.isArray(meta.supportedGenerationMethods)) {
            var methods = meta.supportedGenerationMethods.join(',').toLowerCase();
            return {
                chat: methods.indexOf('generatecontent') !== -1 || methods.indexOf('chat') !== -1,
                image: methods.indexOf('image') !== -1 || id.toLowerCase().indexOf('imagen') !== -1,
                video: methods.indexOf('video') !== -1
            };
        }
        var i, pat;
        for (i = 0; i < CONN_CAP_PATTERNS.length; i++) {
            pat = CONN_CAP_PATTERNS[i];
            if (pat.re.test(id)) {
                return { chat: !!pat.caps.chat, image: !!pat.caps.image, video: !!pat.caps.video };
            }
        }
        return { chat: true, image: false, video: false };
    }

    function _mBTConnBuildCapsHtml(provider, modelId, modelMeta) {
        var caps = _mBTConnResolveCaps(provider, modelId, modelMeta);
        var parts = [];
        var iconChat = (window.mBTAssets && mBTAssets.capChat) || (window.mBTAssets && mBTAssets.chat) || '';
        var iconImage = (window.mBTAssets && mBTAssets.capImage) || (window.mBTAssets && mBTAssets.image) || '';
        var iconVideo = (window.mBTAssets && mBTAssets.capVideo) || (window.mBTAssets && mBTAssets.film) || '';
        var pAttr = _mBTConnEsc(provider);
        var mAttr = _mBTConnEsc(modelId || '');
        /* Supported caps: full colour. Off caps: faint, still clickable so a wrong
           guess is one tap either way. Default detection only lights supported ones. */
        function capBtn(kind, title, icon, on) {
            var cls = on
                ? 'cursor-pointer rounded p-0.5 text-slate-500 hover:bg-indigo-100 hover:text-indigo-600'
                : 'cursor-pointer rounded p-0.5 text-slate-300 opacity-25 hover:opacity-60';
            return '<span role="button" tabindex="0" data-conn-cap="' + kind + '" title="' + title + '" data-mbt-act="conn-toggle-cap" data-mbt-a1="' + pAttr + '" data-mbt-a2="' + mAttr + '" data-mbt-a3="' + kind + '" class="' + cls + '">' + icon + '</span>';
        }
        parts.push(capBtn('chat', 'Chat', iconChat, caps.chat));
        parts.push(capBtn('image', 'Image generation', iconImage, caps.image));
        parts.push(capBtn('video', 'Video generation', iconVideo, caps.video));
        return parts.join('');
    }

    function _mBTConnStatusView(status, hasKey) {
        if (!hasKey) {
            return {
                dot: 'bg-slate-300',
                word: 'No key',
                wordCls: 'text-slate-300',
                detail: '',
                opacity: true
            };
        }
        if (!status || status.state === 'checking') {
            return {
                dot: 'bg-blue-500 animate-pulse',
                word: 'Checking',
                wordCls: 'text-blue-500',
                detail: '',
                opacity: false
            };
        }
        if (status.state === 'live') {
            return {
                dot: 'bg-emerald-500',
                word: 'Live',
                wordCls: 'text-emerald-600',
                detail: status.ms != null ? (String(status.ms) + 'ms') : '',
                opacity: false
            };
        }
        if (status.state === 'rejected') {
            return {
                dot: 'bg-rose-500',
                word: 'Rejected',
                wordCls: 'text-rose-600',
                detail: status.code ? String(status.code) : 'unreachable',
                opacity: false
            };
        }
        if (status.state === 'nokey') {
            return {
                dot: 'bg-slate-300',
                word: 'No key',
                wordCls: 'text-slate-300',
                detail: '',
                opacity: true
            };
        }
        return {
            dot: 'bg-slate-300',
            word: 'No key',
            wordCls: 'text-slate-300',
            detail: '',
            opacity: true
        };
    }

    function _mBTConnBuildRowHtml(provider, ma, activeProvider, status, escFn) {
        var esc = escFn || _mBTConnEsc;
        var isDark = localStorage.getItem('mbt_active_theme') === 'dark';
        var _inp = isDark ? 'bg-slate-700 border border-slate-600 text-white' : 'bg-slate-50 border border-slate-200 text-slate-800';
        var _fetchBtn = isDark ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' : 'bg-slate-100 text-slate-500 hover:bg-blue-50 hover:text-blue-600';
        var _noModel = isDark ? 'text-slate-500' : 'text-slate-300';
        var _editOn = isDark ? 'text-slate-400 hover:text-blue-400' : 'text-slate-400 hover:text-blue-600';
        var _editAdd = isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-500';
        var hasKey = !!(mBT.features.ai.getStoredApiKey(provider));
        if (provider === 'lmstudio') hasKey = true;
        var view = _mBTConnStatusView(status, hasKey);
        var pKeys = Object.keys(ma.ENDPOINTS || {});
        var opts = pKeys.map(function (p) {
            return '<option value="' + esc(p) + '"' + (p === provider ? ' selected' : '') + '>' + esc(ma.getProviderLabel(p)) + '</option>';
        }).join('');

        var cached = [];
        try { cached = JSON.parse(localStorage.getItem('mbt_cached_chat_models_' + provider) || '[]'); } catch (e) {}
        var storedModel = '';
        if (ma.getChatModel) storedModel = ma.getChatModel(provider) || '';
        else storedModel = localStorage.getItem('mbt_ai_chat_model_' + provider) || '';

        var modelCell = '';
        if (!hasKey && provider !== 'lmstudio') {
            modelCell = '<div class="flex-1 min-w-0 text-[9px] leading-4 font-bold ' + _noModel + ' px-2">Add a key to see models</div>';
        } else {
            var modelOpts = '';
            var mi, mid, mlbl;
            if (cached.length) {
                for (mi = 0; mi < cached.length; mi++) {
                    mid = (typeof cached[mi] === 'object') ? (cached[mi].id || cached[mi]) : cached[mi];
                    mlbl = (typeof cached[mi] === 'object') ? (cached[mi].name || cached[mi].id || mid) : mid;
                    modelOpts += '<option value="' + esc(mid) + '"' + (storedModel === mid ? ' selected' : '') + '>' + esc(mlbl) + '</option>';
                }
            } else if (storedModel) {
                modelOpts = '<option value="' + esc(storedModel) + '" selected>' + esc(storedModel) + '</option>';
            } else {
                modelOpts = '<option value="" disabled selected>Fetch models</option>';
            }
            modelCell =
                '<div class="flex-1 min-w-0">' +
                    '<select data-conn-model="' + esc(provider) + '" class="w-full h-8 ' + _inp + ' rounded-lg px-2 text-[10px] leading-4 font-bold outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer box-border">' +
                        modelOpts +
                    '</select>' +
                '</div>';
        }

        var modelForCaps = storedModel;
        if (!modelForCaps && cached.length) {
            modelForCaps = (typeof cached[0] === 'object') ? (cached[0].id || '') : cached[0];
        }
        var capsHtml = (hasKey && modelForCaps) ? _mBTConnBuildCapsHtml(provider, modelForCaps, null) : '';

        var editLabel = hasKey ? 'Edit' : 'Add';
        var editCls = hasKey ? _editOn : _editAdd;

        var rowOpacity = view.opacity ? ' opacity-55 hover:opacity-100' : '';

        return '<div class="settings-row settings-row--single flex items-center gap-2 px-2' + rowOpacity + '" data-conn-row="' + esc(provider) + '">' +
            '<span data-conn-dot class="w-2 h-2 rounded-full shrink-0 ' + view.dot + '"></span>' +
            '<div class="w-[140px] shrink-0 min-w-0">' +
                '<select data-conn-provider-sel="' + esc(provider) + '" class="w-full h-8 ' + _inp + ' rounded-lg px-2 text-[10px] leading-4 font-bold outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer box-border">' +
                    opts +
                '</select>' +
            '</div>' +
            '<div class="w-[100px] shrink-0 flex items-center gap-1.5" data-conn-state-cell="' + esc(provider) + '">' +
                '<button type="button" data-mbt-act="conn-fetch" data-mbt-a1="' + esc(provider) + '" class="h-8 px-2 ' + _fetchBtn + ' rounded-lg text-[8px] leading-4 font-black uppercase tracking-widest transition-all">Fetch</button>' +
                '<span data-conn-word class="text-[9px] leading-4 font-black uppercase tracking-widest ' + view.wordCls + '">' + esc(view.word) + '</span>' +
                '<span data-conn-detail class="text-[8px] leading-4 font-bold text-slate-400">' + esc(view.detail) + '</span>' +
            '</div>' +
            modelCell +
            '<div class="w-[64px] shrink-0 flex items-center justify-center gap-1 text-slate-400" data-conn-caps="' + esc(provider) + '">' + capsHtml + '</div>' +
            '<button type="button" data-mbt-act="conn-edit" data-mbt-a1="' + esc(provider) + '" class="w-8 shrink-0 text-[9px] leading-4 font-black uppercase tracking-widest ' + editCls + '">' + editLabel + '</button>' +
        '</div>';
    }

    function _mBTConnUpdateHeaderCounts() {
        var reg = _mBTConnEnsureRegistry();
        var ma = window.mBTAssistant;
        if (!ma || !ma.ENDPOINTS) return;
        var keys = Object.keys(ma.ENDPOINTS);
        var liveN = 0, downN = 0, notSetN = 0, i, p, st, hasKey;
        for (i = 0; i < keys.length; i++) {
            p = keys[i];
            hasKey = !!(mBT.features.ai.getStoredApiKey(p));
            if (p === 'lmstudio') hasKey = true;
            st = reg.connStatus[p];
            if (!hasKey) {
                notSetN++;
            } else if (st && st.state === 'live') {
                liveN++;
            } else if (st && st.state === 'rejected') {
                downN++;
            } else if (st && st.state === 'nokey') {
                notSetN++;
            }
        }
        var elLive = document.getElementById('connCountLive');
        var elDown = document.getElementById('connCountDown');
        var elNot = document.getElementById('connCountNotSet');
        var elTs = document.getElementById('connCheckedAt');
        if (elLive) elLive.textContent = liveN + ' live';
        if (elDown) elDown.textContent = downN + ' down';
        if (elNot) elNot.textContent = notSetN + ' not set';
        if (elTs && reg.connStatusTs) {
            elTs.textContent = 'Checked ' + _mBTConnFormatTime(reg.connStatusTs) + ' \u00b7 free endpoint';
        }
    }

    function _mBTConnPatchRow(provider) {
        var reg = _mBTConnEnsureRegistry();
        var status = reg.connStatus[provider];
        var hasKey = !!(mBT.features.ai.getStoredApiKey(provider));
        if (provider === 'lmstudio') hasKey = true;
        var view = _mBTConnStatusView(status, hasKey);
        var row = document.querySelector('[data-conn-row="' + provider + '"]');
        if (!row) return;
        var dot = row.querySelector('[data-conn-dot]');
        var word = row.querySelector('[data-conn-word]');
        var detail = row.querySelector('[data-conn-detail]');
        if (dot) {
            dot.className = 'w-2 h-2 rounded-full shrink-0 ' + view.dot;
        }
        if (word) {
            word.className = 'text-[9px] font-black uppercase tracking-widest ' + view.wordCls;
            word.textContent = view.word;
        }
        if (detail) {
            detail.textContent = view.detail || '';
        }
        if (view.opacity) row.classList.add('opacity-55');
        else row.classList.remove('opacity-55');
        _mBTConnUpdateHeaderCounts();
    }

    function _mBTConnParseModels(provider, data) {
        var items = [];
        if (!data) return items;
        if (Array.isArray(data)) items = data;
        else items = data.models || data.data || [];
        var out = [];
        var i, m, id, name, entry;
        for (i = 0; i < items.length; i++) {
            m = items[i];
            if (typeof m === 'string') {
                out.push({ id: m, name: m, _raw: null });
                continue;
            }
            id = m.id || (m.name || '').replace(/^models\//, '') || '';
            if (!id && m.name) id = String(m.name).replace(/^models\//, '');
            if (!id) continue;
            name = m.display_name || m.displayName || m.name || id;
            if (typeof name === 'string' && name.indexOf('models/') === 0) name = name.replace(/^models\//, '');
            entry = { id: id, name: name, _raw: m };
            if (m.pricing) {
                var promptPrice = parseFloat((m.pricing && m.pricing.prompt) || '0');
                entry.free = promptPrice === 0;
                entry.price = promptPrice;
            }
            out.push(entry);
        }
        if (provider === 'openai' || provider === 'anthropic' || provider === 'deepseek' || provider === 'grok') {
            _tierSort(out, provider);
        }
        if (provider === 'openrouter') {
            out.sort(function (a, b) {
                var pa = a.price != null ? a.price : (a.free ? 0 : Infinity);
                var pb = b.price != null ? b.price : (b.free ? 0 : Infinity);
                if (pa !== pb) return pa - pb;
                return (a.id || '').localeCompare(b.id || '');
            });
        }
        return out;
    }

    function _mBTConnApplyModelsToRow(provider, models) {
        var list = models || [];
        try {
            localStorage.setItem('mbt_cached_chat_models_' + provider, JSON.stringify(list.map(function (m) {
                return { id: m.id, name: m.name, free: m.free, price: m.price };
            })));
        } catch (e) {}

        var ma = window.mBTAssistant;
        var saved = '';
        if (ma && ma.getChatModel) saved = ma.getChatModel(provider) || '';
        else saved = localStorage.getItem('mbt_ai_chat_model_' + provider) || '';

        var sel = document.querySelector('[data-conn-model="' + provider + '"]');
        if (!sel) {
            /* model cell may still say "Add a key" - rebuild not required if key just added via full re-open */
            return;
        }
        var html = '';
        var i, mid, mlbl, found = false, pick = saved;
        for (i = 0; i < list.length; i++) {
            mid = list[i].id || list[i];
            if (saved && mid === saved) found = true;
        }
        if (!found || !pick) {
            pick = list.length ? (list[0].id || list[0]) : '';
            if (provider === 'openrouter') {
                for (i = 0; i < list.length; i++) {
                    if (list[i].free) { pick = list[i].id; break; }
                }
            }
        }
        for (i = 0; i < list.length; i++) {
            mid = list[i].id || list[i];
            mlbl = list[i].name || mid;
            html += '<option value="' + _mBTConnEsc(mid) + '"' + (mid === pick ? ' selected' : '') + '>' + _mBTConnEsc(mlbl) + '</option>';
        }
        sel.innerHTML = html || '<option value="" disabled selected>No models found</option>';
        if (pick) {
            if (ma && typeof ma.setChatModel === 'function') ma.setChatModel(provider, pick);
            else localStorage.setItem('mbt_ai_chat_model_' + provider, pick);
            var capsCell = document.querySelector('[data-conn-caps="' + provider + '"]');
            if (capsCell) {
                var raw = null;
                for (i = 0; i < list.length; i++) {
                    if ((list[i].id || list[i]) === pick) { raw = list[i]._raw || null; break; }
                }
                capsCell.innerHTML = _mBTConnBuildCapsHtml(provider, pick, raw);
            }
        }
    }

    /* Free model-list status check. Never hits completion endpoints. */
    function _mBTConnCheckProvider(provider, force) {
        var reg = _mBTConnEnsureRegistry();
        if (!force && reg.connStatus[provider] && reg.connStatus[provider].state !== 'checking') {
            _mBTConnPatchRow(provider);
            return Promise.resolve(reg.connStatus[provider]);
        }

        var key = mBT.features.ai.getStoredApiKey(provider) || '';
        if (!key && provider !== 'lmstudio') {
            reg.connStatus[provider] = { state: 'nokey', code: '', ms: null, ts: Date.now() };
            _mBTConnPatchRow(provider);
            return Promise.resolve(reg.connStatus[provider]);
        }

        reg.connStatus[provider] = { state: 'checking', code: '', ms: null, ts: Date.now() };
        _mBTConnPatchRow(provider);

        var t0 = Date.now();
        var url = '';
        var headers = {};
        var ctrl = null;
        var timeoutId = null;

        if (provider === 'gemini') {
            url = 'https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(key);
        } else if (CONN_MODELS_URLS[provider]) {
            url = CONN_MODELS_URLS[provider];
            if (provider === 'anthropic') {
                headers['x-api-key'] = key;
                headers['anthropic-version'] = '2023-06-01';
            } else if (provider !== 'lmstudio') {
                headers['Authorization'] = 'Bearer ' + key;
                if (provider === 'openrouter') {
                    headers['HTTP-Referer'] = window.location.origin;
                    headers['X-Title'] = 'mBT';
                }
            }
        } else {
            reg.connStatus[provider] = { state: 'rejected', code: 'unsupported', ms: null, ts: Date.now() };
            _mBTConnPatchRow(provider);
            return Promise.resolve(reg.connStatus[provider]);
        }

        var fetchOpts = { method: 'GET', headers: headers };
        try {
            if (typeof AbortController !== 'undefined') {
                ctrl = new AbortController();
                fetchOpts.signal = ctrl.signal;
                timeoutId = setTimeout(function () {
                    try { ctrl.abort(); } catch (eAb) {}
                }, 12000);
            }
        } catch (eCtrl) {}

        return fetch(url, fetchOpts)
            .then(function (r) {
                if (timeoutId) clearTimeout(timeoutId);
                var ms = Date.now() - t0;
                if (r.status === 200) {
                    return r.json().then(function (data) {
                        var models = _mBTConnParseModels(provider, data);
                        if (provider === 'gemini') {
                            /* Gemini list includes image models; keep chat-capable + known ids */
                            models = models.filter(function (m) {
                                var raw = m._raw;
                                var methods = (raw && raw.supportedGenerationMethods) || [];
                                var isChat = methods.indexOf('generateContent') !== -1;
                                var isImg = (m.id || '').indexOf('imagen') !== -1;
                                return isChat || isImg;
                            });
                        }
                        reg.connStatus[provider] = { state: 'live', code: '200', ms: ms, ts: Date.now() };
                        reg.connStatusTs = Date.now();
                        _mBTConnApplyModelsToRow(provider, models);
                        _mBTConnPatchRow(provider);
                        return reg.connStatus[provider];
                    });
                }
                if (r.status === 401 || r.status === 403) {
                    reg.connStatus[provider] = { state: 'rejected', code: String(r.status), ms: ms, ts: Date.now() };
                    reg.connStatusTs = Date.now();
                    _mBTConnPatchRow(provider);
                    return reg.connStatus[provider];
                }
                reg.connStatus[provider] = { state: 'rejected', code: String(r.status), ms: ms, ts: Date.now() };
                reg.connStatusTs = Date.now();
                _mBTConnPatchRow(provider);
                return reg.connStatus[provider];
            })
            .catch(function () {
                if (timeoutId) clearTimeout(timeoutId);
                reg.connStatus[provider] = { state: 'rejected', code: 'unreachable', ms: null, ts: Date.now() };
                reg.connStatusTs = Date.now();
                _mBTConnPatchRow(provider);
                return reg.connStatus[provider];
            });
    }

    window.mBT_UI_Conn_runStatusChecks = function (force) {
        var ma = window.mBTAssistant;
        if (!ma || !ma.ENDPOINTS) return;
        var reg = _mBTConnEnsureRegistry();
        var keys = Object.keys(ma.ENDPOINTS);
        var i, p;
        for (i = 0; i < keys.length; i++) {
            p = keys[i];
            if (force) {
                delete reg.connStatus[p];
            }
            _mBTConnCheckProvider(p, !!force);
        }
    };

    window.mBT_UI_Conn_recheck = function () {
        var reg = _mBTConnEnsureRegistry();
        reg.connStatus = {};
        reg.connStatusTs = 0;
        var elTs = document.getElementById('connCheckedAt');
        if (elTs) elTs.textContent = 'Checking \u00b7 free endpoint';
        window.mBT_UI_Conn_runStatusChecks(true);
    };

    window.mBT_UI_Conn_fetch = function (provider) {
        var key = mBT.features.ai.getStoredApiKey(provider) || '';
        if (!key && provider !== 'lmstudio') {
            if (typeof mBTME !== 'undefined') mBTME.alert('No Key', 'Add an API key before fetching models.');
            return;
        }
        _mBTConnCheckProvider(provider, true);
    };

    window.mBT_UI_Conn_modelChange = function (provider, modelId) {
        if (!provider || !modelId) return;
        var ma = window.mBTAssistant;
        if (ma && typeof ma.setChatModel === 'function') {
            ma.setChatModel(provider, modelId);
        } else {
            localStorage.setItem('mbt_ai_chat_model_' + provider, modelId);
            if (provider === 'openrouter') localStorage.setItem('mbt_openrouter_model', modelId);
        }
        /* Selecting a model on a row also marks that provider active for chat */
        if (ma && typeof ma.setProvider === 'function') ma.setProvider(provider);
        else if (mBT.features.ai.saveSelectedProvider) mBT.features.ai.saveSelectedProvider(provider);

        var cached = [];
        try { cached = JSON.parse(localStorage.getItem('mbt_cached_chat_models_' + provider) || '[]'); } catch (e) {}
        var raw = null, i;
        for (i = 0; i < cached.length; i++) {
            if ((cached[i].id || cached[i]) === modelId) { raw = cached[i]._raw || null; break; }
        }
        var capsCell = document.querySelector('[data-conn-caps="' + provider + '"]');
        if (capsCell) capsCell.innerHTML = _mBTConnBuildCapsHtml(provider, modelId, raw);
    };

    window.mBT_UI_Conn_toggleCap = function (provider, modelId, cap) {
        if (!provider || !modelId || !cap) return;
        var map = _mBTConnLoadCapOverrides(provider);
        var current = _mBTConnResolveCaps(provider, modelId, null);
        var next = { chat: current.chat, image: current.image, video: current.video };
        next[cap] = !next[cap];
        /* Keep at least one capability so the row does not go empty forever */
        if (!next.chat && !next.image && !next.video) next.chat = true;
        map[modelId] = next;
        _mBTConnSaveCapOverrides(provider, map);
        var capsCell = document.querySelector('[data-conn-caps="' + provider + '"]');
        if (capsCell) capsCell.innerHTML = _mBTConnBuildCapsHtml(provider, modelId, null);
    };

    window.mBT_UI_Conn_rowProviderChange = function (fromProvider, toProvider) {
        /* Rows are fixed 1:1 with ENDPOINTS keys. Selecting this row's provider
           (or any option) activates that provider for chat. The row select snaps
           back to its own key so the list stays one row per endpoint. */
        var sel = document.querySelector('[data-conn-provider-sel="' + fromProvider + '"]');
        if (sel) sel.value = fromProvider;
        var ma = window.mBTAssistant;
        var target = (toProvider && ma && ma.ENDPOINTS && ma.ENDPOINTS[toProvider]) ? toProvider : fromProvider;
        if (ma && typeof ma.setProvider === 'function') ma.setProvider(target);
        else if (mBT.features.ai.saveSelectedProvider) mBT.features.ai.saveSelectedProvider(target);
    };

    window.mBT_UI_Conn_edit = function (provider) {
        var existing = mBT.features.ai.getStoredApiKey(provider) || '';
        var label = (window.mBTAssistant && mBTAssistant.getProviderLabel)
            ? mBTAssistant.getProviderLabel(provider)
            : provider;
        var link = KEY_DASHBOARDS[provider] || '#';
        var body =
            '<div class="p-4 space-y-3">' +
                '<p class="text-[10px] font-bold text-slate-500">API key for <span class="text-slate-800">' + _mBTConnEsc(label) + '</span>. Stored on this device only.</p>' +
                '<input type="password" id="connEditKeyInput" value="' + _mBTConnEsc(existing) + '" class="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-[11px] font-mono outline-none focus:ring-2 focus:ring-blue-100" placeholder="sk-..">' +
                (link !== '#' ? '<a href="' + _mBTConnEsc(link) + '" target="_blank" rel="noopener" class="text-[9px] font-black uppercase tracking-widest text-blue-600">Get key \u2197</a>' : '') +
                '<div class="flex gap-2 pt-1">' +
                    '<button type="button" data-mbt-act="conn-save-edit" data-mbt-a1="' + _mBTConnEsc(provider) + '" class="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-500">Save</button>' +
                    '<button type="button" onclick="mBTME.close(\'connEditKey\')" class="px-4 py-2.5 bg-slate-100 text-slate-500 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-200">Cancel</button>' +
                '</div>' +
            '</div>';
        if (typeof mBTME !== 'undefined' && mBTME.open) {
            mBTME.open('connEditKey', 'Edit key', body, 'max-w-sm');
        }
    };

    window.mBT_UI_Conn_saveEdit = function (provider) {
        var inp = document.getElementById('connEditKeyInput');
        var key = inp ? String(inp.value || '').trim() : '';
        mBT.features.ai.saveStoredApiKey(provider, key);
        if (typeof mBTME !== 'undefined' && mBTME.close) mBTME.close('connEditKey');
        var reg = _mBTConnEnsureRegistry();
        delete reg.connStatus[provider];
        if (mBT.features.settings && typeof mBT.features.settings.open === 'function') {
            mBT.features.settings.open('connections');
        } else {
            _mBTConnCheckProvider(provider, true);
        }
    };

    window.mBT_UI_Conn_add = function () {
        var nameEl = document.getElementById('connAddProvider');
        var keyEl = document.getElementById('connAddKey');
        var name = nameEl ? String(nameEl.value || '').trim() : '';
        var key = keyEl ? String(keyEl.value || '').trim() : '';
        if (!name) {
            if (typeof mBTME !== 'undefined') mBTME.alert('Provider', 'Enter a provider name.');
            return;
        }
        if (!key) {
            if (typeof mBTME !== 'undefined') mBTME.alert('API Key', 'Enter an API key.');
            return;
        }
        var ma = window.mBTAssistant;
        var resolved = '';
        var lower = name.toLowerCase();
        var keys = ma && ma.ENDPOINTS ? Object.keys(ma.ENDPOINTS) : [];
        var i, p, lab;
        for (i = 0; i < keys.length; i++) {
            p = keys[i];
            lab = (ma.getProviderLabel(p) || p).toLowerCase();
            if (p === lower || lab === lower || lab.indexOf(lower) !== -1 || lower.indexOf(p) !== -1) {
                resolved = p;
                break;
            }
        }
        if (!resolved) {
            /* common aliases */
            if (lower.indexOf('google') !== -1 || lower.indexOf('gemini') !== -1) resolved = 'gemini';
            else if (lower.indexOf('xai') !== -1 || lower.indexOf('x.ai') !== -1 || lower.indexOf('grok') !== -1) resolved = 'grok';
            else if (lower.indexOf('openrouter') !== -1) resolved = 'openrouter';
            else if (lower.indexOf('openai') !== -1 || lower === 'gpt') resolved = 'openai';
            else if (lower.indexOf('anthropic') !== -1 || lower.indexOf('claude') !== -1) resolved = 'anthropic';
            else if (lower.indexOf('deepseek') !== -1) resolved = 'deepseek';
            else if (lower.indexOf('lm') !== -1 || lower.indexOf('local') !== -1) resolved = 'lmstudio';
        }
        if (!resolved) {
            if (typeof mBTME !== 'undefined') mBTME.alert('Unknown provider', 'Pick a known provider from the list.');
            return;
        }
        mBT.features.ai.saveStoredApiKey(resolved, key);
        if (ma && typeof ma.setProvider === 'function') ma.setProvider(resolved);
        else if (mBT.features.ai.saveSelectedProvider) mBT.features.ai.saveSelectedProvider(resolved);
        if (nameEl) nameEl.value = '';
        if (keyEl) keyEl.value = '';
        var reg = _mBTConnEnsureRegistry();
        delete reg.connStatus[resolved];
        if (mBT.features.settings && typeof mBT.features.settings.open === 'function') {
            mBT.features.settings.open('connections');
        }
    };

    var POLLINATIONS_FALLBACK_MODELS = [
        { id: 'flux',            name: 'Flux.1 Standard' },
        { id: 'flux-realism',    name: 'Flux Realism' },
        { id: 'flux-anime',      name: 'Flux Anime' },
        { id: 'flux-3d',         name: 'Flux 3D Render' },
        { id: 'flux-nanobanana', name: 'Flux NanoBanana' },
        { id: 'flux-pixel',      name: 'Flux Pixel Art' },
        { id: 'any-dark',        name: 'Any Dark' }
    ];

    /* Merge live API results with fallback list — API wins on duplicates,
       fallback fills gaps (e.g. nanobanana missing from API response) */
    function _mergePollinationModels(apiModels) {
        var seen = {};
        var merged = [];
        for (var i = 0; i < apiModels.length; i++) {
            var m = apiModels[i];
            var id = (m.id || m.name || '').toLowerCase();
            if (!id) continue;
            seen[id] = true;
            /* Improve display name: if name equals id (raw API string), capitalise words */
            var name = m.name || m.id;
            if (name === m.id) {
                name = name.replace(/-/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
            }
            merged.push({ id: m.id, name: name });
        }
        for (var j = 0; j < POLLINATIONS_FALLBACK_MODELS.length; j++) {
            var f = POLLINATIONS_FALLBACK_MODELS[j];
            if (!seen[f.id.toLowerCase()]) merged.push(f);
        }
        return merged;
    }

    /* Shared helper — called by fetchImgModels, fetchChatModels, syncAIProvider.
       If saved id is missing from the fresh list, pick first free (or first) and persist
       so a retired model (e.g. Ling-2.6-flash) cannot stay as a ghost selection. */
    function _populateSelect(sel, models, savedKey, groupByFree) {
        if (!sel || !models || !models.length) return;
        var saved = localStorage.getItem(savedKey) || '';
        var list = models;
        var html = '';
        var pick = saved;
        var found = false;
        var i, id, mid, m, lbl, tag;

        if (groupByFree) {
            list = models.slice().sort(function (a, b) {
                var pa = a.price != null ? a.price : (a.free ? 0 : Infinity);
                var pb = b.price != null ? b.price : (b.free ? 0 : Infinity);
                if (pa !== pb) return pa - pb;
                return (a.id || '').localeCompare(b.id || '');
            });
        }

        for (i = 0; i < list.length; i++) {
            mid = list[i].id || list[i];
            if (saved && mid === saved) {
                found = true;
                break;
            }
        }
        if (!found || !saved) {
            pick = '';
            if (groupByFree) {
                for (i = 0; i < list.length; i++) {
                    if (list[i].free) {
                        pick = list[i].id || list[i];
                        break;
                    }
                }
            }
            if (!pick) {
                pick = list[0].id || list[0];
            }
            if (pick) {
                localStorage.setItem(savedKey, pick);
                /* Dual-write chat model through mBTAssistant when key is chat model */
                if (savedKey.indexOf('mbt_ai_chat_model_') === 0) {
                    var prov = savedKey.replace('mbt_ai_chat_model_', '');
                    var maPop = window.mBTAssistant;
                    if (maPop && typeof maPop.setChatModel === 'function') {
                        maPop.setChatModel(prov, pick);
                    } else if (prov === 'openrouter') {
                        localStorage.setItem('mbt_openrouter_model', pick);
                    }
                }
            }
        }

        if (groupByFree) {
            for (i = 0; i < list.length; i++) {
                m = list[i];
                mid = m.id || m;
                tag = m.free ? ' (Free)' : (m.price ? ' ($' + (m.price * 1000000).toFixed(2) + '/M)' : '');
                html += '<option value="' + esc(mid) + '"' + (mid === pick ? ' selected' : '') + '>' + esc(m.name || mid) + tag + '</option>';
            }
        } else {
            for (i = 0; i < list.length; i++) {
                id  = list[i].id  || list[i];
                lbl = list[i].name || list[i].id || list[i];
                html += '<option value="' + esc(id) + '"' + (id === pick ? ' selected' : '') + '>' + esc(lbl) + '</option>';
            }
        }
        sel.innerHTML = html || '<option value="" disabled selected>No models found</option>';
        if (pick && sel.value !== pick) {
            try { sel.value = pick; } catch (eSel) {}
        }
    }

    function _refreshImgHint(ip) {
        var hint = document.getElementById('imgProviderHint');
        var link = document.getElementById('imgApiKeyLink');
        var dbUrl = KEY_DASHBOARDS[ip] || '';
        /* Update the Keys → link above the input */
        if (link) {
            link.href = dbUrl || '#';
            link.style.display = (ip === 'pollinations' || !dbUrl) ? 'none' : 'inline';
        }
        if (!hint) return;
        var chatProvider = document.getElementById('aiProviderSelect') ? document.getElementById('aiProviderSelect').value : '';
        var chatKey = mBT.features.ai.getStoredApiKey(chatProvider);
        var imgKey  = mBT.features.ai.getStoredImageApiKey(ip);
        var html = '';
        if (ip === 'pollinations') {
            html = 'No API key required — using free Pollinations service';
        } else {
            html = 'API key required.';
            if (ip === chatProvider && chatKey && !imgKey) {
                html += ' &nbsp;<span onclick="window.mBT_UI_Settings_inheritChatKey()" class="text-violet-400 cursor-pointer underline">Inherit from chat</span>';
            }
        }
        hint.innerHTML = html;
    }

    /* Expose for post-render call from _attachListeners */
    window.mBT_UI_Settings_refreshImgHint = function (ip) { _refreshImgHint(ip); };

    window.mBT_UI_Settings_inheritChatKey = function () {
        var pSel = document.getElementById('aiProviderSelect');
        var p = pSel ? pSel.value : 'gemini';
        var chatKey = mBT.features.ai.getStoredApiKey(p);
        var imgInput = document.getElementById('imgApiKeyInput');
        if (imgInput && chatKey) {
            imgInput.value = chatKey;
            if (window.mBT_syncAIProvider) window.mBT_syncAIProvider();
        }
    };

    /* Standalone image model fetch — routes through mBTAssistant service */
    window.mBT_UI_Settings_fetchImgModels = function () {
        var ip  = localStorage.getItem('mbt_ai_image_provider') || 'pollinations';
        var iSel = document.getElementById('imgModelSelect');
        var btn  = document.getElementById('fetchImgModelsBtn');
        if (btn) { btn.disabled = true; btn.textContent = '...'; }
        var done = function () { if (btn) { btn.disabled = false; btn.textContent = 'Fetch'; } };

        var ma = window.mBTAssistant || (window.mBT && window.mBT.features && window.mBT.features.ai);
        if (!ma || typeof ma.fetchAvailableImageModels !== 'function') {
            console.warn('mBTAssistant.fetchAvailableImageModels not available');
            if (iSel) iSel.innerHTML = '<option value="" disabled selected>Service unavailable</option>';
            done();
            return;
        }

        var fetchPromise;
        try {
            fetchPromise = ma.fetchAvailableImageModels(ip);
        } catch (e) {
            console.error('Exception calling fetchAvailableImageModels:', e);
            if (iSel) iSel.innerHTML = '<option value="" disabled selected>Error fetching models</option>';
            done();
            return;
        }

        if (!fetchPromise || typeof fetchPromise.then !== 'function') {
            console.error('[mBT] fetchAvailableImageModels did not return a Promise');
            if (iSel) iSel.innerHTML = '<option value="" disabled selected>Service Error</option>';
            done();
            return;
        }

        fetchPromise.then(function (models) {
            if (!Array.isArray(models) || models.length === 0) {
                /* Pollinations: fall back to merged fallback list on empty result */
                if (ip === 'pollinations') {
                    localStorage.setItem('mbt_cached_img_models_' + ip, JSON.stringify(POLLINATIONS_FALLBACK_MODELS));
                    _populateSelect(iSel, POLLINATIONS_FALLBACK_MODELS, 'mbt_ai_image_model', false);
                } else {
                    if (iSel) iSel.innerHTML = '<option value="" disabled selected>No models found</option>';
                }
                done();
                return;
            }

            /* Pollinations: merge API results with fallback list so curated names are preserved */
            var finalModels = (ip === 'pollinations') ? _mergePollinationModels(models) : models;

            var validModels = finalModels.filter(function (m) {
                var id = m.id || m;
                return id && String(id).trim().length > 0;
            });

            if (validModels.length === 0) {
                if (iSel) iSel.innerHTML = '<option value="" disabled selected>No valid models</option>';
                done();
                return;
            }

            localStorage.setItem('mbt_cached_img_models_' + ip, JSON.stringify(validModels));
            _populateSelect(iSel, validModels, 'mbt_ai_image_model', ip === 'openrouter');
            done();
        }).catch(function (err) {
            console.error('Failed to fetch image models:', err);
            if (iSel) iSel.innerHTML = '<option value="" disabled selected>Error fetching models</option>';
            done();
        });
    };

    window.mBT_UI_Settings_handleImgProviderChange = function (ip) {
        if (!ip) return;
        localStorage.setItem('mbt_ai_image_provider', ip);

        if (typeof _refreshImgHint === 'function') {
            _refreshImgHint(ip);
        } else if (typeof window.mBT_UI_Settings_refreshImgHint === 'function') {
            window.mBT_UI_Settings_refreshImgHint(ip);
        }

        var ki = document.getElementById('imgApiKeyInput');
        var ma = window.mBTAssistant || (window.mBT && window.mBT.features && window.mBT.features.ai);
        if (ki && ma && typeof ma.getStoredImageApiKey === 'function') {
            ki.value = ma.getStoredImageApiKey(ip);
        }

        var cached = [];
        try { cached = JSON.parse(localStorage.getItem('mbt_cached_img_models_' + ip) || '[]'); } catch (e) {}

        var isel = document.getElementById('imgModelSelect');
        var isaved = localStorage.getItem('mbt_ai_image_model') || '';
        var selectedModel = isaved;

        if (isel) {
            if (cached.length) {
                var modelExists = cached.some(function (m) {
                    return (m.id || m) === isaved;
                });
                if (!modelExists && cached.length > 0) {
                    var firstId = cached[0].id || cached[0];
                    selectedModel = (firstId && String(firstId).trim()) ? firstId : '';
                }
                isel.innerHTML = cached.map(function (m) {
                    var id = String(m.id || m);
                    var lbl = String(m.name || m.id || m);
                    return '<option value="' + esc(id) + '"' + (selectedModel === id ? ' selected' : '') + '>' + esc(lbl) + '</option>';
                }).join('');
                if (selectedModel) {
                    localStorage.setItem('mbt_ai_image_model', selectedModel);
                }
            } else {
                isel.innerHTML = selectedModel ? '<option value="' + esc(selectedModel) + '" selected>' + esc(selectedModel) + '</option>' : '<option value="" disabled selected>— fetch models —</option>';
            }
        }

        if (ma && typeof ma.setImageModel === 'function' && selectedModel) {
            ma.setImageModel(selectedModel);
        }
    };

    /* Shared chat-model fetch used by key blur, explicit Fetch button, and sync.
       Returns a Promise so callers can chain. */
    function _fetchChatModelsForProvider(p, k, cSel) {
        if (!k || p === 'lmstudio') return Promise.resolve();
        var cachedKey = 'mbt_cached_chat_models_' + p;
        var modelFetch;

        if (p === 'gemini') {
            modelFetch = mBT.features.ai.fetchGeminiModels(k).then(function (models) {
                localStorage.setItem(cachedKey, JSON.stringify(models));
                _populateSelect(cSel, models, 'mbt_ai_chat_model_' + p, false);
                return models;
            });
        } else if (p === 'openrouter') {
            modelFetch = mBT.features.ai.fetchOpenRouterModels(k).then(function (models) {
                localStorage.setItem(cachedKey, JSON.stringify(models));
                _populateSelect(cSel, models, 'mbt_ai_chat_model_' + p, true);
                /* Persist selected id via setChatModel so legacy OR key stays aligned */
                if (cSel && cSel.value) {
                    var maF = window.mBTAssistant;
                    if (maF && typeof maF.setChatModel === 'function') {
                        maF.setChatModel(p, cSel.value);
                    }
                }
                return models;
            });
        } else {
            var MODELS_URLS = {
                'openai':    'https://api.openai.com/v1/models',
                'deepseek':  'https://api.deepseek.com/models',
                'grok':      'https://api.x.ai/v1/models',
                'anthropic': 'https://api.anthropic.com/v1/models'
            };
            var modelsUrl = MODELS_URLS[p];
            if (modelsUrl) {
                var hdrs = { 'Authorization': 'Bearer ' + k };
                if (p === 'anthropic') { hdrs['x-api-key'] = k; hdrs['anthropic-version'] = '2023-06-01'; delete hdrs['Authorization']; }
                modelFetch = fetch(modelsUrl, { headers: hdrs })
                    .then(function (r) { return r.json(); })
                    .then(function (data) {
                        var items = data.models || data.data || [];
                        var models = items.map(function (m) { return { id: m.id, name: m.display_name || m.id }; });
                        _tierSort(models, p);
                        localStorage.setItem(cachedKey, JSON.stringify(models));
                        _populateSelect(cSel, models, 'mbt_ai_chat_model_' + p, false);
                        return models;
                    });
            } else {
                modelFetch = Promise.resolve();
            }
        }
        return modelFetch || Promise.resolve();
    }

    window.mBT_UI_Settings_autoFetchModelsOnKeyBlur = function () {
        var keyEl = document.getElementById('apiKeyInput');
        var pSel = document.getElementById('aiProviderSelect');
        var p = pSel ? pSel.value : mBT.features.ai.getSelectedProvider();
        var k = (keyEl && keyEl.value) ? keyEl.value.trim() : '';

        if (!k || p === 'lmstudio') return;

        var cSel = document.getElementById('chatModelSelect');
        if (cSel) {
            cSel.innerHTML = '<option value="" disabled>Fetching models...</option>';
        }

        _fetchChatModelsForProvider(p, k, cSel).catch(function () {});
    };

    /* Explicit Fetch for chat models — parity with image Fetch button */
    window.mBT_UI_Settings_fetchChatModels = function () {
        var keyEl = document.getElementById('apiKeyInput');
        var pSel = document.getElementById('aiProviderSelect');
        var p = pSel ? pSel.value : mBT.features.ai.getSelectedProvider();
        var k = (keyEl && keyEl.value) ? keyEl.value.trim() : '';
        var cSel = document.getElementById('chatModelSelect');
        var btn = document.getElementById('fetchChatModelsBtn');
        var done = function () {
            if (btn) { btn.disabled = false; btn.textContent = 'Fetch'; }
        };

        if (p === 'lmstudio') {
            if (typeof mBTME !== 'undefined') mBTME.alert('Local Model', 'LM Studio uses the model name field, not a remote list.');
            return;
        }
        if (!k) {
            if (typeof mBTME !== 'undefined') mBTME.alert('No Key', 'Enter an API key before fetching models.');
            return;
        }

        if (btn) { btn.disabled = true; btn.textContent = '...'; }
        if (cSel) {
            cSel.innerHTML = '<option value="" disabled>Fetching models...</option>';
        }

        _fetchChatModelsForProvider(p, k, cSel)
            .then(function (models) {
                if (!models || !models.length) {
                    if (cSel) cSel.innerHTML = '<option value="" disabled selected>No models found</option>';
                }
                done();
            })
            .catch(function (err) {
                console.error('[Settings] Chat model fetch failed:', err);
                if (cSel) cSel.innerHTML = '<option value="" disabled selected>Error fetching models</option>';
                done();
            });
    };

    /* --- Persistent Context toggle (Connections tab) --- */
    window.mBT_UI_Settings_setPersistentContext = function (checked) {
        if (typeof budget === 'undefined' || !budget) return;
        if (window.mBTAIModule && typeof window.mBTAIModule._ensureAiContext === 'function') {
            window.mBTAIModule._ensureAiContext(budget);
        } else if (window.mBTAssistant && typeof window.mBTAssistant.migrateBudgetAiContext === 'function') {
            window.mBTAssistant.migrateBudgetAiContext(budget);
        } else if (!budget.aiContext) {
            budget.aiContext = { chat: [], threads: [], analysis: '', activeThreadId: null };
        }
        budget.aiContext.saveHistory = !!checked;
        if (!checked) {
            /* Turning off persist clears stored conversation data for this project. */
            budget.aiContext.chat = [];
            budget.aiContext.threads = [];
            budget.aiContext.activeThreadId = null;
            if (window.mBTAssistant && typeof window.mBTAssistant.clearChat === 'function') {
                window.mBTAssistant.clearChat(window.mBTAssistant.chatProjectKey(budget));
            }
        }
        if (typeof saveBudget === 'function') saveBudget();

        /* Live-sync open AI tool iframe */
        var aiIframe = document.getElementById('mbtHubAiIframe');
        if (aiIframe && aiIframe.contentWindow && window.mBTAIContext && typeof mBTAIContext.getCurrentProjectContext === 'function') {
            mBTAIContext.getCurrentProjectContext().then(function (ctx) {
                var safeBudgetDoc;
                try { safeBudgetDoc = JSON.parse(JSON.stringify(budget)); } catch (serErr) { safeBudgetDoc = {}; }
                try {
                    aiIframe.contentWindow.postMessage({
                        type: 'budget-sync',
                        payload: { context: ctx, budgetDoc: safeBudgetDoc || {}, saveHistory: !!checked }
                    }, window.location.origin);
                } catch (pmErr) { /* ignore */ }
            }).catch(function () { /* ignore */ });
        }
    };

    /* --- Unified AI Sync: tests connection, fetches + caches chat and image models, saves all --- */
    window.mBT_syncAIProvider = function () {
        var pSel  = document.getElementById('aiProviderSelect');
        var keyEl = document.getElementById('apiKeyInput');
        var sSel  = document.getElementById('aiSystemPromptInput');
        var cSel  = document.getElementById('chatModelSelect');
        var imgPS = document.getElementById('imgProviderSelect');
        var iKeyEl = document.getElementById('imgApiKeyInput');
        var iSel  = document.getElementById('imgModelSelect');
        var btn   = document.getElementById('saveApiKeyBtn');

        var ma = window.mBTAssistant;
        if (!ma) return;

        var p  = pSel  ? pSel.value  : ma.getProvider();
        var k  = keyEl ? keyEl.value.trim() : '';
        var s  = sSel  ? sSel.value  : '';
        var ip = imgPS ? imgPS.value : (localStorage.getItem('mbt_ai_image_provider') || 'pollinations');
        var ik = iKeyEl ? iKeyEl.value.trim() : '';

        ma.setProvider(p);
        ma.setApiKey(p, k);
        ma.setSystemPrompt(s);
        localStorage.setItem('mbt_ai_image_provider', ip);
        ma.setImageApiKey(ip, ik);

        /* Persist visible chat model BEFORE connection test so callChat uses UI selection */
        if (cSel && cSel.value) {
            if (typeof ma.setChatModel === 'function') {
                ma.setChatModel(p, cSel.value);
            } else {
                localStorage.setItem('mbt_ai_chat_model_' + p, cSel.value);
                if (p === 'openrouter') localStorage.setItem('mbt_openrouter_model', cSel.value);
            }
        }

        if (p === 'lmstudio') {
            var epEl = document.getElementById('lmEndpointInput');
            var mdEl = document.getElementById('lmModelInput');
            if (epEl && epEl.value.trim()) ma.setLMStudioEndpoint(epEl.value.trim());
            if (mdEl && mdEl.value.trim()) ma.setLMStudioModel(mdEl.value.trim());
        }

        if (!k && p !== 'lmstudio' && ip !== 'pollinations') {
            if (typeof mBTME !== 'undefined') mBTME.alert('No Key', 'Enter an API key before synchronizing.');
            return;
        }

        if (btn) { btn.textContent = 'Fetching..'; btn.disabled = true; }

        /* Fetch chat models for the chat provider (shared path with Fetch button) */
        var chatFetch = _fetchChatModelsForProvider(p, k, cSel);

        /* Fetch image models for the image provider (uses independent key) */
        var imgKey = ik || mBT.features.ai.getStoredImageApiKey(ip) || k;
        var imgFetch;
        if (ip === 'pollinations') {
            imgFetch = fetch('https://image.pollinations.ai/models')
                .then(function (r) { return r.json(); })
                .then(function (data) {
                    var raw = (Array.isArray(data) ? data : (data.models || [])).map(function (m) {
                        return typeof m === 'string' ? { id: m, name: m } : { id: m.name || m.id, name: m.name || m.id };
                    });
                    var models = _mergePollinationModels(raw);
                    localStorage.setItem('mbt_cached_img_models_' + ip, JSON.stringify(models));
                    _populateSelect(iSel, models, 'mbt_ai_image_model', false);
                }).catch(function () {
                    localStorage.setItem('mbt_cached_img_models_' + ip, JSON.stringify(POLLINATIONS_FALLBACK_MODELS));
                    _populateSelect(iSel, POLLINATIONS_FALLBACK_MODELS, 'mbt_ai_image_model', false);
                });
        } else if (ip === 'openrouter') {
            imgFetch = mBT.features.ai.fetchOpenRouterModels(imgKey).then(function (models) {
                localStorage.setItem('mbt_cached_img_models_' + ip, JSON.stringify(models));
                _populateSelect(iSel, models, 'mbt_ai_image_model', true);
            });
        } else if (ip === 'gemini') {
            imgFetch = mBT.features.ai.fetchGeminiModels(imgKey).then(function (models) {
                /* Filter to image-capable models only */
                var imgModels = models.filter(function (m) { return (m.id || '').indexOf('imagen') !== -1; });
                localStorage.setItem('mbt_cached_img_models_' + ip, JSON.stringify(imgModels));
                _populateSelect(iSel, imgModels, 'mbt_ai_image_model', false);
            });
        } else if (ip === 'openai') {
            imgFetch = fetch('https://api.openai.com/v1/models', { headers: { 'Authorization': 'Bearer ' + imgKey } })
                .then(function (r) { return r.json(); })
                .then(function (data) {
                    var items = (data.data || []).filter(function (m) { return (m.id || '').indexOf('dall-e') !== -1; });
                    var models = items.map(function (m) { return { id: m.id, name: m.id }; });
                    localStorage.setItem('mbt_cached_img_models_' + ip, JSON.stringify(models));
                    _populateSelect(iSel, models, 'mbt_ai_image_model', false);
                });
        } else {
            imgFetch = Promise.resolve();
        }

        Promise.all([chatFetch, imgFetch])
            .then(function () {
                /* Re-save model after fetch may have re-picked a free model */
                if (cSel && cSel.value && typeof ma.setChatModel === 'function') {
                    ma.setChatModel(p, cSel.value);
                }
                /* Test connection with a lightweight chat call (same model resolution as callChat) */
                return mBT.features.ai.callUnifiedAI(p, k, 'Reply with the single word: connected', 'You are a connection test. Reply only with the word: connected');
            })
            .then(function (result) {
                if (btn) { btn.textContent = 'Synchronize Link'; btn.disabled = false; }
                /* callUnifiedAI swallows rejections into "Analysis Failed: ..." strings */
                var text = (result && typeof result === 'string') ? result : '';
                if (text.indexOf('Analysis Failed') === 0) {
                    var failDetail = text.replace(/^Analysis Failed:\s*/, '');
                    if (typeof mBTME !== 'undefined') {
                        mBTME.alert('Connection Failed', 'Could not reach ' + p + '. ' + failDetail);
                    }
                    return;
                }
                /* Save selected models from populated selects (dual-write OpenRouter keys) */
                if (cSel && cSel.value) {
                    if (typeof ma.setChatModel === 'function') {
                        ma.setChatModel(p, cSel.value);
                    } else {
                        localStorage.setItem('mbt_ai_chat_model_' + p, cSel.value);
                        if (p === 'openrouter') localStorage.setItem('mbt_openrouter_model', cSel.value);
                    }
                }
                if (iSel && iSel.value) localStorage.setItem('mbt_ai_image_model', iSel.value);
                if (typeof mBTME !== 'undefined') mBTME.alert('Connected', p.charAt(0).toUpperCase() + p.slice(1) + ' verified. Models loaded.');
            })
            .catch(function (err) {
                if (btn) { btn.textContent = 'Synchronize Link'; btn.disabled = false; }
                var detail = (err && err.message) ? String(err.message) : '';
                if (!detail && typeof err === 'string') detail = err;
                var failMsg = 'Could not reach ' + p + '. Check your key and try again.';
                if (detail) failMsg = failMsg + ' ' + detail;
                if (typeof mBTME !== 'undefined') mBTME.alert('Connection Failed', failMsg);
            });
    };

    window.mBT_UI_Settings_renderDbView = renderDbView;

    /* Delegated handler for every data-mbt-act control rendered by this file.
       Replaces the onclick strings that used to concatenate arguments into
       executable JS. Arguments arrive as data-* text and are passed straight to
       the same functions the onclick called, so behaviour is unchanged and a
       value containing a quote can no longer break out into code.

       Delegation on document is what lets these survive the settings re-renders
       (getTabContent, _mBTRefreshDbRates) and reach controls inside mBTME modals,
       neither of which runs an attach step this file owns. */
    function _mBTSettingsActionTarget(node) {
        while (node && node !== document) {
            if (node.getAttribute && node.getAttribute('data-mbt-act')) return node;
            node = node.parentNode;
        }
        return null;
    }

    function _mBTSettingsRunAction(el) {
        var act = el.getAttribute('data-mbt-act');
        var a1 = el.getAttribute('data-mbt-a1');
        var a2 = el.getAttribute('data-mbt-a2');
        var a3 = el.getAttribute('data-mbt-a3');
        var a4 = el.getAttribute('data-mbt-a4');
        var settings = (window.mBT && mBT.features && mBT.features.settings) || null;

        if (act === 'contact-view') { _mBTContactView(a1); return; }
        if (act === 'contact-edit') { window.mBT_UI_Settings_openContactTool(a1, 'edit'); return; }
        if (act === 'contact-delete') { window.mBT_UI_Settings_deleteContact(a1); return; }
        if (act === 'contact-undo') {
            var contact = _mBTDeletedContacts.filter(function (c) { return c.id === a1; })[0];
            if (!contact) return;
            mBTStorage.getContactById(a1).then(function (current) {
                if (current) throw new Error('A contact with this ID already exists. Nothing was overwritten.');
                return mBTStorage.restoreContact(contact);
            }).then(function () {
                _mBTDeletedContacts = _mBTDeletedContacts.filter(function (c) { return c.id !== a1; });
                return window.mBT_UI_Settings_refreshContacts();
            }).catch(function (err) { mBTME.alert('Contacts', err.message); });
            return;
        }

        if (act === 'rate-add') {
            /* rate arrived as attribute text; the onclick built it as a number literal */
            var rateNum = parseFloat(a2);
            if (!isFinite(rateNum)) rateNum = 0;
            if (settings && settings.addRateToBudget) settings.addRateToBudget(a1, rateNum, a3, a4);
            return;
        }
        if (act === 'rate-edit') {
            if (settings && settings.editRate) settings.editRate(a1);
            return;
        }
        if (act === 'rate-delete') {
            if (settings && settings.deleteRate) settings.deleteRate(a1);
            return;
        }
        if (act === 'trash-remove') {
            var idx = parseInt(a1, 10);
            if (!isFinite(idx)) return;
            var trash = [];
            try { trash = JSON.parse(localStorage.getItem('moo_og_trash') || '[]'); } catch (e) { trash = []; }
            if (!Array.isArray(trash)) trash = [];
            trash.splice(idx, 1);
            localStorage.setItem('moo_og_trash', JSON.stringify(trash));
            if (settings && settings.open) settings.open('database', 'trash');
            return;
        }
        if (act === 'conn-fetch') {
            if (window.mBT_UI_Conn_fetch) window.mBT_UI_Conn_fetch(a1);
            return;
        }
        if (act === 'conn-edit') {
            if (window.mBT_UI_Conn_edit) window.mBT_UI_Conn_edit(a1);
            return;
        }
        if (act === 'conn-save-edit') {
            if (window.mBT_UI_Conn_saveEdit) window.mBT_UI_Conn_saveEdit(a1);
            return;
        }
        if (act === 'conn-toggle-cap') {
            if (window.mBT_UI_Conn_toggleCap) window.mBT_UI_Conn_toggleCap(a1, a2, a3);
            return;
        }
    }

    if (!window._mBTSettingsActionsBound) {
        window._mBTSettingsActionsBound = true;
        document.addEventListener('click', function (evt) {
            var el = _mBTSettingsActionTarget(evt.target);
            if (!el) return;
            _mBTSettingsRunAction(el);
        });
        document.addEventListener('change', function (evt) {
            var target = evt.target;
            var provider;
            if (!target || !target.getAttribute) return;
            provider = target.getAttribute('data-conn-model');
            if (provider !== null) {
                window.mBT_UI_Conn_modelChange(provider, target.value);
                return;
            }
            provider = target.getAttribute('data-conn-provider-sel');
            if (provider !== null) {
                window.mBT_UI_Conn_rowProviderChange(provider, target.value);
                return;
            }
            if (target.id === 'dateFormatSelect') {
                if (window.projectDateFormatKey) localStorage.setItem(window.projectDateFormatKey, target.value);
                if (window.mBTME && mBTME.alert) mBTME.alert('Date format', 'Saved. The date in new budget names will be written ' + (target.value === 'MMDDYYYY' ? 'month, day, year' : 'year, month, day') + '.');
                return;
            }
            if (target.id === 'separatorInput') {
                if (window.projectNameSeparatorKey) localStorage.setItem(window.projectNameSeparatorKey, target.value);
                return;
            }
            if (target.id === 'autoFetchRatesToggle') {
                localStorage.setItem((window.storageKeyPrefix || '') + 'auto_fetch_rates', target.checked);
                return;
            }
            if (target.id === 'decimalPlacesSelect') {
                var b = window.budget;
                if (!b) return;
                if (!b.settings) b.settings = {};
                b.settings.decimalPlaces = parseInt(target.value, 10);
                if (typeof window.saveBudget === 'function') window.saveBudget();
                if (typeof window.mBTLE !== 'undefined' && window.mBTLE.reconcile) window.mBTLE.reconcile();
                if (typeof window.render === 'function') window.render();
            }
        });
        /* The cap toggles render as role="button" spans, so keyboard activation
           has to be wired explicitly the way a real button gets it for free. */
        document.addEventListener('keydown', function (evt) {
            if (evt.key !== 'Enter' && evt.key !== ' ' && evt.key !== 'Spacebar') return;
            var el = _mBTSettingsActionTarget(evt.target);
            if (!el || el.tagName === 'BUTTON') return;
            evt.preventDefault();
            _mBTSettingsRunAction(el);
        });
    }

    /* Phase 193: Keep imgModelSelect in sync after storyboard generates an image.
       Storyboard dispatches 'mbtImageGenerated' with the model that was actually used. */
    window.addEventListener('mbtImageGenerated', function (evt) {
        var model = evt.detail && evt.detail.model;
        if (!model) return;
        var modelSel = document.getElementById('imgModelSelect');
        if (modelSel) {
            modelSel.value = model;
            localStorage.setItem('mbt_ai_image_model', model);
        }
    });

})(window);
