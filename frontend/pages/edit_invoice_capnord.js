// Edit Invoice Page - CAP NORD CHANTIERS

// Dynamic decimal formatting - shows only the actual decimal digits
function smartFormatEditCapNord(num) {
    if (num === null || num === undefined || isNaN(num)) return '0';
    const n = parseFloat(num);
    return parseFloat(n.toFixed(10)).toString();
}

function EditInvoiceCapNordPage() {
    return `
        <div class="desktop-app">
            <div class="window-header">
                <div class="window-title">
                    <img src="assets/logos/capnord.png" class="header-logo" alt="CAP NORD CHANTIERS" data-asset="assets/logos/capnord.png">
                    <span>CAP NORD CHANTIERS - Modifier une facture</span>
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
                <form id="editInvoiceFormCapNord" class="invoice-form">
                    <!-- Section 1: Client Information -->
                    <div class="invoice-section">
                        <div class="section-header">
                            <h2>📦 Informations du client</h2>
                        </div>
                        <div class="section-body">
                            <div class="form-row" style="grid-template-columns: 2fr 1fr 1fr;">
                                <div class="form-field" style="position: relative;">
                                    <label>Nom du client <span class="required">*</span></label>
                                    <input type="text" id="editClientNomCapNord" placeholder="Rechercher ou saisir un client" 
                                           autocomplete="off" required oninput="searchClientsEditCapNord(this.value)" 
                                           onfocus="showClientsListEditCapNord()" onblur="hideClientsListEditCapNord()">
                                    <div id="clientsDropdownEditCapNord" class="clients-dropdown" style="display: none;"></div>
                                </div>
                                <div class="form-field">
                                    <label>N° ICE</label>
                                    <input type="text" id="editClientICECapNord" placeholder="Numéro ICE (optionnel)">
                                </div>
                                <div class="form-field">
                                    <label>IF</label>
                                    <input type="text" id="editClientIFCapNord" placeholder="Identifiant Fiscal (chiffres uniquement)" oninput="this.value = this.value.replace(/[^0-9]/g, '')">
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
                                    <input type="text" id="editDocumentTypeCapNord" readonly style="background: #2d2d30; cursor: not-allowed;">
                                </div>
                                <div class="form-field">
                                    <label>Date <span class="required">*</span></label>
                                    <input type="date" id="editDocumentDateCapNord" required>
                                </div>
                            </div>

                            <div class="form-row">
                                <div class="form-field">
                                    <label id="editDocumentNumeroLabelCapNord">N° Document <span class="required">*</span></label>
                                    <input type="text" id="editDocumentNumeroCapNord" required placeholder="Saisir les chiffres (ex: 1)" onblur="formatEditInvoiceNumberCapNord(this)">
                                    <small style="color: #999; font-size: 0.85rem; display: block; margin-top: 0.25rem;">Saisir uniquement les chiffres (ex: 1 → 01), le préfixe FCNC/DCNC et l'année seront ajoutés automatiquement</small>
                                </div>
                            </div>
                            
                            <div class="form-row" id="editFieldOrderCapNord" style="display: none;">
                                <div class="form-field" style="max-width: 50%;">
                                    <label>📋 N° Order <span style="color: #999; font-size: 0.85rem; font-weight: normal;">(optionnel)</span></label>
                                    <input type="text" id="editDocumentNumeroOrderCapNord" placeholder="Ex: 123" style="border: 1px solid #3e3e42;">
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
                                <button type="button" id="toggleDragCapNord" onclick="toggleDragModeCapNord()" title="Activer/Désactiver le glisser-déposer" style="background:#3e3e42; border:1px solid #555; color:#aaa; border-radius:6px; cursor:pointer; padding:0.4rem 0.8rem; font-size:0.85rem; display:flex; align-items:center; gap:0.4rem;">
                                    <span>⋮⋮</span><span id="toggleDragLabelCapNord">Réorganiser: OFF</span>
                                </button>
                                <button type="button" class="add-product-btn" onclick="addProductRowEditCapNord()">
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
                                    <tbody id="editProductsTableBodyCapNord">
                                        <!-- Products will be loaded here -->
                                    </tbody>
                                </table>
                            </div>

                            <!-- Summary -->
                            <div class="invoice-summary">
                                <div class="summary-row">
                                    <span>Total HT:</span>
                                    <span id="editTotalHTCapNord">0.00 DH</span>
                                </div>
                                <div class="summary-row">
                                    <span>TVA:</span>
                                    <div class="tva-input">
                                        <input type="number" id="editTvaRateCapNord" value="20" min="0" max="100" oninput="calculateTotalsEditCapNord()">
                                        <span>%</span>
                                    </div>
                                </div>
                                <div class="summary-row">
                                    <span>Montant TVA:</span>
                                    <span id="editMontantTVACapNord">0.00 DH</span>
                                </div>
                                <div class="summary-row total">
                                    <span>Total TTC:</span>
                                    <span id="editTotalTTCCapNord">0.00 DH</span>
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
                                <textarea id="editInvoiceNotesCapNord" rows="4" 
                                          placeholder="Ajoutez des notes ou remarques concernant cette facture..."
                                          style="width: 100%; padding: 0.75rem; background: #2d2d30; border: 2px solid #3e3e42; border-radius: 8px; color: #fff; font-size: 0.95rem; resize: vertical; font-family: inherit;"></textarea>
                                <small style="color: #999; font-size: 0.85rem; display: block; margin-top: 0.5rem;">
                                    Ces notes seront affichées dans le PDF sous le texte de clôture de la facture.
                                </small>
                            </div>

                            <!-- Private Notes (Admin Only) -->
                            <div id="editAdminFieldsCapNord" style="display: none; margin-top: 1.5rem;">
                                <div class="form-field">
                                    <label style="color: #ff9800;">🔒 Notes privées (usage interne uniquement)</label>
                                    <textarea id="editInvoicePrivateNotesCapNord" rows="3" 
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
                        <button type="button" class="btn-convert-bottom" onclick="showConvertDocumentTypeModalCN()" style="background: #9c27b0; color: white; padding: 0.5rem 1rem; border: none; border-radius: 6px; cursor: pointer; font-weight: 500; font-size: 0.85rem; display: flex; align-items: center; gap: 0.3rem; transition: all 0.3s;" onmouseover="this.style.background='#7b1fa2'; this.style.transform='translateY(-2px)'" onmouseout="this.style.background='#9c27b0'; this.style.transform='translateY(0)'">
                            🔄 <span id="convertButtonTextCapNord">Convertir</span>
                        </button>
                        <div style="display: flex; gap: 0.5rem; margin-left: auto;">
                            <button type="button" class="btn-secondary" onclick="router.navigate('/invoices-list-capnord')" style="padding: 0.5rem 1rem; font-size: 0.85rem; display: flex; align-items: center; gap: 0.3rem;">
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
let currentInvoiceIdCapNord = null;
let productRowCounterEditCapNord = 0;
let allClientsEditCapNord = [];
let filteredClientsEditCapNord = [];
let currentDocumentTypeCapNord = null;
let currentNumeroOrderCapNord = null; // Store original N° Order
// Drag and drop state
let dragModeEditCapNord = false;
let draggedRowCapNord = null;
let draggedIndexCapNord = null;

// Load invoice data
async function loadInvoiceDataCapNord(invoiceId) {
    try {
        const result = await window.electron.dbCapNord.getInvoiceById(invoiceId);

        if (!result.success || !result.data) {
            throw new Error('Facture introuvable');
        }

        const invoice = result.data;

        // Store current document type and N° Order
        currentDocumentTypeCapNord = invoice.document_type;
        currentNumeroOrderCapNord = invoice.document_numero_Order?.trim() || invoice.document_numero_order?.trim() || null;

        // Fill client info
        document.getElementById('editClientNomCapNord').value = invoice.client_nom;
        document.getElementById('editClientICECapNord').value = invoice.client_ice;
        document.getElementById('editClientIFCapNord').value = invoice.client_if || '';

        // Fill document info
        const docTypeDisplay = invoice.document_type === 'facture' ? 'Facture' : 'Devis';
        document.getElementById('editDocumentTypeCapNord').value = docTypeDisplay;
        document.getElementById('editDocumentDateCapNord').value = window.safeDateString ? window.safeDateString(invoice.document_date) : (invoice.document_date ? invoice.document_date.split('T')[0] : '');

        // Update convert button text
        const convertBtnText = invoice.document_type === 'facture' ? 'Convertir en Devis' : 'Convertir en Facture';
        const convertBtn = document.getElementById('convertButtonTextCapNord');
        if (convertBtn) {
            convertBtn.textContent = convertBtnText;
        }

        // Fill document number
        const docNumero = invoice.document_type === 'facture' ? invoice.document_numero : invoice.document_numero_devis;
        document.getElementById('editDocumentNumeroCapNord').value = docNumero || '';

        const label = invoice.document_type === 'facture' ? 'N° Facture' : 'N° Devis';
        document.getElementById('editDocumentNumeroLabelCapNord').innerHTML = `${label} <span class="required">*</span>`;

        // Show Order field if facture (always show for facture, even if empty)
        if (invoice.document_type === 'facture') {
            document.getElementById('editFieldOrderCapNord').style.display = 'block';
            document.getElementById('editDocumentNumeroOrderCapNord').value = invoice.document_numero_Order || invoice.document_numero_order || '';
        } else {
            document.getElementById('editFieldOrderCapNord').style.display = 'none';
        }

        // Fill TVA
        document.getElementById('editTvaRateCapNord').value = invoice.tva_rate;

        // Load products
        const tbody = document.getElementById('editProductsTableBodyCapNord');
        tbody.innerHTML = '';

        if (invoice.products && invoice.products.length > 0) {
            invoice.products.forEach(product => {
                addProductRowEditCapNord(product);
            });
        }

        calculateTotalsEditCapNord();

        // Load notes if any
        const noteResult = await window.electron.dbCapNord.getNote(invoiceId);
        if (noteResult.success && noteResult.data) {
            const noteTextarea = document.getElementById('editInvoiceNotesCapNord');
            if (noteTextarea) {
                noteTextarea.value = noteResult.data;
            }
        }

        // Show admin fields and load private notes if user is admin
        const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
        console.log('🔍 [EDIT CAPNORD] Current user:', currentUser);
        console.log('🔍 [EDIT CAPNORD] User email:', currentUser.email);
        console.log('🔍 [EDIT CAPNORD] can_auto_validate:', currentUser.can_auto_validate);
        
        const isSuperUser = (currentUser.email === 'redouanerrebbahi99@gmail.com' || currentUser.can_auto_validate === true);
        console.log('🔍 [EDIT CAPNORD] Is super user?', isSuperUser);
        
        if (isSuperUser) {
            const adminFields = document.getElementById('editAdminFieldsCapNord');
            console.log('🔍 [EDIT CAPNORD] Admin fields element:', adminFields);
            if (adminFields) {
                adminFields.style.display = 'block';
                console.log('✅ [EDIT CAPNORD] Admin fields shown');
            }
            
            // Load private notes
            const privateNotesTextarea = document.getElementById('editInvoicePrivateNotesCapNord');
            if (privateNotesTextarea && invoice.private_notes) {
                privateNotesTextarea.value = invoice.private_notes;
            }
        } else {
            console.log('❌ [EDIT CAPNORD] User is not admin - private notes hidden');
        }

    } catch (error) {
        console.error('[CAPNORD] Error loading invoice:', error);
        window.notify.error('Erreur', 'Impossible de charger la facture', 3000);
        router.navigate('/invoices-list-capnord');
    }
}

// Handle arrow key navigation in edit products table (Global)
window.handleArrowNavigationEditCapNord = function (event, currentRowId, currentCellIndex) {
    // Only handle arrow keys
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
    const tbody = document.getElementById('editProductsTableBodyCapNord');
    const allRows = Array.from(tbody.querySelectorAll('tr'));
    const currentRowIndex = allRows.indexOf(currentRow);

    let targetRow = null;
    let targetCellIndex = currentCellIndex;

    // Handle arrow keys
    if (event.key === 'ArrowUp') {
        // Move to row above
        if (currentRowIndex > 0) {
            targetRow = allRows[currentRowIndex - 1];
            event.preventDefault();
        }
    } else if (event.key === 'ArrowDown') {
        // Move to row below
        if (currentRowIndex < allRows.length - 1) {
            targetRow = allRows[currentRowIndex + 1];
            event.preventDefault();
        } else {
            // If on last row, add new row and move to it
            addProductRowEditCapNord();
            setTimeout(() => {
                const newRows = Array.from(tbody.querySelectorAll('tr'));
                targetRow = newRows[newRows.length - 1];
                focusCellEditCapNord(targetRow, targetCellIndex);
            }, 50);
            event.preventDefault();
            return;
        }
    } else if (event.key === 'ArrowLeft') {
        // Move to cell on the left
        if (currentCellIndex > 1) {
            targetRow = currentRow;
            targetCellIndex = currentCellIndex - 1;
            event.preventDefault();
        }
    } else if (event.key === 'ArrowRight') {
        // Move to cell on the right
        if (currentCellIndex < 3) { // 1=designation, 2=quantity, 3=price
            targetRow = currentRow;
            targetCellIndex = currentCellIndex + 1;
            event.preventDefault();
        }
    }

    // Focus the target cell
    if (targetRow) {
        focusCellEditCapNord(targetRow, targetCellIndex);
    }
};

// Helper function to focus a specific cell in edit row
function focusCellEditCapNord(row, cellIndex) {
    const cells = row.querySelectorAll('td');
    if (cells[cellIndex]) {
        const input = cells[cellIndex].querySelector('textarea, input');
        if (input) {
            input.focus();
            // For text inputs, move cursor to end
            if (input.type === 'text' || input.tagName === 'TEXTAREA') {
                const length = input.value.length;
                input.setSelectionRange(length, length);
            } else if (input.type === 'number') {
                input.select();
            }
        }
    }
}

// Add product row
window.addProductRowEditCapNord = function (productData = null) {
    const tbody = document.getElementById('editProductsTableBodyCapNord');
    const rowId = `edit-product-capnord-${productRowCounterEditCapNord++}`;

    const row = document.createElement('tr');
    row.id = rowId;
    row.setAttribute('draggable', 'false');

    row.innerHTML = `
        <td style="cursor: default; user-select: none; width: 20px; padding: 0.5rem 0.25rem; text-align: center; color: #444; font-size: 16px;" class="drag-handle" title="Activer Réorganiser pour glisser">
            ⋮⋮
        </td>
        <td style="width: 50%;">
            <textarea class="product-designation" rows="2" placeholder="Description du produit..." onkeydown="handleArrowNavigationEditCapNord(event, '${rowId}', 1)">${productData ? productData.designation : ''}</textarea>
        </td>
        <td>
            <input type="text" class="product-quantity" placeholder="ex: 50 Kg, F, 10" value="${productData ? productData.quantite : ''}"
                   onchange="calculateRowTotalEditCapNord('${rowId}')" onblur="calculateRowTotalEditCapNord('${rowId}')"
                   onkeydown="handleArrowNavigationEditCapNord(event, '${rowId}', 2)">
        </td>
        <td>
            <input type="number" class="product-price" step="any" placeholder="0.00" value="${productData ? smartFormatEditCapNord(parseFloat(productData.prix_unitaire_ht)) : ''}"
                   onchange="calculateRowTotalEditCapNord('${rowId}')" onblur="calculateRowTotalEditCapNord('${rowId}')"
                   onkeydown="handleArrowNavigationEditCapNord(event, '${rowId}', 3)">
        </td>
        <td>
            <span class="product-total">${productData ? smartFormatEditCapNord(parseFloat(productData.total_ht) || 0) : '0'} DH</span>
        </td>
        <td>
            <button type="button" class="btn-delete" onclick="deleteProductRowEditCapNord('${rowId}')">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                    <path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0V6z"/>
                    <path fill-rule="evenodd" d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1v1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4H4.118zM2.5 3V2h11v1h-11z"/>
                </svg>
            </button>
        </td>
    `;

    row.addEventListener('dragstart', handleDragStartCapNord);
    row.addEventListener('dragover', handleDragOverCapNord);
    row.addEventListener('drop', handleDropCapNord);
    row.addEventListener('dragend', handleDragEndCapNord);

    const inputs = row.querySelectorAll('input, textarea');
    inputs.forEach(input => {
        input.addEventListener('mousedown', () => row.setAttribute('draggable', 'false'));
        input.addEventListener('blur', () => { if (dragModeEditCapNord) row.setAttribute('draggable', 'true'); });
    });

    tbody.appendChild(row);

    if (dragModeEditCapNord) {
        row.setAttribute('draggable', 'true');
        row.querySelector('.drag-handle').style.cursor = 'grab';
        row.querySelector('.drag-handle').style.color = '#888';
    }

    if (productData) {
        calculateRowTotalEditCapNord(rowId);
    }
}

// Calculate row total
window.calculateRowTotalEditCapNord = function (rowId) {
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

    row.querySelector('.product-total').textContent = smartFormatEditCapNord(total) + ' DH';
    calculateTotalsEditCapNord();
}

// Delete product row
window.deleteProductRowEditCapNord = function (rowId) {
    document.getElementById(rowId).remove();
    calculateTotalsEditCapNord();
}

// Drag mode toggle
window.toggleDragModeCapNord = function () {
    dragModeEditCapNord = !dragModeEditCapNord;
    const btn = document.getElementById('toggleDragCapNord');
    const label = document.getElementById('toggleDragLabelCapNord');
    const tbody = document.getElementById('editProductsTableBodyCapNord');
    Array.from(tbody.querySelectorAll('tr')).forEach(row => {
        row.setAttribute('draggable', dragModeEditCapNord ? 'true' : 'false');
        const handle = row.querySelector('.drag-handle');
        if (handle) {
            handle.style.cursor = dragModeEditCapNord ? 'grab' : 'default';
            handle.style.color = dragModeEditCapNord ? '#888' : '#444';
        }
    });
    if (dragModeEditCapNord) {
        btn.style.background = '#2196f3'; btn.style.color = '#fff'; btn.style.borderColor = '#2196f3';
        label.textContent = 'Réorganiser: ON';
    } else {
        btn.style.background = '#3e3e42'; btn.style.color = '#aaa'; btn.style.borderColor = '#555';
        label.textContent = 'Réorganiser: OFF';
    }
}

// Drag and drop handlers
function handleDragStartCapNord(e) {
    if (!dragModeEditCapNord) return;
    draggedRowCapNord = e.currentTarget;
    const rows = Array.from(document.getElementById('editProductsTableBodyCapNord').querySelectorAll('tr'));
    draggedIndexCapNord = rows.indexOf(draggedRowCapNord);
    e.currentTarget.style.opacity = '0.5';
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', draggedIndexCapNord);
}

function handleDragOverCapNord(e) {
    if (!dragModeEditCapNord) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const targetRow = e.target.closest('tr');
    if (targetRow && targetRow !== draggedRowCapNord) targetRow.style.borderTop = '2px solid #2196f3';
}

function handleDropCapNord(e) {
    if (!dragModeEditCapNord) return;
    e.preventDefault(); e.stopPropagation();
    const targetRow = e.target.closest('tr');
    if (!targetRow || targetRow === draggedRowCapNord) return;
    targetRow.style.borderTop = '';
    const tbody = document.getElementById('editProductsTableBodyCapNord');
    const rows = Array.from(tbody.querySelectorAll('tr'));
    const dropIndex = rows.indexOf(targetRow);
    if (draggedIndexCapNord === null || draggedIndexCapNord === dropIndex) return;
    if (draggedIndexCapNord < dropIndex) tbody.insertBefore(draggedRowCapNord, targetRow.nextSibling);
    else tbody.insertBefore(draggedRowCapNord, targetRow);
    calculateTotalsEditCapNord();
}

function handleDragEndCapNord(e) {
    e.currentTarget.style.opacity = '1';
    Array.from(document.getElementById('editProductsTableBodyCapNord').querySelectorAll('tr')).forEach(r => r.style.borderTop = '');
    draggedRowCapNord = null; draggedIndexCapNord = null;
}

// Calculate totals
window.calculateTotalsEditCapNord = function () {
    const rows = document.querySelectorAll('#editProductsTableBodyCapNord tr');
    let totalHT = 0;

    rows.forEach(row => {
        const totalText = row.querySelector('.product-total').textContent;
        const cleanText = totalText.replace(/\s/g, '').replace(/,/g, '.').replace('DH', '').trim();
        const total = parseFloat(cleanText) || 0;
        totalHT += total;
    });

    const tvaRateValue = document.getElementById('editTvaRateCapNord').value;
    const tvaRate = tvaRateValue === '' ? 20 : (parseFloat(tvaRateValue) || 0);
    const montantTVA = totalHT * (tvaRate / 100);
    const totalTTC = totalHT + montantTVA;

    document.getElementById('editTotalHTCapNord').textContent = totalHT.toFixed(2) + ' DH';
    document.getElementById('editMontantTVACapNord').textContent = montantTVA.toFixed(2) + ' DH';
    document.getElementById('editTotalTTCCapNord').textContent = totalTTC.toFixed(2) + ' DH';
}

// Client autocomplete functions
async function loadAllClientsEditCapNord() {
    try {
        const result = await window.electron.dbCapNord.getAllClients();
        if (result.success) {
            allClientsEditCapNord = result.data;
        }
    } catch (error) {
        console.error('[CAPNORD] Error loading clients:', error);
    }
}

window.searchClientsEditCapNord = function (query) {
    const dropdown = document.getElementById('clientsDropdownEditCapNord');
    if (!dropdown) return;

    if (!query || query.trim().length === 0) {
        filteredClientsEditCapNord = allClientsEditCapNord;
    } else {
        const searchTerm = query.toLowerCase().trim();
        filteredClientsEditCapNord = allClientsEditCapNord.filter(client =>
            (client.nom || '').toLowerCase().includes(searchTerm) ||
            (client.ice || '').toLowerCase().includes(searchTerm)
        );
    }
    displayClientsListEditCapNord();
}

function displayClientsListEditCapNord() {
    const dropdown = document.getElementById('clientsDropdownEditCapNord');
    if (!dropdown) return;

    if (filteredClientsEditCapNord.length === 0) {
        dropdown.innerHTML = '<div class="dropdown-item no-results">Aucun client trouvé</div>';
        dropdown.style.display = 'block';
        return;
    }

    dropdown.innerHTML = filteredClientsEditCapNord.slice(0, 10).map(client => `
        <div class="dropdown-item" style="display: flex; justify-content: space-between; align-items: center;">
            <div style="flex: 1;" onmousedown="selectClientEditCapNord('${client.nom.replace(/'/g, "\\'")}', '${client.ice}', '${client.client_if || ''}')">
                <div class="client-name">${client.nom}</div>
                <div class="client-ice">ICE: ${client.ice}</div>
            </div>
            <button class="delete-client-btn" onclick="event.stopPropagation(); deleteClientEditCapNord(${client.id}, '${client.nom.replace(/'/g, "\\'")}');" 
                    style="background: #dc3545; color: white; border: none; padding: 0.4rem 0.5rem; border-radius: 4px; cursor: pointer; margin-left: 0.5rem; display: flex; align-items: center; justify-content: center;">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    <line x1="10" y1="11" x2="10" y2="17"></line>
                    <line x1="14" y1="11" x2="14" y2="17"></line>
                </svg>
            </button>
        </div>
    `).join('');
    dropdown.style.display = 'block';
}

window.showClientsListEditCapNord = function () {
    if (allClientsEditCapNord.length > 0) {
        filteredClientsEditCapNord = allClientsEditCapNord;
        displayClientsListEditCapNord();
    }
}

window.hideClientsListEditCapNord = function () {
    setTimeout(() => {
        const dropdown = document.getElementById('clientsDropdownEditCapNord');
        if (dropdown) dropdown.style.display = 'none';
    }, 200);
}

window.selectClientEditCapNord = function (nom, ice, clientIf) {
    document.getElementById('editClientNomCapNord').value = nom;
    document.getElementById('editClientICECapNord').value = ice;
    document.getElementById('editClientIFCapNord').value = clientIf || '';
    const dropdown = document.getElementById('clientsDropdownEditCapNord');
    if (dropdown) dropdown.style.display = 'none';
}

// Delete a client from edit mode
window.deleteClientEditCapNord = async function (clientId, clientName) {
    const confirmed = await customConfirm('Confirmation', `هل أنت متأكد من حذف الزبون "${clientName}"؟`, 'warning');
    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch(`http://localhost:3000/api/clients/${clientId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            window.notify.success('تم الحذف', `تم حذف الزبون "${clientName}" بنجاح`);
            // Reload clients list
            await loadClientsEditCapNord();
            // Refresh dropdown
            searchClientsEditCapNord(document.getElementById('editClientNomCapNord').value);
        } else {
            window.notify.error('خطأ', 'فشل حذف الزبون');
        }
    } catch (error) {
        console.error('Error deleting client:', error);
        window.notify.error('خطأ', 'حدث خطأ أثناء حذف الزبون');
    }
}

