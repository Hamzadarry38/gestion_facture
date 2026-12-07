// Helper functions for CAP NORD CHANTIERS Invoice Creation

// ==================== CAP NORD NUMBERING ====================
// Facture: FCNC + number (min. 2 digits) + year  -> FCNC012026, FCNC022026 ...
// Devis:   DCNC + number (min. 2 digits) + year  -> DCNC012026, DCNC022026 ...
window.CAPNORD_FACTURE_PREFIX = 'FCNC';
window.CAPNORD_DEVIS_PREFIX = 'DCNC';

window.capnordPrefixForType = function (type) {
    return type === 'devis' ? window.CAPNORD_DEVIS_PREFIX : window.CAPNORD_FACTURE_PREFIX;
};

window.formatCapNordNumber = function (type, sequential, year) {
    const n = String(parseInt(sequential, 10) || 0).padStart(2, '0');
    return `${window.capnordPrefixForType(type)}${n}${year}`;
};

// Extract the sequential part: FCNC012026 -> 1, DCNC152026 -> 15
window.extractCapNordSequential = function (docNumber) {
    if (!docNumber) return 0;
    const m = String(docNumber).trim().match(/^(?:FCNC|DCNC)\s*(\d+)(\d{4})$/i);
    if (m) return parseInt(m[1], 10);
    const any = String(docNumber).match(/\d+/);
    return any ? parseInt(any[0], 10) : 0;
};

// Build the full number from what the user typed (digits only, or already formatted)
window.normalizeCapNordNumberInput = function (rawValue, type, year) {
    let value = String(rawValue || '').trim().toUpperCase();
    if (!value) return '';
    const full = value.match(/^(FCNC|DCNC)\s*(\d+)(\d{4})$/);
    if (full) {
        // Already formatted: make sure the prefix matches the document type, keep its year
        return `${window.capnordPrefixForType(type)}${full[2].padStart(2, '0')}${full[3]}`;
    }
    const digits = value.replace(/\D/g, '');
    if (!digits) return '';
    return `${window.capnordPrefixForType(type)}${digits.padStart(2, '0')}${year}`;
};
// ==================== END CAP NORD NUMBERING ====================

// Dynamic decimal formatting - shows only the actual decimal digits
function smartFormatCapNord(num) {
    if (num === null || num === undefined || isNaN(num)) return '0';
    const n = parseFloat(num);
    return parseFloat(n.toFixed(10)).toString();
}

