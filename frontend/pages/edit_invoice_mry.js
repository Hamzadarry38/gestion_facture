// Edit Invoice Page - MRY Company

// Dynamic decimal formatting - shows only the actual decimal digits
function smartFormatEditMRY(num) {
    if (num === null || num === undefined || isNaN(num)) return '0';
    const n = parseFloat(num);
    return parseFloat(n.toFixed(10)).toString();
}

function EditInvoiceMRYPage() {
    return `
        <div class="desktop-app">
            <div class="window-header">
                <div class="window-title">
                    <img src="assets/logos/mry.png" class="header-logo" alt="MRY Company" data-asset="assets/logos/mry.png">
                    <span>MRY TRAV SARL - Modifier une facture</span>
                </div>
                <div class="window-controls">
                    <button class="control-btn reload" title="Recharger la page">
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                            <path d="M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2v1z"/>
                            <path d="M8 4.466V.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384L8.41 4.658A.25.25 0 0 1 8 4.466z"/>
                        </svg>
                    </button>
                    <button class="control-btn minimize">
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                            <path d="M2 8a.5.5 0 0 1 .5-.5h11a.5.5 0 0 1 0 1h-11A.5.5 0 0 1 2 8z"/>
                        </svg>
                    </button>
                    <button class="control-btn maximize">
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                            <path d="M1.5 1a.5.5 0 0 0-.5.5v13a.5.5 0 0 0 .5.5h13a.5.5 0 0 0 .5-.5v-13a.5.5 0 0 0-.5-.5h-13zM2 2h12v12H2V2z"/>
                        </svg>
                    </button>
                    <button class="control-btn close">
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                            <path d="M2.146 2.854a.5.5 0 1 1 .708-.708L8 7.293l5.146-5.147a.5.5 0 0 1 .708.708L8.707 8l5.147 5.146a.5.5 0 0 1-.708.708L8 8.707l-5.146 5.147a.5.5 0 0 1-.708-.708L7.293 8 2.146 2.854z"/>
                        </svg>
                    </button>
                </div>
            </div>

            <div class="window-content invoice-content">
                <form id="editInvoiceFormMRY" class="invoice-form">
                    <!-- Section 1: Client Information -->
                    <div class="invoice-section">
                        <div class="section-header">
                            <h2>📦 Informations du client</h2>
                        </div>
                        <div class="section-body">
                            <div class="form-row" style="grid-template-columns: 2fr 1fr 1fr;">
                                <div class="form-field" style="position: relative;">
                                    <label>Nom du client <span class="required">*</span></label>
                                    <input type="text" id="editClientNomMRY" placeholder="Rechercher ou saisir un client" 
                                           autocomplete="off" required oninput="searchClientsEditMRY(this.value)" 
                                           onfocus="showClientsListEditMRY()" onblur="hideClientsListEditMRY()">
                                    <div id="clientsDropdownEditMRY" class="clients-dropdown" style="display: none;"></div>
                                </div>
                                <div class="form-field">
                                    <label>N° ICE</label>
                                    <input type="text" id="editClientICEMRY" placeholder="Numéro ICE (optionnel)">
                                </div>
                                <div class="form-field">
                                    <label>IF</label>
                                    <input type="text" id="editClientIFMRY" placeholder="Identifiant Fiscal (chiffres uniquement)" oninput="this.value = this.value.replace(/[^0-9]/g, '')">
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Section 2: Document Details -->
                    <div class="invoice-section">
                        <div class="section-header">
                            <h2>📄 Détails du document</h2>
                        </div>
                        <div class="section-body">
                            <div class="form-row">
                                <div class="form-field">
                                    <label>Type de document <span class="required">*</span></label>
                                    <input type="text" id="editDocumentTypeMRY" readonly style="background: #2d2d30; cursor: not-allowed;">
                                </div>
                                <div class="form-field">
                                    <label>Date <span class="required">*</span></label>
                                    <input type="date" id="editDocumentDateMRY" required>
                                </div>
                            </div>

                            <div class="form-row">
                                <div class="form-field">
                                    <label id="editDocumentNumeroLabelMRY">N° Document <span class="required">*</span></label>
                                    <input type="text" id="editDocumentNumeroMRY" required placeholder="Saisir les chiffres (ex: 001)" onblur="formatEditInvoiceNumberMRY(this)">
                                </div>
                            </div>
                            
                            <div class="form-row" id="editFieldOrderMRY" style="display: none;">
                                <div class="form-field" style="max-width: 50%;">
                                    <label>📋 N° Order <span style="color: #999; font-size: 0.85rem; font-weight: normal;">(optionnel)</span></label>
                                    <input type="text" id="editDocumentNumeroOrderMRY" placeholder="Ex: 123" style="border: 1px solid #3e3e42;">
                                </div>
                                <div class="form-field" style="max-width: 50%; visibility: hidden;">
                                    <!-- Empty space for alignment -->
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Section 3: Products -->
                    <div class="invoice-section">
                        <div class="section-header" style="display: flex; justify-content: space-between; align-items: center;">
                            <h2>📊 Produits et services</h2>
                            <div style="display: flex; gap: 0.5rem;">
                                <button type="button" id="toggleDragMRY" onclick="toggleDragModeMRY()" title="Activer/Désactiver le glisser-déposer" style="background:#3e3e42; border:1px solid #555; color:#aaa; border-radius:6px; cursor:pointer; padding:0.4rem 0.8rem; font-size:0.85rem; display:flex; align-items:center; gap:0.4rem;">
                                    <span>⋮⋮</span><span id="toggleDragLabelMRY">Réorganiser: OFF</span>
                                </button>
                                <button type="button" class="add-product-btn" onclick="addProductRowEditMRY()">
                                    <span>+ Ajouter un produit</span>
                                </button>
                            </div>
                        </div>
                        <div class="section-body">
                            <div class="products-table-container">
                                <table class="products-table">
                                    <thead>
                                        <tr>
                                            <th style="width: 20px; padding: 0.5rem 0.25rem;"></th>
                                            <th style="width: 50%;">Désignation</th>
                                            <th style="width: 120px;">Quantité</th>
                                            <th style="width: 140px;">Prix unitaire HT</th>
                                            <th style="width: 120px;">Total HT</th>
                                            <th style="width: 60px;">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody id="editProductsTableBodyMRY">
                                        <!-- Products will be loaded here -->
                                    </tbody>
                                </table>
                            </div>

                            <!-- Summary -->
                            <div class="invoice-summary">
                                <div class="summary-row">
                                    <span>Total HT:</span>
                                    <span id="editTotalHTMRY">0.00 DH</span>
                                </div>
                                <div class="summary-row">
                                    <span>TVA:</span>
                                    <div class="tva-input">
                                        <input type="number" id="editTvaRateMRY" value="20" min="0" max="100" oninput="calculateTotalsEditMRY()">
                                        <span>%</span>
                                    </div>
                                </div>
                                <div class="summary-row">
                                    <span>Montant TVA:</span>
                                    <span id="editMontantTVAMRY">0.00 DH</span>
                                </div>
                                <div class="summary-row total">
                                    <span>Total TTC:</span>
                                    <span id="editTotalTTCMRY">0.00 DH</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Section 4: Notes -->
                    <div class="invoice-section">
                        <div class="section-header">
                            <h2>📝 Notes</h2>
                        </div>
                        <div class="section-body">
                            <div class="form-field">
                                <label>Notes supplémentaires (optionnel)</label>
                                <textarea id="editInvoiceNotesMRY" rows="4" 
                                          placeholder="Ajoutez des notes ou remarques concernant cette facture..."
                                          style="width: 100%; padding: 0.75rem; background: #2d2d30; border: 2px solid #3e3e42; border-radius: 8px; color: #fff; font-size: 0.95rem; resize: vertical; font-family: inherit;"></textarea>
                                <small style="color: #999; font-size: 0.85rem; display: block; margin-top: 0.5rem;">
                                    Ces notes seront affichées dans le PDF sous le texte de clôture de la facture.
                                </small>
                            </div>

                            <!-- Private Notes (Admin Only) -->
                            <div id="editAdminFieldsMRY" style="display: none; margin-top: 1.5rem;">
                                <div class="form-field">
                                    <label style="color: #ff9800;">🔒 Notes privées (usage interne uniquement)</label>
                                    <textarea id="editInvoicePrivateNotesMRY" rows="3" 
                                              placeholder="Notes internes pour identifier ou classer cette facture (ne s'affichent PAS dans le PDF)..."
                                              style="width: 100%; padding: 0.75rem; background: #2d2d30; border: 2px solid #ff9800; border-radius: 8px; color: #fff; font-size: 0.95rem; resize: vertical; font-family: inherit;"></textarea>
                                    <small style="color: #ff9800; font-size: 0.85rem; display: block; margin-top: 0.5rem;">
                                        ⚠️ Ces notes sont privées et ne seront JAMAIS affichées dans le PDF généré.
                                    </small>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Form Actions -->
                    <div class="form-actions" style="display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding-top: 1.5rem; border-top: 1px solid #3e3e42;">
                        <button type="button" class="btn-convert-bottom" onclick="showConvertDocumentTypeModalMRY()" style="background: #9c27b0; color: white; padding: 0.5rem 1rem; border: none; border-radius: 6px; cursor: pointer; font-weight: 500; font-size: 0.85rem; display: flex; align-items: center; gap: 0.3rem; transition: all 0.3s;" onmouseover="this.style.background='#7b1fa2'; this.style.transform='translateY(-2px)'" onmouseout="this.style.background='#9c27b0'; this.style.transform='translateY(0)'">
                            🔄 <span id="convertButtonTextMRY">Convertir</span>
                        </button>
                        <div style="display: flex; gap: 0.5rem; margin-left: auto;">
                            <button type="button" class="btn-secondary" onclick="router.navigate('/invoices-list-mry')" style="padding: 0.5rem 1rem; font-size: 0.85rem; display: flex; align-items: center; gap: 0.3rem;">
                                <span>← Annuler</span>
                            </button>
                            <button type="submit" class="btn-primary" style="padding: 0.5rem 1rem; font-size: 0.85rem; display: flex; align-items: center; gap: 0.3rem;">
                                <span>💾 Enregistrer</span>
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    `;
}

