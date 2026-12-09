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

test('signature: transparent stamp added when asked, on the devis only (never facture or bon de travaux)', async () => {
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
    const factureNoSig = await render(ctx, 1, { includeSignature: false });
    const bt = await render(ctx, 1, { includeSignature: true, mode: 'bon_travaux' });
    const btNoSig = await render(ctx, 1, { includeSignature: false, mode: 'bon_travaux' });
    assert.ok(images(withSig.text) > images(withoutSig.text), 'signature image added on the devis');
    assert.ok(/\/SMask/.test(withSig.text), 'signature keeps its transparent background');
    assert.equal(images(facture.text), images(factureNoSig.text), 'no signature on a facture, even if asked');
    assert.equal(images(bt.text), images(btNoSig.text), 'no signature on a bon de travaux, even if asked');
});

test('rows alternate white / gray, no separator lines', async () => {
    const ctx = buildContext(invoices);
    const { text } = await render(ctx, 1);
    // jsPDF writes the gray (245,245,245) fill as "0.96 g"; the old separator (200,200,200) was "0.78 G"
    assert.ok(/\n0\.96\d* g\n/.test(text), 'second row has a gray background');
    assert.ok(!/\n0\.78\d* G\n/.test(text), 'no light-gray separator line (200,200,200)');
});

test('bon de travaux: CAP NORD design and the same full table as the facture (prices and totals), like MULTI', async () => {
    const ctx = buildContext(invoices);
    const { text } = await render(ctx, 1, { mode: 'bon_travaux' });
    assert.ok(text.includes('BON DE TRAVAUX'));
    assert.ok(text.includes('CAP NORD CHANTIERS'));
    // only the N° Order, never the DOCUMENT N° on a bon de travaux
    assert.ok(text.includes('N\xb0 Order : ') && text.includes('RMTBPO266062'), 'N\xb0 Order shown');
    assert.ok(!text.includes('DOCUMENT N'), 'no DOCUMENT N\xb0 label');
    assert.ok(!text.includes('(FCNC012026)'), 'no document number');
    assert.ok(text.includes('Travaux de maconnerie'));
    for (const s of ['QTE', 'DESIGNATION', 'PU HT', 'TOTALE HT', '6 500.00', '61.00', '2 440.00',
        'TOTAL HT', 'TVA 20%', 'TOTAL TTC', '8 940.00', '1 788.00', '10 728.00']) {
        assert.ok(text.includes(s), `bon de travaux should contain "${s}"`);
    }
    assert.ok(!text.includes('Arr\xeat'), 'no "arrêtée à la somme de" on a bon de travaux');
    assert.ok(!text.includes('(FACTURE)'), 'title is BON DE TRAVAUX, not FACTURE');
    assert.ok(text.includes('004041460000051'), 'company footer is there');
});

test('bon de travaux of a document converted from MULTI: every product line with quantity, price and total', async () => {
    const converted = {
        5: {
            ...base, id: 5, document_type: 'facture', document_numero: 'FCNC052026', client_nom: 'CLIENT CONVERTI',
            tva_rate: 20, total_ht: 3500, montant_tva: 700, total_ttc: 4200,
            products: [
                { designation: 'rtg4ewrfgerg', quantite: 10, prix_unitaire_ht: 150, total_ht: 1500 },
                { designation: 'rfg my name is welcome today peresdddgs fd vrd g', quantite: 20, prix_unitaire_ht: 100, total_ht: 2000 },
            ],
        },
    };
    const ctx = buildContext(converted);
    const { text, pages } = await render(ctx, 5, { mode: 'bon_travaux' });
    assert.equal(pages, 1);
    for (const s of ['rtg4ewrfgerg', '150.00', '1 500.00', '100.00', '2 000.00', '3 500.00', '700.00', '4 200.00', 'TVA 20%']) {
        assert.ok(text.includes(s), `bon de travaux should contain "${s}"`);
    }
    // no N° Order on this document: neither the order line nor the DOCUMENT N° is printed
    assert.ok(!text.includes('DOCUMENT N') && !text.includes('FCNC052026') && !text.includes('N\xb0 Order'));
    assert.ok(text.includes('DATE : '));
});

test('facture and devis still show DOCUMENT N\xb0', async () => {
    const ctx = buildContext(invoices);
    const { text } = await render(ctx, 1, {});
    assert.ok(text.includes('DOCUMENT N\xb0 : ') && text.includes('FCNC012026') && text.includes('RMTBPO266062'));
});