// Handle document type change
window.handleDocumentTypeChangeCapNord = async function () {
    const type = document.getElementById('documentTypeCapNord').value;
    const container = document.getElementById('dynamicFieldsCapNord');

    if (!type) {
        container.innerHTML = '';
        return;
    }

    let suggestedNumber = '';
    let lastNumbers = {
        main: 'Aucun',
        order: 'Aucun'
    };

    try {
        // Get the last invoice from database (FRESH fetch from API)
        console.log('📡 [CAPNORD] Calling dbCapNord.getAllInvoices for type:', type);
        
        // Add a small delay to ensure any pending deletion completes on the server
        await new Promise(resolve => setTimeout(resolve, 100));
        
        const invoicesResult = await window.electron.dbCapNord.getAllInvoices('CAPNORD');
        console.log('📡 [CAPNORD] Server response:', invoicesResult.success, invoicesResult.data ? `${invoicesResult.data.length} invoices` : 'no data');
        
        // Log all invoice IDs for debugging stale data issues
        if (invoicesResult.success && invoicesResult.data) {
            const invoiceIds = invoicesResult.data.map(inv => inv.id).slice(0, 10);
            console.log('📡 [CAPNORD] First 10 invoice IDs from server:', invoiceIds);
        }
        
        if (invoicesResult.success && invoicesResult.data && invoicesResult.data.length > 0) {
            const invoices = invoicesResult.data;
            console.log('📋 [CAPNORD] Processing', invoices.length, 'invoices for type:', type);

            // Helper function to extract numeric value from document number
            const extractNumber = (docNumber) => {
                if (!docNumber) return 0;
                // CAP NORD format: FCNC012026 / DCNC012026 -> 1 (sequential number before year)
                return window.extractCapNordSequential(docNumber);
            };

            // Helper function to get max SEQUENTIAL NUMBER for a specific year (like stats.max)
            const getMaxSequentialForYear = (list, field, year) => {
                const yearStr = year.toString();
                const filtered = list.filter(inv => {
                    const val = inv[field];
                    return val && val.toString().endsWith(yearStr);
                });
                if (filtered.length === 0) return 0;
                
                // Extract all sequential numbers and find the maximum
                const sequentialNumbers = filtered.map(inv => extractNumber(inv[field]));
                const maxSequential = Math.max(...sequentialNumbers);
                
                console.log('🔍 [CAPNORD] Max sequential number found:', maxSequential);
                return maxSequential;
            };

            // Helper function to get max document for a specific year (original function)
            const getMaxForYear = (list, field, year) => {
                const yearStr = year.toString();
                const filtered = list.filter(inv => {
                    const val = inv[field];
                    return val && val.toString().endsWith(yearStr);
                });
                if (filtered.length === 0) return 'Aucun';
                
                // Sort by sequential number (extracted number) to get the real highest
                filtered.sort((a, b) => extractNumber(b[field]) - extractNumber(a[field]));
                
                // Return the document with the highest sequential number
                const maxDoc = filtered[0];
                console.log('🔍 [CAPNORD] Max document found:', maxDoc[field], 'Sequential number:', extractNumber(maxDoc[field]));
                return maxDoc[field];
            };

            const currentYear = new Date().getFullYear(); // Dynamic current year

            if (type === 'facture') {
                const factures = invoices.filter(inv => inv.document_type === 'facture' && inv.document_numero);
                
                console.log('📋 [CAPNORD FACTURES] Total factures found:', factures.length);
                
                // Log the last 5 facture numbers for debugging
                const lastFiveFactures = factures
                    .filter(inv => inv.document_numero)
                    .sort((a, b) => extractNumber(b.document_numero) - extractNumber(a.document_numero))
                    .slice(0, 5)
                    .map(inv => ({
                        id: inv.id,
                        numero: inv.document_numero,
                        sequential: extractNumber(inv.document_numero),
                        client: inv.client_nom
                    }));
                console.log('📋 [CAPNORD FACTURES] Last 5 factures by sequential number:', lastFiveFactures);
                
                // Get max sequential number (like stats.max in missing numbers modal)
                const maxSequential = getMaxSequentialForYear(factures, 'document_numero', currentYear);
                
                // Format as FCNC[number][year] for display
                if (maxSequential > 0) {
                    lastNumbers.main = window.formatCapNordNumber('facture', maxSequential, currentYear);
                    console.log('✅ [CAPNORD] Using max sequential number:', maxSequential, 'Formatted as:', lastNumbers.main);
                } else {
                    lastNumbers.main = 'Aucun';
                }

                // N° Order is free text (e.g. RMTBPO266062): no "largest number" hint for it
                lastNumbers.order = 'Aucun';

            } else if (type === 'devis') {
                const devisList = invoices.filter(inv => inv.document_type === 'devis' && inv.document_numero_devis);
                console.log('📋 [CAPNORD DEVIS] Found', devisList.length, 'devis in database');
                
                // Show the last 5 devis for debugging
                const lastFiveDevis = devisList
                    .filter(inv => inv.document_numero_devis)
                    .sort((a, b) => extractNumber(b.document_numero_devis) - extractNumber(a.document_numero_devis))
                    .slice(0, 5)
                    .map(inv => ({
                        id: inv.id,
                        numero: inv.document_numero_devis,
                        sequential: extractNumber(inv.document_numero_devis),
                        client: inv.client_nom
                    }));
                console.log('📋 [CAPNORD DEVIS] Last 5 devis by sequential number:', lastFiveDevis);
                
                // Show all devis numbers for debugging
                const devisNumbers = devisList.map(inv => inv.document_numero_devis).filter(num => num);
                console.log('📋 [CAPNORD DEVIS] All devis numbers:', devisNumbers.slice(0, 10)); // Show first 10
                
                // (The "999 duplicates" cleanup only concerned old MULTI data - disabled for CAP NORD)
                const suspiciousDevis = [];
                if (suspiciousDevis.length > 0) {
                    console.log('🚨 [CAPNORD DEVIS] Found', suspiciousDevis.length, 'suspicious devis with 999:');
                    suspiciousDevis.forEach((d, index) => {
                        console.log(`🚨 [CAPNORD DEVIS] Suspicious ${index + 1}:`, {
                            id: d.id,
                            numero: d.document_numero_devis,
                            client: d.client_nom,
                            date: d.document_date,
                            created_at: d.created_at
                        });
                    });
                    
                    // Show the exact devis that has sequential number 999
                    const devis999 = suspiciousDevis.find(d => extractNumber(d.document_numero_devis) === 999);
                    if (devis999) {
                        console.log('🎯 [CAPNORD DEVIS] THE CULPRIT - Devis with sequential 999:', {
                            id: devis999.id,
                            numero: devis999.document_numero_devis,
                            client: devis999.client_nom,
                            date: devis999.document_date,
                            sequential: extractNumber(devis999.document_numero_devis)
                        });
                        
                        // Offer to clean up duplicate devis - Show cleanup button in UI
                        console.log('🧹 [CAPNORD DEVIS] CLEANUP SUGGESTION: Found', suspiciousDevis.length, 'duplicate devis with MTT9992026');
                        console.log('🧹 [CAPNORD DEVIS] IDs to delete:', suspiciousDevis.map(d => d.id));
                        console.log('🧹 [CAPNORD DEVIS] Call window.cleanupDuplicateDevisCapNord() to remove these duplicates');
                        
                        // Show cleanup notification with button
                        if (!document.getElementById('cleanupNotificationCapNord')) {
                            const cleanupNotif = document.createElement('div');
                            cleanupNotif.id = 'cleanupNotificationCapNord';
                            cleanupNotif.style.cssText = `
                                position: fixed;
                                top: 20px;
                                right: 20px;
                                background: linear-gradient(135deg, #ff6b6b 0%, #ee5a6f 100%);
                                color: white;
                                padding: 1.5rem;
                                border-radius: 12px;
                                box-shadow: 0 8px 24px rgba(255, 107, 107, 0.3);
                                z-index: 9999;
                                max-width: 400px;
                                font-family: Arial, sans-serif;
                            `;
                            cleanupNotif.innerHTML = `
                                <div style="margin-bottom: 1rem;">
                                    <h3 style="margin: 0 0 0.5rem 0; font-size: 1.1rem;">🧹 Nettoyage nécessaire</h3>
                                    <p style="margin: 0 0 0.5rem 0; font-size: 0.95rem;">
                                        ${suspiciousDevis.length} devis dupliqués détectés (MTT9992026)
                                    </p>
                                    <p style="margin: 0; font-size: 0.85rem; opacity: 0.9;">
                                        Cliquez sur "Nettoyer" pour supprimer les doublons
                                    </p>
                                </div>
                                <div style="display: flex; gap: 0.5rem;">
                                    <button onclick="window.cleanupDuplicateDevisCapNord()" style="
                                        flex: 1;
                                        padding: 0.75rem;
                                        background: white;
                                        color: #ff6b6b;
                                        border: none;
                                        border-radius: 8px;
                                        cursor: pointer;
                                        font-weight: 600;
                                        transition: all 0.3s;
                                    " onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">
                                        ✅ Nettoyer
                                    </button>
                                    <button onclick="document.getElementById('cleanupNotificationCapNord').remove()" style="
                                        padding: 0.75rem 1rem;
                                        background: rgba(255,255,255,0.2);
                                        color: white;
                                        border: none;
                                        border-radius: 8px;
                                        cursor: pointer;
                                        transition: all 0.3s;
                                    " onmouseover="this.style.background='rgba(255,255,255,0.3)'" onmouseout="this.style.background='rgba(255,255,255,0.2)'">
                                        ✕
                                    </button>
                                </div>
                            `;
                            document.body.appendChild(cleanupNotif);
                        }
                    }
                }
                
                // Get max sequential number for devis (like stats.max in missing numbers modal)
                const maxDevisSequential = getMaxSequentialForYear(devisList, 'document_numero_devis', currentYear);
                
                // Format as DCNC[number][year] for display
                if (maxDevisSequential > 0) {
                    lastNumbers.main = window.formatCapNordNumber('devis', maxDevisSequential, currentYear);
                    console.log('✅ [CAPNORD DEVIS] Using max sequential number:', maxDevisSequential, 'Formatted as:', lastNumbers.main);
                } else {
                    lastNumbers.main = 'Aucun';
                }
            }
        } else {
            console.warn('⚠️ [CAPNORD] No invoices data received from server');
            console.log('⚠️ [CAPNORD] invoicesResult:', invoicesResult);
            if (!invoicesResult.success) {
                console.error('❌ [CAPNORD] Server returned error:', invoicesResult.error);
            }
        }
    } catch (error) {
        console.error('💥 [CAPNORD] Fatal error getting last numbers:', error);
        console.error('💥 [CAPNORD] Error stack:', error.stack);
    }

    let html = '<div class="form-row">';

    if (type === 'facture') {
        html += `
            <div class="form-field">
                <label>N° Facture<span class="required">*</span></label>
                <div style="display: flex; gap: 0.5rem; align-items: stretch;">
                    <input type="text" id="documentNumeroCapNord" placeholder="Saisir les chiffres (ex: 1)" required 
                           onblur="formatInvoiceNumberCapNord(this)" style="flex: 1;">
                    <button type="button" onclick="showMissingNumbersCapNord()" 
                            style="padding: 0.75rem 1rem; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #fff; border: none; border-radius: 8px; cursor: pointer; font-size: 1.1rem; transition: all 0.3s; box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3); display: flex; align-items: center; justify-content: center; min-width: 50px;"
                            onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 4px 12px rgba(102, 126, 234, 0.5)';"
                            onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 8px rgba(102, 126, 234, 0.3)';"
                            title="Voir les numéros manquants">
                        🔍
                    </button>
                </div>
                <small style="color: #999; font-size: 0.85rem;">Saisir uniquement les chiffres (ex: 1 → FCNC01${new Date().getFullYear()}), FCNC et l'année seront ajoutés automatiquement</small>
                ${lastNumbers.main !== 'Aucun' ? `<small style="color: #4caf50; font-size: 0.8rem; display: block; margin-top: 0.25rem;">📌 Plus grand numéro: ${lastNumbers.main}</small>` : ''}
            </div>
        `;
        html += '</div>';

        const selectedCapNordOrderPrefix = window.selectedCapNordOrderPrefix || window.capnordOrderPrefixes?.[0] || '';
        html += `
            <div class="form-row optional-field">
                <div class="toggle-container">
                    <label class="toggle-label">
                        <input type="checkbox" id="toggleOrderCapNord" onchange="toggleOptionalFieldCapNord('Order')">
                        <span class="toggle-switch"></span>
                        <span class="toggle-text">N° Order</span>
                    </label>
                </div>
                <div class="form-field" id="fieldOrderCapNord" style="display: none; position: relative;">
                    <label>N° Order</label>
                    <div style="display: flex; gap: 0.5rem; align-items: flex-start;">
                        <div style="position: relative; flex: 0 0 auto;">
                            <input type="text" id="capnordOrderPrefixInput" value="${selectedCapNordOrderPrefix}" placeholder="" 
                                   style="width: 80px; padding: 0.75rem; background: #2d2d30; border: 2px solid #3e3e42; border-radius: 8px; color: #fff; font-size: 1rem; outline: none; cursor: pointer; font-weight: 600;"
                                   readonly onclick="toggleCapNordOrderPrefixDropdown()">
                            <div id="capnordOrderPrefixDropdown" style="display: none; position: absolute; top: 100%; left: 0; background: linear-gradient(135deg, #1e1e1e 0%, #2d2d30 100%); border: 2px solid #2196f3; border-radius: 12px; margin-top: 0.5rem; box-shadow: 0 8px 24px rgba(33, 150, 243, 0.3), 0 0 0 1px rgba(33, 150, 243, 0.1); z-index: 1000; min-width: 200px; max-height: 350px; overflow: hidden;">
                                <div style="padding: 0.75rem 1rem; background: linear-gradient(90deg, #2196f3 0%, #1976d2 100%); border-bottom: 2px solid rgba(33, 150, 243, 0.3);">
                                    <h4 style="margin: 0; color: #fff; font-size: 0.95rem; font-weight: 600; letter-spacing: 0.5px;">📋 Choisir un Prefix</h4>
                                </div>
                                <div id="capnordOrderPrefixList" style="max-height: 200px; overflow-y: auto; padding: 0.5rem;"></div>
                                <div style="padding: 0.75rem; border-top: 2px solid rgba(33, 150, 243, 0.2); background: rgba(0,0,0,0.2);">
                                    <input type="text" id="newCapNordOrderPrefixInput" placeholder="Nouveau prefix (ex: ORD)" 
                                           style="width: 100%; padding: 0.65rem; background: #1e1e1e; border: 2px solid #3e3e42; border-radius: 6px; color: #fff; font-size: 0.9rem; outline: none; transition: all 0.3s;"
                                           onfocus="this.style.borderColor='#2196f3'; this.style.boxShadow='0 0 0 3px rgba(33, 150, 243, 0.1)';"
                                           onblur="this.style.borderColor='#3e3e42'; this.style.boxShadow='none';"
                                           onkeypress="if(event.key==='Enter'){addNewCapNordOrderPrefix(); event.preventDefault();}">
                                    <button type="button" onclick="addNewCapNordOrderPrefix()" 
                                            style="width: 100%; margin-top: 0.5rem; padding: 0.65rem; background: linear-gradient(90deg, #2196f3 0%, #1976d2 100%); color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 0.9rem; font-weight: 600; transition: all 0.3s; box-shadow: 0 2px 8px rgba(33, 150, 243, 0.3);"
                                            onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 4px 12px rgba(33, 150, 243, 0.4)';"
                                            onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 8px rgba(33, 150, 243, 0.3)';">
                                        ➕ Ajouter le Prefix
                                    </button>
                                </div>
                            </div>
                        </div>
                        <input type="text" id="documentNumeroOrderCapNord" placeholder="123" 
                               style="flex: 1; padding: 0.75rem; background: #2d2d30; border: 2px solid #3e3e42; border-radius: 8px; color: #fff; font-size: 1rem; outline: none;">
                    </div>
                    <small style="color: #999; font-size: 0.85rem; display: block; margin-top: 0.5rem;">Ex: 123 → <span id="capnordOrderPrefixExample"></span>123</small>
                    ${lastNumbers.order !== 'Aucun' ? `<small style="color: #2196f3; font-size: 0.8rem; display: block; margin-top: 0.25rem;">📌 Plus grand N° Order: ${lastNumbers.order}</small>` : ''}
                </div>
            </div>
        `;
    } else if (type === 'devis') {
        html += `
            <div class="form-field">
                <label>N° Devis <span class="required">*</span></label>
                <div style="display: flex; gap: 0.5rem; align-items: stretch;">
                    <input type="text" id="documentNumeroCapNord" placeholder="Saisir les chiffres (ex: 1)" required 
                           onblur="formatInvoiceNumberCapNord(this)" style="flex: 1;">
                    <button type="button" onclick="showMissingDevisNumbersCapNord()" 
                            style="padding: 0.75rem 1rem; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #fff; border: none; border-radius: 8px; cursor: pointer; font-size: 1.1rem; transition: all 0.3s; box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3); display: flex; align-items: center; justify-content: center; min-width: 50px;"
                            onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 4px 12px rgba(102, 126, 234, 0.5)';"
                            onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 8px rgba(102, 126, 234, 0.3)';"
                            title="Voir les numéros manquants">
                        🔍
                    </button>
                </div>
                <small style="color: #999; font-size: 0.85rem;">Saisir uniquement les chiffres (ex: 1 → DCNC01${new Date().getFullYear()}), DCNC et l'année seront ajoutés automatiquement</small>
                ${lastNumbers.main !== 'Aucun' ? `<small style="color: #9c27b0; font-size: 0.8rem; display: block; margin-top: 0.25rem;">📌 Plus grand numéro: ${lastNumbers.main}</small>` : ''}
            </div>
        `;
        html += '</div>';
    }

    container.innerHTML = html;
}

