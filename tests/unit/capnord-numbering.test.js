// CAP NORD document numbering: FCNC (facture) / DCNC (devis) + 2-digit number + year
const test = require('node:test');
const assert = require('node:assert/strict');
const { createContext, loadScript } = require('../helpers/browser-context');

const ctx = createContext();
loadScript(ctx, 'frontend/pages/create_invoice_capnord_helpers.js');

test('prefixes: facture = FCNC, devis = DCNC', () => {
    assert.equal(ctx.capnordPrefixForType('facture'), 'FCNC');
    assert.equal(ctx.capnordPrefixForType('devis'), 'DCNC');
});

test('formatCapNordNumber pads to 2 digits and appends the year', () => {
    assert.equal(ctx.formatCapNordNumber('facture', 1, 2026), 'FCNC012026');
    assert.equal(ctx.formatCapNordNumber('facture', 9, 2026), 'FCNC092026');
    assert.equal(ctx.formatCapNordNumber('facture', 10, 2026), 'FCNC102026');
    assert.equal(ctx.formatCapNordNumber('devis', 2, 2026), 'DCNC022026');
    assert.equal(ctx.formatCapNordNumber('devis', 123, 2027), 'DCNC1232027');
});

test('normalize: digits only become a full number', () => {
    assert.equal(ctx.normalizeCapNordNumberInput('1', 'facture', 2026), 'FCNC012026');
    assert.equal(ctx.normalizeCapNordNumberInput(' 7 ', 'devis', 2026), 'DCNC072026');
    assert.equal(ctx.normalizeCapNordNumberInput('15', 'facture', 2025), 'FCNC152025');
});

test('normalize: an already formatted number keeps its year and gets the right prefix', () => {
    assert.equal(ctx.normalizeCapNordNumberInput('FCNC012026', 'facture', 2030), 'FCNC012026');
    assert.equal(ctx.normalizeCapNordNumberInput('fcnc12026', 'facture', 2030), 'FCNC012026');
    // conversion facture -> devis keeps the number, changes the prefix
    assert.equal(ctx.normalizeCapNordNumberInput('FCNC052026', 'devis', 2026), 'DCNC052026');
    assert.equal(ctx.normalizeCapNordNumberInput('DCNC052026', 'facture', 2026), 'FCNC052026');
});

test('normalize: empty or non-numeric input gives an empty string', () => {
    assert.equal(ctx.normalizeCapNordNumberInput('', 'facture', 2026), '');
    assert.equal(ctx.normalizeCapNordNumberInput('abc', 'facture', 2026), '');
});

test('extractCapNordSequential reads the sequential part only', () => {
    assert.equal(ctx.extractCapNordSequential('FCNC012026'), 1);
    assert.equal(ctx.extractCapNordSequential('DCNC152026'), 15);
    assert.equal(ctx.extractCapNordSequential('FCNC1002026'), 100);
    assert.equal(ctx.extractCapNordSequential(''), 0);
    assert.equal(ctx.extractCapNordSequential(null), 0);
});

// ---------- New year: the year in the number follows the document date ----------
function formContext(dateValue, numeroValue) {
    const listeners = {};
    const els = {
        documentDateCapNord: { value: dateValue, addEventListener: (ev, fn) => { listeners[ev] = fn; } },
        documentNumeroCapNord: { value: numeroValue, style: {} },
        documentTypeCapNord: { value: 'facture' },
    };
    const c = createContext();
    c.document.getElementById = (id) => els[id] || null;
    loadScript(c, 'frontend/pages/create_invoice_capnord_helpers.js');
    c.loadAllClientsCapNord = () => {};
    return { c, els, listeners };
}

test('2027: digits typed with a 2027 date give FCNC..2027', () => {
    const { c, els } = formContext('2027-01-05', '1');
    c.formatInvoiceNumberCapNord(els.documentNumeroCapNord);
    assert.equal(els.documentNumeroCapNord.value, 'FCNC012027');
});

test('2024: digits typed with a 2024 date give FCNC..2024 (same as Multi)', () => {
    const { c, els } = formContext('2024-06-10', '3');
    c.formatInvoiceNumberCapNord(els.documentNumeroCapNord);
    assert.equal(els.documentNumeroCapNord.value, 'FCNC032024');
});