test('company information saved by the user is printed instead of the defaults', async () => {
    const ctx = buildContext(invoices);
    const saved = {};
    ctx.electron.pdfText = { save: async (code, data) => { saved[code] = data; return { success: true, data }; } };
    ctx.loadCompanyPdfText = async (code) => saved[code] || {};
    ctx.clearPdfTextCache = () => {};
    await ctx.saveCapNordCompanyInfo({ email: 'contact@capnord.ma', ice: '999888777666555', rib: '' });
    assert.equal(saved.CAPNORD.header_email, 'contact@capnord.ma');
    assert.equal(saved.CAPNORD.footer_line2, 'ICE : 999888777666555');
    const { text } = await render(ctx, 2);
    assert.ok(text.includes('contact@capnord.ma'));
    assert.ok(text.includes('999888777666555'));
    assert.ok(!text.includes('errbahiabderrahim@gmail.com'));
    assert.ok(text.includes('007 720 0005975000001019 19'), 'empty field keeps the default RIB');
});

// ---------- Signature (Signature/CapNord.png) ----------
function readPng(file) {
    const zlib = require('zlib');
    const buf = fs.readFileSync(file);
    let pos = 8, width, height, colorType; const idat = [];
    while (pos < buf.length) {
        const len = buf.readUInt32BE(pos), type = buf.toString('latin1', pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + len);
        if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); colorType = data[9]; }
        if (type === 'IDAT') idat.push(data);
        if (type === 'IEND') break;
        pos += 12 + len;
    }
    // the stamp file is written without row filters (filter 0), so rows can be read directly
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const alpha = (x, y) => raw[y * (width * 4 + 1) + 1 + x * 4 + 3];
    return { width, height, colorType, alpha, filters: [...Array(height).keys()].map(y => raw[y * (width * 4 + 1)]) };
}

test('signature file: new upright stamp, RGBA with a transparent background', () => {
    const png = readPng(path.join(ROOT, 'Signature', 'CapNord.png'));
    assert.equal(png.colorType, 6, 'RGBA (has an alpha channel)');
    assert.deepEqual([png.width, png.height], [436, 256], 'the new signature (signatur.png), cropped');
    assert.ok(png.filters.every(f => f === 0));
    // corners are paper -> fully transparent
    for (const [x, y] of [[0, 0], [png.width - 1, 0], [0, png.height - 1], [png.width - 1, png.height - 1]]) {
        assert.equal(png.alpha(x, y), 0, `corner ${x},${y} is transparent`);
    }
    // the stamp itself is opaque ink, and most of the picture is transparent
    let opaque = 0, clear = 0;
    for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
        const a = png.alpha(x, y);
        if (a === 255) opaque++; else if (a === 0) clear++;
    }
    const total = png.width * png.height;
    assert.ok(opaque > total * 0.03, 'stamp ink is visible');
    assert.ok(clear > total * 0.5, 'background removed');
});

test('signature: 1.5x size, never covers the totals, the amount in words or the RIB line', async () => {
    const ctx = buildContext(invoices);
    ctx.fetch = async (p) => ({ ok: true, blob: async () => new Blob([fs.readFileSync(path.join(ROOT, p))], { type: 'image/png' }) });
    ctx.FileReader = class {
        readAsDataURL(blob) {
            blob.arrayBuffer().then((b) => { this.result = 'data:image/png;base64,' + Buffer.from(b).toString('base64'); this.onloadend(); });
        }
    };
    const PT = 72 / 25.4, PAGE_H = 297;
    const placements = (text) => [...text.matchAll(/([\d.]+) 0 0 ([\d.]+) ([\d.]+) ([\d.]+) cm\s*\/I\w+ Do/g)].map(m => {
        const [w, h, x, y] = m.slice(1, 5).map(Number);
        return { left: x / PT, right: (x + w) / PT, top: PAGE_H - (y + h) / PT, bottom: PAGE_H - y / PT, w: w / PT, h: h / PT, ratio: w / h };
    });
    const stamp = (text) => placements(text).find(p => p.top > 200); // the emblem is in the header

    // devis: left of the totals block, under the table
    for (const id of [3]) {
        const { text } = await render(ctx, id, { includeSignature: true });
        const sig = stamp(text);
        assert.ok(sig, 'signature is drawn');
        assert.ok(sig.h >= 31 && sig.w >= 50, '1.5x bigger than before (was 21 mm high)');
        assert.ok(Math.abs(sig.ratio - 436 / 256) < 0.02, 'keeps its proportions');
        assert.ok(sig.top >= 211.6, 'under the table');
        assert.ok(sig.right <= 128.6, 'does not cover the totals block');
        assert.ok(sig.bottom <= 245, 'ends before the amount in words');
        // the amount in words starts under the stamp
        const amount = text.match(/([\d.]+) ([\d.]+) Td\s*\((?:La|Le) Pr/);
        assert.ok(amount, 'amount in words is printed');
        const amountBaseline = PAGE_H - Number(amount[2]) / PT;
        // text top = baseline - ~2.5 mm (9.5 pt capitals)
        assert.ok(amountBaseline - 2.5 > sig.bottom, 'amount in words is below the stamp');
        assert.ok(amountBaseline + 5.2 < 256, 'its 2 lines stay above the PAIEMENT / RIB line');
    }
});