// Function to clean up duplicate devis with MTT9992026
window.cleanupDuplicateDevisCapNord = async function() {
    console.log('🧹 [CAPNORD CLEANUP] Starting cleanup of duplicate devis...');
    
    try {
        // Get all invoices to find duplicates
        const result = await window.electron.dbCapNord.getAllInvoices('CAPNORD');
        if (!result.success || !result.data) {
            console.error('❌ [CAPNORD CLEANUP] Failed to get invoices');
            return;
        }
        
        const invoices = result.data;
        const devisList = invoices.filter(inv => inv.document_type === 'devis' && inv.document_numero_devis);
        
        // Find all devis with MTT9992026
        const duplicateDevis = devisList.filter(inv => 
            inv.document_numero_devis && inv.document_numero_devis === 'MTT9992026'
        );
        
        console.log('🧹 [CAPNORD CLEANUP] Found', duplicateDevis.length, 'duplicate devis to delete');
        
        if (duplicateDevis.length === 0) {
            console.log('✅ [CAPNORD CLEANUP] No duplicates found, cleanup not needed');
            return;
        }
        
        // Delete each duplicate devis
        let deletedCount = 0;
        for (const devis of duplicateDevis) {
            try {
                console.log('🗑️ [CAPNORD CLEANUP] Deleting devis ID:', devis.id, 'Client:', devis.client_nom);
                const deleteResult = await window.electron.dbCapNord.deleteInvoice(devis.id);
                
                if (deleteResult.success) {
                    deletedCount++;
                    console.log('✅ [CAPNORD CLEANUP] Deleted devis ID:', devis.id);
                } else {
                    console.error('❌ [CAPNORD CLEANUP] Failed to delete devis ID:', devis.id, deleteResult.error);
                }
            } catch (error) {
                console.error('❌ [CAPNORD CLEANUP] Error deleting devis ID:', devis.id, error);
            }
        }
        
        console.log('🎉 [CAPNORD CLEANUP] Cleanup completed! Deleted', deletedCount, 'duplicate devis');
        
        if (deletedCount > 0) {
            window.notify.success('Nettoyage terminé', `${deletedCount} devis dupliqués supprimés`, 4000);
            
            // Refresh the page to update the numbers
            setTimeout(() => {
                window.location.reload();
            }, 2000);
        }
        
    } catch (error) {
        console.error('💥 [CAPNORD CLEANUP] Fatal error during cleanup:', error);
        window.notify.error('Erreur', 'Erreur lors du nettoyage: ' + error.message, 5000);
    }
}

// Format invoice/devis number on blur - add FCNC/DCNC prefix, 2-digit number and year suffix
window.formatInvoiceNumberCapNord = function (input) {
    const value = input.value.trim();
    if (!value) return;

    // استخراج السنة من حقل التاريخ بدلاً من السنة الحالية
    const dateInput = document.getElementById('documentDateCapNord');
    let year = new Date().getFullYear(); // القيمة الافتراضية
    if (dateInput && dateInput.value) {
        year = parseInt(String(dateInput.value).substring(0, 4), 10) || year;
    }

    const typeSelect = document.getElementById('documentTypeCapNord');
    const type = typeSelect ? typeSelect.value : 'facture';

    const formatted = window.normalizeCapNordNumberInput(value, type, year);
    if (formatted) {
        // Format: FCNC/DCNC + 2-digit number + year (ex: FCNC012026)
        input.value = formatted;
        input.style.color = '#4caf50';
        input.style.fontWeight = '600';
    }
}

window.useSuggestedNumberCapNord = function (number) {
    const input = document.getElementById('documentNumeroCapNord');
    if (input) {
        input.value = number;
        input.focus();
        input.style.background = 'rgba(102, 126, 234, 0.1)';
        input.style.borderColor = '#667eea';
        setTimeout(() => {
            input.style.background = '';
            input.style.borderColor = '';
        }, 1000);
    }
}

window.toggleOptionalFieldCapNord = function (fieldName) {
    const checkbox = document.getElementById(`toggle${fieldName}CapNord`);
    const field = document.getElementById(`field${fieldName}CapNord`);
    const input = document.getElementById(`documentNumero${fieldName}CapNord`);

    if (checkbox && checkbox.checked) {
        if (field) field.style.display = 'block';
        if (input) input.required = false;
    } else {
        if (field) field.style.display = 'none';
        if (input) {
            input.value = '';
            input.required = false;
        }
    }
}

window.autoFormatDocumentNumberOnBlurCapNord = function (input) {
    let value = input.value.trim();
    if (!value) return;
    if (value.includes('/')) return;
    let numbers = value.replace(/[^0-9]/g, '');
    if (numbers) {
        // استخراج السنة من حقل التاريخ بدلاً من السنة الحالية
        const dateInput = document.getElementById('documentDateCapNord');
        let year = new Date().getFullYear(); // القيمة الافتراضية

        if (dateInput && dateInput.value) {
            // استخراج السنة من التاريخ المختار (YYYY-MM-DD)
            const selectedDate = new Date(dateInput.value);
            year = selectedDate.getFullYear();
            console.log('📅 [AUTO FORMAT CAPNORD BLUR] Using year from date field:', year);
        } else {
            console.log('📅 [AUTO FORMAT CAPNORD BLUR] Using current year:', year);
        }

        input.value = `${numbers}/${year}`;
    }
}

// Auto-format N° Order - removed automatic /year addition
window.autoFormatOrderNumberCapNord = function (input) {
    // Just keep the value as entered by user
    input.value = input.value.trim();
}

// Handle arrow key navigation in products table (Global)
window.handleArrowNavigationCapNord = function (event, currentRowId, currentCellIndex) {
    // Only handle arrow keys
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
        return;
    }

    const currentRow = document.getElementById(currentRowId);
    const tbody = document.getElementById('productsTableBodyCapNord');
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
            addProductRowCapNord();
            setTimeout(() => {
                const newRows = Array.from(tbody.querySelectorAll('tr'));
                targetRow = newRows[newRows.length - 1];
                focusCellCapNord(targetRow, targetCellIndex);
            }, 50);
            event.preventDefault();
            return;
        }
    } else if (event.key === 'ArrowLeft') {
        // Move to cell on the left
        if (currentCellIndex > 0) {
            targetRow = currentRow;
            targetCellIndex = currentCellIndex - 1;
            event.preventDefault();
        }
    } else if (event.key === 'ArrowRight') {
        // Move to cell on the right
        if (currentCellIndex < 2) { // 0=designation, 1=quantity, 2=price
            targetRow = currentRow;
            targetCellIndex = currentCellIndex + 1;
            event.preventDefault();
        }
    }

    // Focus the target cell
    if (targetRow) {
        focusCellCapNord(targetRow, targetCellIndex);
    }
};