// Global variables for edit
let currentInvoiceIdMRY = null;
let productRowCounterEditMRY = 0;
let allClientsEditMRY = [];
let filteredClientsEditMRY = [];
let currentDocumentTypeMRY = null;
let currentNumeroOrderMRY = null;

// Drag and drop state
let dragModeEditMRY = false;
let draggedRowMRY = null;
let draggedIndexMRY = null;

// Load invoice data
async function loadInvoiceDataMRY(invoiceId) {
    try {
        const result = await window.electron.db.getInvoiceById(invoiceId);

        if (!result.success || !result.data) {
            throw new Error('Facture introuvable');
        }

        const invoice = result.data;

        // Store current document type and N° Order
        currentDocumentTypeMRY = invoice.document_type;
        currentNumeroOrderMRY = invoice.document_numero_Order?.trim() || invoice.document_numero_order?.trim() || null;

        // Fill client info
        document.getElementById('editClientNomMRY').value = invoice.client_nom;
        document.getElementById('editClientICEMRY').value = invoice.client_ice;
        document.getElementById('editClientIFMRY').value = invoice.client_if || '';

        // Fill document info
        const docTypeDisplay = invoice.document_type === 'facture' ? 'Facture' : 'Devis';
        document.getElementById('editDocumentTypeMRY').value = docTypeDisplay;
        console.log(`📅 [EDIT DATE DIAGNOSTIC] invoice.document_date raw from API: "${invoice.document_date}" (type: ${typeof invoice.document_date})`);
        const safeDateResult = window.safeDateString ? window.safeDateString(invoice.document_date) : (invoice.document_date ? invoice.document_date.split('T')[0] : '');
        console.log(`📅 [EDIT DATE DIAGNOSTIC] safeDateString result: "${safeDateResult}"`);
        document.getElementById('editDocumentDateMRY').value = safeDateResult;

        // Update convert button text
        const convertBtnText = invoice.document_type === 'facture' ? 'Convertir en Devis' : 'Convertir en Facture';
        const convertBtn = document.getElementById('convertButtonTextMRY');
        if (convertBtn) {
            convertBtn.textContent = convertBtnText;
        }

        // Fill document number
        const docNumero = invoice.document_type === 'facture' ? invoice.document_numero : invoice.document_numero_devis;
        document.getElementById('editDocumentNumeroMRY').value = docNumero || '';

        const label = invoice.document_type === 'facture' ? 'N° Facture' : 'N° Devis';
        document.getElementById('editDocumentNumeroLabelMRY').innerHTML = `${label} <span class="required">*</span>`;

        // Show Order field if facture
        if (invoice.document_type === 'facture') {
            document.getElementById('editFieldOrderMRY').style.display = 'block';
            document.getElementById('editDocumentNumeroOrderMRY').value = invoice.document_numero_Order || invoice.document_numero_order || '';
        } else {
            document.getElementById('editFieldOrderMRY').style.display = 'none';
        }

        // Fill TVA
        document.getElementById('editTvaRateMRY').value = invoice.tva_rate;

        // Load products
        const tbody = document.getElementById('editProductsTableBodyMRY');
        tbody.innerHTML = '';

        if (invoice.products && invoice.products.length > 0) {
            invoice.products.forEach(product => {
                addProductRowEditMRY(product);
            });
        }

        calculateTotalsEditMRY();

        // Load notes if any
        const noteResult = await window.electron.db.getNote(invoiceId);
        if (noteResult.success && noteResult.data) {
            const noteTextarea = document.getElementById('editInvoiceNotesMRY');
            if (noteTextarea) {
                noteTextarea.value = noteResult.data;
            }
        }

        // Show admin fields and load private notes if user is admin
        const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
        const isSuperUser = (currentUser.email === 'redouanerrebbahi99@gmail.com' || currentUser.can_auto_validate === true);
        
        if (isSuperUser) {
            const adminFields = document.getElementById('editAdminFieldsMRY');
            if (adminFields) {
                adminFields.style.display = 'block';
            }
            
            // Load private notes
            const privateNotesTextarea = document.getElementById('editInvoicePrivateNotesMRY');
            if (privateNotesTextarea && invoice.private_notes) {
                privateNotesTextarea.value = invoice.private_notes;
            }
        }

    } catch (error) {
        console.error('[MRY] Error loading invoice:', error);
        window.notify.error('Erreur', 'Impossible de charger la facture', 3000);
        router.navigate('/invoices-list-mry');
    }
}

