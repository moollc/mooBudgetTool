const { test } = require('node:test');
const assert = require('node:assert/strict');
const api = require('../src/scripts/engine/hospital-fallback.js');

test('every directory row is evidenced: parish, phone format, source and retrieved date', () => {
    assert.equal(api.LIST.length, 24);
    const names = new Set();
    for (const h of api.LIST) {
        assert.ok(!names.has(h.name), 'duplicate ' + h.name);
        names.add(h.name);
        assert.ok(h.parish, h.name + ' parish');
        assert.ok(h.phones.length > 0, h.name + ' phones');
        for (const p of h.phones) assert.match(p.number, /^876-\d{3}-\d{4}$/, h.name);
        assert.equal(new Set(h.phones.map(p => p.number)).size, h.phones.length, h.name + ' repeats a number');
        assert.match(h.sourceUrl, /^https?:\/\//, h.name + ' source');
        assert.ok(!Number.isNaN(Date.parse(h.retrievedAt)), h.name + ' retrievedAt');
    }
});

test('the main line of each cited page comes first, Port Maria and St. Ann\'s Bay included', () => {
    assert.equal(api.phoneFromFallback('Port Maria Hospital').phone, '876-613-8500');
    assert.deepEqual(api.phoneFromFallback('Port Maria Hospital').phones.map(p => p.number), ['876-613-8500', '876-994-2228', '876-994-9979']);
    assert.deepEqual(api.phoneFromFallback("St. Ann's Bay Regional Hospital").phones.map(p => p.number), ['876-633-7945', '876-972-0150', '876-972-2272']);
});

test('an unknown or private hospital has no fallback phone', () => {
    assert.equal(api.phoneFromFallback('Doctors Hospital'), null);
    assert.equal(api.phoneFromFallback(''), null);
});
