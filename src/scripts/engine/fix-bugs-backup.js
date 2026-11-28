'use strict';
/* Backup before Fix Bugs. Fix Bugs clears the app's stored copy of its own files (service worker and cache) so the user
   gets the latest version. It never deletes budgets. Before it runs, mBT downloads a backup file with the budgets and contacts
   (not My Blueprints or the Recycle Bin), checks that every listed budget is inside it, and asks the user to confirm the file saved. These are the pure
   parts of that flow; the page wires them to the download and the dialogs. */
(function (root) {
  var BUDGET_PREFIX = 'prodBudget_v5_';
  /* Internal keys that share the budget prefix but are not budgets (the app's own project list skips them the same way). */
  var RESERVED = ['globalItems', 'trash', 'templates'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  function backupFileName(now) {
    var d = new Date(now);
    return 'mBT-backup-before-fix-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.moo';
  }

  function keysFromNames(names) {
    var out = [];
    (names || []).forEach(function (n) { if (typeof n === 'string' && n) out.push(BUDGET_PREFIX + n); });
    return out;
  }

  function budgetKeys(keys) {
    var out = [];
    (keys || []).forEach(function (k) {
      if (typeof k !== 'string' || k.indexOf(BUDGET_PREFIX) !== 0) return;
      var name = k.slice(BUDGET_PREFIX.length);
      if (!name || name.charAt(0) === '$' || RESERVED.indexOf(name) !== -1) return;
      out.push(k);
    });
    return out;
  }

  function byteLength(text) {
    if (typeof Buffer !== 'undefined' && Buffer.byteLength) return Buffer.byteLength(text);
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).length;
    return String(text).length;
  }

  /* The same test native restore applies (index.html near line 2770): a budget the restore would refuse is not a usable backup. */
  function restorableBudget(v, key) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
    if (!v.sections || typeof v.sections !== 'object' || Array.isArray(v.sections)) return false;
    if (typeof key === 'string' && key.indexOf(BUDGET_PREFIX) === 0 && v.projectName !== key.slice(BUDGET_PREFIX.length)) return false;
    return Object.keys(v.sections).every(function (part) {
      var sec = v.sections[part];
      return !!sec && Array.isArray(sec.items) && sec.items.every(function (item) { return !!item && typeof item === 'object' && !Array.isArray(item); });
    });
  }

  function verifyBackup(json, expectedKeys, isBudget) {
    var check = typeof isBudget === 'function' ? isBudget : restorableBudget;
    var expected = expectedKeys || [];
    var bytes = typeof json === 'string' ? byteLength(json) : 0;
    var snap = null;
    try { snap = JSON.parse(json); } catch (e) { snap = null; }
    if (!snap || typeof snap !== 'object') {
      return { ok: false, budgets: 0, bytes: bytes, missing: expected.slice(), reason: 'the backup is not valid JSON' };
    }
    var held = (snap.localforage && typeof snap.localforage === 'object') ? snap.localforage : {};
    var missing = expected.filter(function (k) { return !check(held[k], k); });
    var budgets = expected.length - missing.length;
    if (missing.length) {
      return { ok: false, budgets: budgets, bytes: bytes, missing: missing, reason: 'missing or unreadable budgets: ' + missing.join(', ') };
    }
    return { ok: true, budgets: budgets, bytes: bytes, missing: [], reason: '' };
  }

  function confirmText(opts) {
    opts = opts || {};
    var n = Number(opts.budgetCount) || 0;
    var text = 'Fix Bugs clears the app\'s stored copy of its own files so you get the latest version, and repairs damaged fields in the open budget. ' +
      'Your budgets, contacts and account are never deleted.\n\n' +
      'First, mBT downloads a backup file with your budgets and contacts' + (n ? ' (' + plural(n, 'budget', 'budgets') + ')' : '') +
      '. It does not include My Blueprints or the Recycle Bin. mBT then asks you to confirm that the file saved. If the backup fails, nothing is changed.\n\n';
    if (n > 0 && !opts.signedIn) {
      text += 'Warning: mBT cannot confirm that ' + plural(n, 'budget is', 'budgets are') + ' saved to an account. ' +
        'The backup file may be your only other copy, so keep it somewhere safe.\n\n';
    } else if (n > 0 && opts.signedIn) {
      text += 'You are signed in, but mBT cannot tell which budgets on this device have synced to your account. Treat the backup file as a copy you may need.\n\n';
    }
    return text + 'Continue?';
  }

  function savedQuestionText(info) {
    info = info || {};
    var kb = Math.max(1, Math.round((Number(info.bytes) || 0) / 1024));
    return 'mBT asked your browser to save ' + (info.fileName || 'the backup') + '\n' +
      plural(Number(info.budgets) || 0, 'budget', 'budgets') + ', ' + kb + ' KB.\n\n' +
      'Check your Downloads folder. Choose Confirm only if you can see the file. If not, choose Cancel and nothing will be changed.';
  }

  function failedText(reason) {
    return 'The backup failed, so nothing was changed. ' + (reason ? String(reason) : 'Try again, or use File > Export to save a copy first.');
  }

  var api = {
    BUDGET_PREFIX: BUDGET_PREFIX,
    backupFileName: backupFileName,
    budgetKeys: budgetKeys,
    keysFromNames: keysFromNames,
    restorableBudget: restorableBudget,
    verifyBackup: verifyBackup,
    confirmText: confirmText,
    savedQuestionText: savedQuestionText,
    failedText: failedText
  };
  root.mBTFixBugsBackup = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : this);