// Add product row
window.addProductRowEditMRY = function (productData = null) {
    const tbody = document.getElementById('editProductsTableBodyMRY');
    const rowId = `edit-product-mry-${productRowCounterEditMRY++}`;

    const row = document.createElement('tr');
    row.id = rowId;
    row.setAttribute('draggable', 'false');

    row.innerHTML = `
        <td style="cursor: default; user-select: none; width: 20px; padding: 0.5rem 0.25rem; text-align: center; color: #444; font-size: 16px;" class="drag-handle" title="Activer Réorganiser pour glisser">
            ⋮⋮
        </td>
        <td style="width: 50%;">
            <textarea class="product-designation" rows="2" placeholder="Description du produit..." onkeydown="handleArrowNavigationEditMRY(event, '${rowId}', 1)">${productData ? productData.designation : ''}</textarea>
        </td>
        <td>
            <input type="text" class="product-quantity" placeholder="ex: 50 Kg, F, 10" value="${productData ? productData.quantite : ''}"
                   onchange="calculateRowTotalEditMRY('${rowId}')" onblur="calculateRowTotalEditMRY('${rowId}')"
                   onkeydown="handleArrowNavigationEditMRY(event, '${rowId}', 2)">
        </td>
        <td>
            <input type="number" class="product-price" step="any" placeholder="0.00" value="${productData ? smartFormatEditMRY(parseFloat(productData.prix_unitaire_ht)) : ''}"
                   onchange="calculateRowTotalEditMRY('${rowId}')" onblur="calculateRowTotalEditMRY('${rowId}')"
                   onkeydown="handleArrowNavigationEditMRY(event, '${rowId}', 3)">
        </td>
        <td>
            <span class="product-total">${productData ? smartFormatEditMRY(Number(productData.total_ht || 0)) : '0'} DH</span>
        </td>
        <td>
            <button type="button" class="btn-delete" onclick="deleteProductRowEditMRY('${rowId}')">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                    <path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0V6z"/>
                    <path fill-rule="evenodd" d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1v1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4H4.118zM2.5 3V2h11v1h-11z"/>
                </svg>
            </button>
        </td>
    `;

    row.addEventListener('dragstart', handleDragStartMRY);
    row.addEventListener('dragover', handleDragOverMRY);
    row.addEventListener('drop', handleDropMRY);
    row.addEventListener('dragend', handleDragEndMRY);

    const inputs = row.querySelectorAll('input, textarea');
    inputs.forEach(input => {
        input.addEventListener('mousedown', () => row.setAttribute('draggable', 'false'));
        input.addEventListener('blur', () => { if (dragModeEditMRY) row.setAttribute('draggable', 'true'); });
    });

    tbody.appendChild(row);

    if (dragModeEditMRY) {
        row.setAttribute('draggable', 'true');
        row.querySelector('.drag-handle').style.cursor = 'grab';
        row.querySelector('.drag-handle').style.color = '#888';
    }

    if (productData) {
        calculateRowTotalEditMRY(rowId);
    }
}

// Calculate row total
window.calculateRowTotalEditMRY = function (rowId) {
    const row = document.getElementById(rowId);
    const quantityInput = row.querySelector('.product-quantity');
    const priceInput = row.querySelector('.product-price');

    let quantityText = quantityInput.value.trim();

    if (quantityText.toUpperCase() === 'F') {
        quantityText = '1';
    }

    const quantity = quantityText.replace(/[^0-9.]/g, '');
    let price = parseFloat(priceInput.value) || 0;
    let qty = parseFloat(quantity) || 0;
    const total = qty * price;

    row.querySelector('.product-total').textContent = smartFormatEditMRY(total) + ' DH';
    calculateTotalsEditMRY();
}

// Delete product row
window.deleteProductRowEditMRY = function (rowId) {
    document.getElementById(rowId).remove();
    calculateTotalsEditMRY();
}

// Drag mode toggle
window.toggleDragModeMRY = function () {
    dragModeEditMRY = !dragModeEditMRY;
    const btn = document.getElementById('toggleDragMRY');
    const label = document.getElementById('toggleDragLabelMRY');
    const tbody = document.getElementById('editProductsTableBodyMRY');
    Array.from(tbody.querySelectorAll('tr')).forEach(row => {
        row.setAttribute('draggable', dragModeEditMRY ? 'true' : 'false');
        const handle = row.querySelector('.drag-handle');
        if (handle) {
            handle.style.cursor = dragModeEditMRY ? 'grab' : 'default';
            handle.style.color = dragModeEditMRY ? '#888' : '#444';
        }
    });
    if (dragModeEditMRY) {
        btn.style.background = '#4caf50'; btn.style.color = '#fff'; btn.style.borderColor = '#4caf50';
        label.textContent = 'Réorganiser: ON';
    } else {
        btn.style.background = '#3e3e42'; btn.style.color = '#aaa'; btn.style.borderColor = '#555';
        label.textContent = 'Réorganiser: OFF';
    }
}

