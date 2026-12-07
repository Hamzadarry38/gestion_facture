const { ipcMain } = require('electron');
const dbCapNord = require('./db_capnord');
const { getMissingCapNordInvoiceNumbers, getMissingCapNordDevisNumbers, auditLogOps } = require('./db_capnord');
const apiClient = require('./api-client');

// CAP NORD numbering: FCNC012026 (facture) / DCNC012026 (devis) = prefix + sequential + year.
// The server's generic parser would read "012026" as one number, so the numbers are
// computed here from the CAP NORD invoices returned by the server.
async function computeCapNordNumbers(documentType, year) {
    const targetYear = parseInt(year, 10) || new Date().getFullYear();
    const isDevis = documentType === 'devis';
    const result = await apiClient.getInvoices('CAPNORD');
    if (!result || !result.success) {
        return { success: false, error: (result && result.error) || 'Impossible de charger les documents' };
    }

    const numbers = [];
    (result.data || []).forEach(inv => {
        if (inv.document_type !== documentType) return;
        const numero = isDevis ? inv.document_numero_devis : inv.document_numero;
        if (!numero) return;
        const m = String(numero).trim().match(/^(?:FCNC|DCNC)\s*(\d+)(\d{4})$/i);
        if (!m) return;
        if (parseInt(m[2], 10) !== targetYear) return;
        numbers.push(parseInt(m[1], 10));
    });

    const unique = [...new Set(numbers)].sort((a, b) => a - b);
    if (unique.length === 0) {
        return { success: true, data: [], stats: { min: 0, max: 0, used: 0, missing: 0, totalMissing: 0 } };
    }

    const min = unique[0];
    const max = unique[unique.length - 1];
    const missing = [];
    // Same rule as the server for Multi: gaps between the smallest and largest number used
    for (let i = min + 1; i < max; i++) {
        if (!unique.includes(i)) missing.push(i);
    }

    return {
        success: true,
        data: missing,
        stats: { min, max, used: numbers.length, missing: missing.length, totalMissing: missing.length }
    };
}