// Helper function to focus a specific cell in a row
function focusCellCapNord(row, cellIndex) {
    const cells = row.querySelectorAll('td');
    // cellIndex: 0=designation, 1=quantity, 2=price
    // But table has drag handle as first column, so add +1
    const actualIndex = cellIndex + 1;
    if (cells[actualIndex]) {
        const input = cells[actualIndex].querySelector('textarea, input');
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

let productRowCounterCapNord = 0;
let dragModeCreateCapNord = false;
let draggedRowCreateCapNord = null;
let draggedIndexCreateCapNord = null;

window.addProductRowCapNord = function () {
    const tbody = document.getElementById('productsTableBodyCapNord');
    const rowId = `product-capnord-${productRowCounterCapNord++}`;

    const row = document.createElement('tr');
    row.id = rowId;
    row.setAttribute('draggable', 'false');
    row.innerHTML = `
        <td style="cursor: default; user-select: none; width: 20px; padding: 0.5rem 0.25rem; text-align: center; color: #444; font-size: 16px;" class="drag-handle" title="Activer Réorganiser pour glisser">
            ⋮⋮
        </td>
        <td>
            <textarea class="product-designation" rows="2" placeholder="Description du produit..." onkeydown="handleArrowNavigationCapNord(event, '${rowId}', 0)"></textarea>
        </td>
        <td>
            <input type="text" class="product-quantity" placeholder="ex: 50 Kg, F, 10"
                   onchange="calculateRowTotalCapNord('${rowId}')" onblur="calculateRowTotalCapNord('${rowId}')"
                   onkeydown="handleArrowNavigationCapNord(event, '${rowId}', 1)">
        </td>
        <td>
            <input type="number" class="product-price" step="any" placeholder="0.00"
                   onchange="calculateRowTotalCapNord('${rowId}')" onblur="calculateRowTotalCapNord('${rowId}')"
                   onkeydown="handleArrowNavigationCapNord(event, '${rowId}', 2)">
        </td>
        <td>
            <span class="product-total">0.00 DH</span>
        </td>
        <td>
            <button type="button" class="btn-delete" onclick="deleteProductRowCapNord('${rowId}')">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                    <path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0V6z"/>
                    <path fill-rule="evenodd" d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1v1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4H4.118zM2.5 3V2h11v1h-11z"/>
                </svg>
            </button>
        </td>
    `;
    row.addEventListener('dragstart', handleDragStartCreateCapNord);
    row.addEventListener('dragover', handleDragOverCreateCapNord);
    row.addEventListener('drop', handleDropCreateCapNord);
    row.addEventListener('dragend', handleDragEndCreateCapNord);

    const inputs = row.querySelectorAll('input, textarea');
    inputs.forEach(input => {
        input.addEventListener('mousedown', () => row.setAttribute('draggable', 'false'));
        input.addEventListener('blur', () => { if (dragModeCreateCapNord) row.setAttribute('draggable', 'true'); });
    });

    tbody.appendChild(row);

    if (dragModeCreateCapNord) {
        row.setAttribute('draggable', 'true');
        row.querySelector('.drag-handle').style.cursor = 'grab';
        row.querySelector('.drag-handle').style.color = '#888';
    }
}

window.calculateRowTotalCapNord = function (rowId) {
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

    row.querySelector('.product-total').textContent = smartFormatCapNord(total) + ' DH';
    calculateTotalsCapNord();
}

window.deleteProductRowCapNord = function (rowId) {
    document.getElementById(rowId).remove();
    calculateTotalsCapNord();
}

// Drag mode toggle for create
window.toggleDragModeCreateCapNord = function () {
    dragModeCreateCapNord = !dragModeCreateCapNord;
    const btn = document.getElementById('toggleDragCreateCapNord');
    const label = document.getElementById('toggleDragLabelCreateCapNord');
    const tbody = document.getElementById('productsTableBodyCapNord');
    Array.from(tbody.querySelectorAll('tr')).forEach(row => {
        row.setAttribute('draggable', dragModeCreateCapNord ? 'true' : 'false');
        const handle = row.querySelector('.drag-handle');
        if (handle) {
            handle.style.cursor = dragModeCreateCapNord ? 'grab' : 'default';
            handle.style.color = dragModeCreateCapNord ? '#888' : '#444';
        }
    });
    if (dragModeCreateCapNord) {
        btn.style.background = '#2196f3'; btn.style.color = '#fff'; btn.style.borderColor = '#2196f3';
        label.textContent = 'Réorganiser: ON';
    } else {
        btn.style.background = '#3e3e42'; btn.style.color = '#aaa'; btn.style.borderColor = '#555';
        label.textContent = 'Réorganiser: OFF';
    }
}

// Drag and drop handlers for create
function handleDragStartCreateCapNord(e) {
    if (!dragModeCreateCapNord) return;
    draggedRowCreateCapNord = e.currentTarget;
    const rows = Array.from(document.getElementById('productsTableBodyCapNord').querySelectorAll('tr'));
    draggedIndexCreateCapNord = rows.indexOf(draggedRowCreateCapNord);
    e.currentTarget.style.opacity = '0.5';
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', draggedIndexCreateCapNord);
}

function handleDragOverCreateCapNord(e) {
    if (!dragModeCreateCapNord) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const targetRow = e.target.closest('tr');
    if (targetRow && targetRow !== draggedRowCreateCapNord) targetRow.style.borderTop = '2px solid #2196f3';
}

function handleDropCreateCapNord(e) {
    if (!dragModeCreateCapNord) return;
    e.preventDefault(); e.stopPropagation();
    const targetRow = e.target.closest('tr');
    if (!targetRow || targetRow === draggedRowCreateCapNord) return;
    targetRow.style.borderTop = '';
    const tbody = document.getElementById('productsTableBodyCapNord');
    const rows = Array.from(tbody.querySelectorAll('tr'));
    const dropIndex = rows.indexOf(targetRow);
    if (draggedIndexCreateCapNord === null || draggedIndexCreateCapNord === dropIndex) return;
    if (draggedIndexCreateCapNord < dropIndex) tbody.insertBefore(draggedRowCreateCapNord, targetRow.nextSibling);
    else tbody.insertBefore(draggedRowCreateCapNord, targetRow);
    calculateTotalsCapNord();
}

function handleDragEndCreateCapNord(e) {
    e.currentTarget.style.opacity = '1';
    Array.from(document.getElementById('productsTableBodyCapNord').querySelectorAll('tr')).forEach(r => r.style.borderTop = '');
    draggedRowCreateCapNord = null; draggedIndexCreateCapNord = null;
}

window.calculateTotalsCapNord = function () {
    const rows = document.querySelectorAll('#productsTableBodyCapNord tr');
    let totalHT = 0;

    rows.forEach(row => {
        const totalText = row.querySelector('.product-total').textContent;
        const cleanText = totalText.replace(/\s/g, '').replace(/,/g, '.').replace('DH', '').trim();
        const total = parseFloat(cleanText) || 0;
        totalHT += total;
    });

    const tvaRateValue = document.getElementById('tvaRateCapNord').value;
    const parsedTvaRate = parseFloat(tvaRateValue);
    // Accept 0 as valid TVA rate, only use 20 as default if empty or invalid
    const tvaRate = tvaRateValue === '' || isNaN(parsedTvaRate) ? 20 : parsedTvaRate;
    const montantTVA = totalHT * (tvaRate / 100);
    const totalTTC = totalHT + montantTVA;

    document.getElementById('totalHTCapNord').textContent = totalHT.toFixed(2) + ' DH';
    document.getElementById('montantTVACapNord').textContent = montantTVA.toFixed(2) + ' DH';
    document.getElementById('totalTTCCapNord').textContent = totalTTC.toFixed(2) + ' DH';
}

let selectedFilesCapNord = [];
let allClientsCapNord = [];
let filteredClientsCapNord = [];

async function loadAllClientsCapNord() {
    try {
        const result = await window.electron.dbCapNord.getAllClients();
        if (result.success) {
            allClientsCapNord = result.data;
        }
    } catch (error) {
        console.error('[CAPNORD] Error loading clients:', error);
    }
}

window.searchClientsCapNord = function (query) {
    const dropdown = document.getElementById('clientsDropdownCapNord');
    if (!dropdown) return;

    if (!query || query.trim().length === 0) {
        filteredClientsCapNord = allClientsCapNord;
    } else {
        const searchTerm = query.toLowerCase().trim();
        filteredClientsCapNord = allClientsCapNord.filter(client =>
            (client.nom || '').toLowerCase().includes(searchTerm) ||
            (client.ice || '').toLowerCase().includes(searchTerm)
        );
    }
    displayClientsListCapNord();
}

function displayClientsListCapNord() {
    const dropdown = document.getElementById('clientsDropdownCapNord');
    if (!dropdown) return;

    if (filteredClientsCapNord.length === 0) {
        dropdown.innerHTML = '<div class="dropdown-item no-results">Aucun client trouvé</div>';
        dropdown.style.display = 'block';
        return;
    }

    dropdown.innerHTML = filteredClientsCapNord.slice(0, 10).map(client => `
        <div class="dropdown-item" style="display: flex; justify-content: space-between; align-items: center;">
            <div style="flex: 1;" onmousedown="selectClientCapNord('${client.nom.replace(/'/g, "\\'")}', '${client.ice}', '${client.client_if || ''}')">
                <div class="client-name">${client.nom}</div>
                <div class="client-ice">ICE: ${client.ice}</div>
            </div>
            <button class="delete-client-btn" onclick="event.stopPropagation(); deleteClientCapNord(${client.id}, '${client.nom.replace(/'/g, "\\'")}');" 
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

window.showClientsListCapNord = function () {
    if (allClientsCapNord.length > 0) {
        filteredClientsCapNord = allClientsCapNord;
        displayClientsListCapNord();
    }
}

window.hideClientsListCapNord = function () {
    setTimeout(() => {
        const dropdown = document.getElementById('clientsDropdownCapNord');
        if (dropdown) dropdown.style.display = 'none';
    }, 200);
}

window.selectClientCapNord = function (nom, ice, clientIf) {
    document.getElementById('clientNomCapNord').value = nom;
    document.getElementById('clientICECapNord').value = ice;
    document.getElementById('clientIFCapNord').value = clientIf || '';
    const dropdown = document.getElementById('clientsDropdownCapNord');
    if (dropdown) dropdown.style.display = 'none';
}

// Show custom delete error modal for CAPNORD
function showDeleteErrorModalCapNord(clientName, errorMessage) {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.75);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        backdrop-filter: blur(4px);
        animation: fadeIn 0.2s ease-out;
    `;

    const isReferenceError = errorMessage.includes('referenced in existing invoices');

    const modal = document.createElement('div');
    modal.style.cssText = `
        background: linear-gradient(135deg, #2d2d30 0%, #1e1e1e 100%);
        border-radius: 16px;
        padding: 0;
        max-width: 500px;
        width: 90%;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
        border: 1px solid #ff4444;
        animation: slideUp 0.3s ease-out;
        overflow: hidden;
    `;

    modal.innerHTML = `
        <style>
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes slideUp {
                from { transform: translateY(30px); opacity: 0; }
                to { transform: translateY(0); opacity: 1; }
            }
            @keyframes pulse {
                0%, 100% { transform: scale(1); }
                50% { transform: scale(1.1); }
            }
        </style>
        <div style="background: linear-gradient(135deg, #ff4444 0%, #cc0000 100%); padding: 24px; text-align: center;">
            <div style="width: 64px; height: 64px; margin: 0 auto 16px; background: rgba(255, 255, 255, 0.2); border-radius: 50%; display: flex; align-items: center; justify-content: center; animation: pulse 2s infinite;">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
            </div>
            <h2 style="color: white; margin: 0; font-size: 24px; font-weight: 700;">تعذر حذف العميل</h2>
        </div>
        
        <div style="padding: 32px 24px;">
            <div style="background: rgba(255, 68, 68, 0.1); border: 1px solid rgba(255, 68, 68, 0.3); border-radius: 12px; padding: 20px; margin-bottom: 24px;">
                <div style="color: #fff; font-size: 16px; font-weight: 600; margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ff4444" stroke-width="2">
                        <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"></path>
                        <line x1="12" y1="9" x2="12" y2="13"></line>
                        <line x1="12" y1="17" x2="12.01" y2="17"></line>
                    </svg>
                    <span>العميل: ${clientName}</span>
                </div>
                ${isReferenceError ? `
                    <p style="color: #ccc; margin: 12px 0 0 0; line-height: 1.6; font-size: 14px;">
                        Impossible de supprimer ce client car il est lié à des factures existantes dans le système. Vous devez d'abord supprimer toutes les factures associées à ce client.
                    </p>
                ` : `
                    <p style="color: #ccc; margin: 12px 0 0 0; line-height: 1.6; font-size: 14px;">
                        ${errorMessage}
                    </p>
                `}
            </div>
            
            ${isReferenceError ? `
                <div style="background: rgba(74, 144, 226, 0.1); border: 1px solid rgba(74, 144, 226, 0.3); border-radius: 12px; padding: 16px; margin-bottom: 24px;">
                    <div style="display: flex; align-items: start; gap: 12px;">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4a90e2" stroke-width="2" style="flex-shrink: 0; margin-top: 2px;">
                            <circle cx="12" cy="12" r="10"></circle>
                            <line x1="12" y1="16" x2="12" y2="12"></line>
                            <line x1="12" y1="8" x2="12.01" y2="8"></line>
                        </svg>
                        <div style="color: #4a90e2; font-size: 13px; line-height: 1.5;">
                            <strong style="display: block; margin-bottom: 4px;">Conseil:</strong>
                            Vous pouvez afficher toutes les factures liées à ce client depuis la page de liste des factures, puis les supprimer si nécessaire.
                        </div>
                    </div>
                </div>
            ` : ''}
            
            <button onclick="this.closest('[style*=\\'position: fixed\\']').remove()" 
                    style="width: 100%; padding: 14px; background: linear-gradient(135deg, #4a90e2 0%, #357abd 100%); 
                           color: white; border: none; border-radius: 10px; font-size: 16px; font-weight: 600; 
                           cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 12px rgba(74, 144, 226, 0.3);"
                    onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 6px 16px rgba(74, 144, 226, 0.4)'"
                    onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 4px 12px rgba(74, 144, 226, 0.3)'">
                فهمت
            </button>
        </div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            overlay.remove();
        }
    });

    const escapeHandler = (e) => {
        if (e.key === 'Escape') {
            overlay.remove();
            document.removeEventListener('keydown', escapeHandler);
        }
    };
    document.addEventListener('keydown', escapeHandler);
}

// Delete a client
window.deleteClientCapNord = async function (clientId, clientName) {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.75);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        backdrop-filter: blur(4px);
        animation: fadeIn 0.2s ease-out;
    `;

    const modal = document.createElement('div');
    modal.style.cssText = `
        background: linear-gradient(135deg, #2d2d30 0%, #1e1e1e 100%);
        border-radius: 16px;
        padding: 0;
        max-width: 450px;
        width: 90%;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
        border: 1px solid #ff9800;
        animation: slideUp 0.3s ease-out;
        overflow: hidden;
    `;

    modal.innerHTML = `
        <div style="background: linear-gradient(135deg, #ff9800 0%, #f57c00 100%); padding: 24px; text-align: center;">
            <div style="width: 64px; height: 64px; margin: 0 auto 16px; background: rgba(255, 255, 255, 0.2); border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5">
                    <path d="M3 6h18"></path>
                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
                    <line x1="10" y1="11" x2="10" y2="17"></line>
                    <line x1="14" y1="11" x2="14" y2="17"></line>
                </svg>
            </div>
            <h2 style="color: white; margin: 0; font-size: 22px; font-weight: 700;">تأكيد الحذف</h2>
        </div>
        
        <div style="padding: 28px 24px;">
            <p style="color: #fff; font-size: 16px; margin: 0 0 20px 0; text-align: center; line-height: 1.6;">
                هل أنت متأكد من حذف العميل<br>
                <strong style="color: #ff9800; font-size: 18px;">"${clientName}"</strong>؟
            </p>
            
            <div style="background: rgba(255, 152, 0, 0.1); border: 1px solid rgba(255, 152, 0, 0.3); border-radius: 10px; padding: 14px; margin-bottom: 24px;">
                <p style="color: #ff9800; margin: 0; font-size: 13px; line-height: 1.5; text-align: center;">
                    ⚠️ تحذير: لا يمكن التراجع عن هذا الإجراء
                </p>
            </div>
            
            <div style="display: flex; gap: 12px;">
                <button id="cancelDeleteBtn" 
                        style="flex: 1; padding: 12px; background: #3e3e42; color: white; border: none; 
                               border-radius: 10px; font-size: 15px; font-weight: 600; cursor: pointer; 
                               transition: all 0.2s;"
                        onmouseover="this.style.background='#4e4e52'"
                        onmouseout="this.style.background='#3e3e42'">
                    إلغاء
                </button>
                <button id="confirmDeleteBtn" 
                        style="flex: 1; padding: 12px; background: linear-gradient(135deg, #ff4444 0%, #cc0000 100%); 
                               color: white; border: none; border-radius: 10px; font-size: 15px; font-weight: 600; 
                               cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 12px rgba(255, 68, 68, 0.3);"
                        onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 6px 16px rgba(255, 68, 68, 0.4)'"
                        onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 4px 12px rgba(255, 68, 68, 0.3)'">
                    حذف
                </button>
            </div>
        </div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    modal.querySelector('#cancelDeleteBtn').addEventListener('click', () => {
        overlay.remove();
    });

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            overlay.remove();
        }
    });

    modal.querySelector('#confirmDeleteBtn').addEventListener('click', async () => {
        overlay.remove();

        try {
            const result = await window.electron.dbCapNord.deleteClient(clientId);

            if (result.success) {
                window.notify.success('تم الحذف', `تم حذف الزبون "${clientName}" بنجاح`);
                await loadAllClientsCapNord();
                searchClientsCapNord(document.getElementById('clientNomCapNord').value);
            } else {
                showDeleteErrorModalCapNord(clientName, result.error || 'فشل حذف الزبون');
            }
        } catch (error) {
            console.error('Error deleting client:', error);
            showDeleteErrorModalCapNord(clientName, 'حدث خطأ أثناء حذف الزبون');
        }
    });
}

function initializeInvoiceFormCapNord() {
    setTimeout(() => {
        const dateInput = document.getElementById('documentDateCapNord');
        if (dateInput) {
            dateInput.value = (window.todayDateString ? window.todayDateString() : new Date().toISOString().split('T')[0]);
        }

        const form = document.getElementById('invoiceFormCapNord');
        if (form) {
            form.addEventListener('submit', handleInvoiceSubmitCapNord);
        }

        const fileInput = document.getElementById('fileInputCapNord');
        if (fileInput) {
            fileInput.addEventListener('change', handleFileSelectCapNord);
        }

        selectedFilesCapNord = [];
        loadAllClientsCapNord();
    }, 100);
}

function handleFileSelectCapNord(event) {
    const files = Array.from(event.target.files);
    const filesList = document.getElementById('filesListCapNord');

    files.forEach(file => {
        const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'application/pdf'];
        if (!validTypes.includes(file.type)) {
            window.notify.warning('Type de fichier non supporté', `Le fichier "${file.name}" n'est pas accepté.`, 4000);
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            window.notify.warning('Fichier trop volumineux', `Le fichier "${file.name}" dépasse 10MB`, 4000);
            return;
        }

        selectedFilesCapNord.push(file);

        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        fileItem.innerHTML = `
            <span class="file-icon">${file.type.includes('pdf') ? '📄' : '🖼️'}</span>
            <span class="file-name">${file.name}</span>
            <span class="file-size">${(file.size / 1024).toFixed(2)} KB</span>
            <button type="button" class="btn-delete-file" onclick="removeFileCapNord(${selectedFilesCapNord.length - 1})">✕</button>
        `;
        filesList.appendChild(fileItem);
    });

    event.target.value = '';
}