// Drag and drop handlers
function handleDragStartMRY(e) {
    if (!dragModeEditMRY) return;
    draggedRowMRY = e.currentTarget;
    const rows = Array.from(document.getElementById('editProductsTableBodyMRY').querySelectorAll('tr'));
    draggedIndexMRY = rows.indexOf(draggedRowMRY);
    e.currentTarget.style.opacity = '0.5';
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', draggedIndexMRY);
}

function handleDragOverMRY(e) {
    if (!dragModeEditMRY) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const targetRow = e.target.closest('tr');
    if (targetRow && targetRow !== draggedRowMRY) targetRow.style.borderTop = '2px solid #4caf50';
}

function handleDropMRY(e) {
    if (!dragModeEditMRY) return;
    e.preventDefault(); e.stopPropagation();
    const targetRow = e.target.closest('tr');
    if (!targetRow || targetRow === draggedRowMRY) return;
    targetRow.style.borderTop = '';
    const tbody = document.getElementById('editProductsTableBodyMRY');
    const rows = Array.from(tbody.querySelectorAll('tr'));
    const dropIndex = rows.indexOf(targetRow);
    if (draggedIndexMRY === null || draggedIndexMRY === dropIndex) return;
    if (draggedIndexMRY < dropIndex) tbody.insertBefore(draggedRowMRY, targetRow.nextSibling);
    else tbody.insertBefore(draggedRowMRY, targetRow);
    calculateTotalsEditMRY();
}

function handleDragEndMRY(e) {
    e.currentTarget.style.opacity = '1';
    Array.from(document.getElementById('editProductsTableBodyMRY').querySelectorAll('tr')).forEach(r => r.style.borderTop = '');
    draggedRowMRY = null; draggedIndexMRY = null;
}

// Calculate totals
window.calculateTotalsEditMRY = function () {
    const rows = document.querySelectorAll('#editProductsTableBodyMRY tr');
    let totalHT = 0;

    rows.forEach(row => {
        const totalText = row.querySelector('.product-total').textContent;
        const cleanText = totalText.replace(/\s/g, '').replace(/,/g, '.').replace('DH', '').trim();
        const total = parseFloat(cleanText) || 0;
        totalHT += total;
    });

    const tvaInput = document.getElementById('editTvaRateMRY');
    let tvaRateValue = tvaInput.value;
    let tvaRate = parseFloat(tvaRateValue);

    // FIX: prevent year (2026) or huge numbers from breaking calculations
    if (isNaN(tvaRate) || tvaRate < 0 || tvaRate > 100) {
        console.warn('⚠️ [MRY EDIT] Invalid TVA Rate detected:', tvaRate, 'Resetting to 20');
        tvaRate = 20;
        tvaInput.value = '20';
    }

    const tvaRateFinal = tvaRate;
    const montantTVA = totalHT * (tvaRateFinal / 100);
    const totalTTC = totalHT + montantTVA;

    document.getElementById('editTotalHTMRY').textContent = totalHT.toFixed(2) + ' DH';
    document.getElementById('editMontantTVAMRY').textContent = montantTVA.toFixed(2) + ' DH';
    document.getElementById('editTotalTTCMRY').textContent = totalTTC.toFixed(2) + ' DH';
}

// Arrow key navigation
window.handleArrowNavigationEditMRY = function (event, currentRowId, currentCellIndex) {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
        return;
    }

    // Define currentElement
    const currentElement = event.target;

    // For number input, prevent up/down from changing value regardless of navigation
    if (currentElement.type === 'number') {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault(); // Prevent increment/decrement
        }
    }

    const currentRow = document.getElementById(currentRowId);
    const tbody = document.getElementById('editProductsTableBodyMRY');
    const allRows = Array.from(tbody.querySelectorAll('tr'));
    const currentRowIndex = allRows.indexOf(currentRow);

    let targetRow = null;
    let targetCellIndex = currentCellIndex;

    if (event.key === 'ArrowUp') {
        if (currentRowIndex > 0) {
            targetRow = allRows[currentRowIndex - 1];
            event.preventDefault();
        }
    } else if (event.key === 'ArrowDown') {
        if (currentRowIndex < allRows.length - 1) {
            targetRow = allRows[currentRowIndex + 1];
            event.preventDefault();
        } else {
            addProductRowEditMRY();
            setTimeout(() => {
                const newRows = Array.from(tbody.querySelectorAll('tr'));
                targetRow = newRows[newRows.length - 1];
                focusCellEditMRY(targetRow, targetCellIndex);
            }, 50);
            event.preventDefault();
            return;
        }
    } else if (event.key === 'ArrowLeft') {
        if (currentCellIndex > 1) {
            targetRow = currentRow;
            targetCellIndex = currentCellIndex - 1;
            event.preventDefault();
        }
    } else if (event.key === 'ArrowRight') {
        if (currentCellIndex < 3) {
            targetRow = currentRow;
            targetCellIndex = currentCellIndex + 1;
            event.preventDefault();
        }
    }

    if (targetRow) {
        focusCellEditMRY(targetRow, targetCellIndex);
    }
};

// Focus cell helper
function focusCellEditMRY(row, cellIndex) {
    const cells = row.querySelectorAll('td');
    if (cells[cellIndex]) {
        const input = cells[cellIndex].querySelector('textarea, input');
        if (input) {
            input.focus();
            if (input.type === 'text' || input.tagName === 'TEXTAREA') {
                const length = input.value.length;
                input.setSelectionRange(length, length);
            } else if (input.type === 'number') {
                input.select();
            }
        }
    }
}

// Client autocomplete
async function loadAllClientsEditMRY() {
    try {
        const result = await window.electron.db.getAllClients();
        if (result.success) {
            allClientsEditMRY = result.data;
        }
    } catch (error) {
        console.error('[MRY] Error loading clients:', error);
    }
}

