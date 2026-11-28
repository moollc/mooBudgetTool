'use strict';
/* Production money records of mBT (Build List v2, item 34). One object, budget.money, inside the budget itself, so it
   travels with every save, export, import and history snapshot. Everything here is plain arithmetic on whole cents:
   no floating sums, no network, no screens. The two file formats that hand money to Invoicer and read it back are
   exportPackage and parseInvoicerPaid. */
(function (root) {
  var REF_RE = /^MBT-[A-Z0-9]{10}$/;
  var REF_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  var METHODS = ['cash', 'transfer', 'other'];
  var APPLIES = ['deposit', 'balance', 'other'];
  var KINDS = ['absorbed', 'reimbursable'];
  var MAX_ABS = 1e12;

  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function isInt(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v; }
  function pad(n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; }

  function isDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var p = s.split('-'); var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return d.getUTCFullYear() === +p[0] && d.getUTCMonth() === +p[1] - 1 && d.getUTCDate() === +p[2];
  }

  /* ---- exact money ---- */
  function toCents(value, opts) {
    opts = opts || {};
    var text;
    if (typeof value === 'number') {
      if (!isFinite(value)) throw new Error('not a valid amount');
      if (Math.abs(value) >= MAX_ABS) throw new Error('amount is too large');
      text = value.toPrecision(15);
      if (/e/i.test(text)) text = Number(text).toFixed(6);
    } else if (typeof value === 'string') {
      text = value.trim();
    } else {
      throw new Error('not a valid amount');
    }
    var m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
    if (!m) throw new Error('not a valid amount');
    var neg = m[1] === '-'; var whole = m[2]; var frac = m[3] || '';
    if (whole.replace(/^0+/, '').length > 12) throw new Error('amount is too large');
    var cents = parseInt(whole, 10) * 100 + parseInt((frac + '00').slice(0, 2), 10);
    if (frac.length > 2 && frac.charAt(2) >= '5') cents += 1;
    if (neg && cents !== 0) {
      if (opts.allowNegative === false) throw new Error('amount cannot be negative');
      cents = -cents;
    }
    return cents;
  }

  function fromCents(cents) {
    if (!isInt(cents)) throw new Error('not a whole number of cents');
    var neg = cents < 0; var a = Math.abs(cents);
    return (neg ? '-' : '') + Math.floor(a / 100) + '.' + pad(a % 100, 2);
  }

  function halfUpDiv(numerator, denominator) { return Math.floor((numerator * 2 + denominator) / (denominator * 2)); }

  function newBudgetRef(random) {
    var rnd = typeof random === 'function' ? random : Math.random; var out = 'MBT-';
    for (var i = 0; i < 10; i++) out += REF_CHARS.charAt(Math.min(REF_CHARS.length - 1, Math.floor(rnd() * REF_CHARS.length)));
    return out;
  }

  /* ---- the money object ---- */
  function ensureMoney(budget, opts) {
    if (!isObj(budget)) return null;
    opts = opts || {};
    var m = isObj(budget.money) ? budget.money : {};
    m.version = 1;
    if (m.mode !== 'invoicer') m.mode = 'standalone';
    if (!(isInt(m.depositPercent) && m.depositPercent >= 0 && m.depositPercent <= 100)) m.depositPercent = 50;
    var fromBudget = typeof budget.currency === 'string' && /^[A-Za-z]{3}$/.test(budget.currency) ? budget.currency.toUpperCase() : '';
    var hasRecords = Array.isArray(m.invoices) && (m.invoices.length || (Array.isArray(m.payments) && m.payments.length));
    if (!(typeof m.currency === 'string' && /^[A-Z]{3}$/.test(m.currency)) || (fromBudget && !hasRecords)) m.currency = fromBudget || m.currency && /^[A-Z]{3}$/.test(m.currency) && m.currency || 'JMD';
    if (typeof m.budgetRef !== 'string' || !REF_RE.test(m.budgetRef)) m.budgetRef = newBudgetRef(opts.random);
    if (!Array.isArray(m.invoices)) m.invoices = [];
    if (!Array.isArray(m.payments)) m.payments = [];
    if (!Array.isArray(m.payouts)) m.payouts = [];
    budget.money = m;
    return m;
  }

  /* A duplicate is a different job: new reference, no invoices, payments or payouts; the settings carry over. */
  function afterDuplicate(copy, opts) {
    if (!isObj(copy) || copy.money === undefined) return null;
    var m = ensureMoney(copy, opts);
    m.budgetRef = newBudgetRef(opts && opts.random);
    m.invoices = []; m.payments = []; m.payouts = [];
    return m;
  }

  /* ---- invoice from a budget ---- */
  function pctText(p) { return String(Number(p)); }

  function buildInvoice(budget) {
    var m = ensureMoney(budget);
    if (!m) throw new Error('no budget lines to invoice');
    var lines = [];
    var sections = isObj(budget.sections) ? budget.sections : {};
    Object.keys(sections).forEach(function (sectionName) {
      var items = sections[sectionName] && Array.isArray(sections[sectionName].items) ? sections[sectionName].items : [];
      items.forEach(function (item) {
        if (!isObj(item)) return;
        var qty = parseFloat(item.quantity); if (!isFinite(qty)) qty = 0;
        var rate = parseFloat(item.rate); if (!isFinite(rate)) rate = 0;
        var mult = parseFloat(item.multiplier); if (!isFinite(mult)) mult = 1;
        var disc = parseFloat(item.discountPercent) || 0;
        var total = typeof item.total === 'number' && isFinite(item.total) ? item.total : qty * rate * mult * (1 - disc / 100);
        lines.push({ section: sectionName, name: String(item.description || item.name || 'Item'), quantity: qty,
          rateCents: toCents(rate), amountCents: toCents(total) });
      });
    });
    if (!lines.length) throw new Error('no budget lines to invoice');
    var sub = lines.reduce(function (s, l) { return s + l.amountCents; }, 0);
    function extra(name, cents) { lines.push({ section: '', name: name, quantity: 1, rateCents: cents, amountCents: cents }); }
    var contPct = parseFloat(budget.contingencyPercentage) || 0; var taxPct = parseFloat(budget.salesTaxPercentage) || 0; var discPct = parseFloat(budget.discountPercentage) || 0;
    var cont = contPct > 0 ? halfUpDiv(sub * Math.round(contPct * 100), 10000) : 0;
    var tax = taxPct > 0 ? halfUpDiv(sub * Math.round(taxPct * 100), 10000) : 0;
    if (contPct > 0) extra('Contingency (' + pctText(contPct) + '%)', cont);
    if (taxPct > 0) extra('Sales tax (' + pctText(taxPct) + '%)', tax);
    var pre = sub + cont + tax; var disc = discPct > 0 ? halfUpDiv(pre * Math.round(discPct * 100), 10000) : 0;
    if (discPct > 0) extra('Discount (' + pctText(discPct) + '%)', -disc);
    var computed = pre - disc; var target;
    try { target = toCents(budget.grandTotal); } catch (e) { target = NaN; }
    if (!isFinite(target)) throw new Error('budget totals are out of date: recalculate before invoicing');
    var diff = target - computed;
    if (diff !== 0) {
      if (Math.abs(diff) > 2 + lines.length) throw new Error('budget totals are out of date: recalculate before invoicing');
      extra('Rounding', diff);
    }
    var total = target;
    var dep = m.depositPercent > 0 ? halfUpDiv(total * m.depositPercent, 100) : 0;
    var schedule = [];
    if (dep > 0) schedule.push({ kind: 'deposit', amountCents: dep });
    if (total - dep > 0 || !schedule.length) schedule.push({ kind: 'balance', amountCents: total - dep });
    var draft = null;
    m.invoices.forEach(function (i) { if (isObj(i) && i.status === 'draft') draft = i; });
    var id = draft && draft.id ? draft.id : 'INV-' + m.budgetRef + '-' + (m.invoices.length + 1);
    return { id: id, budgetRef: m.budgetRef, currency: m.currency, issuedOn: null, status: 'draft', lines: lines, totalCents: total, schedule: schedule };
  }

  /* ---- payments and payouts ---- */
  function nextId(prefix, list) {
    var max = 0;
    list.forEach(function (r) { var n = isObj(r) && typeof r.id === 'string' && r.id.indexOf(prefix) === 0 ? parseInt(r.id.slice(prefix.length), 10) : 0; if (n > max) max = n; });
    return prefix + pad(max + 1, 4);
  }
  function str(v) { return typeof v === 'string' ? v : (v === undefined || v === null ? '' : String(v)); }

  function addPayment(money, p) {
    if (!isObj(money) || !Array.isArray(money.payments)) throw new Error('payment needs a money record');
    p = p || {};
    if (!isInt(p.amountCents) || p.amountCents <= 0) throw new Error('payment amount must be a whole number of cents above zero');
    if (!isDate(p.date)) throw new Error('payment needs a date like 2026-11-28');
    if (METHODS.indexOf(p.method) === -1) throw new Error('payment method must be cash, transfer or other');
    var applies = p.appliesTo === undefined ? 'other' : p.appliesTo;
    if (APPLIES.indexOf(applies) === -1) throw new Error('payment must apply to deposit, balance or other');
    var rec = { id: nextId('PAY-', money.payments), date: p.date, amountCents: p.amountCents, method: p.method, reference: str(p.reference), appliesTo: applies };
    money.payments.push(rec);
    return rec;
  }

  function addPayout(money, p) {
    if (!isObj(money) || !Array.isArray(money.payouts)) throw new Error('payout needs a money record');
    p = p || {};
    if (!isInt(p.amountCents) || p.amountCents <= 0) throw new Error('payout amount must be a whole number of cents above zero');
    if (!isDate(p.date)) throw new Error('payout needs a date like 2026-11-28');
    if (typeof p.payee !== 'string' || !p.payee.trim()) throw new Error('payout needs a payee');
    var method = p.method === undefined ? 'cash' : p.method;
    if (METHODS.indexOf(method) === -1) throw new Error('payout method must be cash, transfer or other');
    var kind = p.costKind === undefined ? 'absorbed' : p.costKind;
    if (KINDS.indexOf(kind) === -1) throw new Error('payout cost kind must be absorbed or reimbursable');
    var rec = { id: nextId('OUT-', money.payouts), date: p.date, amountCents: p.amountCents, payee: p.payee.trim(), poNumber: str(p.poNumber), method: method, reference: str(p.reference), note: str(p.note), costKind: kind };
    money.payouts.push(rec);
    return rec;
  }

  function sum(list) { return list.reduce(function (s, r) { return s + (isObj(r) && isInt(r.amountCents) ? r.amountCents : 0); }, 0); }
  function liveInvoices(money) { return money.invoices.filter(function (i) { return isObj(i) && i.status !== 'void'; }); }

  function summary(money) {
    var invoiced = liveInvoices(money).reduce(function (s, i) { return s + (isInt(i.totalCents) ? i.totalCents : 0); }, 0);
    var received = sum(money.payments); var out = sum(money.payouts); var depositDue = 0;
    var first = liveInvoices(money)[0];
    if (first && Array.isArray(first.schedule)) first.schedule.forEach(function (s) { if (s && s.kind === 'deposit' && isInt(s.amountCents)) depositDue = s.amountCents; });
    return { invoicedCents: invoiced, receivedCents: received, outstandingCents: Math.max(0, invoiced - received), overpaidCents: Math.max(0, received - invoiced),
      depositDueCents: depositDue, depositPaid: depositDue > 0 && received >= depositDue, paidOutCents: out };
  }

  /* ---- the two hand-off files ---- */
  function exportPackage(budget, opts) {
    opts = opts || {};
    var m = ensureMoney(budget);
    var live = liveInvoices(m); var invoice = live.length ? live[live.length - 1] : buildInvoice(budget);
    return {
      format: 'mbt-money-package', version: 1, exportedAt: opts.now || new Date().toISOString(), budgetRef: m.budgetRef,
      projectName: str(budget.projectName), currency: m.currency,
      invoice: { id: invoice.id, budgetRef: invoice.budgetRef, currency: invoice.currency, issuedOn: invoice.issuedOn, status: invoice.status, lines: invoice.lines, totalCents: invoice.totalCents, schedule: invoice.schedule },
      payments: m.payments.map(function (p) { return { id: p.id, date: p.date, amountCents: p.amountCents, method: p.method, reference: p.reference, appliesTo: p.appliesTo }; }),
      payouts: m.payouts.map(function (o) { return { id: o.id, date: o.date, amountCents: o.amountCents, payee: o.payee, poNumber: o.poNumber, method: o.method, reference: o.reference, note: o.note, costKind: o.costKind }; })
    };
  }

  function parseInvoicerPaid(text, budget) {
    function fail(error) { return { ok: false, error: error }; }
    var obj; try { obj = JSON.parse(text); } catch (e) { return fail('the file is not valid JSON'); }
    if (!isObj(obj) || obj.format !== 'invoicer-paid') return fail('this is not an Invoicer paid file');
    if (obj.version !== 1) return fail('unsupported version ' + obj.version + ' (this mBT reads version 1)');
    var m = ensureMoney(budget);
    if (obj.budgetRef !== m.budgetRef) return fail('this paid file belongs to another budget (' + obj.budgetRef + ', this budget is ' + m.budgetRef + ')');
    if (obj.currency !== m.currency) return fail('the currency ' + obj.currency + ' does not match this budget (' + m.currency + ')');
    if (!isDate(obj.asOf)) return fail('asOf must be a date like 2026-11-28');
    var paid = Array.isArray(obj.paid) ? obj.paid : [];
    for (var i = 0; i < paid.length; i++) {
      if (!isObj(paid[i]) || !isInt(paid[i].amountCents) || paid[i].amountCents < 0) return fail('paid amount ' + (i + 1) + ' must be a whole number of cents, zero or more');
    }
    var invoiced = liveInvoices(m).length ? summary(m).invoicedCents : buildInvoice(budget).totalCents;
    var paidSum = paid.reduce(function (s, p) { return s + p.amountCents; }, 0);
    if (!isInt(obj.outstandingCents) || obj.outstandingCents !== Math.max(0, invoiced - paidSum)) return fail('outstanding does not equal the invoiced total minus the paid amounts');
    return { ok: true, value: { format: 'invoicer-paid', version: 1, budgetRef: obj.budgetRef, asOf: obj.asOf, currency: obj.currency,
      paid: paid.map(function (p) { return { receipt: str(p.receipt), date: str(p.date), amountCents: p.amountCents, kind: str(p.kind) }; }), outstandingCents: obj.outstandingCents } };
  }

  var api = { toCents: toCents, fromCents: fromCents, newBudgetRef: newBudgetRef, ensureMoney: ensureMoney, afterDuplicate: afterDuplicate,
    buildInvoice: buildInvoice, addPayment: addPayment, addPayout: addPayout, summary: summary, exportPackage: exportPackage, parseInvoicerPaid: parseInvoicerPaid };
  root.mBTMoney = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof self !== 'undefined' ? self : this));
