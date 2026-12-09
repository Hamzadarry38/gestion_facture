// PDF Helper Functions for CAP NORD CHANTIERS

// Format number for PDF display
function formatNumberForPDFCN(number) {
    if (number === null || number === undefined) return '0.00';
    const num = parseFloat(number);
    if (isNaN(num)) return '0.00';
    return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

// Convert number to French words
function numberToFrenchWordsCN(number) {
    if (number === null || number === undefined) return 'zéro dirham';
    number = parseFloat(number);
    if (isNaN(number)) return 'zéro dirham';

    const units = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf'];
    const teens = ['dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
    const tens = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];

    function convertLessThanThousand(n) {
        if (n === 0) return '';

        let result = '';

        // Hundreds
        const hundreds = Math.floor(n / 100);
        if (hundreds > 0) {
            if (hundreds === 1) {
                result += 'cent';
            } else {
                result += units[hundreds] + ' cent';
            }
            if (n % 100 !== 0) result += ' ';
            else if (hundreds > 1) result += 's';
        }

        n %= 100;

        // Tens and units
        if (n >= 10 && n < 20) {
            result += teens[n - 10];
        } else if (n >= 20) {
            const tensDigit = Math.floor(n / 10);
            const unitsDigit = n % 10;

            if (tensDigit === 7 || tensDigit === 9) {
                result += tens[tensDigit];
                if (tensDigit === 7) {
                    result += '-' + (unitsDigit === 0 ? 'dix' : teens[unitsDigit]);
                } else {
                    result += (unitsDigit === 0 ? '-dix' : '-' + teens[unitsDigit]);
                }
            } else {
                result += tens[tensDigit];
                if (unitsDigit === 1 && tensDigit !== 8) {
                    result += ' et un';
                } else if (unitsDigit === 1 && tensDigit === 8) {
                    result += '-un'; // quatre-vingt-un
                } else if (unitsDigit > 1) {
                    result += '-' + units[unitsDigit];
                } else if (tensDigit === 8 && unitsDigit === 0) {
                    result += 's';
                }
            }
        } else if (n > 0) {
            result += units[n];
        }

        return result;
    }

    const integerPart = Math.floor(number);
    const decimalPart = Math.round((number - integerPart) * 100);

    let result = '';

    if (integerPart === 0) {
        result = 'zéro dirham';
    } else {
        // Billions (milliards)
        const billions = Math.floor(integerPart / 1000000000);
        if (billions > 0) {
            if (billions === 1) {
                result += 'un milliard';
            } else {
                result += convertLessThanThousand(billions) + ' milliards';
            }
        }

        // Millions
        const millions = Math.floor((integerPart % 1000000000) / 1000000);
        if (millions > 0) {
            if (result) result += ' ';
            if (millions === 1) {
                result += 'un million';
            } else {
                result += convertLessThanThousand(millions) + ' millions';
            }
        }

        // Thousands
        const thousands = Math.floor((integerPart % 1000000) / 1000);
        if (thousands > 0) {
            if (result) result += ' ';
            if (thousands === 1) {
                result += 'mille';
            } else {
                result += convertLessThanThousand(thousands) + ' mille';
            }
        }

        // Remaining
        const remainder = integerPart % 1000;
        if (remainder > 0) {
            if (result) result += ' ';
            result += convertLessThanThousand(remainder);
        }

        result += integerPart > 1 ? ' dirhams' : ' dirham';
    }

    if (decimalPart > 0) {
        result += ' et ' + convertLessThanThousand(decimalPart) + ' centime';
        if (decimalPart > 1) result += 's';
    } else {
        result += ' et zéro centime';
    }

    return result.charAt(0).toUpperCase() + result.slice(1);
}

// Load jsPDF library
async function loadJsPDFCN() {
    return new Promise((resolve, reject) => {
        if (typeof window.jspdf !== 'undefined') {
            resolve();
            return;
        }

        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
        script.onload = () => {
            console.log('✅ jsPDF loaded successfully');
            resolve();
        };
        script.onerror = () => {
            console.error('❌ Failed to load jsPDF');
            reject(new Error('Failed to load jsPDF library'));
        };
        document.head.appendChild(script);
    });
}

// Load CapNord signature image for PDF (helper version) - direct load without compression
async function loadCapNordSignatureHelper() {
    try {
        const response = await fetch('Signature/CapNord.png');
        if (!response.ok) throw new Error('Failed to fetch');
        const blob = await response.blob();
        return await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
        });
    } catch (e) {
        console.warn('Could not load CapNord signature image:', e);
        return null;
    }
}

// ==================== CAP NORD company information (editable) ====================
// Default values; the user can change them from the CAP NORD dashboard ("Informations de la société").
// Saved on the server in company_pdf_text (company_code CAPNORD), so every computer uses the same values.
window.CAPNORD_DEFAULT_INFO = {
    name: 'CAP NORD CHANTIERS',
    email: 'errbahiabderrahim@gmail.com',
    address: 'AV HASSAN II RESIDENCE NORA D1 APP N°4',
    tel: '+212 661 307 323',
    tp: '51807505',
    nif: '73382449',
    rc: '40739',
    cnss: '7224505',
    ice: '004041460000051',
    bank: 'ATTIJARI WAFA BANK',
    rib: '007 720 0005975000001019 19'
};

// Read the saved company information (falls back to the defaults for any empty field)
window.loadCapNordCompanyInfo = async function () {
    const info = { ...window.CAPNORD_DEFAULT_INFO };
    try {
        const text = window.loadCompanyPdfText ? await window.loadCompanyPdfText('CAPNORD') : null;
        const raw = text && typeof text.footer_line4 === 'string' ? text.footer_line4.trim() : '';
        if (raw.startsWith('{')) {
            const saved = JSON.parse(raw).capnordInfo || {};
            Object.keys(info).forEach((k) => {
                if (typeof saved[k] === 'string' && saved[k].trim() !== '') info[k] = saved[k].trim();
            });
        }
    } catch (e) {
        console.warn('⚠️ [CAPNORD] Could not read company information, using defaults:', e.message);
    }
    window._capnordInfoCache = info;
    return info;
};

// Save the company information (also fills the classic text fields used by the CAP NORD situations PDFs)
window.saveCapNordCompanyInfo = async function (values) {
    const info = { ...window.CAPNORD_DEFAULT_INFO };
    Object.keys(info).forEach((k) => {
        if (values && typeof values[k] === 'string' && values[k].trim() !== '') info[k] = values[k].trim();
    });
    const data = {
        company_name: info.name,
        header_line1: '',
        header_line2: '',
        header_line3: '',
        header_email: info.email,
        header_address: info.address,
        footer_line1: `TP N°: ${info.tp} | NIF : ${info.nif} | RC N° : ${info.rc} | CNSS : ${info.cnss}`,
        footer_line2: `ICE : ${info.ice}`,
        footer_line3: `Tel: ${info.tel}`,
        footer_line4: JSON.stringify({ capnordInfo: info })
    };
    const result = await window.electron.pdfText.save('CAPNORD', data);
    if (!result || !result.success) {
        throw new Error((result && result.error) || 'Enregistrement impossible sur le serveur');
    }
    try { localStorage.setItem('pdfText_CAPNORD', JSON.stringify(data)); } catch (e) { /* ignore */ }
    if (window.clearPdfTextCache) window.clearPdfTextCache('CAPNORD');
    window._capnordInfoCache = info;
    return info;
};