// Handle form submission
async function handleEditInvoiceSubmitCapNord(e) {
    e.preventDefault();

    // 🚀 High-Visibility Loading Overlay
    const overlay = document.createElement('div');
    overlay.id = 'global-loading-overlay-capnord';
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
        const documentNumeroInputCapNord = document.getElementById('editDocumentNumeroCapNord');
        // Make sure the number is saved in CAP NORD format (FCNC/DCNC + 2 digits + year)
        if (typeof window.formatEditInvoiceNumberCapNord === 'function') {
            window.formatEditInvoiceNumberCapNord(documentNumeroInputCapNord);
        }
        const documentNumeroValue = documentNumeroInputCapNord.value;

        const currentUser = JSON.parse(localStorage.getItem('user'));

        const formData = {
            company_code: 'CAPNORD',
            client: {
                nom: document.getElementById('editClientNomCapNord').value,
                ICE: document.getElementById('editClientICECapNord').value,
                IF: document.getElementById('editClientIFCapNord')?.value || ''
            },
            document: {
                type: currentDocumentTypeCapNord,
                date: document.getElementById('editDocumentDateCapNord').value,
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
                total_ht: parseFloat(document.getElementById('editTotalHTCapNord').textContent.replace(/\s/g, '').replace('DH', '').replace(',', '.')) || 0,
                tva_rate: isNaN(parseFloat(document.getElementById('editTvaRateCapNord').value)) ? 20 : parseFloat(document.getElementById('editTvaRateCapNord').value),
                montant_tva: parseFloat(document.getElementById('editMontantTVACapNord').textContent.replace(/\s/g, '').replace('DH', '').replace(',', '.')) || 0,
                total_ttc: parseFloat(document.getElementById('editTotalTTCCapNord').textContent.replace(/\s/g, '').replace('DH', '').replace(',', '.')) || 0
            }
        };

        // Add private notes if admin
        const isSuperUser = (currentUser.email === 'redouanerrebbahi99@gmail.com' || currentUser.can_auto_validate === true);
        if (isSuperUser) {
            const privateNotesTextarea = document.getElementById('editInvoicePrivateNotesCapNord');
            if (privateNotesTextarea) {
                formData.private_notes = privateNotesTextarea.value.trim();
            }
        }

        // Set document number in correct field based on type
        if (currentDocumentTypeCapNord === 'facture') {
            formData.document.numero = documentNumeroValue;
            formData.document.numero_devis = null;
        } else {
            formData.document.numero_devis = documentNumeroValue;
            formData.document.numero = null;
        }

        const numeroOrder = document.getElementById('editDocumentNumeroOrderCapNord');
        const numeroOrderTrimmed = numeroOrder?.value?.trim();
        if (numeroOrderTrimmed) {
            formData.document.numero_Order = numeroOrderTrimmed;
        } else {
            formData.document.numero_Order = null;
        }

        const rows = document.querySelectorAll('#editProductsTableBodyCapNord tr');
        rows.forEach(row => {
            const designation = row.querySelector('.product-designation').value.trim();
            const quantityOriginal = row.querySelector('.product-quantity').value.trim();
            const price = parseFloat(row.querySelector('.product-price').value) || 0;

            // For calculation: convert F to 1
            let quantityForCalc = quantityOriginal;
            if (quantityForCalc.toUpperCase() === 'F') {
                quantityForCalc = '1';
            }

            const qty = parseFloat(quantityForCalc) || 0;
            const total_ht = qty * price;

            if (designation) {
                formData.products.push({
                    designation,
                    quantite: quantityOriginal || '0',  // Save original value (F, 10 Kg, etc.)
                    prix_unitaire_ht: price,
                    total_ht: total_ht
                });
            }
        });

        // Get current invoice data to check what changed
        const currentInvoiceResult = await window.electron.dbCapNord.getInvoiceById(currentInvoiceIdCapNord);
        if (!currentInvoiceResult.success) {
            throw new Error('Impossible de charger les données actuelles de la facture');
        }
        const currentInvoice = currentInvoiceResult.data;

        // Get current document number based on type
        const currentNumero = currentDocumentTypeCapNord === 'facture'
            ? currentInvoice.document_numero
            : currentInvoice.document_numero_devis;

        // Get new document number from correct field
        const newNumero = currentDocumentTypeCapNord === 'facture'
            ? formData.document.numero
            : formData.document.numero_devis;

        // Check uniqueness using shared helper
        const isUnique = await window.checkDocumentNumberUniqueCapNord(
            currentDocumentTypeCapNord,
            newNumero,
            // Only pass order number if it's a facture and has a value
            currentDocumentTypeCapNord === 'facture' ? document.getElementById('editDocumentNumeroOrderCapNord')?.value : null,
            parseInt(currentInvoiceIdCapNord)
        );

        if (!isUnique) {
            if (overlay) overlay.remove();
            submitBtn.disabled = false;
            return;
        }

        const result = await window.electron.dbCapNord.updateInvoice(currentInvoiceIdCapNord, formData);

        if (result.success) {
            // Save notes (even if empty to allow deletion)
            const noteTextarea = document.getElementById('editInvoiceNotesCapNord');
            if (noteTextarea) {
                await window.electron.dbCapNord.saveNote(currentInvoiceIdCapNord, noteTextarea.value.trim());
            }

            // Add audit log entry for the update
            const user = JSON.parse(localStorage.getItem('user'));
            if (user && window.electron.dbCapNord.addAuditLog) {
                try {
                    const changes = {
                        client: formData.client,
                        document: formData.document,
                        totals: formData.totals
                    };
                    await window.electron.dbCapNord.addAuditLog(
                        currentInvoiceIdCapNord,
                        'UPDATE',
                        user.id,
                        user.name,
                        user.email,
                        JSON.stringify(changes)
                    );
                    console.log('✅ [AUDIT LOG CAPNORD] Audit log entry added');
                } catch (auditError) {
                    console.error('❌ [AUDIT LOG CAPNORD] Error adding audit log:', auditError);
                }
            }

            if (overlay) overlay.remove();
            window.notify.success('Succès', 'Facture mise à jour avec succès!', 3000);

            setTimeout(() => {
                router.navigate('/invoices-list-capnord');
            }, 1000);
        } else {
            throw new Error(result.error);
        }
    } catch (error) {
        console.error('[CAPNORD] Error updating invoice:', error);
        if (overlay) overlay.remove();
        window.notify.error('Erreur', error.message || 'Une erreur est سورvenue.', 5000);
        if (submitBtn) submitBtn.disabled = false;
    }
}