window.searchClientsEditMRY = function (query) {
    const dropdown = document.getElementById('clientsDropdownEditMRY');
    if (!dropdown) return;

    if (!query || query.trim().length === 0) {
        filteredClientsEditMRY = allClientsEditMRY;
    } else {
        const searchTerm = query.toLowerCase().trim();
        filteredClientsEditMRY = allClientsEditMRY.filter(client =>
            (client.nom || '').toLowerCase().includes(searchTerm) ||
            (client.ice || '').toLowerCase().includes(searchTerm)
        );
    }
    displayClientsListEditMRY();
}

function displayClientsListEditMRY() {
    const dropdown = document.getElementById('clientsDropdownEditMRY');
    if (!dropdown) return;

    if (filteredClientsEditMRY.length === 0) {
        dropdown.innerHTML = '<div class="dropdown-item no-results">Aucun client trouvé</div>';
        dropdown.style.display = 'block';
        return;
    }

    dropdown.innerHTML = filteredClientsEditMRY.slice(0, 10).map(client => `
        <div class="dropdown-item" style="display: flex; justify-content: space-between; align-items: center;">
            <div style="flex: 1;" onmousedown="selectClientEditMRY('${client.nom.replace(/'/g, "\\'")}', '${client.ice}', '${client.client_if || ''}')">
                <div class="client-name">${client.nom}</div>
                <div class="client-ice">ICE: ${client.ice}</div>
            </div>
        </div>
    `).join('');
    dropdown.style.display = 'block';
}

window.showClientsListEditMRY = function () {
    if (allClientsEditMRY.length > 0) {
        filteredClientsEditMRY = allClientsEditMRY;
        displayClientsListEditMRY();
    }
}

window.hideClientsListEditMRY = function () {
    setTimeout(() => {
        const dropdown = document.getElementById('clientsDropdownEditMRY');
        if (dropdown) dropdown.style.display = 'none';
    }, 200);
}

window.selectClientEditMRY = function (nom, ice, clientIf) {
    document.getElementById('editClientNomMRY').value = nom;
    document.getElementById('editClientICEMRY').value = ice;
    document.getElementById('editClientIFMRY').value = clientIf || '';
    const dropdown = document.getElementById('clientsDropdownEditMRY');
    if (dropdown) dropdown.style.display = 'none';
}