window.removeFileCapNord = function (index) {
    selectedFilesCapNord.splice(index, 1);
    updateFilesListCapNord();
};

function updateFilesListCapNord() {
    const filesList = document.getElementById('filesListCapNord');
    filesList.innerHTML = '';

    selectedFilesCapNord.forEach((file, index) => {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        fileItem.innerHTML = `
            <span class="file-icon">${file.type.includes('pdf') ? '📄' : '🖼️'}</span>
            <span class="file-name">${file.name}</span>
            <span class="file-size">${(file.size / 1024).toFixed(2)} KB</span>
            <button type="button" class="btn-delete-file" onclick="removeFileCapNord(${index})">✕</button>
        `;
        filesList.appendChild(fileItem);
    });
}

window.checkDocumentNumberUniqueCapNord = async function (type, numero, numeroOrder = null, excludeInvoiceId = null) {
    try {
        const result = await window.electron.dbCapNord.getAllInvoices('CAPNORD');
        if (!result.success) return true;

        let invoices = result.data;

        // Exclude current invoice if editing
        if (excludeInvoiceId) {
            invoices = invoices.filter(inv => Number(inv.id) !== Number(excludeInvoiceId));
        }

        const searchNum = (numero || '').toLowerCase().trim();

        if (type === 'facture') {
            const duplicateFacture = invoices.find(inv =>
                inv.document_type === 'facture' &&
                inv.document_numero &&
                inv.document_numero.toLowerCase().trim() === searchNum
            );
            if (duplicateFacture) {
                window.notify.error('Numéro de facture déjà utilisé', `Le N° Facture "${numero}" existe déjà (Insensible à la casse).`, 5000);
                return false;
            }

            if (numeroOrder) {
                const searchOrder = (numeroOrder || '').toLowerCase().trim();

                const duplicateOrder = invoices.find(inv => {
                    // Check both casing (API returns lowercase, Legacy might be different)
                    const invOrder = (inv.document_numero_Order || inv.document_numero_order || '').toLowerCase().trim();
                    return invOrder === searchOrder;
                });

                if (duplicateOrder) {
                    window.notify.error('Numéro de commande déjà utilisé', `Le N° Order "${numeroOrder}" existe déjà (Insensible à la casse).`, 5000);
                    return false;
                }
            }
        } else if (type === 'devis') {
            const duplicateDevis = invoices.find(inv =>
                inv.document_type === 'devis' &&
                inv.document_numero_devis &&
                inv.document_numero_devis.toLowerCase().trim() === searchNum
            );
            if (duplicateDevis) {
                window.notify.error('Numéro de devis déjà utilisé', `Le N° Devis "${numero}" existe déjà (Insensible à la casse).`, 5000);
                return false;
            }
        }

        return true;
    } catch (error) {
        console.error('[CAPNORD] Error checking document number:', error);
        return true;
    }
}