// Show input modal for conversion
function showConvertInputModalCapNord(newType, newTypeLabel, prefillNumero = '') {
    return new Promise(async (resolve) => {
        // Get highest number for the target type
        let highestNumber = 'Aucun';
        try {
            const invoicesResult = await window.electron.dbCapNord.getAllInvoices('CAPNORD');
            if (invoicesResult.success && invoicesResult.data && invoicesResult.data.length > 0) {
                const currentYear = new Date().getFullYear();
                const invoices = invoicesResult.data;

                // Helper function to extract numeric value
                const extractNumber = (docNumber) => {
                    if (!docNumber) return 0;
                    if (window.extractCapNordSequential) return window.extractCapNordSequential(docNumber);
                    const match = docNumber.toString().match(/\d+/);
                    return match ? parseInt(match[0], 10) : 0;
                };

                // Helper function to check if invoice belongs to a specific year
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
            <style>
                #convertInputCapNord1:focus, #convertInputCapNord2:focus {
                    border-color: #2196F3 !important;
                    background: #1e1e1e !important;
                }
            </style>
            <div style="text-align:center;margin-bottom:2rem;">
                <div style="font-size:3rem;margin-bottom:0.5rem;">🔄</div>
                <h2 style="color:#fff;margin:0;font-size:1.5rem;font-weight:600;">Convertir en ${newTypeLabel}</h2>
            </div>
            
            <div style="margin-bottom:2rem;">
                <label style="display:block;color:#2196F3;margin-bottom:0.75rem;font-weight:600;font-size:1.1rem;">${newType === 'facture' ? 'N° Facture' : 'N° Devis'}</label>
                <input type="text" id="convertInputCapNord1" placeholder="Exemple: 548" value="${prefillNumero}"
                       style="width:100%;padding:1rem;background:#2d2d30;border:2px solid #3e3e42;border-radius:8px;color:#fff;font-size:1.1rem;box-sizing:border-box;outline:none;transition:all 0.3s;"
                       onblur="formatEditInvoiceNumberCapNord(this)">
                <small style="color: #999; font-size: 0.85rem; display: block; margin-top: 0.25rem;">Saisir uniquement les chiffres (ex: 1 → 01), le préfixe FCNC/DCNC et l'année seront ajoutés automatiquement</small>
                ${highestNumber !== 'Aucun' ? `<div style="margin-top:0.5rem;color:${newType === 'facture' ? '#4caf50' : '#9c27b0'};font-size:0.85rem;font-weight:500;">📌 Plus grand numéro actuel: ${highestNumber}</div>` : ''}
            </div>

            <div style="margin-bottom:2rem;">
                <label style="display:block;color:#2196F3;margin-bottom:0.75rem;font-weight:600;font-size:1.1rem;">Date</label>
                <input type="date" id="convertInputDateCapNord" 
                       style="width:100%;padding:1rem;background:#2d2d30;border:2px solid #3e3e42;border-radius:8px;color:#fff;font-size:1.1rem;box-sizing:border-box;outline:none;transition:all 0.3s;"
                       value="${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}">
            </div>
            
            ${newType === 'facture' ? `
            <div style="margin-bottom:2rem;">
                <label style="display:block;color:#9e9e9e;margin-bottom:0.75rem;font-weight:500;font-size:1rem;">N° Order (optionnel)</label>
                <input type="text" id="convertInputCapNord2" placeholder="Exemple: 555"
                       style="width:100%;padding:1rem;background:#2d2d30;border:2px solid #3e3e42;border-radius:8px;color:#fff;font-size:1.1rem;box-sizing:border-box;outline:none;transition:all 0.3s;">
            </div>
            ` : ''}
            
            <div style="display:flex;gap:1rem;margin-top:2rem;">
                <button id="convertBtnCancelCapNord" style="flex:1;padding:1rem;background:#3e3e42;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:1.1rem;font-weight:600;transition:all 0.3s;">
                    Annuler
                </button>
                <button id="convertBtnConfirmCapNord" style="flex:1;padding:1rem;background:#2196f3;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:1.1rem;font-weight:600;transition:all 0.3s;">
                    ✓ Confirmer
                </button>
            </div>
        `;

        overlay.appendChild(container);
        document.body.appendChild(overlay);

        const input1 = document.getElementById('convertInputCapNord1');
        const input2 = document.getElementById('convertInputCapNord2');
        const btnConfirm = document.getElementById('convertBtnConfirmCapNord');
        const btnCancel = document.getElementById('convertBtnCancelCapNord');

        setTimeout(() => input1?.focus(), 100);

        btnConfirm.onclick = () => {
            // Make sure the number is in CAP NORD format even if the field was not blurred
            if (typeof window.formatEditInvoiceNumberCapNord === 'function') {
                window.formatEditInvoiceNumberCapNord(input1);
            }
            const newNumero = input1.value.trim();
            const newNumeroOrder = input2?.value.trim() || null;
            const newDate = document.getElementById('convertInputDateCapNord').value;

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

        // Removed overlay.onclick to prevent closing when clicking outside
        // Modal should only close via Cancel or Confirm buttons
    });
}

// Custom confirm dialog for CapNord
function showConfirmDialogCapNord(message) {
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

        // Removed overlay.onclick to prevent closing when clicking outside
        // Dialog should only close via Yes or No buttons
    });
}

// Convert invoice type - Create NEW document
window.showConvertDocumentTypeModalCN = async function () {
    console.log('🔄 [CONVERT CAPNORD] Starting conversion...');

    const currentType = currentDocumentTypeCapNord;
    const newType = currentType === 'facture' ? 'devis' : 'facture';
    const currentTypeText = currentType === 'facture' ? 'Facture' : 'Devis';
    const newTypeText = newType === 'facture' ? 'Facture' : 'Devis';

    const confirmMsg = `Voulez-vous vraiment convertir ce ${currentTypeText} en ${newTypeText} ?<br><br>Cela créera un nouveau document avec les mêmes produits.`;
    const confirmed = await showConfirmDialogCapNord(confirmMsg);

    if (!confirmed) return;

    try {
        // Get current invoice data
        const result = await window.electron.dbCapNord.getInvoiceById(currentInvoiceIdCapNord);
        if (!result.success || !result.data) {
            throw new Error('Document introuvable');
        }

        const invoice = result.data;

        // Get current document number
        let currentNumero = '';
        if (currentType === 'facture') {
            currentNumero = invoice.document_numero || '';
        } else if (currentType === 'devis') {
            currentNumero = invoice.document_numero_devis || '';
        }

        // Use current number as prefill (user can modify if needed)
        const inputData = await showConvertInputModalCapNord(newType, newTypeText, currentNumero);

        if (!inputData) {
            window.notify.warning('Annulé', 'Conversion annulée', 3000);
            return;
        }

        const { newNumero, newNumeroOrder, newDate } = inputData;

        // Check if numbers are unique
        const allInvoicesResult = await window.electron.dbCapNord.getAllInvoices('CAPNORD');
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
                const label = newType === 'facture' ? 'N° Facture' : 'N° Devis';
                window.notify.error('Erreur', `Ce ${label} "${newNumero}" existe déjà (Insensible à la casse)`, 5000);
                return;
            }

            if (newType === 'facture' && newNumeroOrder) {
                const searchOrder = newNumeroOrder.toLowerCase().trim();
                const duplicateOrder = invoices.find(inv => {
                    if (inv.document_type !== 'facture') return false;
                    const existingOrder = (inv.document_numero_Order || inv.document_numero_order || '').toLowerCase().trim();
                    return existingOrder && existingOrder === searchOrder;
                });

                if (duplicateOrder) {
                    window.notify.error('Erreur', `Le N° Order "${newNumeroOrder}" existe déjà (Insensible à la casse)`, 5000);
                    return;
                }
            }
        }

        // Prepare data for new document
        // Get current user info
        const user = JSON.parse(localStorage.getItem('user'));

        const newInvoiceData = {
            company_code: 'CAPNORD',
            client: {
                nom: invoice.client_nom || '',
                ICE: invoice.client_ice || ''
            },
            document: {
                type: newType,
                date: newDate || invoice.document_date || (window.todayDateString ? window.todayDateString() : new Date().toISOString().split('T')[0]),
                numero: newType === 'facture' ? newNumero : null,
                numero_devis: newType === 'devis' ? newNumero : (currentType === 'devis' ? currentNumero : null),
                numero_Order: newType === 'facture' ? newNumeroOrder : null,
                created_by_user_id: user?.id || null,
                created_by_user_name: user?.name || null,
                created_by_user_email: user?.email || null,
                creation_method: 'converted',
                source_document_id: currentInvoiceIdCapNord // Added for extra traceability
            },
            products: (invoice.products || []).map(p => ({
                designation: p.designation || '',
                quantite: p.quantite || 0,
                prix_unitaire_ht: p.prix_unitaire_ht || 0,
                total_ht: p.total_ht || 0
            })),
            totals: {
                total_ht: invoice.total_ht,
                tva_rate: isNaN(parseFloat(invoice.tva_rate)) ? 20 : parseFloat(invoice.tva_rate),
                montant_tva: invoice.montant_tva,
                total_ttc: invoice.total_ttc
            }
        };

        // 🚀 High-Visibility Loading Overlay
        const overlay = document.createElement('div');
        overlay.id = 'global-loading-overlay-capnord-convert';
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

        // Create new invoice
        const createResult = await window.electron.dbCapNord.createInvoice(newInvoiceData);

        // Remove loading overlay
        const loadingOverlay = document.getElementById('global-loading-overlay-capnord-convert');
        if (loadingOverlay) loadingOverlay.remove();

        if (createResult.success) {
            window.notify.success(
                'Succès',
                `${newTypeText} créé(e) avec succès à partir du ${currentTypeText}`,
                4000
            );

            // Navigate to invoices list
            setTimeout(() => {
                router.navigate('/invoices-list-capnord');
            }, 1500);
        } else {
            throw new Error(createResult.error);
        }

    } catch (error) {
        // Remove loading overlay on error too
        const loadingOverlay = document.getElementById('global-loading-overlay-capnord-convert');
        if (loadingOverlay) loadingOverlay.remove();

        console.error('[CAPNORD] Error converting invoice:', error);
        window.notify.error('Erreur', 'Erreur lors de la conversion: ' + error.message, 5000);
    }
}

// Format document number on blur - CAP NORD format: FCNC/DCNC + 2-digit number + year
// Used by the edit form (editDocumentNumeroCapNord) and the conversion modal (convertInputCapNord1)
window.formatEditInvoiceNumberCapNord = function (input) {
    if (!input) return;
    const value = (input.value || '').trim();
    if (!value) return;

    const isConvertInput = input.id === 'convertInputCapNord1';

    // Document type: conversion modal targets the opposite type of the current document
    let type = currentDocumentTypeCapNord || 'facture';
    if (isConvertInput) {
        type = (currentDocumentTypeCapNord === 'facture') ? 'devis' : 'facture';
    }

    // Year from the matching date field (YYYY-MM-DD), else current year
    const dateInput = document.getElementById(isConvertInput ? 'convertInputDateCapNord' : 'editDocumentDateCapNord');
    let year = new Date().getFullYear();
    if (dateInput && dateInput.value) {
        year = parseInt(String(dateInput.value).substring(0, 4), 10) || year;
    }

    const formatted = window.normalizeCapNordNumberInput
        ? window.normalizeCapNordNumberInput(value, type, year)
        : value;

    if (formatted) {
        input.value = formatted;
        input.style.color = '#4caf50';
        input.style.fontWeight = '600';
    }
}

// Initialize page
window.initEditInvoiceCapNordPage = function () {
    console.log('🔄 [CAPNORD] Initializing edit invoice page...');

    currentInvoiceIdCapNord = localStorage.getItem('editInvoiceIdCapNord');

    if (!currentInvoiceIdCapNord) {
        window.notify.error('Erreur', 'Aucune facture sélectionnée', 3000);
        router.navigate('/invoices-list-capnord');
        return;
    }

    setTimeout(() => {
        const form = document.getElementById('editInvoiceFormCapNord');
        if (form) {
            form.addEventListener('submit', handleEditInvoiceSubmitCapNord);
        }

        loadAllClientsEditCapNord();
        loadInvoiceDataCapNord(parseInt(currentInvoiceIdCapNord));
    }, 100);
};