// Handle form submission
async function handleEditInvoiceSubmitMRY(e) {
    e.preventDefault();

    // 🚀 High-Visibility Loading Overlay
    const overlay = document.createElement('div');
    overlay.id = 'global-loading-overlay-mry';
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.7);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        z-index: 99999;
        color: white;
        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    `;
    overlay.innerHTML = `
        <div style="margin-bottom: 20px;">
            <svg width="60" height="60" viewBox="0 0 50 50" style="animation: rotate 2s linear infinite;">
                <circle cx="25" cy="25" r="20" fill="none" stroke="#2196F3" stroke-width="5" stroke-dasharray="80, 200" stroke-dashoffset="0" stroke-linecap="round">
                    <animateTransform attributeName="transform" type="rotate" from="0 25 25" to="360 25 25" dur="1.5s" repeatCount="indefinite"/>
                </circle>
            </svg>
        </div>
        <h2 style="margin: 0; font-size: 1.5rem; font-weight: 600;">Enregistrement...</h2>
        <p style="margin: 10px 0 0; opacity: 0.8;">Veuillez patienter pendant le traitement de votre facture</p>
        <style>
            @keyframes rotate { 100% { transform: rotate(360deg); } }
        </style>
    `;
    document.body.appendChild(overlay);

    const submitBtn = e.target.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
        const documentNumeroValue = document.getElementById('editDocumentNumeroMRY').value;

        const currentUser = JSON.parse(localStorage.getItem('user'));

        const dateValueFromInput = document.getElementById('editDocumentDateMRY').value;
        console.log(`📅 [SAVE DATE DIAGNOSTIC] Date value from input field: "${dateValueFromInput}"`);

        const formData = {
            client: {
                nom: document.getElementById('editClientNomMRY').value,
                ICE: document.getElementById('editClientICEMRY').value,
                IF: document.getElementById('editClientIFMRY')?.value || ''
            },
            document: {
                type: currentDocumentTypeMRY,
                date: dateValueFromInput,
                // ✅ Add user tracking
                updated_by_user_id: currentUser?.id || null,
                updated_by_user_name: currentUser?.name || null,
                updated_by_user_email: currentUser?.email || null
                // ✅ Don't set validation_status to 'pending' for Admin edits
                // Regular users will have it set to 'pending' by backend logic
                // Admin edits will keep current validation_status (handled by backend)
            },
            products: [],
            totals: {
                total_ht: parseFloat(document.getElementById('editTotalHTMRY').textContent.replace(/\s/g, '').replace('DH', '').replace(',', '.')) || 0,
                tva_rate: isNaN(parseFloat(document.getElementById('editTvaRateMRY').value)) ? 20 : parseFloat(document.getElementById('editTvaRateMRY').value),
                montant_tva: parseFloat(document.getElementById('editMontantTVAMRY').textContent.replace(/\s/g, '').replace('DH', '').replace(',', '.')) || 0,
                total_ttc: parseFloat(document.getElementById('editTotalTTCMRY').textContent.replace(/\s/g, '').replace('DH', '').replace(',', '.')) || 0
            }
        };

        // Add private notes if admin
        const isSuperUser = (currentUser.email === 'redouanerrebbahi99@gmail.com' || currentUser.can_auto_validate === true);
        if (isSuperUser) {
            const privateNotesTextarea = document.getElementById('editInvoicePrivateNotesMRY');
            if (privateNotesTextarea) {
                formData.private_notes = privateNotesTextarea.value.trim();
            }
        }

        // Set document number
        if (currentDocumentTypeMRY === 'facture') {
            formData.document.numero = documentNumeroValue;
            formData.document.numero_devis = null;
        } else {
            formData.document.numero_devis = documentNumeroValue;
            formData.document.numero = null;
        }

        const numeroOrder = document.getElementById('editDocumentNumeroOrderMRY');
        const numeroOrderTrimmed = numeroOrder?.value?.trim();
        if (numeroOrderTrimmed) {
            formData.document.numero_Order = numeroOrderTrimmed;
        } else {
            formData.document.numero_Order = null;
        }

        // Collect products
        const rows = document.querySelectorAll('#editProductsTableBodyMRY tr');
        rows.forEach(row => {
            const designation = row.querySelector('.product-designation').value.trim();
            const quantityOriginal = row.querySelector('.product-quantity').value.trim();
            const price = parseFloat(row.querySelector('.product-price').value) || 0;

            let quantityForCalc = quantityOriginal;
            if (quantityForCalc.toUpperCase() === 'F') {
                quantityForCalc = '1';
            }

            const qty = parseFloat(quantityForCalc) || 0;
            const total_ht = qty * price;

            if (designation) {
                formData.products.push({
                    designation,
                    quantite: quantityOriginal || '0',
                    prix_unitaire_ht: price,
                    total_ht: total_ht
                });
            }
        });

        if (true) { // Always check for duplicates when editing
            const allInvoicesResult = await window.electron.db.getAllInvoices('MRY');
            if (allInvoicesResult.success) {
                const invoices = allInvoicesResult.data;
                const searchNum = (documentNumeroValue || '').toLowerCase().trim();

                // 1. Check main document number (excluding current invoice)
                const duplicateNumero = invoices.find(inv => {
                    if (Number(inv.id) === Number(currentInvoiceIdMRY)) return false;

                    if (currentDocumentTypeMRY === 'facture') {
                        return inv.document_type === 'facture' &&
                            inv.document_numero &&
                            inv.document_numero.toLowerCase().trim() === searchNum;
                    } else if (currentDocumentTypeMRY === 'devis') {
                        return inv.document_type === 'devis' &&
                            inv.document_numero_devis &&
                            inv.document_numero_devis.toLowerCase().trim() === searchNum;
                    }
                    return false;
                });

                if (duplicateNumero) {
                    const docLabel = currentDocumentTypeMRY === 'facture' ? 'Facture' : 'Devis';
                    throw new Error(`Le N° ${docLabel} "${documentNumeroValue}" existe déjà (Insensible à la casse)!`);
                }

                // 2. Check N° Order if provided (for facture)
                const orderVal = document.getElementById('editDocumentNumeroOrderMRY')?.value;
                if (currentDocumentTypeMRY === 'facture' && orderVal) {
                    const searchOrder = orderVal.toLowerCase().trim();
                    const duplicateOrder = invoices.find(inv =>
                        Number(inv.id) !== Number(currentInvoiceIdMRY) &&
                        (inv.document_numero_Order || inv.document_numero_order) &&
                        (inv.document_numero_Order || inv.document_numero_order).toLowerCase().trim() === searchOrder
                    );
                    if (duplicateOrder) {
                        throw new Error(`Le N° Order "${orderVal}" existe déjà (Insensible à la casse)`);
                    }
                }
            }
        }

        // Update invoice
        const result = await window.electron.db.updateInvoice(currentInvoiceIdMRY, formData);

        if (result.success) {
            // Save notes (even if empty to allow deletion)
            const noteTextarea = document.getElementById('editInvoiceNotesMRY');
            if (noteTextarea) {
                await window.electron.db.saveNote(currentInvoiceIdMRY, noteTextarea.value.trim());
            }

            // Add audit log entry for the update
            const user = JSON.parse(localStorage.getItem('user'));
            if (user && window.electron.db.addAuditLog) {
                try {
                    const changes = {
                        client: formData.client,
                        document: formData.document,
                        totals: formData.totals
                    };
                    await window.electron.db.addAuditLog(
                        currentInvoiceIdMRY,
                        'UPDATE',
                        user.id,
                        user.name,
                        user.email,
                        changes
                    );
                    console.log('✅ [AUDIT LOG MRY] Audit log entry added');
                } catch (auditError) {
                    console.error('❌ [AUDIT LOG MRY] Error adding audit log:', auditError);
                }
            }

            if (overlay) overlay.remove();
            window.notify.success('Succès', 'Facture mise à jour avec succès!', 3000);

            setTimeout(() => {
                router.navigate('/invoices-list-mry');
            }, 1000);
        } else {
            throw new Error(result.error);
        }
    } catch (error) {
        console.error('[MRY] Error updating invoice:', error);
        if (overlay) overlay.remove();
        window.notify.error('Erreur', error.message || 'Une erreur est survenue.', 5000);
        if (submitBtn) submitBtn.disabled = false;
    }
}

// Format invoice number
window.formatEditInvoiceNumberMRY = function (input) {
    let value = input.value.trim();

    // If empty, do nothing
    if (!value) return;

    // If already has slash, do nothing
    if (value.includes('/')) return;

    // Extract only numbers
    let numbers = value.replace(/[^0-9]/g, '');

    if (numbers) {
        const dateInput = document.getElementById('editDocumentDateMRY');
        let year = new Date().getFullYear();

        if (dateInput && dateInput.value) {
            const selectedDate = new Date(dateInput.value);
            year = selectedDate.getFullYear();
        }

        // Format: numbers/year (e.g., 123/2025) - NO MTT prefix
        input.value = `${numbers}/${year}`;
        input.style.color = '#4caf50';
        input.style.fontWeight = '600';
    }
}

// Convert document type
window.showConvertDocumentTypeModalMRY = async function () {
    const currentType = currentDocumentTypeMRY;
    const newType = currentType === 'facture' ? 'devis' : 'facture';
    const currentTypeText = currentType === 'facture' ? 'Facture' : 'Devis';
    const newTypeText = newType === 'facture' ? 'Facture' : 'Devis';

    const confirmMsg = `Voulez-vous vraiment convertir ce ${currentTypeText} en ${newTypeText} ?<br><br>Cela créera un nouveau document avec les mêmes produits.`;
    const confirmed = await showConfirmDialogMRY(confirmMsg);

    if (!confirmed) return;

    try {
        const result = await window.electron.db.getInvoiceById(currentInvoiceIdMRY);
        if (!result.success || !result.data) {
            throw new Error('Document introuvable');
        }

        const invoice = result.data;
        let currentNumero = currentType === 'facture' ? invoice.document_numero : invoice.document_numero_devis;

        // Use current number as prefill (user can modify if needed)
        const inputData = await showConvertInputModalMRY(newType, newTypeText, currentNumero);

        if (!inputData) {
            window.notify.warning('Annulé', 'Conversion annulée', 3000);
            return;
        }

        const { newNumero, newNumeroOrder, newDate } = inputData;

        // 🚀 High-Visibility Loading Overlay
        const overlay = document.createElement('div');
        overlay.id = 'global-loading-overlay-mry-convert';
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.7);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            z-index: 99999;
            color: white;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        `;
        overlay.innerHTML = `
            <div style="margin-bottom: 20px;">
                <svg width="60" height="60" viewBox="0 0 50 50" style="animation: rotate 2s linear infinite;">
                    <circle cx="25" cy="25" r="20" fill="none" stroke="#2196F3" stroke-width="5" stroke-dasharray="80, 200" stroke-dashoffset="0" stroke-linecap="round">
                        <animateTransform attributeName="transform" type="rotate" from="0 25 25" to="360 25 25" dur="1.5s" repeatCount="indefinite"/>
                    </circle>
                </svg>
            </div>
            <h2 style="margin: 0; font-size: 1.5rem; font-weight: 600;">Conversion en cours...</h2>
            <p style="margin: 10px 0 0; opacity: 0.8;">Veuillez patienter pendant la création du nouveau document</p>
            <style>
                @keyframes rotate { 100% { transform: rotate(360deg); } }
            </style>
        `;
        document.body.appendChild(overlay);

        // Check uniqueness
        const allInvoicesResult = await window.electron.db.getAllInvoices('MRY');
        if (allInvoicesResult.success) {
            const invoices = allInvoicesResult.data;
            const searchNewNum = (newNumero || '').toLowerCase().trim();

            const duplicateNumero = invoices.find(inv => {
                if (newType === 'facture') {
                    return inv.document_type === 'facture' &&
                        inv.document_numero &&
                        inv.document_numero.toLowerCase().trim() === searchNewNum;
                } else {
                    return inv.document_type === 'devis' &&
                        inv.document_numero_devis &&
                        inv.document_numero_devis.toLowerCase().trim() === searchNewNum;
                }
            });

            if (duplicateNumero) {
                if (overlay) overlay.remove();
                const label = newType === 'facture' ? 'N° Facture' : 'N° Devis';
                window.notify.error('Erreur', `Ce ${label} "${newNumero}" existe déjà (Insensible à la casse)`, 5000);
                return;
            }

            // Also check N° Order for converted facture
            if (newType === 'facture' && newNumeroOrder) {
                const searchOrder = newNumeroOrder.toLowerCase().trim();
                const duplicateOrder = invoices.find(inv =>
                    (inv.document_numero_Order || inv.document_numero_order) &&
                    (inv.document_numero_Order || inv.document_numero_order).toLowerCase().trim() === searchOrder
                );
                if (duplicateOrder) {
                    if (overlay) overlay.remove();
                    window.notify.error('Erreur', `Le N° Order "${newNumeroOrder}" existe déjà (Insensible à la casse)`, 5000);
                    return;
                }
            }
        }

        const user = JSON.parse(localStorage.getItem('user'));

        const newInvoiceData = {
            company_code: 'MRY',
            client: {
                nom: invoice.client_nom || '',
                ICE: invoice.client_ice || ''
            },
            document: {
                type: newType,
                date: newDate || invoice.document_date || (window.todayDateString ? window.todayDateString() : new Date().toISOString().split('T')[0]),
                numero: newType === 'facture' ? newNumero : null,
                numero_devis: newType === 'devis' ? newNumero : (currentType === 'devis' ? currentNumero : null),
                numero_Order: newType === 'facture' ? (newNumeroOrder || null) : null,
                created_by_user_id: user?.id || null,
                created_by_user_name: user?.name || null,
                created_by_user_email: user?.email || null,
                creation_method: 'converted',
                source_document_id: currentInvoiceIdMRY // Added for extra traceability
            },
            products: (invoice.products || []).map(p => ({
                designation: p.designation || '',
                quantite: p.quantite || 0,
                prix_unitaire_ht: p.prix_unitaire_ht || 0,
                total_ht: p.total_ht || 0
            })),
            totals: {
                total_ht: invoice.total_ht || 0,
                tva_rate: isNaN(parseFloat(invoice.tva_rate)) ? 20 : parseFloat(invoice.tva_rate),
                montant_tva: invoice.montant_tva || 0,
                total_ttc: invoice.total_ttc || 0
            }
        };

        const createResult = await window.electron.db.createInvoice(newInvoiceData, 'MRY');

        if (createResult.success) {
            if (overlay) overlay.remove();
            window.notify.success(
                'Succès',
                `${newTypeText} créé(e) avec succès à partir du ${currentTypeText}`,
                4000
            );

            setTimeout(() => {
                router.navigate('/invoices-list-mry');
            }, 1000);
        } else {
            if (overlay) overlay.remove();
            throw new Error(createResult.error || 'Erreur lors de la création du document');
        }
    } catch (error) {
        console.error('[MRY] Error converting invoice:', error);
        if (typeof overlay !== 'undefined' && overlay) overlay.remove();
        window.notify.error('Erreur', 'Erreur lors de la conversion: ' + error.message, 5000);
    }
}