// Handle invoice submission for CAP NORD CHANTIERS
async function handleInvoiceSubmitCapNord(e) {
    e.preventDefault();

    // 🚀 High-Visibility Loading Overlay
    const overlay = document.createElement('div');
    overlay.id = 'global-loading-overlay-capnord-create';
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
        <p style="margin: 10px 0 0; opacity: 0.8;">Veuillez patienter pendant la création de votre facture</p>
        <style>
            @keyframes rotate { 100% { transform: rotate(360deg); } }
        </style>
    `;
    document.body.appendChild(overlay);

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<span>⏳ Enregistrement...</span>';
    submitBtn.disabled = true;

    try {
        // Get current user info
        const currentUser = JSON.parse(localStorage.getItem('user'));

        const formData = {
            company_code: 'CAPNORD',
            client: {
                nom: document.getElementById('clientNomCapNord').value,
                ICE: document.getElementById('clientICECapNord').value,
                IF: document.getElementById('clientIFCapNord')?.value || ''
            },
            document: {
                type: document.getElementById('documentTypeCapNord').value,
                date: document.getElementById('documentDateCapNord').value,
                numero: document.getElementById('documentNumeroCapNord')?.value || '',
                // 👤 Add user tracking
                created_by_user_id: currentUser?.id || null,
                created_by_user_name: currentUser?.name || 'Unknown',
                created_by_user_email: currentUser?.email || null,
                validation_status: (currentUser?.email === 'redouanerrebbahi99@gmail.com') ? 'validated' : 'pending'
            },
            products: [],
            totals: {
                total_ht: parseFloat(document.getElementById('totalHTCapNord').textContent.replace('DH', '').trim()) || 0,
                tva_rate: (() => {
                    const tvaValue = document.getElementById('tvaRateCapNord').value.trim();
                    const parsedTva = parseFloat(tvaValue);
                    const finalTva = (tvaValue === '' || isNaN(parsedTva)) ? 20 : parsedTva;
                    
                    // 🔍 DEBUG LOGS
                    console.log('🔍 [CAPNORD CREATE] TVA DEBUG:');
                    console.log('  - Raw value from input:', document.getElementById('tvaRateCapNord').value);
                    console.log('  - Trimmed value:', tvaValue);
                    console.log('  - Parsed TVA:', parsedTva);
                    console.log('  - Is NaN?:', isNaN(parsedTva));
                    console.log('  - Is empty?:', tvaValue === '');
                    console.log('  - Final TVA to save:', finalTva);
                    
                    return finalTva;
                })(),
                montant_tva: parseFloat(document.getElementById('montantTVACapNord').textContent.replace('DH', '').trim()) || 0,
                total_ttc: parseFloat(document.getElementById('totalTTCCapNord').textContent.replace('DH', '').trim()) || 0
            }
        };

        // Make sure the number is always saved in the FCNC/DCNC format (even if Enter was pressed before blur)
        {
            const docYear = parseInt(String(formData.document.date || '').substring(0, 4), 10) || new Date().getFullYear();
            const fullNumero = window.normalizeCapNordNumberInput(formData.document.numero, formData.document.type, docYear);
            if (fullNumero) {
                formData.document.numero = fullNumero;
                const numeroInput = document.getElementById('documentNumeroCapNord');
                if (numeroInput) numeroInput.value = fullNumero;
            }
        }

        const numeroOrder = document.getElementById('documentNumeroOrderCapNord');
        if (numeroOrder && numeroOrder.value) {
            // Add the selected prefix to the order number
            const prefix = window.selectedCapNordOrderPrefix;
            if (prefix) {
                formData.document.numero_Order = `${prefix}${numeroOrder.value}`;
            } else {
                formData.document.numero_Order = numeroOrder.value;
            }
        }

        const isUnique = await window.checkDocumentNumberUniqueCapNord(
            formData.document.type,
            formData.document.numero,
            formData.document.numero_Order
        );

        if (!isUnique) {
            if (overlay) overlay.remove();
            submitBtn.innerHTML = originalText;
            submitBtn.disabled = false;
            return;
        }

        if (formData.document.type === 'devis') {
            formData.document.numero_devis = formData.document.numero;
            delete formData.document.numero;
        }

        const rows = document.querySelectorAll('#productsTableBodyCapNord tr');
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

        const result = await window.electron.dbCapNord.createInvoice(formData);

        if (result.success) {
            const invoiceId = result.data.id;
            console.log('✅ Invoice saved with ID:', invoiceId);
            console.log('👤 Created by:', currentUser?.name || 'Unknown');

            // Save attachments if any
            if (selectedFilesCapNord.length > 0) {
                for (const file of selectedFilesCapNord) {
                    const arrayBuffer = await file.arrayBuffer();
                    const uint8Array = new Uint8Array(arrayBuffer);

                    // 1. Save to disk
                    const saveResult = await window.electron.attachments.save({
                        company: 'CAPNORD',
                        filename: file.name,
                        data: uint8Array
                    });

                    if (saveResult.success) {
                        // 2. Add to database with path
                        await window.electron.dbCapNord.addAttachment(
                            invoiceId,
                            file.name,
                            file.type,
                            null, // No BLOB
                            saveResult.filePath,
                            file.size
                        );
                    }
                }
            }

            // Save notes if any
            const noteText = document.getElementById('invoiceNotesCapNord')?.value?.trim();
            if (noteText) {
                await window.electron.dbCapNord.saveNote(invoiceId, noteText);
            }

            // Save featured status and private notes
            const isFeatured = document.getElementById('invoiceFeaturedCapNord')?.checked ? 1 : 0;
            const privateNotes = document.getElementById('invoicePrivateNotesCapNord')?.value?.trim() || '';
            
            if (isFeatured || privateNotes) {
                await window.electron.dbCapNord.updateInvoiceMetadata(invoiceId, {
                    is_featured: isFeatured,
                    private_notes: privateNotes
                });
            }

            if (overlay) overlay.remove();
            window.notify.success('Facture enregistrée avec succès!', `ID: ${invoiceId} - ${formData.client.nom}`, 4000);

            // Show payment modal for factures only
            if (formData.document.type === 'facture') {
                showPaymentModalCapNord(invoiceId, formData.client.nom);
            } else {
                setTimeout(() => {
                    router.navigate('/dashboard-capnord');
                }, 1000);
            }
        } else {
            throw new Error(result.error);
        }
    } catch (error) {
        console.error('[CAPNORD] Error saving invoice:', error);
        if (overlay) overlay.remove();
        window.notify.error('Erreur lors de l\'enregistrement', error.message || 'Une erreur est survenue.', 5000);
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

window.initCreateInvoiceCapNordPage = async function () {
    console.log('🔄 [CAPNORD] Initializing invoice form page...');

    // Show admin-only fields (Featured & Private Notes) for super users
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const isSuperUser = (user.email === 'redouanerrebbahi99@gmail.com' || user.can_auto_validate === true);
    const adminFields = document.getElementById('adminFieldsCapNord');
    if (adminFields && isSuperUser) {
        adminFields.style.display = 'block';
    }

    initializeInvoiceFormCapNord();

    // Load and display last invoice number after DOM is ready
    setTimeout(async () => {
        try {
            const result = await window.electron.dbCapNord.getAllInvoices('CAPNORD');
            console.log('📋 [CAPNORD] Last invoice result:', result);

            if (result.success && result.data && result.data.length > 0) {
                const lastInvoice = result.data[0]; // Already sorted by created_at DESC
                const lastNumber = lastInvoice.document_numero || lastInvoice.document_numero_devis || 'N/A';

                console.log('📋 [CAPNORD] Last invoice number:', lastNumber);

                const infoDiv = document.getElementById('lastInvoiceInfoCapNord');
                const numberSpan = document.getElementById('lastInvoiceNumberCapNord');

                console.log('📋 [CAPNORD] Elements found:', { infoDiv: !!infoDiv, numberSpan: !!numberSpan });

                if (infoDiv && numberSpan) {
                    numberSpan.textContent = lastNumber;
                    infoDiv.style.display = 'block';
                    console.log('✅ [CAPNORD] Last invoice number displayed');
                }
            }
        } catch (error) {
            console.error('❌ [CAPNORD] Error loading last invoice:', error);
        }
    }, 100);
};

// ==================== CAPNORD ORDER PREFIX FUNCTIONS ====================

// Initialize prefixes for CAPNORD Order (Global)
if (!window.capnordOrderPrefixes) {
    window.capnordOrderPrefixes = [];
    window.selectedCapNordOrderPrefix = null;
    window.capnordOrderPrefixesLoaded = false;
}

// Toggle CAPNORD order prefix dropdown (Global)
window.toggleCapNordOrderPrefixDropdown = async function () {
    const dropdown = document.getElementById('capnordOrderPrefixDropdown');
    if (!dropdown) return;

    if (dropdown.style.display === 'none') {
        await loadCapNordOrderPrefixesFromDB();
        renderCapNordOrderPrefixList();
        dropdown.style.display = 'block';
    } else {
        dropdown.style.display = 'none';
    }
}

// Render CAPNORD order prefix list (Global)
window.renderCapNordOrderPrefixList = function () {
    const listContainer = document.getElementById('capnordOrderPrefixList');
    if (!listContainer) return;

    // Add "No Prefix" option at the beginning
    const noPrefixOption = `
        <div onclick="selectCapNordOrderPrefix('')" 
             style="margin: 0.35rem; padding: 0.75rem 1rem; cursor: pointer; border-radius: 8px; transition: all 0.3s; color: #fff; display: flex; justify-content: space-between; align-items: center; background: ${'' === window.selectedCapNordOrderPrefix ? 'linear-gradient(90deg, #9c27b0 0%, #7b1fa2 100%)' : 'rgba(255,255,255,0.05)'}; border: 2px solid ${'' === window.selectedCapNordOrderPrefix ? '#9c27b0' : 'transparent'}; box-shadow: ${'' === window.selectedCapNordOrderPrefix ? '0 2px 8px rgba(156, 39, 176, 0.3)' : 'none'};"
             onmouseover="if('' !== window.selectedCapNordOrderPrefix) { this.style.background='rgba(156, 39, 176, 0.2)'; this.style.borderColor='#9c27b0'; this.style.transform='translateX(5px)'; }" 
             onmouseout="if('' !== window.selectedCapNordOrderPrefix) { this.style.background='rgba(255,255,255,0.05)'; this.style.borderColor='transparent'; this.style.transform='translateX(0)'; }">
            <div style="display: flex; align-items: center; gap: 0.75rem;">
                <span style="font-size: 1.2rem;">${'' === window.selectedCapNordOrderPrefix ? '✓' : '🚫'}</span>
                <span style="font-weight: ${'' === window.selectedCapNordOrderPrefix ? '700' : '500'}; font-size: 1rem; letter-spacing: 1px; font-style: italic; color: #9c27b0;">Sans Prefix</span>
            </div>
        </div>
    `;

    listContainer.innerHTML = noPrefixOption + window.capnordOrderPrefixes.map((prefix, index) => `
        <div onclick="selectCapNordOrderPrefix('${prefix}')" 
             style="margin: 0.35rem; padding: 0.75rem 1rem; cursor: pointer; border-radius: 8px; transition: all 0.3s; color: #fff; display: flex; justify-content: space-between; align-items: center; background: ${prefix === window.selectedCapNordOrderPrefix ? 'linear-gradient(90deg, #2196f3 0%, #1976d2 100%)' : 'rgba(255,255,255,0.05)'}; border: 2px solid ${prefix === window.selectedCapNordOrderPrefix ? '#2196f3' : 'transparent'}; box-shadow: ${prefix === window.selectedCapNordOrderPrefix ? '0 2px 8px rgba(33, 150, 243, 0.3)' : 'none'};"
             onmouseover="if('${prefix}' !== window.selectedCapNordOrderPrefix) { this.style.background='rgba(33, 150, 243, 0.2)'; this.style.borderColor='#2196f3'; this.style.transform='translateX(5px)'; }" 
             onmouseout="if('${prefix}' !== window.selectedCapNordOrderPrefix) { this.style.background='rgba(255,255,255,0.05)'; this.style.borderColor='transparent'; this.style.transform='translateX(0)'; }">
            <div style="display: flex; align-items: center; gap: 0.75rem;">
                <span style="font-size: 1.2rem;">${prefix === window.selectedCapNordOrderPrefix ? '✓' : '📌'}</span>
                <span style="font-weight: ${prefix === window.selectedCapNordOrderPrefix ? '700' : '500'}; font-size: 1rem; letter-spacing: 1px;">${prefix}</span>
            </div>
            ${window.capnordOrderPrefixes.length > 1 ? `
                <button onclick="event.stopPropagation(); deleteCapNordOrderPrefix('${prefix}')" 
                        style="background: transparent; color: #e74c3c; border: 2px solid #e74c3c; border-radius: 6px; padding: 0.3rem 0.4rem; cursor: pointer; font-size: 0.9rem; font-weight: 600; transition: all 0.3s; display: flex; align-items: center; justify-content: center;"
                        onmouseover="this.style.background='#e74c3c'; this.style.color='#fff'; this.style.transform='scale(1.05)';"
                        onmouseout="this.style.background='transparent'; this.style.color='#e74c3c'; this.style.transform='scale(1)';">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        <line x1="10" y1="11" x2="10" y2="17"></line>
                        <line x1="14" y1="11" x2="14" y2="17"></line>
                    </svg>
                </button>
            ` : ''}
        </div>
    `).join('');
}

// Select CAPNORD order prefix (Global)
window.selectCapNordOrderPrefix = function (prefix) {
    console.log('🔵 [CAPNORD ORDER PREFIX SELECT] Selecting prefix:', prefix);
    window.selectedCapNordOrderPrefix = prefix;

    // Save to localStorage
    try {
        localStorage.setItem('lastSelectedCapNordOrderPrefix', prefix);
        console.log('💾 [CAPNORD ORDER PREFIX] Saved to localStorage:', prefix);
    } catch (error) {
        console.error('❌ [CAPNORD ORDER PREFIX] Error saving to localStorage:', error);
    }

    const prefixInput = document.getElementById('capnordOrderPrefixInput');
    const prefixExample = document.getElementById('capnordOrderPrefixExample');

    if (prefixInput) {
        prefixInput.value = prefix;
        console.log('✅ [CAPNORD ORDER PREFIX SELECT] Updated capnordOrderPrefixInput to:', prefix);
    }

    if (prefixExample) {
        prefixExample.textContent = prefix;
        console.log('✅ [CAPNORD ORDER PREFIX SELECT] Updated capnordOrderPrefixExample to:', prefix);
    }

    const dropdown = document.getElementById('capnordOrderPrefixDropdown');
    if (dropdown) {
        dropdown.style.display = 'none';
    }

    renderCapNordOrderPrefixList();
}

// Add new CAPNORD order prefix (Global)
window.addNewCapNordOrderPrefix = async function () {
    const newPrefixInput = document.getElementById('newCapNordOrderPrefixInput');
    if (!newPrefixInput) return;

    const newPrefix = newPrefixInput.value.trim().toUpperCase();

    if (!newPrefix) {
        window.notify.warning('Attention', 'Veuillez saisir un prefix', 2000);
        return;
    }

    if (window.capnordOrderPrefixes.includes(newPrefix)) {
        window.notify.warning('Attention', 'Ce prefix existe déjà', 2000);
        return;
    }

    const result = await window.electron.dbCapNord.addCapNordOrderPrefix(newPrefix);

    if (result.success) {
        window.capnordOrderPrefixes.push(newPrefix);
        window.capnordOrderPrefixes.sort();
        newPrefixInput.value = '';

        renderCapNordOrderPrefixList();
        window.notify.success('Succès', `Prefix "${newPrefix}" ajouté`, 2000);
    } else {
        window.notify.error('Erreur', result.error || 'Impossible d\'ajouter le prefix', 3000);
    }
}

// Delete CAPNORD order prefix (Global)
window.deleteCapNordOrderPrefix = async function (prefix) {
    if (window.capnordOrderPrefixes.length <= 1) {
        window.notify.warning('Attention', 'Vous devez garder au moins un prefix', 2000);
        return;
    }

    const result = await window.electron.dbCapNord.deleteCapNordOrderPrefix(prefix);

    if (result.success) {
        const index = window.capnordOrderPrefixes.indexOf(prefix);
        if (index > -1) {
            window.capnordOrderPrefixes.splice(index, 1);

            if (window.selectedCapNordOrderPrefix === prefix) {
                window.selectedCapNordOrderPrefix = window.capnordOrderPrefixes[0];
                const prefixInput = document.getElementById('capnordOrderPrefixInput');
                const prefixExample = document.getElementById('capnordOrderPrefixExample');
                if (prefixInput) prefixInput.value = window.selectedCapNordOrderPrefix;
                if (prefixExample) prefixExample.textContent = window.selectedCapNordOrderPrefix;
            }

            renderCapNordOrderPrefixList();
            window.notify.success('Succès', `Prefix "${prefix}" supprimé`, 2000);
        }
    } else {
        window.notify.error('Erreur', result.error || 'Impossible de supprimer le prefix', 3000);
    }
}

// Load CAPNORD order prefixes from database
async function loadCapNordOrderPrefixesFromDB() {
    try {
        const result = await window.electron.dbCapNord.getCapNordOrderPrefixes();
        if (result.success && result.data && result.data.length > 0) {
            window.capnordOrderPrefixes = result.data;
            console.log('✅ [CAPNORD ORDER PREFIX] Loaded from DB:', window.capnordOrderPrefixes);

            // Try to load last selected prefix from localStorage
            let lastSelected = null;
            try {
                lastSelected = localStorage.getItem('lastSelectedCapNordOrderPrefix');
                console.log('💾 [CAPNORD ORDER PREFIX] Retrieved from localStorage:', lastSelected);
            } catch (error) {
                console.error('❌ [CAPNORD ORDER PREFIX] Error reading from localStorage:', error);
            }

            // Use last selected if it exists in the list, otherwise use first
            if (lastSelected && window.capnordOrderPrefixes.includes(lastSelected)) {
                window.selectedCapNordOrderPrefix = lastSelected;
                console.log('✅ [CAPNORD ORDER PREFIX] Using last selected:', lastSelected);
            } else {
                window.selectedCapNordOrderPrefix = window.capnordOrderPrefixes[0] || null;
                console.log('✅ [CAPNORD ORDER PREFIX] Using first prefix:', window.selectedCapNordOrderPrefix);
            }
        } else {
            window.capnordOrderPrefixes = [];
            window.selectedCapNordOrderPrefix = null;
            console.log('ℹ️ [CAPNORD ORDER PREFIX] No prefixes found in database');
        }
    } catch (error) {
        console.error('❌ [CAPNORD ORDER PREFIX] Error loading from DB:', error);
        window.capnordOrderPrefixes = [];
        window.selectedCapNordOrderPrefix = null;
    }
}

// ==================== END CAPNORD ORDER PREFIX FUNCTIONS ====================

// ==================== CAPNORD MISSING NUMBERS FUNCTIONS ====================

// Show missing invoice numbers for CAPNORD (Global)
window.showMissingNumbersCapNord = async function (selectedYear = null) {
    const currentYear = selectedYear || new Date().getFullYear();
    console.log('🔍 [CAPNORD FRONTEND] showMissingNumbersCapNord called for year:', currentYear);

    try {
        console.log('🔍 [CAPNORD FRONTEND] Calling getCapNordMissingNumbers...');
        const result = await window.electron.dbCapNord.getCapNordMissingNumbers(currentYear);
        console.log('🔍 [CAPNORD FRONTEND] Result:', result);

        if (!result.success) {
            window.notify.error('Erreur', result.error || 'Impossible de charger les numéros manquants', 3000);
            return;
        }

        const missingNumbers = result.data || [];
        const stats = result.stats || {};

        // Get all available years from invoices
        const invoicesResult = await window.electron.dbCapNord.getAllInvoices('CAPNORD');
        let availableYears = [new Date().getFullYear()];
        if (invoicesResult.success && invoicesResult.data) {
            const years = invoicesResult.data.map(inv => {
                const year = (window.safeParseDate||function(d){return new Date(d)})(inv.document_date).getFullYear();
                return year;
            });
            availableYears = [...new Set([...years, new Date().getFullYear()])].sort((a, b) => b - a);
        }

        // Create modal
        const modal = document.createElement('div');
        modal.id = 'missingNumbersModalCapNord';
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.7);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
            backdrop-filter: blur(5px);
        `;

        const content = document.createElement('div');
        content.style.cssText = `
            background: linear-gradient(135deg, #1e1e1e 0%, #2d2d30 100%);
            border-radius: 16px;
            padding: 2rem;
            max-width: 600px;
            width: 90%;
            max-height: 80vh;
            overflow-y: auto;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
            border: 2px solid #667eea;
        `;

        content.innerHTML = `
            <div style="margin-bottom: 1.5rem;">
                <h2 style="margin: 0 0 0.5rem 0; color: #fff; font-size: 1.5rem; display: flex; align-items: center; gap: 0.5rem;">
                    <span style="font-size: 1.8rem;">📊</span>
                    Numéros manquants ${missingNumbers.length > 0 ? `(${missingNumbers.length})` : ''}
                </h2>
                <div style="margin-top: 1rem; margin-bottom: 1rem;">
                    <label style="color: #fff; font-size: 0.95rem; margin-bottom: 0.5rem; display: block;">📅 Filtrer par année:</label>
                    <select id="yearFilterCapNordMissing" onchange="window.showMissingNumbersCapNord(this.value === 'all' ? null : parseInt(this.value))" 
                            style="width: 100%; padding: 0.75rem; background: #2d2d30; border: 2px solid #3e3e42; border-radius: 8px; color: #fff; font-size: 1rem; outline: none; cursor: pointer;">
                        <option value="all" ${!selectedYear ? 'selected' : ''}>🌐 Toutes les années</option>
                        ${availableYears.map(year => `<option value="${year}" ${currentYear === year ? 'selected' : ''}>${year}</option>`).join('')}
                    </select>
                </div>
                ${missingNumbers.length > 0 ? `
                <p style="margin: 0.5rem 0 0 0; color: #999; font-size: 0.9rem;">
                    Min: ${stats.min || 0} | Max: ${stats.max || 0} | Utilisés: ${stats.used || 0} | Manquants: ${stats.missing || 0}
                </p>
                ` : ''}
            </div>
            
            ${missingNumbers.length > 0 ? `
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(60px, 1fr)); gap: 0.75rem; margin-bottom: 1.5rem;">
                ${missingNumbers.map(num => `
                    <button type="button" onclick="selectMissingNumberCapNord(${num})" 
                            style="padding: 0.75rem; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #fff; border: none; border-radius: 8px; cursor: pointer; font-size: 1rem; font-weight: 600; transition: all 0.3s; box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3);"
                            onmouseover="this.style.transform='translateY(-3px) scale(1.05)'; this.style.boxShadow='0 6px 16px rgba(102, 126, 234, 0.5)';"
                            onmouseout="this.style.transform='translateY(0) scale(1)'; this.style.boxShadow='0 2px 8px rgba(102, 126, 234, 0.3)';">
                        ${num}
                    </button>
                `).join('')}
            </div>
            ` : `
            <div style="padding: 2rem; text-align: center; color: #999;">
                <span style="font-size: 3rem; display: block; margin-bottom: 1rem;">✅</span>
                <p style="font-size: 1.1rem; margin: 0;">Aucun numéro manquant trouvé</p>
            </div>
            `}
            
            <button type="button" onclick="document.getElementById('missingNumbersModalCapNord').remove()" 
                    style="width: 100%; padding: 0.75rem; background: #3e3e42; color: #fff; border: none; border-radius: 8px; cursor: pointer; font-size: 1rem; transition: all 0.3s;"
                    onmouseover="this.style.background='#4e4e52';"
                    onmouseout="this.style.background='#3e3e42';">
                Fermer
            </button>
        `;

        modal.appendChild(content);

        // Remove existing modal if any
        const existingModal = document.getElementById('missingNumbersModalCapNord');
        if (existingModal) existingModal.remove();

        document.body.appendChild(modal);

        // Close on outside click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });

    } catch (error) {
        console.error('Error showing missing numbers:', error);
        window.notify.error('Erreur', 'Une erreur est survenue', 3000);
    }
};

