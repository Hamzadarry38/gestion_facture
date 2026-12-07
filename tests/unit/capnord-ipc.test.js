// CAP NORD IPC handlers: missing numbers / next number, and the channels it registers.
// Electron, the local SQLite module and the API client are replaced by fakes,
// so this test needs no server and no npm install.
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const path = require('path');

const handlers = new Map();
let fakeInvoices = [];
let apiCalls = [];

const fakes = {
    electron: { ipcMain: { handle: (channel, fn) => {
        if (handlers.has(channel)) throw new Error('Duplicate IPC channel: ' + channel);
        handlers.set(channel, fn);
    } } },
    './db_capnord': {
        initDatabase: async () => {}, invoiceOps: {}, capnordOrderPrefixOps: {}, noteOps: {},
        auditLogOps: {}, deleteAllData: () => {},
        getMissingCapNordInvoiceNumbers: () => {}, getMissingCapNordDevisNumbers: () => {},
    },
    './api-client': {
        getInvoices: async (code) => { apiCalls.push(code); return { success: true, data: fakeInvoices }; },
    },
};

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
    if (Object.prototype.hasOwnProperty.call(fakes, request)) return fakes[request];
    return originalLoad.apply(this, arguments);
};
const ipc = require(path.join(__dirname, '..', '..', 'database', 'ipc-handlers-capnord.js'));
Module._load = originalLoad;

const facture = (n, extra = {}) => ({ document_type: 'facture', document_numero: n, ...extra });
const devis = (n) => ({ document_type: 'devis', document_numero_devis: n });

test('missing facture numbers for a year (FCNC format)', async () => {
    fakeInvoices = [
        facture('FCNC012026'), facture('FCNC022026'), facture('FCNC052026'),
        facture('FCNC032025'),          // other year: ignored
        devis('DCNC042026'),            // devis: ignored for factures
        facture('MTT0012026'),          // not CAP NORD format: ignored
    ];
    apiCalls = [];
    const r = await ipc.computeCapNordNumbers('facture', 2026);
    assert.equal(r.success, true);
    assert.deepEqual(r.data, [3, 4]);
    assert.equal(r.stats.min, 1);
    assert.equal(r.stats.max, 5);
    assert.equal(r.stats.used, 3);
    assert.equal(r.stats.missing, 2);
    assert.deepEqual(apiCalls, ['CAPNORD'], 'only CAP NORD data is read from the server');
});

test('missing devis numbers use document_numero_devis (DCNC format)', async () => {
    fakeInvoices = [devis('DCNC012026'), devis('DCNC042026'), facture('FCNC022026')];
    const r = await ipc.computeCapNordNumbers('devis', 2026);
    assert.deepEqual(r.data, [2, 3]);
    assert.equal(r.stats.max, 4);
});

test('no documents yet: empty result and max 0', async () => {
    fakeInvoices = [];
    const r = await ipc.computeCapNordNumbers('facture', 2026);
    assert.equal(r.success, true);
    assert.deepEqual(r.data, []);
    assert.equal(r.stats.max, 0);
});

test('server error is passed back as success:false', async () => {
    const saved = fakes['./api-client'].getInvoices;
    fakes['./api-client'].getInvoices = async () => ({ success: false, error: 'offline' });
    const r = await ipc.computeCapNordNumbers('facture', 2026);
    fakes['./api-client'].getInvoices = saved;
    assert.equal(r.success, false);
    assert.equal(r.error, 'offline');
});

test('handlers register only CAP NORD channels, no duplicates of Multi/global ones', async () => {
    await ipc.registerCapNordHandlers();
    const channels = [...handlers.keys()];
    assert.ok(channels.length > 20);
    for (const ch of channels) {
        assert.match(ch, /^dbCapNord:/, 'unexpected channel ' + ch);
    }
    assert.ok(!handlers.has('api:invoices:getPending'));
    assert.ok(!handlers.has('api:invoices:validate'));
});

test('next number handler returns max + 1', async () => {
    fakeInvoices = [facture('FCNC012026'), facture('FCNC072026')];
    const next = await handlers.get('dbCapNord:getNextInvoiceNumber')({}, 'CAPNORD', 'facture', 2026);
    assert.deepEqual(next, { success: true, data: { nextNumber: 8 } });
    fakeInvoices = [];
    const first = await handlers.get('dbCapNord:getNextInvoiceNumber')({}, 'CAPNORD', 'devis', 2026);
    assert.deepEqual(first, { success: true, data: { nextNumber: 1 } });
});

test('createInvoice always saves with company_code CAPNORD', async () => {
    let sent = null;
    fakes['./api-client'].createInvoice = async (data) => { sent = data; return { success: true }; };
    await handlers.get('dbCapNord:createInvoice')({}, { company_code: 'MULTI', document: {} });
    assert.equal(sent.company_code, 'CAPNORD');
});

test('new year: numbering restarts at 01 in 2027, 2026 numbers are not counted', async () => {
    fakeInvoices = [facture('FCNC012026'), facture('FCNC152026'), devis('DCNC092026')];
    const f = await handlers.get('dbCapNord:getNextInvoiceNumber')({}, 'CAPNORD', 'facture', 2027);
    assert.deepEqual(f, { success: true, data: { nextNumber: 1 } });
    fakeInvoices.push(facture('FCNC012027'));
    const f2 = await handlers.get('dbCapNord:getNextInvoiceNumber')({}, 'CAPNORD', 'facture', 2027);
    assert.deepEqual(f2, { success: true, data: { nextNumber: 2 } });
    const f2026 = await handlers.get('dbCapNord:getNextInvoiceNumber')({}, 'CAPNORD', 'facture', 2026);
    assert.deepEqual(f2026, { success: true, data: { nextNumber: 16 } });
    fakeInvoices = [];
});

test('past year: next number for 2024 counts only 2024 numbers', async () => {
    fakeInvoices = [facture('FCNC042024'), facture('FCNC092026')];
    const r = await handlers.get('dbCapNord:getNextInvoiceNumber')({}, 'CAPNORD', 'facture', 2024);
    assert.deepEqual(r, { success: true, data: { nextNumber: 5 } });
    fakeInvoices = [];
});
