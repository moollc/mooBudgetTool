'use strict';
/* Facts shown beside each saved blueprint in the new-budget picker, and the currency and contact count stored with it.
   A value that is not there is left out, never made up. Loaded by index.html before the picker is built. */
(function (root) {
  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  /* The local calendar day of a stored ISO time, as YYYY-MM-DD, or '' when it is not a date. */
  function localDay(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  /* What a blueprint saved from a budget records about that budget (only the values it has). */
  function blueprintMeta(projectData) {
    var meta = {};
    if (projectData && projectData.currency) meta.currency = String(projectData.currency);
    if (projectData && Array.isArray(projectData.contacts)) meta.contactCount = projectData.contacts.length;
    return meta;
  }

  /* The text shown beside a blueprint name: modified day, currency, contact count. Missing values are left out. */
  function pickerFacts(tmpl) {
    var out = [];
    var day = tmpl && tmpl.saved_at ? localDay(tmpl.saved_at) : '';
    if (day) out.push('Modified ' + day);
    if (tmpl && tmpl.currency) out.push(String(tmpl.currency));
    if (tmpl && typeof tmpl.contactCount === 'number' && isFinite(tmpl.contactCount)) {
      out.push(tmpl.contactCount + (tmpl.contactCount === 1 ? ' contact' : ' contacts'));
    }
    return out;
  }

  root.mBTBlueprintFacts = { blueprintMeta: blueprintMeta, pickerFacts: pickerFacts };
}(typeof window !== 'undefined' ? window : this));