async function registerCapNordHandlers() {
    console.log('🔄 [CAPNORD] Registering CAP NORD CHANTIERS database handlers (API Edition)...');

    // Initialize database - REQUIRED for legacy features
    await dbCapNord.initDatabase();
    console.log('✅ [CAPNORD] CAP NORD CHANTIERS database initialized (Lite Fallback)');

    const COMPANY_CODE = 'CAPNORD';

    // Create invoice
    ipcMain.handle('dbCapNord:createInvoice', async (event, invoiceData) => {
        try {
            invoiceData.company_code = COMPANY_CODE;
            return await apiClient.createInvoice(invoiceData);
        } catch (error) {
            console.error('[CAPNORD] Error creating invoice (API):', error);
            return { success: false, error: error.message };
        }
    });

    // Get invoice by ID
    ipcMain.handle('dbCapNord:getInvoice', async (event, id, userEmail) => {
        try {
            return await apiClient.getInvoiceById(id, userEmail);
        } catch (error) {
            console.error('[CAPNORD] Error getting invoice (API):', error);
            return { success: false, error: error.message };
        }
    });

    // Get all invoices
    ipcMain.handle('dbCapNord:getAllInvoices', async (event, companyCode) => {
        try {
            const code = companyCode || COMPANY_CODE;
            return await apiClient.getInvoices(code);
        } catch (error) {
            console.error('[CAPNORD] Error getting all invoices (API):', error);
            return { success: false, error: error.message };
        }
    });

    // Update invoice
    ipcMain.handle('dbCapNord:updateInvoice', async (event, id, invoiceData) => {
        try {
            return await apiClient.updateInvoice(id, invoiceData);
        } catch (error) {
            console.error('[CAPNORD] Error updating invoice (API):', error);
            return { success: false, error: error.message };
        }
    });

    // Update invoice metadata (featured status & private notes)
    ipcMain.handle('dbCapNord:updateInvoiceMetadata', async (event, id, metadata) => {
        console.log(`🔧 [CAPNORD IPC] updateInvoiceMetadata called - ID: ${id}, metadata:`, JSON.stringify(metadata));
        try {
            const result = await apiClient.updateInvoiceMetadata(id, metadata);
            console.log(`🔧 [CAPNORD IPC] updateInvoiceMetadata result:`, JSON.stringify(result));
            return result;
        } catch (error) {
            console.error('[CAPNORD] Error updating invoice metadata (API), trying local DB:', error.message);
            // Fallback to local DB
            try {
                const localResult = dbCapNord.invoiceOps.updateMetadata(id, metadata);
                console.log(`🔧 [CAPNORD IPC] Local DB fallback result:`, JSON.stringify(localResult));
                return localResult;
            } catch (localError) {
                return { success: false, error: error.message };
            }
        }
    });

    // Partial Payments handlers
    ipcMain.handle('dbCapNord:getInvoicePayments', async (event, invoiceId) => {
        try {
            return await apiClient.getInvoicePayments(invoiceId);
        } catch (error) {
            console.error('[CAPNORD] Error getting invoice payments (API):', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('dbCapNord:addInvoicePayment', async (event, invoiceId, paymentData) => {
        try {
            return await apiClient.addInvoicePayment(invoiceId, paymentData);
        } catch (error) {
            console.error('[CAPNORD] Error adding invoice payment (API):', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('dbCapNord:deleteInvoicePayment', async (event, invoiceId, paymentId) => {
        try {
            return await apiClient.deleteInvoicePayment(invoiceId, paymentId);
        } catch (error) {
            console.error('[CAPNORD] Error deleting invoice payment (API):', error);
            return { success: false, error: error.message };
        }
    });

    // Delete invoice
    ipcMain.handle('dbCapNord:deleteInvoice', async (event, id) => {
        try {
            return await apiClient.deleteInvoice(id);
        } catch (error) {
            console.error('[CAPNORD] Error deleting invoice (API):', error);
            return { success: false, error: error.message };
        }
    });

    // Get next invoice number
    ipcMain.handle('dbCapNord:getNextInvoiceNumber', async (event, companyCode, documentType, year) => {
        try {
            const result = await computeCapNordNumbers(documentType === 'devis' ? 'devis' : 'facture', year);
            if (!result.success) return result;
            return { success: true, data: { nextNumber: (result.stats.max || 0) + 1 } };
        } catch (error) {
            console.error('[CAPNORD] Error getting next invoice number (API):', error);
            return { success: false, error: error.message };
        }
    });

    // Client operations
    ipcMain.handle('dbCapNord:getAllClients', async () => {
        try {
            return await apiClient.getClients(COMPANY_CODE);
        } catch (error) {
            console.error('[CAPNORD] Error getting all clients (API):', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('dbCapNord:searchClients', async (event, query) => {
        try {
            const result = await apiClient.getClients(COMPANY_CODE);
            if (!result.success) throw new Error(result.error);
            const clients = result.data.filter(c => c.nom.toLowerCase().includes(query.toLowerCase()));
            return { success: true, data: clients };
        } catch (error) {
            console.error('[CAPNORD] Error searching clients (API):', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('dbCapNord:deleteClient', async (event, clientId) => {
        try {
            return await apiClient.deleteClient(clientId);
        } catch (error) {
            console.error('[CAPNORD] Error deleting client (API):', error);
            return { success: false, error: error.message };
        }
    });

    // Attachment operations
    ipcMain.handle('dbCapNord:addAttachment', async (event, invoiceId, filename, fileType, fileData, filePath, fileSize) => {
        try {
            let base64Data = fileData;
            if (Buffer.isBuffer(fileData)) {
                base64Data = fileData.toString('base64');
            } else if (fileData instanceof Uint8Array) {
                base64Data = Buffer.from(fileData).toString('base64');
            }

            const attachmentData = {
                invoice_id: invoiceId,
                filename,
                file_type: fileType,
                file_size: fileSize,
                file_data: base64Data,
                file_path: filePath
            };
            return await apiClient.addAttachment(attachmentData);
        } catch (error) {
            console.error('[CAPNORD] Error adding attachment (API):', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('dbCapNord:getAttachment', async (event, id) => {
        try {
            return await apiClient.getAttachment(id);
        } catch (error) {
            console.error('[CAPNORD] Error getting attachment (API):', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('dbCapNord:deleteAttachment', async (event, id) => {
        try {
            return await apiClient.deleteAttachment(id);
        } catch (error) {
            console.error('[CAPNORD] Error deleting attachment (API):', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('dbCapNord:getAttachmentsByInvoice', async (event, invoiceId) => {
        try {
            return await apiClient.getAttachments(invoiceId);
        } catch (error) {
            console.error('[CAPNORD] Error getting attachments by invoice (API):', error);
            return { success: false, error: error.message };
        }
    });

    // CAPNORD Order Prefix handlers (Legacy)
    ipcMain.handle('dbCapNord:capnordOrderPrefixes:getAll', async () => {
        try {
            const prefixes = dbCapNord.capnordOrderPrefixOps.getAll();
            return { success: true, data: prefixes };
        } catch (error) {
            console.error('❌ [CAPNORD] Error getting order prefixes:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('dbCapNord:capnordOrderPrefixes:add', async (event, prefix) => {
        try {
            const result = dbCapNord.capnordOrderPrefixOps.add(prefix);
            return result;
        } catch (error) {
            console.error('❌ [CAPNORD] Error adding order prefix:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('dbCapNord:capnordOrderPrefixes:delete', async (event, prefix) => {
        try {
            const result = dbCapNord.capnordOrderPrefixOps.delete(prefix);
            return result;
        } catch (error) {
            console.error('❌ [CAPNORD] Error deleting order prefix:', error);
            return { success: false, error: error.message };
        }
    });

    // CAPNORD Missing Numbers handler (computed from the server data, FCNC format)
    ipcMain.handle('dbCapNord:getMissingNumbers', async (event, year) => {
        try {
            return await computeCapNordNumbers('facture', year);
        } catch (error) {
            console.error('❌ [CAPNORD] Error getting missing numbers (API):', error);
            return { success: false, error: error.message };
        }
    });

    // CAPNORD Missing Devis Numbers handler (computed from the server data, DCNC format)
    ipcMain.handle('dbCapNord:getMissingDevisNumbers', async (event, year) => {
        try {
            return await computeCapNordNumbers('devis', year);
        } catch (error) {
            console.error('❌ [CAPNORD] Error getting missing devis numbers (API):', error);
            return { success: false, error: error.message };
        }
    });

    // Delete all data
    ipcMain.handle('dbCapNord:deleteAllData', async () => {
        try {
            dbCapNord.deleteAllData();
            return { success: true, message: 'Toutes les données LOCALES ont été supprimées' };
        } catch (error) {
            console.error('[CAPNORD] Error deleting all data:', error);
            return { success: false, error: error.message };
        }
    });

    // Notes handlers
    ipcMain.handle('dbCapNord:saveNote', async (event, invoiceId, noteText) => {
        try {
            const result = await dbCapNord.noteOps.saveNote(invoiceId, noteText);
            return result;
        } catch (error) {
            console.error('[CAPNORD] Error saving note:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('dbCapNord:getNote', async (event, invoiceId) => {
        try {
            const result = await dbCapNord.noteOps.getNote(invoiceId);
            return result;
        } catch (error) {
            console.error('[CAPNORD] Error getting note:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('dbCapNord:deleteNote', async (event, invoiceId) => {
        try {
            const result = await dbCapNord.noteOps.deleteNote(invoiceId);
            return result;
        } catch (error) {
            console.error('[CAPNORD] Error deleting note:', error);
            return { success: false, error: error.message };
        }
    });

    // Audit Log handlers
    ipcMain.handle('dbCapNord:auditLog:add', async (event, invoiceId, action, userId, userName, userEmail, changes) => {
        try {
            const result = await auditLogOps.addLog(invoiceId, action, userId, userName, userEmail, changes);
            return result;
        } catch (error) {
            console.error('[CAPNORD] Error adding audit log:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('dbCapNord:auditLog:getForInvoice', async (event, invoiceId) => {
        try {
            const result = await auditLogOps.getLogsForInvoice(invoiceId);
            return result;
        } catch (error) {
            console.error('[CAPNORD] Error getting audit logs:', error);
            return { success: false, error: error.message };
        }
    });

    // Alias for getForInvoice
    ipcMain.handle('dbCapNord:getAuditLog', async (event, invoiceId) => {
        try {
            const result = await auditLogOps.getLogsForInvoice(invoiceId);
            return result;
        } catch (error) {
            console.error('[CAPNORD] Error getting audit logs:', error);
            return { success: false, error: error.message };
        }
    });

    // Note: the global validation channels ('api:invoices:getPending', 'api:invoices:validate')
    // are already registered once by the Multi handlers and work for every company code.

    console.log('✅ [CAPNORD] All CAP NORD CHANTIERS handlers registered successfully (API Edition)');
}

module.exports = { registerCapNordHandlers, computeCapNordNumbers };