// Confirm dialog
function showConfirmDialogMRY(message) {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.9);z-index:999998;display:flex;align-items:center;justify-content:center;';

        const dialog = document.createElement('div');
        dialog.style.cssText = 'background:#1e1e1e;border-radius:12px;padding:2rem;max-width:500px;width:90%;box-shadow:0 20px 60px rgba(0,0,0,0.8);';

        dialog.innerHTML = `
            <div style="text-align:center;margin-bottom:1.5rem;">
                <div style="font-size:3rem;margin-bottom:0.5rem;">⚠️</div>
                <h2 style="color:#fff;margin:0;font-size:1.3rem;">Confirmation</h2>
            </div>
            <p style="color:#ccc;text-align:center;line-height:1.6;margin-bottom:2rem;">${message}</p>
            <div style="display:flex;gap:1rem;">
                <button id="confirmNo" style="flex:1;padding:0.75rem;background:#3e3e42;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:1rem;font-weight:600;">
                    Annuler
                </button>
                <button id="confirmYes" style="flex:1;padding:0.75rem;background:#2196f3;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:1rem;font-weight:600;">
                    Confirmer
                </button>
            </div>
        `;

        overlay.appendChild(dialog);
        document.body.appendChild(overlay);

        document.getElementById('confirmYes').onclick = () => {
            overlay.remove();
            resolve(true);
        };

        document.getElementById('confirmNo').onclick = () => {
            overlay.remove();
            resolve(false);
        };
    });
}