// ==================== CAP NORD PDF KIT (same design as the facture / devis) ====================
// Used by every other CAP NORD PDF (Situation, Annuelle, Globale) so they all share the facture's
// header, table, totals and footer: dark blue header row, black frame, white / gray rows.
window.createCapNordPdfKit = async function (doc) {
    const info = await window.loadCapNordCompanyInfo();
    let emblem = null;
    try {
        if (window.electron && window.electron.getAssetPath) emblem = await window.electron.getAssetPath('assets/logos/capnord_emblem.png');
    } catch (e) {
        console.warn('⚠️ [CAPNORD PDF] Emblem not available:', e);
    }

    // Same values as the facture layout (downloadInvoicePDFCapNord)
    const BLUE_LABEL = [46, 117, 182];
    const BLUE_DARK = [31, 78, 121];
    const BLACK = [0, 0, 0];
    const WHITE = [255, 255, 255];
    const ROW_GRAY = [245, 245, 245];
    const LEFT = 19;
    const RIGHT_COL = 111;
    const TABLE_LEFT = 18.2;
    const TABLE_RIGHT = 186.7;
    const HEADER_TOP = 89.8;
    const HEADER_BOTTOM = 95.7;
    const TABLE_BOTTOM = 211.6;
    const TOTALS_LEFT = 128.6;
    const TOTALS_VALUE_LINE = 165.4;
    const TOTALS_TOP = 217;
    const TOTALS_ROW_H = 5.6;
    const LINE_STEP = 4.2;
    const SUB_STEP = 3.6;
    const ROW_PADDING = 2.4;

    const drawSegments = (segments, x, y, align = 'left') => {
        let totalWidth = 0;
        segments.forEach((seg) => {
            doc.setFont('helvetica', seg.style || 'bold');
            totalWidth += doc.getTextWidth(seg.text);
        });
        let cursor = x;
        if (align === 'center') cursor = x - totalWidth / 2;
        if (align === 'right') cursor = x - totalWidth;
        segments.forEach((seg) => {
            doc.setFont('helvetica', seg.style || 'bold');
            doc.setTextColor(...(seg.color || BLACK));
            doc.text(seg.text, cursor, y);
            cursor += doc.getTextWidth(seg.text);
        });
    };

    const fitFontSize = (text, maxWidth, baseSize, minSize = 6) => {
        let size = baseSize;
        doc.setFontSize(size);
        while (size > minSize && doc.getTextWidth(text) > maxWidth) {
            size -= 0.25;
            doc.setFontSize(size);
        }
        return size;
    };

    let headerOptions = null;
    let tableColumns = null;

    /** opts: { title, left: [{label, value}], client: {label, name, ice} } */
    const header = (opts) => {
        headerOptions = opts || headerOptions;
        const o = headerOptions;
        if (emblem) {
            try {
                doc.addImage(emblem, 'PNG', 21.5, 26, 31, 20.4, 'capnordEmblem', 'FAST');
            } catch (e) {
                console.warn('⚠️ [CAPNORD PDF] Could not draw emblem:', e);
            }
        }
        doc.setFont('times', 'bold');
        doc.setTextColor(...BLACK);
        fitFontSize(info.name, 105.9, 34, 20);
        doc.text(info.name, 56.7, 40.2);

        doc.setFont('helvetica', 'bold');
        fitFontSize(o.title, 150, 20, 12);
        doc.setTextColor(...BLACK);
        doc.text(o.title, 102.5, 56, { align: 'center' });

        // Left block (period, date...)
        let y = 67;
        (o.left || []).forEach((row) => {
            doc.setFont('helvetica', 'bold');
            fitFontSize(row.label + row.value, RIGHT_COL - LEFT - 3, 10, 6.5);
            drawSegments([{ text: row.label, color: BLUE_LABEL }, { text: String(row.value), color: BLACK }], LEFT, y);
            y += 5.6;
        });

        // Right block: client (wrapped like the facture) and ICE
        if (o.client) {
            const label = o.client.label || 'CLIENT: ';
            const name = String(o.client.name || '').toUpperCase();
            doc.setFont('helvetica', 'bold');
            let size = 10;
            let step = 5.6;
            doc.setFontSize(size);
            let lines = doc.splitTextToSize(name, TABLE_RIGHT - RIGHT_COL - doc.getTextWidth(label));
            if (lines.length > 2) {
                size = 8.5;
                step = 4.2;
                doc.setFontSize(size);
                lines = doc.splitTextToSize(name, TABLE_RIGHT - RIGHT_COL - doc.getTextWidth(label)).slice(0, 3);
            }
            let cy = 67;
            (lines.length ? lines : ['']).forEach((line, i) => {
                doc.setFontSize(size);
                if (i === 0) {
                    drawSegments([{ text: label, color: BLUE_LABEL }, { text: line, color: BLACK }], RIGHT_COL, cy);
                } else {
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(...BLACK);
                    doc.text(line, RIGHT_COL, cy);
                }
                cy += step;
            });
            const ice = o.client.ice ? String(o.client.ice).trim() : '';
            if (ice && ice !== '0') {
                doc.setFontSize(size);
                drawSegments([{ text: 'ICE: ', color: BLUE_LABEL }, { text: ice, color: BLACK }], RIGHT_COL, Math.max(cy, 78.2));
            }
        }
    };

    const columnX = () => {
        let x = TABLE_LEFT;
        return tableColumns.map((c) => {
            const start = x;
            x += c.width;
            return { ...c, start, end: x };
        });
    };

    const tableBorders = () => {
        doc.setDrawColor(...BLACK);
        doc.setLineWidth(0.6);
        doc.rect(TABLE_LEFT, HEADER_TOP, TABLE_RIGHT - TABLE_LEFT, TABLE_BOTTOM - HEADER_TOP);
        doc.line(TABLE_LEFT, HEADER_BOTTOM, TABLE_RIGHT, HEADER_BOTTOM);
        columnX().slice(0, -1).forEach((c) => doc.line(c.end, HEADER_TOP, c.end, TABLE_BOTTOM));
    };

    const tableFrame = () => {
        doc.setFillColor(...BLUE_DARK);
        doc.rect(TABLE_LEFT, HEADER_TOP, TABLE_RIGHT - TABLE_LEFT, HEADER_BOTTOM - HEADER_TOP, 'F');
        doc.setTextColor(...WHITE);
        columnX().forEach((c) => {
            doc.setFont('helvetica', 'bold');
            fitFontSize(c.label, c.width - 2, 9, 6.5);
            doc.text(c.label, (c.start + c.end) / 2, HEADER_TOP + 4.1, { align: 'center' });
        });
        tableBorders();
    };

    /**
     * columns: [{ label, width, align }] (widths add up to 168.5 mm)
     * rows: [{ cells: [text, ...], subs: { columnIndex: [{ text, color }] } }]
     * New pages (header + table frame) are added when needed. Returns the number of pages used.
     */
    const table = (columns, rows) => {
        tableColumns = columns;
        const cols = columnX();
        let pages = 1;
        tableFrame();
        let y = HEADER_BOTTOM;
        rows.forEach((row, index) => {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            const cellLines = cols.map((c, i) => {
                const text = String(row.cells[i] === undefined || row.cells[i] === null ? '' : row.cells[i]);
                return c.wrap ? doc.splitTextToSize(text, c.width - 4) : [text];
            });
            const subs = row.subs || {};
            const height = Math.max(...cols.map((c, i) => cellLines[i].length * LINE_STEP + ((subs[i] || []).length * SUB_STEP))) + ROW_PADDING;
            if (y + height > TABLE_BOTTOM - 0.5) {
                doc.addPage();
                pages++;
                header();
                tableFrame();
                y = HEADER_BOTTOM;
            }
            if (index % 2 === 1) {
                doc.setFillColor(...ROW_GRAY);
                doc.rect(TABLE_LEFT, y, TABLE_RIGHT - TABLE_LEFT, height, 'F');
                tableBorders();
            }
            const baseline = y + 4.2;
            cols.forEach((c, i) => {
                doc.setFont('helvetica', 'normal');
                doc.setTextColor(...BLACK);
                const lines = cellLines[i];
                if (lines.length === 1) fitFontSize(lines[0], c.width - 2.5, 9);
                else doc.setFontSize(9);
                const x = c.align === 'right' ? c.end - 1.2 : c.align === 'center' ? (c.start + c.end) / 2 : c.start + 2;
                lines.forEach((line, li) => doc.text(line, x, baseline + li * LINE_STEP, { align: c.align || 'left' }));
                (subs[i] || []).forEach((sub, si) => {
                    doc.setFontSize(7);
                    doc.setTextColor(...(sub.color || BLUE_LABEL));
                    doc.text(sub.text, x, baseline + (lines.length - 1) * LINE_STEP + SUB_STEP * (si + 1), { align: c.align || 'left' });
                });
            });
            y += height;
        });
        return pages;
    };

    /** rows: [{ label, value, dark }] under the table, on the right (like TOTAL HT / TVA / TTC of the facture). */
    const totals = (rows) => {
        rows.forEach((row, i) => {
            const top = TOTALS_TOP + i * TOTALS_ROW_H;
            if (row.dark) {
                doc.setFillColor(...BLUE_DARK);
                doc.rect(TOTALS_LEFT, top, TABLE_RIGHT - TOTALS_LEFT, TOTALS_ROW_H, 'F');
            }
            const color = row.dark ? WHITE : BLACK;
            const baseline = top + 4;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(...color);
            doc.text(row.label, TOTALS_LEFT + 1.2, baseline);
            const dhWidth = doc.getTextWidth('DH');
            const dhX = TABLE_RIGHT - 1.2;
            doc.text('DH', dhX, baseline, { align: 'right' });
            const valueText = formatNumberForPDFCN(row.value);
            fitFontSize(valueText, (dhX - dhWidth - 1.5) - (TOTALS_VALUE_LINE + 1), 9);
            doc.text(valueText, dhX - dhWidth - 1.5, baseline, { align: 'right' });
        });
        doc.setDrawColor(...BLACK);
        doc.setLineWidth(0.4);
        const height = rows.length * TOTALS_ROW_H;
        doc.rect(TOTALS_LEFT, TOTALS_TOP, TABLE_RIGHT - TOTALS_LEFT, height);
        doc.line(TOTALS_VALUE_LINE, TOTALS_TOP, TOTALS_VALUE_LINE, TOTALS_TOP + height);
        for (let i = 1; i < rows.length; i++) doc.line(TOTALS_LEFT, TOTALS_TOP + i * TOTALS_ROW_H, TABLE_RIGHT, TOTALS_TOP + i * TOTALS_ROW_H);
    };

    /** Payment line + company information (same as the facture), on every page. */
    const footers = () => {
        const totalPages = doc.internal.getNumberOfPages();
        for (let p = 1; p <= totalPages; p++) {
            doc.setPage(p);
            doc.setFontSize(9.5);
            drawSegments([
                { text: 'PAIEMENT : ', color: BLUE_LABEL },
                { text: info.bank + '  ', color: BLACK },
                { text: 'RIB : ', color: BLUE_LABEL },
                { text: info.rib, color: BLACK }
            ], 102.5, 258.6, 'center');
            doc.setFontSize(9.5);
            drawSegments([{ text: 'Email: ', color: BLUE_LABEL }, { text: info.email, color: BLACK }], LEFT, 269.1);
            doc.setFont('helvetica', 'bold');
            fitFontSize('ADRESSE : ' + info.address, RIGHT_COL - LEFT - 2, 9.5);
            drawSegments([{ text: 'ADRESSE : ', color: BLUE_LABEL }, { text: info.address, color: BLACK }], LEFT, 274.3);
            doc.setFontSize(9.5);
            drawSegments([{ text: 'Tel: ', color: BLUE_LABEL }, { text: info.tel, color: BLACK }], LEFT, 279.4);
            drawSegments([
                { text: 'TP N°: ', color: BLUE_LABEL },
                { text: info.tp + ' - ', color: BLACK },
                { text: 'NIF', color: BLUE_LABEL },
                { text: ' : ' + info.nif, color: BLACK }
            ], RIGHT_COL, 269.1);
            drawSegments([
                { text: 'RC N°', color: BLUE_LABEL },
                { text: ' : ' + info.rc + ' - ', color: BLACK },
                { text: 'CNSS', color: BLUE_LABEL },
                { text: ' : ' + info.cnss, color: BLACK }
            ], RIGHT_COL, 274.3);
            drawSegments([{ text: 'ICE', color: BLUE_LABEL }, { text: ' : ' + info.ice, color: BLACK }], RIGHT_COL, 279.4);
            if (totalPages > 1) {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(7.5);
                doc.setTextColor(100, 100, 100);
                doc.text(`Page ${p} / ${totalPages}`, 102.5, 290, { align: 'center' });
            }
        }
    };

    return { info, header, table, totals, footers, format: formatNumberForPDFCN, TABLE_WIDTH: TABLE_RIGHT - TABLE_LEFT, BLUE_LABEL };
};

