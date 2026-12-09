// CAP NORD Situation (mensuelle), Annuelle and Globale PDFs: generated with the real renderer (jsPDF bundled
// in the app) and checked against the CAP NORD facture design (dark blue table header, CAP NORD header and footer),
// never the old MULTI design (gray #607D8B boxes, "Remarques et instructions de paiement").
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT, createContext, loadScript } = require('../helpers/browser-context');

const clients = [
    { id: 1, nom: 'MADAEF BANYAN TREE TAMUDA BAY', ice: '001509176000008' },
    { id: 2, nom: 'SOCIETE TEST DEUX', ice: '0' }
];

const invoices = [
    { id: 1, client_id: 1, document_type: 'facture', document_numero: 'FCNC012026', document_numero_Order: 'PO-777', document_date: '2026-12-03', total_ht: 1000, montant_tva: 200, total_ttc: 1200 },
    { id: 2, client_id: 1, document_type: 'devis', document_numero_devis: 'DCNC012026', document_date: '2026-12-10', total_ht: 500, montant_tva: 100, total_ttc: 600 },
    { id: 3, client_id: 1, document_type: 'facture', document_numero: 'FCNC022026', document_date: '2026-03-15', total_ht: 2000, montant_tva: 400, total_ttc: 2400 },
    { id: 4, client_id: 2, document_type: 'facture', document_numero: 'FCNC032026', document_date: '2026-03-20', total_ht: 300, montant_tva: 60, total_ttc: 360 }
];

function buildContext(data = invoices) {
    const ctx = createContext();
    loadScript(ctx, 'frontend/scripts/jspdf.umd.min.js');
    const saved = [];
    const errors = [];
    // Capture the PDF instead of downloading it
    ctx.jspdf.jsPDF.API.save = function (name) {
        saved.push({ name, pages: this.internal.getNumberOfPages(), text: Buffer.from(this.output('arraybuffer')).toString('latin1'), bytes: Buffer.from(this.output('arraybuffer')) });
    };
    ctx.notify = { success() {}, info() {}, warning: (t, m) => errors.push(m), error: (t, m) => errors.push(m) };
    ctx.electron = {
        dbCapNord: {
            getAllClients: async () => ({ success: true, data: clients }),
            getAllInvoices: async () => ({ success: true, data: data })
        },
        getAssetPath: async (p) => 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, p)).toString('base64')
    };
    ctx.loadCompanyPdfText = async () => ({});
    loadScript(ctx, 'frontend/pages/pdf_helpers_capnord.js');
    loadScript(ctx, 'frontend/pages/situation_mensuelle_capnord.js');
    loadScript(ctx, 'frontend/pages/situation_annuelle_capnord.js');
    ctx.saved = saved;
    ctx.errors = errors;
    return ctx;
}

// jsPDF writes colours with 2 decimals
const BLUE_DARK_FILL = /\n0\.12 0\.31 0\.47 rg\n/; // (31,78,121): CAP NORD table header / totals
const MULTI_GRAY_FILL = /0\.38 0\.49 0\.55 rg/;    // (96,125,139): old MULTI design

function assertCapNordDesign(pdf) {
    assert.match(pdf.text, BLUE_DARK_FILL, 'dark blue CAP NORD table header');
    assert.ok(!MULTI_GRAY_FILL.test(pdf.text), 'no MULTI gray boxes');
    assert.ok(!pdf.text.includes('Remarques et instructions'), 'no MULTI "Remarques" box');
    for (const s of ['CAP NORD CHANTIERS', 'PAIEMENT : ', 'ATTIJARI WAFA BANK', '007 720 0005975000001019 19',
        'errbahiabderrahim@gmail.com', '51807505', '73382449', '40739', '7224505', '004041460000051']) {
        assert.ok(pdf.text.includes(s), `PDF should contain "${s}"`);
    }
    assert.match(pdf.text, /\/Subtype \/Image/, 'CAP NORD emblem');
}

test('Situation (mensuelle): CAP NORD design, documents, N° Order, totals, client ICE without "555"', async () => {
    const ctx = buildContext();
    await ctx.generateSituationMensuelleCapNord(1, 12, 2026, 'date_asc', [], [], true, false);
    assert.deepEqual(ctx.errors, []);
    assert.equal(ctx.saved.length, 1);
    const pdf = ctx.saved[0];
    assert.match(pdf.name, /^Situation_DECEMBRE_2026_MADAEF_BANYAN_TREE_TAMUDA_BAY_CAPNORD\.pdf$/);
    assert.equal(pdf.pages, 1);
    assertCapNordDesign(pdf);
    // the long client name wraps on 2 lines in the header, like on the facture
    for (const s of ['SITUATION', 'P\xc9RIODE : ', 'D\xc9CEMBRE 2026', 'CLIENT: ', 'MADAEF BANYAN TREE TAMUDA', '(BAY)', '001509176000008',
        'TYPE', 'NUMERO', 'DATE', 'PRIX TOTAL HT', 'FACTURE', 'DEVIS', 'FCNC012026', 'DCNC012026', 'Order: PO-777', '03/12/2026',
        'TOTAL HT', 'TOTAL TVA', 'TOTAL TTC', '1 000.00', '500.00', '1 500.00', '300.00', '1 800.00']) {
        assert.ok(pdf.text.includes(s), `PDF should contain "${s}"`);
    }
    assert.ok(!pdf.text.includes('555 001509176000008'), 'the stray "555" before the ICE is gone');
    assert.ok(!pdf.text.includes('FCNC022026'), 'March invoice not in the December situation');
});