// Convert input modal
function showConvertInputModalMRY(newType, newTypeLabel, prefillNumero = '') {
    return new Promise(async (resolve) => {
        let highestNumber = 'Aucun';
        try {
            const invoicesResult = await window.electron.db.getAllInvoices();
            if (invoicesResult.success && invoicesResult.data && invoicesResult.data.length > 0) {
                const currentYear = new Date().getFullYear();
                const invoices = invoicesResult.data;

                const extractNumber = (docNumber) => {
                    if (!docNumber) return 0;
                    const match = docNumber.toString().match(/\d+/);
                    return match ? parseInt(match[0], 10) : 0;
                };

                const isForYear = (docNumber, year) => {
                    if (!docNumber) return false;
                    return docNumber.toString().endsWith('/' + year) || docNumber.toString().endsWith(year.toString());
                };

                if (newType === 'facture') {
                    const factures = invoices.filter(inv => inv.document_type === 'facture' && inv.document_numero && isForYear(inv.document_numero, currentYear));
                    if (factures.length > 0) {
                        factures.sort((a, b) => extractNumber(b.document_numero) - extractNumber(a.document_numero));
                        highestNumber = factures[0].document_numero;
                    }
                } else if (newType === 'devis') {
                    const devisList = invoices.filter(inv => inv.document_type === 'devis' && inv.document_numero_devis && isForYear(inv.document_numero_devis, currentYear));
                    if (devisList.length > 0) {
                        devisList.sort((a, b) => extractNumber(b.document_numero_devis) - extractNumber(a.document_numero_devis));
                        highestNumber = devisList[0].document_numero_devis;
                    }
                }
            }
        } catch (error) {
            console.error('Error getting highest numbers for conversion:', error);
        }

        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;z-index:10000;';

        const container = document.createElement('div');
        container.style.cssText = 'background:#1e1e1e;border-radius:12px;padding:2.5rem;max-width:500px;width:90%;box-shadow:0 10px 40px rgba(0,0,0,0.5);';

        container.innerHTML = `
            <div style="text-align:center;margin-bottom:2rem;">
                <div style="font-size:3rem;margin-bottom:0.5rem;">🔄</div>
                <h2 style="color:#fff;margin:0;font-size:1.5rem;font-weight:600;">Convertir en ${newTypeLabel}</h2>
            </div>
            
            <div style="margin-bottom:2rem;">
                <label style="display:block;color:#2196F3;margin-bottom:0.75rem;font-weight:600;font-size:1.1rem;">${newType === 'facture' ? 'N° Facture' : 'N° Devis'}</label>
                <input type="text" id="convertInputMRY1" placeholder="Exemple: 548" value="${prefillNumero}"
                       style="width:100%;padding:1rem;background:#2d2d30;border:2px solid #3e3e42;border-radius:8px;color:#fff;font-size:1.1rem;box-sizing:border-box;outline:none;transition:all 0.3s;">
                <small style="color: #999; font-size: 0.85rem; display: block; margin-top: 0.5rem;">Ex: 123 → 123/2025</small>
                ${highestNumber !== 'Aucun' ? `<div style="margin-top:0.5rem;color:${newType === 'facture' ? '#4caf50' : '#9c27b0'};font-size:0.85rem;font-weight:500;">📌 Plus grand numéro actuel: ${highestNumber}</div>` : ''}
            </div>

            <div style="margin-bottom:2rem;">
                <label style="display:block;color:#2196F3;margin-bottom:0.75rem;font-weight:600;font-size:1.1rem;">Date</label>
                <input type="date" id="convertInputDateMRY" 
                       style="width:100%;padding:1rem;background:#2d2d30;border:2px solid #3e3e42;border-radius:8px;color:#fff;font-size:1.1rem;box-sizing:border-box;outline:none;transition:all 0.3s;"
                       value="${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}">
            </div>
            
            ${newType === 'facture' ? `
            <div style="margin-bottom:2rem;">
                <label style="display:block;color:#9e9e9e;margin-bottom:0.75rem;font-weight:500;font-size:1rem;">N° Order (optionnel)</label>
                <input type="text" id="convertInputMRY2" placeholder="Exemple: 555"
                       style="width:100%;padding:1rem;background:#2d2d30;border:2px solid #3e3e42;border-radius:8px;color:#fff;font-size:1.1rem;box-sizing:border-box;outline:none;transition:all 0.3s;">
            </div>
            ` : ''}
            
            <div style="display:flex;gap:1rem;margin-top:2rem;">
                <button id="convertBtnCancelMRY" style="flex:1;padding:1rem;background:#3e3e42;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:1.1rem;font-weight:600;transition:all 0.3s;">
                    Annuler
                </button>
                <button id="convertBtnConfirmMRY" style="flex:1;padding:1rem;background:#2196f3;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:1.1rem;font-weight:600;transition:all 0.3s;">
                    ✓ Confirmer
                </button>
            </div>
        `;

        overlay.appendChild(container);
        document.body.appendChild(overlay);

        const input1 = document.getElementById('convertInputMRY1');
        const input2 = document.getElementById('convertInputMRY2');
        const btnConfirm = document.getElementById('convertBtnConfirmMRY');
        const btnCancel = document.getElementById('convertBtnCancelMRY');

        setTimeout(() => input1?.focus(), 100);

        btnConfirm.onclick = () => {
            const newNumero = input1.value.trim();
            const newNumeroOrder = input2?.value.trim() || null;
            const newDate = document.getElementById('convertInputDateMRY').value;

            if (!newNumero) {
                window.notify.error('Erreur', 'Veuillez saisir un numéro de document', 3000);
                return;
            }

            if (!newDate) {
                window.notify.error('Erreur', 'Veuillez saisir une date', 3000);
                return;
            }

            overlay.remove();
            resolve({ newNumero, newNumeroOrder, newDate });
        };

        btnCancel.onclick = () => {
            overlay.remove();
            resolve(null);
        };
    });
}

// Initialize page
window.initEditInvoiceMRYPage = function () {
    console.log('🔄 [MRY] Initializing edit invoice page...');

    currentInvoiceIdMRY = localStorage.getItem('editInvoiceIdMRY');

    if (!currentInvoiceIdMRY) {
        window.notify.error('Erreur', 'Aucune facture sélectionnée', 3000);
        router.navigate('/invoices-list-mry');
        return;
    }

    setTimeout(() => {
        const form = document.getElementById('editInvoiceFormMRY');
        if (form) {
            form.addEventListener('submit', handleEditInvoiceSubmitMRY);
        }

        loadAllClientsEditMRY();
        loadInvoiceDataMRY(parseInt(currentInvoiceIdMRY));
    }, 100);
};

// ============================================
// NOTE: PDF functions are in invoices_list_mry.js
// Do NOT add PDF functions here - use the ones from invoices_list_mry.js
// ============================================
