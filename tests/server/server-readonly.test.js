// Server test (READ-ONLY): checks that the backend answers for every company, CAP NORD included.
// It only sends GET requests: nothing is created, changed or deleted on the server.
//
// Run:   npm run test:server
// Other server:  set TEST_API_URL=http://localhost:8001   (PowerShell: $env:TEST_API_URL="http://localhost:8001")
const test = require('node:test');
const assert = require('node:assert/strict');
const https = require('https');
const http = require('http');

const BASE = (process.env.TEST_API_URL || 'https://redouan.ddns.net/facture').replace(/\/+$/, '');
const YEAR = new Date().getFullYear();

function get(pathname) {
    const url = new URL(BASE + pathname);
    const lib = url.protocol === 'https:' ? https : http;
    return new Promise((resolve, reject) => {
        const req = lib.get(url, { rejectUnauthorized: false, timeout: 15000 }, (res) => {
            let body = '';
            res.setEncoding('utf8');
            res.on('data', (c) => { body += c; });
            res.on('end', () => {
                let json = null;
                try { json = JSON.parse(body); } catch (e) { /* not JSON */ }
                resolve({ status: res.statusCode, json });
            });
        });
        req.on('timeout', () => req.destroy(new Error('timeout after 15s: ' + url.href)));
        req.on('error', reject);
    });
}

test(`server reachable at ${BASE}`, async () => {
    const r = await get('/invoices/MULTI');
    assert.equal(r.status, 200, 'GET /invoices/MULTI should answer 200');
    assert.equal(r.json && r.json.success, true);
});

for (const code of ['MRY', 'CHAIMAE', 'MULTI', 'CAPNORD']) {
    test(`${code}: invoices list answers and only contains ${code}`, async () => {
        const r = await get(`/invoices/${code}`);
        assert.equal(r.status, 200);
        assert.equal(r.json.success, true);
        assert.ok(Array.isArray(r.json.data));
        for (const inv of r.json.data) {
            if (inv.company_code !== undefined) assert.equal(String(inv.company_code).toUpperCase(), code);
        }
        console.log(`   ${code}: ${r.json.data.length} document(s)`);
    });

    test(`${code}: clients list answers`, async () => {
        const r = await get(`/clients/${code}`);
        assert.equal(r.status, 200);
        assert.equal(r.json.success, true);
        assert.ok(Array.isArray(r.json.data));
    });
}

test('CAPNORD: available years and next number endpoints answer', async () => {
    const years = await get('/invoices/available-years/CAPNORD');
    assert.equal(years.status, 200);
    assert.equal(years.json.success, true);
    const next = await get(`/invoices/next-number/CAPNORD/${YEAR}/facture`);
    assert.equal(next.status, 200);
    assert.equal(next.json.success, true);
});

test('CAPNORD: every saved number follows FCNC / DCNC + number + year', async () => {
    const r = await get('/invoices/CAPNORD');
    const bad = [];
    for (const inv of r.json.data) {
        if (inv.document_type === 'facture' && inv.document_numero && !/^FCNC\d{2,}\d{4}$/.test(inv.document_numero)) bad.push(inv.document_numero);
        if (inv.document_type === 'devis' && inv.document_numero_devis && !/^DCNC\d{2,}\d{4}$/.test(inv.document_numero_devis)) bad.push(inv.document_numero_devis);
    }
    assert.deepEqual(bad, [], 'numbers not in CAP NORD format');
});