test('Situation (mensuelle): N° Order hidden when unticked; a manual line adds no negative TVA', async () => {
    const ctx = buildContext();
    const manual = [{ type: 'Facture', numero: 'MAN-1', dateRaw: '2026-12-20', montant: '100', savedToDb: false }];
    await ctx.generateSituationMensuelleCapNord(1, 12, 2026, 'date_asc', [], manual, false, false);
    const pdf = ctx.saved[0];
    assert.ok(!pdf.text.includes('PO-777'));
    assert.ok(pdf.text.includes('MAN-1'));
    assert.ok(pdf.text.includes('1 600.00'), 'TOTAL HT includes the manual line');
    assert.ok(pdf.text.includes('300.00'), 'TOTAL TVA unchanged by the manual line');
    assert.ok(pdf.text.includes('1 900.00'), 'TOTAL TTC = 1800 + 100');
});

test('Situation (mensuelle): many documents go over several pages, each with the CAP NORD header and table', async () => {
    const many = Array.from({ length: 70 }, (_, i) => ({
        id: 100 + i, client_id: 1, document_type: 'facture', document_numero: `FCNC${String(i + 1).padStart(3, '0')}2026`,
        document_date: `2026-12-${String((i % 28) + 1).padStart(2, '0')}`, total_ht: 100, montant_tva: 20, total_ttc: 120
    }));
    const ctx = buildContext(many);
    await ctx.generateSituationMensuelleCapNord(1, 12, 2026, 'numero_asc', [], [], true, false);
    const pdf = ctx.saved[0];
    assert.ok(pdf.pages >= 3, `pages: ${pdf.pages}`);
    assert.equal((pdf.text.match(/\(CAP NORD CHANTIERS\)/g) || []).length, pdf.pages, 'company header on every page');
    assert.equal((pdf.text.match(/\(PRIX TOTAL HT\)/g) || []).length, pdf.pages, 'table header on every page');
    assert.ok(pdf.text.includes(`Page 1 / ${pdf.pages}`));
    assert.ok(pdf.text.includes('FCNC0702026'), 'last document printed');
    assert.ok(pdf.text.includes('7 000.00') && pdf.text.includes('8 400.00'), 'totals of the 70 documents');
});

test('Annuelle: CAP NORD design, one row per month, counts and totals', async () => {
    const ctx = buildContext();
    await ctx.generateSituationAnnuelleCapNord(1, 2026, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], true, true);
    assert.deepEqual(ctx.errors, []);
    const pdf = ctx.saved[0];
    assert.match(pdf.name, /^Situation_Annuelle_MADAEF_BANYAN_TREE_TAMUDA_BAY_2026_CAPNORD\.pdf$/);
    assertCapNordDesign(pdf);
    for (const s of ['SITUATION', 'MOIS', 'Nbr FACTURES', 'Nbr DEVIS', 'TOTAL H.T', 'TOTAL T.T.C', 'Mars', 'D\xe9cembre',
        '001509176000008', 'TOTAL HT', 'TOTAL TVA', 'TOTAL TTC', '3 500.00', '700.00', '4 200.00']) {
        assert.ok(pdf.text.includes(s), `PDF should contain "${s}"`);
    }
});

test('Annuelle: only factures, a range of months', async () => {
    const ctx = buildContext();
    await ctx.generateSituationAnnuelleCapNord(1, 2026, [1, 2, 3], true, false);
    const pdf = ctx.saved[0];
    assert.ok(pdf.text.includes('DE JANVIER \xc0 MARS 2026'));
    assert.ok(pdf.text.includes('Nbr FACTURES'));
    assert.ok(!pdf.text.includes('Nbr DEVIS'));
    assert.ok(pdf.text.includes('2 000.00') && pdf.text.includes('2 400.00'));
});

test('Globale: CAP NORD design, one row per client, grand totals', async () => {
    const ctx = buildContext();
    await ctx.generateSituationAnnuelleClientsCapNord(['1', '2'], 2026, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], true, true);
    assert.deepEqual(ctx.errors, []);
    const pdf = ctx.saved[0];
    assert.equal(pdf.name, 'Situation_Globale_2026_CAPNORD.pdf');
    assertCapNordDesign(pdf);
    for (const s of ['SITUATION GLOBALE', 'ANN\xc9E 2026', '2 CLIENTS', 'CLIENT', 'NB DOCS', 'TOTAL H.T', 'TOTAL T.T.C',
        'MADAEF BANYAN TREE TAMUDA BAY', 'SOCIETE TEST DEUX', '3 500.00', '300.00', 'TOTAL HT', 'TOTAL TVA', 'TOTAL TTC', '3 800.00', '760.00', '4 560.00']) {
        assert.ok(pdf.text.includes(s), `PDF should contain "${s}"`);
    }
});

// Keep a copy of each PDF for a visual check when asked (CAPNORD_PDF_OUT=<folder> npm test)
test('save the PDFs for a visual check (only with CAPNORD_PDF_OUT)', { skip: !process.env.CAPNORD_PDF_OUT }, async () => {
    const ctx = buildContext();
    await ctx.generateSituationMensuelleCapNord(1, 12, 2026, 'date_asc', [], [], true, false);
    await ctx.generateSituationAnnuelleCapNord(1, 2026, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], true, true);
    await ctx.generateSituationAnnuelleClientsCapNord(['1', '2'], 2026, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], true, true);
    fs.mkdirSync(process.env.CAPNORD_PDF_OUT, { recursive: true });
    for (const pdf of ctx.saved) fs.writeFileSync(path.join(process.env.CAPNORD_PDF_OUT, pdf.name), pdf.bytes);
});