// Function to generate a flattened footer (text + signature in one image)
async function generateFlattenedFooterCapNord(signatureDataUrl, nif, ice, tel) {
    return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        // High resolution for 300 DPI (approx 210mm x 50mm)
        canvas.width = 2480;
        canvas.height = 600;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw Text
        ctx.fillStyle = 'black';
        ctx.textAlign = 'center';
        const centerX = canvas.width / 2;

        // NIF Line
        ctx.font = 'normal 42px Arial';
        ctx.fillText(nif, centerX, 440);

        // ICE Line
        ctx.fillText(ice, centerX, 490);

        // Tel Line
        ctx.fillText(tel, centerX, 540);

        // Draw Signature if it's a Devis (passed as signatureDataUrl)
        if (signatureDataUrl) {
            const img = new Image();
            img.onload = () => {
                // Signature position (right side) - increased size from 700 to 900
                const sigWidth = 800;
                const sigHeight = (img.height / img.width) * sigWidth;
                ctx.drawImage(img, 1600, 20, sigWidth, sigHeight);
                resolve(canvas.toDataURL('image/png'));
            };
            img.onerror = () => resolve(canvas.toDataURL('image/png'));
            img.src = signatureDataUrl;
        } else {
            resolve(canvas.toDataURL('image/png'));
        }
    });
}


