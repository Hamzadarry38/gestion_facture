// CAP NORD PDF: generates factures/devis with the real renderer (jsPDF bundled in the app)
// and checks the content against the CAP NORD template.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT, createContext, loadScript } = require('../helpers/browser-context');

function buildContext(invoices, notes = {}) {
    const ctx = createContext();
    loadScript(ctx, 'frontend/scripts/jspdf.umd.min.js');
    ctx.electron = {
        dbCapNord: {
            getInvoiceById: async (id) => ({ success: true, data: JSON.parse(JSON.stringify(invoices[id])) }),
            getNote: async (id) => ({ success: true, data: notes[id] || null }),
        },
        getAssetPath: async (p) => 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, p)).toString('base64'),
    };
    loadScript(ctx, 'frontend/pages/pdf_helpers_capnord.js');
    return ctx;
}

async function render(ctx, id, options = {}) {
    const blob = await ctx.downloadInvoicePDFCapNord(id, true, { skipModals: true, includeOrder: true, includeZeroProducts: true, ...options });
    assert.ok(blob, 'a PDF blob is returned');
    const text = Buffer.from(await blob.arrayBuffer()).toString('latin1');
    const pages = (text.match(/\/Type \/Page\b/g) || []).length;
    return { text, pages, size: blob.size };
}

const base = {
    document_date: '2026-01-01', client_nom: 'MADAEF BANYAN TREE TAMUDA BAY', client_ice: '001509176000008',
    tva_rate: 20, total_ht: 8940, montant_tva: 1788, total_ttc: 10728,
    products: [
        { designation: 'Travaux de maconnerie', quantite: 1, prix_unitaire_ht: 6500, total_ht: 6500 },
        { designation: 'Peinture interieure', quantite: 40, prix_unitaire_ht: 61, total_ht: 2440 },
    ],
};
const invoices = {
    1: { ...base, id: 1, document_type: 'facture', document_numero: 'FCNC012026', document_numero_Order: 'RMTBPO266062' },
    2: { ...base, id: 2, document_type: 'facture', document_numero: 'FCNC022026', document_numero_Order: null },
    3: { ...base, id: 3, document_type: 'devis', document_numero_devis: 'DCNC012026' },
    4: {
        ...base, id: 4, document_type: 'devis', document_numero_devis: 'DCNC022026',
        products: Array.from({ length: 30 }, (_, i) => ({ designation: `Article ${i + 1}`, quantite: 1, prix_unitaire_ht: 10, total_ht: 10 })),
    },
};

test('facture with N° Order: template texts, number, order, RIB and company info', async () => {
    const ctx = buildContext(invoices);
    const { text, pages } = await render(ctx, 1);
    assert.equal(pages, 1);
    for (const s of [
        'CAP NORD CHANTIERS', 'FACTURE', 'FCNC012026', 'N\xb0 Order', 'RMTBPO266062', '01/01/2026',
        'QTE', 'DESIGNATION', 'PU HT', 'TOTALE HT', 'TOTAL HT', 'TOTAL TTC',
        'ATTIJARI WAFA BANK', '007 720 0005975000001019 19',
        'errbahiabderrahim@gmail.com', 'AV HASSAN II RESIDENCE NORA D1 APP N°4', '+212 661 307 323',
        '51807505', '73382449', '40739', '7224505', '004041460000051', '001509176000008',
        '8 940.00', '1 788.00', '10 728.00',
    ]) {
        assert.ok(text.includes(s), `PDF should contain "${s}"`);
    }
    assert.ok(/Dix mille sept cent vingt-huit/.test(text), 'amount in words');
    assert.ok(/\/Subtype \/Image/.test(text), 'logo image is embedded');
});

test('facture: N° Order is left out when the user unticks it', async () => {
    const ctx = buildContext(invoices);
    const { text } = await render(ctx, 1, { includeOrder: false });
    assert.ok(!text.includes('RMTBPO266062'));
    assert.ok(!text.includes('N\xb0 Order'));
});

test('facture without N° Order has no order line', async () => {
    const ctx = buildContext(invoices);
    const { text } = await render(ctx, 2);
    assert.ok(text.includes('FCNC022026'));
    assert.ok(!text.includes('N\xb0 Order'));
});

test('devis: DEVIS title, DCNC number, no N° Order, devis wording', async () => {
    const ctx = buildContext(invoices);
    const { text } = await render(ctx, 3);
    assert.ok(text.includes('DEVIS'));
    assert.ok(text.includes('DCNC012026'));
    assert.ok(!text.includes('N\xb0 Order'));
    assert.ok(text.includes('Le Pr\xe9sent Devis'));
});

test('long devis is split over 2 pages with page numbers', async () => {
    const ctx = buildContext(invoices);
    const { text, pages } = await render(ctx, 4);
    assert.equal(pages, 2);
    assert.ok(text.includes('Page 1 / 2'));
    assert.ok(text.includes('Page 2 / 2'));
    assert.ok(text.includes('Article 30'));
});

test('notes are printed', async () => {
    const ctx = buildContext(invoices, { 2: 'Delai de paiement 30 jours' });
    const { text } = await render(ctx, 2);
    assert.ok(text.includes('Delai de paiement 30 jours'));
});

test('amount in words: 81 is "quatre-vingt-un"', () => {
    const ctx = buildContext(invoices);
    assert.match(ctx.numberToFrenchWordsCN(81), /^Quatre-vingt-un dirhams/);
    assert.match(ctx.numberToFrenchWordsCN(1481481.47), /quatre cent quatre-vingt-un mille quatre cent quatre-vingt-un dirhams et quarante-sept centimes/);
    assert.equal(ctx.numberToFrenchWordsCN(10728), 'Dix mille sept cent vingt-huit dirhams et zéro centime');
});

test('devis signature: transparent stamp added when asked, never on a facture', async () => {
    const ctx = buildContext(invoices);
    ctx.fetch = async (p) => ({ ok: true, blob: async () => new Blob([fs.readFileSync(path.join(ROOT, p))], { type: 'image/png' }) });
    ctx.FileReader = class {
        readAsDataURL(blob) {
            blob.arrayBuffer().then((b) => { this.result = 'data:image/png;base64,' + Buffer.from(b).toString('base64'); this.onloadend(); });
        }
    };
    const images = (text) => (text.match(/\/Subtype \/Image/g) || []).length;
    const withSig = await render(ctx, 3, { includeSignature: true });
    const withoutSig = await render(ctx, 3, { includeSignature: false });
    const facture = await render(ctx, 1, { includeSignature: true });
    assert.ok(images(withSig.text) > images(withoutSig.text), 'signature image added on the devis');
    assert.ok(/\/SMask/.test(withSig.text), 'signature keeps its transparent background');
    assert.equal(images(facture.text), images(withoutSig.text), 'no signature on a facture');
});