// Select missing number and fill input for CAPNORD (Global)
window.selectMissingNumberCapNord = function (number) {
    const input = document.getElementById('documentNumeroCapNord');
    if (input) {
        // Use number as is, without adding leading zeros
        input.value = String(number);
        input.focus();

        // Close modal
        const modal = document.querySelector('[style*="position: fixed"]');
        if (modal) modal.remove();

        window.notify.success('Succès', `Numéro ${number} sélectionné`, 2000);
    }
};

// Show missing devis numbers for CAPNORD (Global)
window.showMissingDevisNumbersCapNord = async function (selectedYear = null) {
    const currentYear = selectedYear || new Date().getFullYear();
    console.log('🔍 [CAPNORD DEVIS FRONTEND] showMissingDevisNumbersCapNord called for year:', currentYear);

    try {
        console.log('🔍 [CAPNORD DEVIS FRONTEND] Calling getCapNordMissingDevisNumbers...');
        const result = await window.electron.dbCapNord.getCapNordMissingDevisNumbers(currentYear);
        console.log('🔍 [CAPNORD DEVIS FRONTEND] Result:', result);

        if (!result.success) {
            window.notify.error('Erreur', result.error || 'Impossible de charger les numéros manquants', 3000);
            return;
        }

        const missingNumbers = result.data || [];
        const stats = result.stats || {};

        // Get all available years from invoices
        const invoicesResult = await window.electron.dbCapNord.getAllInvoices('CAPNORD');
        let availableYears = [new Date().getFullYear()];
        if (invoicesResult.success && invoicesResult.data) {
            const years = invoicesResult.data.map(inv => {
                const year = (window.safeParseDate||function(d){return new Date(d)})(inv.document_date).getFullYear();
                return year;
            });
            availableYears = [...new Set([...years, new Date().getFullYear()])].sort((a, b) => b - a);
        }

        // Create modal
        const modal = document.createElement('div');
        modal.id = 'missingDevisNumbersModalCapNord';
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.7);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
            backdrop-filter: blur(5px);
        `;

        const content = document.createElement('div');
        content.style.cssText = `
            background: linear-gradient(135deg, #1e1e1e 0%, #2d2d30 100%);
            border-radius: 16px;
            padding: 2rem;
            max-width: 600px;
            width: 90%;
            max-height: 80vh;
            overflow-y: auto;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
            border: 2px solid #667eea;
        `;

        content.innerHTML = `
            <div style="margin-bottom: 1.5rem;">
                <h2 style="margin: 0 0 0.5rem 0; color: #fff; font-size: 1.5rem; display: flex; align-items: center; gap: 0.5rem;">
                    <span style="font-size: 1.8rem;">📊</span>
                    Numéros manquants ${missingNumbers.length > 0 ? `(${missingNumbers.length})` : ''}
                </h2>
                <div style="margin-top: 1rem; margin-bottom: 1rem;">
                    <label style="color: #fff; font-size: 0.95rem; margin-bottom: 0.5rem; display: block;">📅 Filtrer par année:</label>
                    <select id="yearFilterCapNordDevisMissing" onchange="window.showMissingDevisNumbersCapNord(this.value === 'all' ? null : parseInt(this.value))" 
                            style="width: 100%; padding: 0.75rem; background: #2d2d30; border: 2px solid #3e3e42; border-radius: 8px; color: #fff; font-size: 1rem; outline: none; cursor: pointer;">
                        <option value="all" ${!selectedYear ? 'selected' : ''}>🌐 Toutes les années</option>
                        ${availableYears.map(year => `<option value="${year}" ${currentYear === year ? 'selected' : ''}>${year}</option>`).join('')}
                    </select>
                </div>
                ${missingNumbers.length > 0 ? `
                <p style="margin: 0.5rem 0 0 0; color: #999; font-size: 0.9rem;">
                    Min: ${stats.min || 0} | Max: ${stats.max || 0} | Utilisés: ${stats.used || 0} | Manquants: ${stats.missing || 0}
                </p>
                ` : ''}
            </div>
            
            ${missingNumbers.length > 0 ? `
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(60px, 1fr)); gap: 0.75rem; margin-bottom: 1.5rem;">
                ${missingNumbers.map(num => `
                    <button type="button" onclick="selectMissingNumberCapNord(${num})" 
                            style="padding: 0.75rem; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #fff; border: none; border-radius: 8px; cursor: pointer; font-size: 1rem; font-weight: 600; transition: all 0.3s; box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3);"
                            onmouseover="this.style.transform='translateY(-3px) scale(1.05)'; this.style.boxShadow='0 6px 16px rgba(102, 126, 234, 0.5)';"
                            onmouseout="this.style.transform='translateY(0) scale(1)'; this.style.boxShadow='0 2px 8px rgba(102, 126, 234, 0.3)';">
                        ${num}
                    </button>
                `).join('')}
            </div>
            ` : `
            <div style="padding: 2rem; text-align: center; color: #999;">
                <span style="font-size: 3rem; display: block; margin-bottom: 1rem;">✅</span>
                <p style="font-size: 1.1rem; margin: 0;">Aucun numéro manquant trouvé</p>
            </div>
            `}
            
            <button type="button" onclick="document.getElementById('missingDevisNumbersModalCapNord').remove()" 
                    style="width: 100%; padding: 0.75rem; background: #3e3e42; color: #fff; border: none; border-radius: 8px; cursor: pointer; font-size: 1rem; transition: all 0.3s;"
                    onmouseover="this.style.background='#4e4e52';"
                    onmouseout="this.style.background='#3e3e42';">
                Fermer
            </button>
        `;

        modal.appendChild(content);

        // Remove existing modal if any
        const existingModal = document.getElementById('missingDevisNumbersModalCapNord');
        if (existingModal) existingModal.remove();

        document.body.appendChild(modal);

        // Close on outside click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });

    } catch (error) {
        console.error('Error showing missing devis numbers:', error);
        window.notify.error('Erreur', 'Une erreur est survenue', 3000);
    }
};

// ==================== END CAPNORD MISSING NUMBERS FUNCTIONS ====================