// Download invoice as PDF - CAP NORD CHANTIERS Design
window.downloadInvoicePDFCapNord = async function (invoiceId, returnBlob = false, options = {}) {
    try {
        console.log('📥 Generating PDF for invoice:', invoiceId);

        // Get invoice data
        const result = await window.electron.dbCapNord.getInvoiceById(invoiceId);

        if (!result.success || !result.data) {
            throw new Error('Facture introuvable');
        }

        const invoice = result.data;

        console.log('🔍 Invoice type:', invoice.document_type);
        console.log('🔍 Current Order number:', invoice.document_numero_Order);

        // Extract options for bulk download
        const skipModals = options.skipModals || false;
        let includeOrder = options.includeOrder !== undefined ? options.includeOrder : true;
        let bulkIncludeSignature = options.includeSignature !== undefined ? options.includeSignature : false;
        let bulkIncludeZeroProducts = options.includeZeroProducts !== undefined ? options.includeZeroProducts : false;
        let selectedNotesFontSize = options.selectedFontSize || 'medium';

        // Initialize includeSignature variable BEFORE using it
        let includeSignature = skipModals ? bulkIncludeSignature : false;

        // Apply includeOrder from bulk options when skipModals is true
        const orderNumber = invoice.document_numero_Order || invoice.document_numero_order;
        if (skipModals) {
            console.log('🚀 [CAPNORD PDF] SKIP MODALS MODE - Applying options directly');
            console.log('🚀 [CAPNORD PDF] includeOrder:', includeOrder);
            console.log('🚀 [CAPNORD PDF] bulkIncludeSignature:', bulkIncludeSignature);
            console.log('🚀 [CAPNORD PDF] selectedNotesFontSize:', selectedNotesFontSize);
            
            // Bulk download: apply options directly without modals
            if (!includeOrder) {
                console.log('⚠️ [CAPNORD PDF] Removing order number from invoice');
                invoice.document_numero_Order = null;
                invoice.document_numero_order = null;
            }
            
            // Set signature and font size from bulk options (already set above)
            includeSignature = bulkIncludeSignature;
            selectedNotesFontSize = selectedNotesFontSize;
            
            console.log('✅ [CAPNORD PDF] Skip modals completed, proceeding to PDF generation...');
        } else if (invoice.document_type === 'facture' && orderNumber && orderNumber.trim() !== '') {
            const includeOrderResult = await new Promise((resolve) => {
                const overlay = document.createElement('div');
                overlay.className = 'custom-modal-overlay';

                overlay.innerHTML = `
                    <div class="custom-modal">
                        <div class="custom-modal-header">
                            <span class="custom-modal-icon info">🎨</span>
                            <h3 class="custom-modal-title">Paramètres du PDF</h3>
                        </div>
                        <div class="custom-modal-body">
                            <!-- Order Number Toggle -->
                             <p style="margin-bottom:1.25rem;color:#e0e0e0;font-size:0.95rem;">N° Order actuel: <strong style="color:#2196F3;font-size:1.05rem;">${orderNumber}</strong></p>
                            <label style="display:flex;align-items:center;cursor:pointer;padding:1rem;background:#1e1e1e;border:2px solid #2196F3;border-radius:10px;transition:all 0.2s ease; margin-bottom: 1.5rem;">
                                <input type="checkbox" id="includeOrderCheckbox" checked style="width:20px;height:20px;margin-right:1rem;cursor:pointer;accent-color:#2196F3;">
                                <span style="font-size:0.95rem;color:#e0e0e0;font-weight:500;">
                                    Inclure le N° Order dans le PDF
                                </span>
                            </label>

                            <!-- Font Size Selection -->
                            <div style="margin-bottom: 0.5rem;">
                                <label style="display: block; margin-bottom: 0.8rem; color: #e0e0e0; font-weight: 600;">
                                    Taille de police des Notes :
                                </label>
                                <div style="display: flex; gap: 0.5rem; background: #1e1e1e; padding: 0.5rem; border-radius: 8px; border: 1px solid #3e3e42;">
                                    <label style="flex: 1; display: flex; flex-direction: column; align-items: center; cursor: pointer; padding: 0.5rem; border-radius: 6px; transition: all 0.2s;">
                                        <input type="radio" name="capnordNotesFontSize" value="small" style="margin-bottom: 0.4rem; cursor: pointer;">
                                        <span style="font-size: 0.75rem; color: #999;">Petit</span>
                                    </label>
                                    <label style="flex: 1; display: flex; flex-direction: column; align-items: center; cursor: pointer; padding: 0.5rem; border-radius: 6px; transition: all 0.2s; background: #2d2d30;">
                                        <input type="radio" name="capnordNotesFontSize" value="medium" checked style="margin-bottom: 0.4rem; cursor: pointer;">
                                        <span style="font-size: 0.85rem; color: #fff;">Moyen</span>
                                    </label>
                                    <label style="flex: 1; display: flex; flex-direction: column; align-items: center; cursor: pointer; padding: 0.5rem; border-radius: 6px; transition: all 0.2s;">
                                        <input type="radio" name="capnordNotesFontSize" value="large" style="margin-bottom: 0.4rem; cursor: pointer;">
                                        <span style="font-size: 0.95rem; color: #999;">Grand</span>
                                    </label>
                                    <label style="flex: 1; display: flex; flex-direction: column; align-items: center; cursor: pointer; padding: 0.5rem; border-radius: 6px; transition: all 0.2s;">
                                        <input type="radio" name="capnordNotesFontSize" value="xlarge" style="margin-bottom: 0.4rem; cursor: pointer;">
                                        <span style="font-size: 1.05rem; color: #999;">Très G.</span>
                                    </label>
                                </div>
                            </div>
                        </div>
                        <div class="custom-modal-footer">
                            <button class="custom-modal-btn primary" id="continueBtn" style="padding:0.75rem 2rem;font-size:1rem;">Télécharger</button>
                        </div>
                    </div>
                `;

                document.body.appendChild(overlay);

                const checkbox = overlay.querySelector('#includeOrderCheckbox');
                const continueBtn = overlay.querySelector('#continueBtn');

                const radioLabels = overlay.querySelectorAll('input[name="capnordNotesFontSize"]');
                radioLabels.forEach(radio => {
                    radio.addEventListener('change', (e) => {
                        radioLabels.forEach(r => {
                            const label = r.parentElement;
                            label.style.background = 'transparent';
                            label.querySelector('span').style.color = '#999';
                        });
                        if (e.target.checked) {
                            const label = e.target.parentElement;
                            label.style.background = '#2d2d30';
                            label.querySelector('span').style.color = '#fff';
                        }
                    });
                });

                continueBtn.addEventListener('click', () => {
                    const include = checkbox.checked;
                    const selectedSize = overlay.querySelector('input[name="capnordNotesFontSize"]:checked').value;
                    overlay.remove();
                    resolve({ includeOrder: include, notesFontSize: selectedSize });
                });

                overlay.addEventListener('click', (e) => {
                    if (e.target === overlay) {
                        const include = checkbox.checked;
                        const selectedSize = overlay.querySelector('input[name="capnordNotesFontSize"]:checked').value;
                        overlay.remove();
                        resolve({ includeOrder: include, notesFontSize: selectedSize });
                    }
                });

                setTimeout(() => continueBtn.focus(), 100);
            });

            // Temporarily remove Order number if user doesn't want it in PDF
            if (!includeOrderResult.includeOrder) {
                console.log('⚠️ User chose not to include Order number in PDF');
                invoice.document_numero_Order = null;
                invoice.document_numero_order = null;
            } else {
                console.log('✅ Including Order number in PDF:', orderNumber);
            }
            // Store font size for later use
            selectedNotesFontSize = includeOrderResult.notesFontSize;
        }

        // Dedicated Prompt for Signature (Yes/No) - ONLY FOR DEVIS
        if (!skipModals && invoice.document_type === 'devis') {
            includeSignature = await new Promise((resolve) => {
                const overlay = document.createElement('div');
                overlay.className = 'custom-modal-overlay';

                overlay.innerHTML = `
                    <div class="custom-modal">
                        <div class="custom-modal-header">
                            <span class="custom-modal-icon info">✍️</span>
                            <h3 class="custom-modal-title">Signature du PDF</h3>
                        </div>
                        <div class="custom-modal-body">
                            <p style="margin-bottom:1.5rem;color:#e0e0e0;font-size:1.1rem;text-align:center;">
                                Voulez-vous inclure la <strong>signature</strong> dans le document PDF ?
                            </p>
                            <!-- Font Size Selection -->
                            <div style="margin-bottom: 0.5rem; text-align: left;">
                                <label style="display: block; margin-bottom: 0.8rem; color: #e0e0e0; font-weight: 600;">
                                    Taille de police des Notes :
                                </label>
                                <div style="display: flex; gap: 0.5rem; background: #1e1e1e; padding: 0.5rem; border-radius: 8px; border: 1px solid #3e3e42;">
                                    <label style="flex: 1; display: flex; flex-direction: column; align-items: center; cursor: pointer; padding: 0.5rem; border-radius: 6px; transition: all 0.2s;">
                                        <input type="radio" name="capnordNotesFontSizeDevis" value="small" style="margin-bottom: 0.4rem; cursor: pointer;">
                                        <span style="font-size: 0.75rem; color: #999;">Petit</span>
                                    </label>
                                    <label style="flex: 1; display: flex; flex-direction: column; align-items: center; cursor: pointer; padding: 0.5rem; border-radius: 6px; transition: all 0.2s; background: #2d2d30;">
                                        <input type="radio" name="capnordNotesFontSizeDevis" value="medium" checked style="margin-bottom: 0.4rem; cursor: pointer;">
                                        <span style="font-size: 0.85rem; color: #fff;">Moyen</span>
                                    </label>
                                    <label style="flex: 1; display: flex; flex-direction: column; align-items: center; cursor: pointer; padding: 0.5rem; border-radius: 6px; transition: all 0.2s;">
                                        <input type="radio" name="capnordNotesFontSizeDevis" value="large" style="margin-bottom: 0.4rem; cursor: pointer;">
                                        <span style="font-size: 0.95rem; color: #999;">Grand</span>
                                    </label>
                                    <label style="flex: 1; display: flex; flex-direction: column; align-items: center; cursor: pointer; padding: 0.5rem; border-radius: 6px; transition: all 0.2s;">
                                        <input type="radio" name="capnordNotesFontSizeDevis" value="xlarge" style="margin-bottom: 0.4rem; cursor: pointer;">
                                        <span style="font-size: 1.05rem; color: #999;">Très G.</span>
                                    </label>
                                </div>
                            </div>
                        </div>
                        <div class="custom-modal-footer" style="display:flex;justify-content:center;gap:1.5rem;">
                            <button class="custom-modal-btn secondary" id="noSignatureBtn" style="padding:0.75rem 2rem;font-size:1.1rem;min-width:120px;">Non</button>
                            <button class="custom-modal-btn primary" id="yesSignatureBtn" style="padding:0.75rem 2rem;font-size:1.1rem;min-width:120px;">Oui</button>
                        </div>
                    </div>
                `;

                document.body.appendChild(overlay);

                const yesBtn = overlay.querySelector('#yesSignatureBtn');
                const noBtn = overlay.querySelector('#noSignatureBtn');

                const radioLabels = overlay.querySelectorAll('input[name="capnordNotesFontSizeDevis"]');
                radioLabels.forEach(radio => {
                    radio.addEventListener('change', (e) => {
                        radioLabels.forEach(r => {
                            const label = r.parentElement;
                            label.style.background = 'transparent';
                            label.querySelector('span').style.color = '#999';
                        });
                        if (e.target.checked) {
                            const label = e.target.parentElement;
                            label.style.background = '#2d2d30';
                            label.querySelector('span').style.color = '#fff';
                        }
                    });
                });

                yesBtn.addEventListener('click', () => {
                    const selectedSize = overlay.querySelector('input[name="capnordNotesFontSizeDevis"]:checked').value;
                    overlay.remove();
                    resolve({ include: true, notesFontSize: selectedSize });
                });

                noBtn.addEventListener('click', () => {
                    const selectedSize = overlay.querySelector('input[name="capnordNotesFontSizeDevis"]:checked').value;
                    overlay.remove();
                    resolve({ include: false, notesFontSize: selectedSize });
                });

                overlay.addEventListener('click', (e) => {
                    if (e.target === overlay) {
                        const selectedSize = overlay.querySelector('input[name="capnordNotesFontSizeDevis"]:checked').value;
                        overlay.remove();
                        resolve({ include: true, notesFontSize: selectedSize });
                    }
                });

                setTimeout(() => yesBtn.focus(), 100);
            });
            console.log('📄 User choice for signature (CapNord Devis):', includeSignature.include ? 'Yes' : 'No');
            // Store font size from Devis modal
            selectedNotesFontSize = includeSignature.notesFontSize;
            // Update includeSignature to boolean
            includeSignature = includeSignature.include;
        } else if (!skipModals && !selectedNotesFontSize) {
            // If normal invoice WITHOUT order number (no first modal shown), show simple font size modal
            const checkOrderNumber = invoice.document_numero_Order || invoice.document_numero_order;
            if (invoice.document_type === 'facture' && (!checkOrderNumber || checkOrderNumber.trim() === '')) {
                const fontSizeResult = await new Promise((resolve) => {
                    const overlay = document.createElement('div');
                    overlay.className = 'custom-modal-overlay';
                    overlay.innerHTML = `
                        <div class="custom-modal" style="max-width: 400px;">
                            <div class="custom-modal-header">
                                <span class="custom-modal-icon info">🎨</span>
                                <h3 class="custom-modal-title">Paramètres</h3>
                            </div>
                            <div class="custom-modal-body">
                                <div style="margin-bottom: 0.5rem;">
                                    <label style="display: block; margin-bottom: 0.8rem; color: #e0e0e0; font-weight: 600;">
                                        Taille de police des Notes :
                                    </label>
                                    <div style="display: flex; gap: 0.5rem; background: #1e1e1e; padding: 0.5rem; border-radius: 8px; border: 1px solid #3e3e42;">
                                        <label style="flex: 1; display: flex; flex-direction: column; align-items: center; cursor: pointer; padding: 0.5rem; border-radius: 6px; transition: all 0.2s;">
                                            <input type="radio" name="capnordNotesFontSizeSimple" value="small" style="margin-bottom: 0.4rem; cursor: pointer;">
                                            <span style="font-size: 0.75rem; color: #999;">Petit</span>
                                        </label>
                                        <label style="flex: 1; display: flex; flex-direction: column; align-items: center; cursor: pointer; padding: 0.5rem; border-radius: 6px; transition: all 0.2s; background: #2d2d30;">
                                            <input type="radio" name="capnordNotesFontSizeSimple" value="medium" checked style="margin-bottom: 0.4rem; cursor: pointer;">
                                            <span style="font-size: 0.85rem; color: #fff;">Moyen</span>
                                        </label>
                                        <label style="flex: 1; display: flex; flex-direction: column; align-items: center; cursor: pointer; padding: 0.5rem; border-radius: 6px; transition: all 0.2s;">
                                            <input type="radio" name="capnordNotesFontSizeSimple" value="large" style="margin-bottom: 0.4rem; cursor: pointer;">
                                            <span style="font-size: 0.95rem; color: #999;">Grand</span>
                                        </label>
                                        <label style="flex: 1; display: flex; flex-direction: column; align-items: center; cursor: pointer; padding: 0.5rem; border-radius: 6px; transition: all 0.2s;">
                                            <input type="radio" name="capnordNotesFontSizeSimple" value="xlarge" style="margin-bottom: 0.4rem; cursor: pointer;">
                                            <span style="font-size: 1.05rem; color: #999;">Très G.</span>
                                        </label>
                                    </div>
                                </div>
                            </div>
                            <div class="custom-modal-footer">
                                <button class="custom-modal-btn primary" id="simpleContinueBtn">Continuer</button>
                            </div>
                        </div>
                    `;
                    document.body.appendChild(overlay);

                    const continueBtn = overlay.querySelector('#simpleContinueBtn');
                    const radioLabels = overlay.querySelectorAll('input[name="capnordNotesFontSizeSimple"]');

                    radioLabels.forEach(radio => {
                        radio.addEventListener('change', (e) => {
                            radioLabels.forEach(r => {
                                const label = r.parentElement;
                                label.style.background = 'transparent';
                                label.querySelector('span').style.color = '#999';
                            });
                            if (e.target.checked) {
                                const label = e.target.parentElement;
                                label.style.background = '#2d2d30';
                                label.querySelector('span').style.color = '#fff';
                            }
                        });
                    });

                    continueBtn.addEventListener('click', () => {
                        const selectedSize = overlay.querySelector('input[name="capnordNotesFontSizeSimple"]:checked').value;
                        overlay.remove();
                        resolve(selectedSize);
                    });
                    setTimeout(() => continueBtn.focus(), 100);
                });
                selectedNotesFontSize = fontSizeResult;
            } else {
                console.log('📄 Document type is not devis, skipping signature prompt for CapNord.');
            }
        }

        console.log('📄 Continuing with PDF generation...');

        // Check if there are products with zero quantity or price
        const hasZeroProducts = invoice.products && invoice.products.some(p =>
            parseFloat(p.quantite) === 0 || parseFloat(p.prix_unitaire_ht) === 0
        );

        let includeZeroProducts = bulkIncludeZeroProducts; // Use bulk option if provided

        if (!skipModals && hasZeroProducts) {
            includeZeroProducts = await new Promise((resolve) => {
                const overlay = document.createElement('div');
                overlay.className = 'custom-modal-overlay';

                overlay.innerHTML = `
                    <div class="custom-modal">
                        <div class="custom-modal-header">
                            <span class="custom-modal-icon warning">⚠️</span>
                            <h3 class="custom-modal-title">Produits avec quantité ou prix zéro</h3>
                        </div>
                        <div class="custom-modal-body">
                            <p style="margin-bottom:1rem;color:#e0e0e0;font-size:0.95rem;">
                                Certains produits ont une <strong style="color:#ff9800;">quantité = 0</strong> ou un <strong style="color:#ff9800;">prix = 0</strong>.
                            </p>
                            <p style="color:#b0b0b0;font-size:0.9rem;">
                                Voulez-vous les afficher dans le PDF ?
                            </p>
                        </div>
                        <div class="custom-modal-footer">
                            <button id="excludeZeroBtn" class="custom-modal-btn secondary">
                                ❌ Non, masquer
                            </button>
                            <button id="includeZeroBtn" class="custom-modal-btn primary">
                                ✅ Oui, afficher
                            </button>
                        </div>
                    </div>
                `;

                document.body.appendChild(overlay);

                const excludeBtn = document.getElementById('excludeZeroBtn');
                const includeBtn = document.getElementById('includeZeroBtn');

                excludeBtn.addEventListener('click', () => {
                    overlay.remove();
                    resolve(false);
                });

                includeBtn.addEventListener('click', () => {
                    overlay.remove();
                    resolve(true);
                });

                overlay.addEventListener('click', (e) => {
                    if (e.target === overlay) {
                        overlay.remove();
                        resolve(true); // Default to include if user clicks outside
                    }
                });

                setTimeout(() => includeBtn.focus(), 100);
            });

            console.log('🔍 User choice for zero products:', includeZeroProducts ? 'Include' : 'Exclude');
        }

        // Mark products with zero values for special display (don't remove them)
        const showZeroValues = includeZeroProducts;
        console.log('📊 Show zero values in PDF:', showZeroValues);

        // Check if jsPDF is loaded
        if (typeof window.jspdf === 'undefined') {
            await loadJsPDFCN();
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // ==================== CAP NORD CHANTIERS PDF LAYOUT ====================
        // Layout reproduced from the CAP NORD template (A4 portrait, millimetres)

        // Company information shown on every page (editable from the CAP NORD dashboard)
        const CN_INFO = await window.loadCapNordCompanyInfo();

        // Bon de travaux: same design and same table as the facture (QTE, DESIGNATION, PU HT, TOTALE HT,
        // TOTAL HT / TVA / TTC, like the MULTI bon de travaux). Only the title changes; no signature, no amount in words.
        const isBonTravaux = options.mode === 'bon_travaux';

        // Colors
        const CN_BLUE_LABEL = [46, 117, 182];   // blue labels
        const CN_BLUE_DARK = [31, 78, 121];     // table header / totals rows
        const CN_BLACK = [0, 0, 0];
        const CN_WHITE = [255, 255, 255];

        // Geometry
        const CN_LEFT = 19;          // left text column
        const CN_RIGHT_COL = 111;    // right text column
        const CN_TABLE_LEFT = 18.2;
        const CN_TABLE_RIGHT = 186.7;
        const CN_COL_QTE_END = 36.6;
        const CN_COL_DESIGNATION_END = 147;
        const CN_COL_PU_END = 165.4;
        const CN_TABLE_HEADER_TOP = 89.8;
        const CN_TABLE_HEADER_BOTTOM = 95.7;
        const CN_TABLE_BOTTOM = 211.6;
        const CN_TOTALS_LEFT = 128.6;
        const CN_TOTALS_TOP = 217;
        const CN_TOTALS_ROW_H = 5.6;
        const CN_DESIGNATION_END = CN_COL_DESIGNATION_END;
        const CN_COLUMN_LINES = [CN_COL_QTE_END, CN_COL_DESIGNATION_END, CN_COL_PU_END];
        const CN_ROW_GRAY = [245, 245, 245]; // alternate rows: white, gray (same as the other companies)
        // Signature stamp size (mm): 1.5x the first version
        const CN_SIG_MAX_W = 56;
        const CN_SIG_MAX_H = 31.5;

        // Load the emblem (logo without text) once
        let cnEmblemData = null;
        try {
            if (window.electron && window.electron.getAssetPath) {
                cnEmblemData = await window.electron.getAssetPath('assets/logos/capnord_emblem.png');
            }
        } catch (e) {
            console.warn('⚠️ [CAPNORD PDF] Emblem not available:', e);
        }

        // Signature (devis only, when the user asks for it and the file exists; never on a bon de travaux)
        const shouldAddSignature = invoice.document_type === 'devis' && !isBonTravaux && !!includeSignature;
        const signatureImgCapNordHelper = shouldAddSignature ? await loadCapNordSignatureHelper() : null;

        const dateStr = (window.safeParseDate || function (d) { return new Date(d); })(invoice.document_date).toLocaleDateString('fr-FR');
        const isDevis = invoice.document_type === 'devis';
        const docNumeroDisplay = (isDevis ? invoice.document_numero_devis : invoice.document_numero) || '-';
        const orderNumberDisplay = (!isDevis && (invoice.document_numero_Order || invoice.document_numero_order))
            ? String(invoice.document_numero_Order || invoice.document_numero_order).trim()
            : '';

        // Draw consecutive text segments on one line: [{ text, color, style }]
        const drawSegments = (segments, x, y, align = 'left') => {
            let totalWidth = 0;
            segments.forEach(seg => {
                doc.setFont('helvetica', seg.style || 'bold');
                totalWidth += doc.getTextWidth(seg.text);
            });
            let cursor = x;
            if (align === 'center') cursor = x - totalWidth / 2;
            if (align === 'right') cursor = x - totalWidth;
            segments.forEach(seg => {
                doc.setFont('helvetica', seg.style || 'bold');
                doc.setTextColor(...(seg.color || CN_BLACK));
                doc.text(seg.text, cursor, y);
                cursor += doc.getTextWidth(seg.text);
            });
        };

        // Font size that makes a text fit a width (never above baseSize, never below minSize)
        const fitFontSize = (text, maxWidth, baseSize, minSize = 6) => {
            let size = baseSize;
            doc.setFontSize(size);
            while (size > minSize && doc.getTextWidth(text) > maxWidth) {
                size -= 0.25;
                doc.setFontSize(size);
            }
            return size;
        };

        // Header: emblem, company name, document title, document & client info
        const addHeader = () => {
            // Emblem
            if (cnEmblemData) {
                try {
                    doc.addImage(cnEmblemData, 'PNG', 21.5, 26, 31, 20.4, 'capnordEmblem', 'FAST');
                } catch (e) {
                    console.warn('⚠️ [CAPNORD PDF] Could not draw emblem:', e);
                }
            }

            // Company name (serif, stretched to the template width)
            doc.setFont('times', 'bold');
            doc.setTextColor(...CN_BLACK);
            fitFontSize(CN_INFO.name, 105.9, 34, 20);
            doc.text(CN_INFO.name, 56.7, 40.2);

            // Document title
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(20);
            doc.setTextColor(...CN_BLACK);
            doc.text(isBonTravaux ? 'BON DE TRAVAUX' : (isDevis ? 'DEVIS' : 'FACTURE'), 102.5, 56, { align: 'center' });

            // Left block: document number, date, N° Order (facture only, when present).
            // Bon de travaux: never the DOCUMENT N°, only the N° Order (when present) and the date.
            doc.setFontSize(10);
            const leftRows = [];
            if (!isBonTravaux) leftRows.push({ label: 'DOCUMENT N° : ', value: docNumeroDisplay });
            if (isBonTravaux && orderNumberDisplay) leftRows.push({ label: 'N° Order : ', value: orderNumberDisplay });
            leftRows.push({ label: 'DATE : ', value: dateStr });
            if (!isBonTravaux && orderNumberDisplay) leftRows.push({ label: 'N° Order : ', value: orderNumberDisplay });
            leftRows.forEach((row, i) => {
                drawSegments([
                    { text: row.label, color: CN_BLUE_LABEL },
                    { text: row.value, color: CN_BLACK }
                ], CN_LEFT, 67 + i * 5.6);
            });

            // Right block: client name (wrapped) and client ICE
            const clientLabel = 'CLIENT: ';
            const clientName = String(invoice.client_nom || '').toUpperCase();
            doc.setFont('helvetica', 'bold');
            let clientFontSize = 10;
            let clientLineStep = 5.6;
            doc.setFontSize(clientFontSize);
            const labelWidth = doc.getTextWidth(clientLabel);
            const clientMaxWidth = CN_TABLE_RIGHT - CN_RIGHT_COL - labelWidth;
            let clientLines = doc.splitTextToSize(clientName, clientMaxWidth);
            if (clientLines.length > 2) {
                // Long client name: smaller font so it stays above the table
                clientFontSize = 8.5;
                clientLineStep = 4.2;
                doc.setFontSize(clientFontSize);
                clientLines = doc.splitTextToSize(clientName, CN_TABLE_RIGHT - CN_RIGHT_COL - doc.getTextWidth(clientLabel));
                if (clientLines.length > 3) {
                    clientLines = clientLines.slice(0, 3);
                }
            }

            let clientY = 67;
            clientLines.forEach((line, i) => {
                if (i === 0) {
                    drawSegments([
                        { text: clientLabel, color: CN_BLUE_LABEL },
                        { text: line, color: CN_BLACK }
                    ], CN_RIGHT_COL, clientY);
                } else {
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(...CN_BLACK);
                    doc.text(line, CN_RIGHT_COL, clientY);
                }
                clientY += clientLineStep;
            });
            if (clientLines.length === 0) {
                drawSegments([{ text: clientLabel, color: CN_BLUE_LABEL }], CN_RIGHT_COL, clientY);
                clientY += clientLineStep;
            }

            if (invoice.client_ice && String(invoice.client_ice).trim() !== '' && String(invoice.client_ice).trim() !== '0') {
                doc.setFontSize(clientFontSize);
                drawSegments([
                    { text: 'ICE: ', color: CN_BLUE_LABEL },
                    { text: String(invoice.client_ice).trim(), color: CN_BLACK }
                ], CN_RIGHT_COL, Math.max(clientY, 78.2));
            }
        };

        // Table frame (header row + body with column lines) for one page
        const drawTableFrame = () => {
            // Header background
            doc.setFillColor(...CN_BLUE_DARK);
            doc.rect(CN_TABLE_LEFT, CN_TABLE_HEADER_TOP, CN_TABLE_RIGHT - CN_TABLE_LEFT, CN_TABLE_HEADER_BOTTOM - CN_TABLE_HEADER_TOP, 'F');

            // Header labels
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(...CN_WHITE);
            const headerY = CN_TABLE_HEADER_TOP + 4.1;
            doc.text('QTE', (CN_TABLE_LEFT + CN_COL_QTE_END) / 2, headerY, { align: 'center' });
            doc.text('DESIGNATION', (CN_COL_QTE_END + CN_DESIGNATION_END) / 2, headerY, { align: 'center' });
            doc.text('PU HT', (CN_COL_DESIGNATION_END + CN_COL_PU_END) / 2, headerY, { align: 'center' });
            doc.text('TOTALE HT', (CN_COL_PU_END + CN_TABLE_RIGHT) / 2, headerY, { align: 'center' });
            drawTableBorders();
        };

        // Outer border and column lines (drawn again over the row backgrounds)
        const drawTableBorders = () => {
            doc.setDrawColor(...CN_BLACK);
            doc.setLineWidth(0.6);
            doc.rect(CN_TABLE_LEFT, CN_TABLE_HEADER_TOP, CN_TABLE_RIGHT - CN_TABLE_LEFT, CN_TABLE_BOTTOM - CN_TABLE_HEADER_TOP);
            doc.line(CN_TABLE_LEFT, CN_TABLE_HEADER_BOTTOM, CN_TABLE_RIGHT, CN_TABLE_HEADER_BOTTOM);
            CN_COLUMN_LINES.forEach(x => {
                doc.line(x, CN_TABLE_HEADER_TOP, x, CN_TABLE_BOTTOM);
            });
        };

        // Footer: payment line and company information (every page)
        const addFooter = (pageNum, totalPages) => {
            doc.setFontSize(9.5);
            drawSegments([
                { text: 'PAIEMENT : ', color: CN_BLUE_LABEL },
                { text: CN_INFO.bank + '  ', color: CN_BLACK },
                { text: 'RIB : ', color: CN_BLUE_LABEL },
                { text: CN_INFO.rib, color: CN_BLACK }
            ], 102.5, 258.6, 'center');

            doc.setFontSize(9.5);
            // Left column
            drawSegments([
                { text: 'Email: ', color: CN_BLUE_LABEL },
                { text: CN_INFO.email, color: CN_BLACK }
            ], CN_LEFT, 269.1);
            // Long address: smaller font so it never runs into the right column
            doc.setFont('helvetica', 'bold');
            fitFontSize('ADRESSE : ' + CN_INFO.address, CN_RIGHT_COL - CN_LEFT - 2, 9.5);
            drawSegments([
                { text: 'ADRESSE : ', color: CN_BLUE_LABEL },
                { text: CN_INFO.address, color: CN_BLACK }
            ], CN_LEFT, 274.3);
            doc.setFontSize(9.5);
            drawSegments([
                { text: 'Tel: ', color: CN_BLUE_LABEL },
                { text: CN_INFO.tel, color: CN_BLACK }
            ], CN_LEFT, 279.4);

            // Right column
            drawSegments([
                { text: 'TP N°: ', color: CN_BLUE_LABEL },
                { text: CN_INFO.tp + ' - ', color: CN_BLACK },
                { text: 'NIF', color: CN_BLUE_LABEL },
                { text: ' : ' + CN_INFO.nif, color: CN_BLACK }
            ], CN_RIGHT_COL, 269.1);
            drawSegments([
                { text: 'RC N°', color: CN_BLUE_LABEL },
                { text: ' : ' + CN_INFO.rc + ' - ', color: CN_BLACK },
                { text: 'CNSS', color: CN_BLUE_LABEL },
                { text: ' : ' + CN_INFO.cnss, color: CN_BLACK }
            ], CN_RIGHT_COL, 274.3);
            drawSegments([
                { text: 'ICE', color: CN_BLUE_LABEL },
                { text: ' : ' + CN_INFO.ice, color: CN_BLACK }
            ], CN_RIGHT_COL, 279.4);

            // Page numbering only when the document has several pages
            if (totalPages > 1) {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(7.5);
                doc.setTextColor(100, 100, 100);
                doc.text(`Page ${pageNum} / ${totalPages}`, 102.5, 290, { align: 'center' });
            }
        };

        // ---------- First page ----------
        let pageCount = 1;
        addHeader();
        drawTableFrame();

        // ---------- Products ----------
        const DESIGNATION_X = CN_COL_QTE_END + 2;
        const DESIGNATION_MAX_WIDTH = CN_DESIGNATION_END - CN_COL_QTE_END - 4;
        const ROW_LINE_STEP = 4.2;
        const ROW_PADDING = 2.4;
        const BODY_TOP = CN_TABLE_HEADER_BOTTOM;
        const BODY_LIMIT = CN_TABLE_BOTTOM - 0.5;

        let currentY = BODY_TOP;
        const products = Array.isArray(invoice.products) ? invoice.products : [];

        const newProductsPage = () => {
            doc.addPage();
            pageCount++;
            addHeader();
            drawTableFrame();
            currentY = BODY_TOP;
        };

        products.forEach((product, index) => {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(...CN_BLACK);
            const designation = String(product.designation || '');
            const lines = designation ? doc.splitTextToSize(designation, DESIGNATION_MAX_WIDTH) : [''];

            let remainingLines = [...lines];
            let isFirstPart = true;

            while (remainingLines.length > 0) {
                const availableLines = Math.floor((BODY_LIMIT - currentY - ROW_PADDING) / ROW_LINE_STEP);
                if (availableLines < 1) {
                    newProductsPage();
                    continue;
                }

                const linesToDraw = remainingLines.splice(0, availableLines);
                const rowHeight = linesToDraw.length * ROW_LINE_STEP + ROW_PADDING;
                const firstBaseline = currentY + 4.2;

                // Alternate row background: 1st white, 2nd gray, 3rd white...
                if (index % 2 === 1) {
                    doc.setFillColor(...CN_ROW_GRAY);
                    doc.rect(CN_TABLE_LEFT, currentY, CN_TABLE_RIGHT - CN_TABLE_LEFT, rowHeight, 'F');
                    drawTableBorders();
                }

                // Designation
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(9);
                doc.setTextColor(...CN_BLACK);
                linesToDraw.forEach((line, lineIndex) => {
                    doc.text(line, DESIGNATION_X, firstBaseline + lineIndex * ROW_LINE_STEP);
                });

                // Quantity and prices only on the first part of the row
                if (isFirstPart) {
                    const qty = parseFloat(product.quantite);
                    if (showZeroValues || qty !== 0) {
                        const qtyText = String(product.quantite ?? '');
                        doc.setFont('helvetica', 'normal');
                        fitFontSize(qtyText, CN_COL_QTE_END - CN_TABLE_LEFT - 2, 9);
                        doc.text(qtyText, (CN_TABLE_LEFT + CN_COL_QTE_END) / 2, firstBaseline, { align: 'center' });
                    }

                    const price = parseFloat(product.prix_unitaire_ht);
                    if (showZeroValues || price !== 0) {
                        const puText = formatNumberForPDFCN(product.prix_unitaire_ht);
                        doc.setFont('helvetica', 'normal');
                        fitFontSize(puText, CN_COL_PU_END - CN_COL_DESIGNATION_END - 2.5, 9);
                        doc.text(puText, CN_COL_PU_END - 1.2, firstBaseline, { align: 'right' });
                    }

                    const total = parseFloat(product.total_ht);
                    if (showZeroValues || total !== 0) {
                        const totalText = formatNumberForPDFCN(product.total_ht);
                        doc.setFont('helvetica', 'normal');
                        fitFontSize(totalText, CN_TABLE_RIGHT - CN_COL_PU_END - 2.5, 9);
                        doc.text(totalText, CN_TABLE_RIGHT - 1.2, firstBaseline, { align: 'right' });
                    }
                }

                currentY += rowHeight;
                isFirstPart = false;
            }
        });

        // ---------- Signature place (computed first so the texts can make room for it) ----------
        // Facture / devis: in the free space under the table, left of the totals (covers no text).
        // Bon de travaux: under the table on the right (no totals there).
        let cnSigBox = null;
        if (signatureImgCapNordHelper) {
            try {
                const sigProps = doc.getImageProperties(signatureImgCapNordHelper);
                let sigW = CN_SIG_MAX_W;
                let sigH = (sigProps.height / sigProps.width) * sigW;
                if (sigH > CN_SIG_MAX_H) { sigW = sigW * (CN_SIG_MAX_H / sigH); sigH = CN_SIG_MAX_H; }
                cnSigBox = isBonTravaux
                    ? { x: CN_TABLE_RIGHT - sigW, y: CN_TABLE_BOTTOM + 3, w: sigW, h: sigH }
                    : { x: CN_TOTALS_LEFT - 3 - sigW, y: CN_TABLE_BOTTOM + 1, w: sigW, h: sigH };
            } catch (e) {
                console.warn('⚠️ [CAPNORD PDF] Could not read signature image:', e);
            }
        }

        // ---------- Totals (last products page), also on a bon de travaux ----------
        let totalsHeight = 0;
        {
        const tvaValue = parseFloat(invoice.tva_rate) || 0;
        const totalsRows = [
            { label: 'TOTAL HT', value: invoice.total_ht, dark: true }
        ];
        if (tvaValue > 0) {
            totalsRows.push({ label: `TVA ${invoice.tva_rate}%`, value: invoice.montant_tva, dark: false });
            totalsRows.push({ label: 'TOTAL TTC', value: invoice.total_ttc, dark: true });
        }

        totalsRows.forEach((row, i) => {
            const top = CN_TOTALS_TOP + i * CN_TOTALS_ROW_H;
            if (row.dark) {
                doc.setFillColor(...CN_BLUE_DARK);
                doc.rect(CN_TOTALS_LEFT, top, CN_TABLE_RIGHT - CN_TOTALS_LEFT, CN_TOTALS_ROW_H, 'F');
            }
            const textColor = row.dark ? CN_WHITE : CN_BLACK;
            const baseline = top + 4;

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(...textColor);
            doc.text(row.label, CN_TOTALS_LEFT + 1.2, baseline);

            // Value: number right-aligned before "DH"
            doc.setFontSize(9);
            const dhWidth = doc.getTextWidth('DH');
            const dhX = CN_TABLE_RIGHT - 1.2;
            doc.text('DH', dhX, baseline, { align: 'right' });
            const valueText = formatNumberForPDFCN(row.value);
            fitFontSize(valueText, (dhX - dhWidth - 1.5) - (CN_COL_PU_END + 1), 9);
            doc.text(valueText, dhX - dhWidth - 1.5, baseline, { align: 'right' });
        });

        // Totals borders
        doc.setDrawColor(...CN_BLACK);
        doc.setLineWidth(0.4);
        totalsHeight = totalsRows.length * CN_TOTALS_ROW_H;
        doc.rect(CN_TOTALS_LEFT, CN_TOTALS_TOP, CN_TABLE_RIGHT - CN_TOTALS_LEFT, totalsHeight);
        doc.line(CN_COL_PU_END, CN_TOTALS_TOP, CN_COL_PU_END, CN_TOTALS_TOP + totalsHeight);
        for (let i = 1; i < totalsRows.length; i++) {
            const y = CN_TOTALS_TOP + i * CN_TOTALS_ROW_H;
            doc.line(CN_TOTALS_LEFT, y, CN_TABLE_RIGHT, y);
        }

        // ---------- Amount in words (facture / devis only) ----------
        if (!isBonTravaux) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(...CN_BLACK);
        const amountInWords = numberToFrenchWordsCN(invoice.total_ttc);
        const amountText = isDevis
            ? `Le Présent Devis est Arrêté à la somme de : ${amountInWords}`
            : `La Présente Facture est Arrêtée à la somme de : ${amountInWords}`;
        // With the stamp, the text starts just under it and must stay on 2 lines (above the PAIEMENT line)
        const amountTop = cnSigBox ? Math.max(242.5, cnSigBox.y + cnSigBox.h + 3.5) : 242.5;
        const maxAmountLines = cnSigBox ? 2 : 3;
        let amountLines = doc.splitTextToSize(amountText, 126);
        let amountFont = 9.5;
        while (amountLines.length > maxAmountLines && amountFont > 7) {
            amountFont -= 0.5;
            doc.setFontSize(amountFont);
            amountLines = doc.splitTextToSize(amountText, 126);
        }
        amountLines.slice(0, maxAmountLines).forEach((line, i) => {
            doc.text(line, CN_LEFT, amountTop + i * 5.2);
        });
        } // end amount in words
        } // end totals

        // ---------- Signature ----------
        if (cnSigBox) {
            try {
                // Transparent stamp (keeps its proportions)
                if (cnSigBox) doc.addImage(signatureImgCapNordHelper, 'PNG', cnSigBox.x, cnSigBox.y, cnSigBox.w, cnSigBox.h, 'capnord_signature', 'FAST');
            } catch (e) {
                console.warn('⚠️ [CAPNORD PDF] Could not draw signature:', e);
            }
        }

        // ---------- Notes ----------
        const noteResult = await window.electron.dbCapNord.getNote(invoiceId);
        if (noteResult && noteResult.success && noteResult.data) {
            const fontSizeMap = {
                'small': { size: 7, lineheight: 3.5 },
                'medium': { size: 9, lineheight: 4.5 },
                'large': { size: 12, lineheight: 5.5 },
                'xlarge': { size: 14, lineheight: 6.5 }
            };
            const selectedFont = fontSizeMap[selectedNotesFontSize || 'medium'] || fontSizeMap['medium'];
            const noteText = String(noteResult.data);

            // Small notes fit on the left of the totals block
            // Left of the totals block (facture, devis and bon de travaux all have the totals now);
            // the bon de travaux has no amount in words, so its notes may go a little lower
            const SIDE_WIDTH = (cnSigBox ? cnSigBox.x : CN_TOTALS_LEFT) - CN_LEFT - 4;
            const SIDE_TOP = 220.5;
            const SIDE_BOTTOM = isBonTravaux ? 250 : 237.5;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(selectedFont.size);
            const sideLines = doc.splitTextToSize(noteText, SIDE_WIDTH);
            const sideHeight = 5 + sideLines.length * selectedFont.lineheight;

            const drawNotesTitle = (title, y) => {
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(10);
                doc.setTextColor(...CN_BLUE_LABEL);
                doc.text(title, CN_LEFT, y);
                doc.setTextColor(...CN_BLACK);
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(selectedFont.size);
            };

            if (sideHeight <= SIDE_BOTTOM - SIDE_TOP + 3) {
                drawNotesTitle('Notes :', SIDE_TOP);
                let lineY = SIDE_TOP + 5;
                sideLines.forEach(line => {
                    doc.text(line, CN_LEFT, lineY);
                    lineY += selectedFont.lineheight;
                });
            } else {
                // Long notes: continue on extra page(s) between header and footer
                const NOTES_TOP = 95;
                const NOTES_BOTTOM = 250;
                const FULL_WIDTH = CN_TABLE_RIGHT - CN_LEFT;
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(selectedFont.size);
                const noteLines = doc.splitTextToSize(noteText, FULL_WIDTH);

                doc.addPage();
                pageCount++;
                addHeader();
                drawNotesTitle('Notes :', NOTES_TOP);
                let lineY = NOTES_TOP + 6;
                for (let i = 0; i < noteLines.length; i++) {
                    if (lineY > NOTES_BOTTOM) {
                        doc.addPage();
                        pageCount++;
                        addHeader();
                        drawNotesTitle('Notes (suite) :', NOTES_TOP);
                        lineY = NOTES_TOP + 6;
                    }
                    doc.text(noteLines[i], CN_LEFT, lineY);
                    lineY += selectedFont.lineheight;
                }
            }
        }

        // ---------- Footer on every page ----------
        const totalPages = pageCount;
        for (let i = 0; i < totalPages; i++) {
            doc.setPage(i + 1);
            addFooter(i + 1, totalPages);
        }
        // ==================== END CAP NORD CHANTIERS PDF LAYOUT ====================

        console.log('🎯 [CAPNORD PDF] Reached end of PDF generation, preparing output...');
        console.log('🎯 [CAPNORD PDF] returnBlob:', returnBlob);
        
        // Return blob for bulk download OR save PDF for single download
        if (returnBlob) {
            console.log('📦 [CAPNORD PDF] Generating blob output...');
            const blob = doc.output('blob');
            console.log('✅ [CAPNORD PDF] Blob generated successfully, size:', blob.size, 'bytes');
            return blob;
        } else {
            console.log('💾 [CAPNORD PDF] Saving PDF file...');
            const docNumero = invoice.document_numero || invoice.document_numero_devis || 'N';
            const docLabel = isBonTravaux ? 'Bon_de_travaux' : (invoice.document_type === 'devis' ? 'Devis' : 'Facture');
            const filename = `${docLabel}_${docNumero}_${invoice.client_nom}-CAPNORD.pdf`;
            console.log('📄 [CAPNORD PDF] Filename:', filename);
            doc.save(filename);
            window.notify.success('Succès', isBonTravaux ? 'Bon de travaux téléchargé avec succès' : 'PDF téléchargé avec succès', 3000);
            console.log('✅ [CAPNORD PDF] PDF saved successfully');
        }

    } catch (error) {
        console.error('💥 [CAPNORD PDF] FATAL ERROR in PDF generation:', error);
        console.error('💥 [CAPNORD PDF] Error stack:', error.stack);
        if (!returnBlob) {
            window.notify.error('Erreur', 'Impossible de générer le PDF: ' + error.message, 4000);
        }
        return null;
    }
}
