const ExcelJS = require('exceljs');
const path = require('path');

// Logger: writes diagnostics to BOTH the terminal and the electron-log file
// (Windows: %APPDATA%\<app>\logs\main.log) so they can be inspected after export.
let dlog;
try {
  const elog = require('electron-log');
  dlog = (...args) => { try { elog.info(...args); } catch (e) {} console.log(...args); };
} catch (e) {
  dlog = (...args) => console.log(...args);
}

/**
 * Export invoices to Excel file matching the required format:
 * DATE FAC | N FACT | FRS/CLT | IF | ICE | DESIGN | TTC | HT | TVA | MODE PAIE | DATE | CH/PRTD | CMPT TVA | TX | TROSR
 * 
 * @param {string} filePath - Path to save the Excel file
 * @param {Array} invoices - Array of invoice objects with products
 * @param {string} companyCode - Company code (MULTI, MRY, CHAIMAE)
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function exportInvoicesToExcel(filePath, invoices, companyCode) {
  try {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Gestion des Factures';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet('Factures', {
      views: [{ state: 'frozen', ySplit: 1 }]
    });

    // CH/PRTD value depends on company
    const chPrtdValue = companyCode.toUpperCase() === 'CHAIMAE' ? '7110' : '7124';

    // Filter only 'facture' type invoices and sort by N FACT ascending
    const factureInvoices = invoices
      .filter(inv => inv.document_type === 'facture')
      .sort((a, b) => {
        // Extract numeric part from document_numero for sorting
        const numA = extractNumericPart(a.document_numero);
        const numB = extractNumericPart(b.document_numero);
        return numA - numB;
      });

    // Check globally if any invoice or any of its payments has TVA deduction
    let hasRasTva = false;
    for (const inv of factureInvoices) {
        if (detectRasAmount(inv) > 0) {
            hasRasTva = true;
            break;
        }
        if (inv.payments && inv.payments.length > 0) {
            for (const payment of inv.payments) {
                if (payment.tva_deduction === true || payment.tva_deduction === 'true') {
                    hasRasTva = true;
                    break;
                }
            }
        }
        if (hasRasTva) break;
    }

    // Define columns
    const columns = [
      { header: 'DATE FAC', key: 'date_fac', width: 14 },
      { header: 'N FACT', key: 'n_fact', width: 12 },
      { header: 'FRS/CLT', key: 'frs_clt', width: 30 },
      { header: 'IF', key: 'if_field', width: 14 },
      { header: 'ICE', key: 'ice', width: 18 },
      { header: 'DESIGN', key: 'design', width: 35 },
      { header: 'TTC', key: 'ttc', width: 18 },
      { header: 'HT', key: 'ht', width: 18 },
      { header: 'TVA', key: 'tva', width: 18 }
    ];

    if (hasRasTva) {
      columns.push({ header: 'R.A.S. TVA', key: 'ras_tva', width: 15 });
    }

    columns.push(
      { header: 'MODE PAIE', key: 'mode_paie', width: 22 },
      { header: 'DATE', key: 'date_paie', width: 14 },
      { header: 'CH/PRTD', key: 'ch_prtd', width: 12 },
      { header: 'CMPT TVA', key: 'cmpt_tva', width: 12 },
      { header: 'TX', key: 'tx', width: 8 },
      { header: 'TROSR', key: 'trosr', width: 14 }
    );

    worksheet.columns = columns;

    // Style header row
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true, size: 10 };
    headerRow.alignment = { horizontal: 'center', vertical: 'middle' };
    headerRow.height = 22;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFD9E1F2' }
      };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });

    // Columns are defined above now.

    // Collect all rows data
    const rowsData = [];

    // Add data rows
    factureInvoices.forEach(inv => {
      // Get first product name for DESIGN
      const firstProductName = getFirstProductName(inv);

      // Base calculations for the invoice
      const originalHT = parseFloat(inv.total_ht) || 0;
      let originalTTC = parseFloat(inv.total_ttc) || 0;
      let originalTVA = parseFloat(inv.montant_tva) || (originalTTC - originalHT);
      
      // Calculate original TVA rate for proportional calculation
      const tvaRate = originalHT > 0 ? (originalTVA / originalHT) : 0.20;
      const tvaRatePercentageStr = `${Math.round(tvaRate * 100)}%`;
      
      const dateFac = formatDateForExcel(inv.document_date);

      // ===== DIAGNOSTIC LOG (R.A.S. TVA) =====
      dlog('🧾 [EXCEL EXPORT] Invoice', inv.document_numero, '| company:', companyCode, {
        total_ht: inv.total_ht,
        total_ttc: inv.total_ttc,
        montant_tva: inv.montant_tva,
        tva_deduction: inv.tva_deduction,
        tva_deduction_amount: inv.tva_deduction_amount,
        excel_ht: inv.excel_ht,
        excel_ttc: inv.excel_ttc,
        excel_tva: inv.excel_tva,
        payment_status: inv.payment_status,
        has_payments_array: !!(inv.payments && inv.payments.length > 0),
        payments_count: inv.payments ? inv.payments.length : 0,
        detected_ras: detectRasAmount(inv),
        branch: (inv.payments && inv.payments.length > 0) ? 'MULTI_PAYMENT' : 'SINGLE_ROW'
      });
      // =======================================

      // Check if it has multiple payments
      if (inv.payments && inv.payments.length > 0) {
          // One row per payment
          inv.payments.forEach(payment => {
              const paymentAmount = parseFloat(payment.amount) || 0;
              const rowHT = paymentAmount / (1 + tvaRate);
              const rowTVA = paymentAmount - rowHT;
              
              // Fallback for payment method
              let paymentMethod = payment.payment_method;
              if (!paymentMethod && (inv.payment_status === 'payé' || inv.payment_status === 'partiellement payé')) {
                  paymentMethod = inv.payment_method || 'Non spécifié';
              }
              const paymentMode = getPaymentModeDisplay('payé', paymentMethod);
              
              // Fallback for payment date
              let paymentDate = payment.payment_date;
              if (!paymentDate && (inv.payment_status === 'payé' || inv.payment_status === 'partiellement payé')) {
                  paymentDate = inv.payment_date || inv.document_date;
              }

              const rowData = {
                date_fac: dateFac,
                n_fact: inv.document_numero || '',
                frs_clt: inv.client_nom || '',
                if_field: inv.client_if || '',
                ice: inv.client_ice || '',
                design: firstProductName,
                ttc: paymentAmount,
                ht: rowHT,
                tva: rowTVA,
                mode_paie: paymentMode,
                date_paie: formatDateForExcel(paymentDate),
                ch_prtd: chPrtdValue,
                cmpt_tva: '44755',
                tx: tvaRatePercentageStr,
                trosr: ''
              };

              if (hasRasTva) {
                  if (payment.tva_deduction === true || payment.tva_deduction === 'true') {
                      const totalPaidAmount = inv.payments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
                      const share = totalPaidAmount > 0 ? paymentAmount / totalPaidAmount : 1;
                      const origRowHT = originalHT * share;
                      const origRowTVA = originalTVA * share;
                      rowData.ht = origRowHT;
                      rowData.tva = origRowTVA;
                      const rasVal = origRowTVA * 0.75;
                      rowData.ras_tva = rasVal;
                      rowData.ttc = origRowHT + origRowTVA - rasVal;
                  } else {
                      rowData.ras_tva = '';
                  }
              }

              dlog('   ➡️ [MULTI_PAYMENT ROW]', inv.document_numero, '=> HT:', rowHT, '| TVA:', rowTVA, '| TTC(payment):', paymentAmount, '| ras:', rowData.ras_tva);

              rowsData.push(rowData);
          });

          // Check for remaining balance
          let totalPaidTtc = 0;
          let tvaDeductionAmount = 0;
          
          inv.payments.forEach(p => {
              totalPaidTtc += parseFloat(p.amount) || 0;
              if (p.tva_deduction) {
                  tvaDeductionAmount = parseFloat(p.tva_deduction_amount) || 0;
              }
          });

          // If no payment had TVA deduction but invoice has it globally
          if (tvaDeductionAmount === 0 && (inv.tva_deduction === true || inv.tva_deduction === 'true')) {
              tvaDeductionAmount = parseFloat(inv.tva_deduction_amount) || 0;
          }

          let remainingTtc = originalTTC - tvaDeductionAmount - totalPaidTtc;
          
          // Small tolerance for floating point
          if (remainingTtc > 0.01) {
              const remainingHT = remainingTtc / (1 + tvaRate);
              const remainingTVA = remainingTtc - remainingHT;
              
              const remainingRow = {
                date_fac: dateFac,
                n_fact: inv.document_numero || '',
                frs_clt: inv.client_nom || '',
                if_field: inv.client_if || '',
                ice: inv.client_ice || '',
                design: firstProductName,
                ttc: remainingTtc,
                ht: remainingHT,
                tva: remainingTVA,
                mode_paie: 'En attente',
                date_paie: '',
                ch_prtd: chPrtdValue,
                cmpt_tva: '44755',
                tx: tvaRatePercentageStr,
                trosr: ''
              };

              if (hasRasTva) {
                  remainingRow.ras_tva = ''; 
              }

              rowsData.push(remainingRow);
          }
      } else {
          // Standard single row export
          let tvaDeductionAmount = detectRasAmount(inv);
          let totalHT, totalTTC, tvaAmount;

          if (tvaDeductionAmount > 0) {
              totalHT = parseFloat(inv.total_ht) || 0;
              tvaAmount = parseFloat(inv.montant_tva) || 0;
              tvaDeductionAmount = tvaAmount * 0.75;
              totalTTC = totalHT + tvaAmount - tvaDeductionAmount;
          } else {
              // Pas de retenue : comportement inchangé (paiements partiels, etc.)
              totalHT = inv.excel_ht != null ? parseFloat(inv.excel_ht) : (parseFloat(inv.total_ht) || 0);
              totalTTC = inv.excel_ttc != null ? parseFloat(inv.excel_ttc) : (parseFloat(inv.total_ttc) || 0);
              tvaAmount = inv.excel_tva != null ? parseFloat(inv.excel_tva) : (parseFloat(inv.montant_tva) || (totalTTC - totalHT));
          }

          // Fallback for payment method
          let paymentMethod = inv.payment_method;
          if (!paymentMethod && (inv.payment_status === 'payé' || inv.payment_status === 'partiellement payé')) {
              paymentMethod = 'Non spécifié';
          }
          const modePayment = getPaymentModeDisplay(inv.payment_status, paymentMethod);
          
          // Fallback for payment date
          let paymentDate = inv.payment_date;
          if (!paymentDate && (inv.payment_status === 'payé' || inv.payment_status === 'partiellement payé')) {
              paymentDate = inv.document_date;
          }
          const datePayment = formatDateForExcel(paymentDate);

          // Handle 'en attente de paiement' display
          let finalModePayment = modePayment;
          if (inv.payment_status === 'en attente de paiement') {
              finalModePayment = 'En attente';
          }

          const rowData = {
            date_fac: dateFac,
            n_fact: inv.document_numero || '',
            frs_clt: inv.client_nom || '',
            if_field: inv.client_if || '',
            ice: inv.client_ice || '',
            design: firstProductName,
            ttc: totalTTC,
            ht: totalHT,
            tva: tvaAmount,
            mode_paie: finalModePayment,
            date_paie: datePayment,
            ch_prtd: chPrtdValue,
            cmpt_tva: '44755',
            tx: tvaRatePercentageStr,
            trosr: ''
          };

          if (hasRasTva) {
              rowData.ras_tva = tvaDeductionAmount === 0 ? '' : tvaDeductionAmount;
          }

          dlog('   ➡️ [SINGLE_ROW OUTPUT]', inv.document_numero, '=> HT:', totalHT, '| TVA:', tvaAmount, '| TTC:', totalTTC, '| R.A.S:', tvaDeductionAmount);

          rowsData.push(rowData);
      }
    });

    // Add and style all rows
    rowsData.forEach(data => {
      const row = worksheet.addRow(data);
      // Style data cells
      row.eachCell((cell, colNumber) => {
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
        cell.alignment = { vertical: 'middle' };

        // Number formatting for monetary columns (TTC, HT, TVA, RAS TVA)
        const isMonetaryCol = (hasRasTva && colNumber >= 7 && colNumber <= 10) || (!hasRasTva && colNumber >= 7 && colNumber <= 9);
        if (isMonetaryCol) {
          cell.numFmt = '#,##0.00';
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        }

        // Center alignment for specific columns
        if ([1, 2, 4, hasRasTva ? 11 : 10, hasRasTva ? 12 : 11, hasRasTva ? 13 : 12, hasRasTva ? 14 : 13, hasRasTva ? 15 : 14, hasRasTva ? 16 : 15].includes(colNumber)) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        }
      });
    });

    // Merge cells for consecutive identical mode_paie
    const modePaieColIndex = hasRasTva ? 11 : 10;
    let mergeStartRow = 2; // Row 1 is header
    let currentMode = null;

    for (let r = 2; r <= worksheet.rowCount; r++) {
        const cell = worksheet.getCell(r, modePaieColIndex);
        const mode = cell.value;

        if (mode !== currentMode) {
            // If we have a sequence to merge
            if (currentMode !== null && r - mergeStartRow > 1) {
                worksheet.mergeCells(mergeStartRow, modePaieColIndex, r - 1, modePaieColIndex);
            }
            currentMode = mode;
            mergeStartRow = r;
        }
    }
    // Merge the last sequence if it goes to the end
    if (currentMode !== null && worksheet.rowCount - mergeStartRow > 0) {
        worksheet.mergeCells(mergeStartRow, modePaieColIndex, worksheet.rowCount, modePaieColIndex);
    }

    // Enable auto-filter on header row
    worksheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: hasRasTva ? 16 : 15 }
    };

    await workbook.xlsx.writeFile(filePath);
    return { success: true, count: factureInvoices.length };

  } catch (error) {
    console.error('❌ Excel export error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Detect the R.A.S. TVA (retenue à la source 75%) amount for an invoice.
 * Returns the withheld amount (0 if none).
 *
 * Primary detection uses the invoice flag. As a robust fallback (the flag can be
 * reset to false when the invoice is later marked "payé"), we infer the retenue
 * from the stored excel_* values: when HT was kept at its original value while the
 * TTC was reduced, the difference is the retenue.
 */
function detectRasAmount(inv) {
  const flag = inv.tva_deduction === true || inv.tva_deduction === 'true';
  const amt = parseFloat(inv.tva_deduction_amount) || 0;
  if (flag && amt > 0) return amt;

  const origHT = parseFloat(inv.total_ht) || 0;
  const origTTC = parseFloat(inv.total_ttc) || 0;
  if (inv.excel_ttc != null && inv.excel_ht != null) {
    const excelHt = parseFloat(inv.excel_ht);
    const excelTtc = parseFloat(inv.excel_ttc);
    const htUnchanged = Math.abs(excelHt - origHT) < 0.01;
    const ttcReduced = (origTTC - excelTtc) > 0.01;
    if (htUnchanged && ttcReduced) {
      return origTTC - excelTtc;
    }
  }
  return 0;
}

/**
 * Extract numeric part from document_numero for sorting
 * e.g. "FA-001/2025" → 1, "123/2025" → 123
 */
function extractNumericPart(numero) {
  if (!numero) return 0;
  // Remove prefix letters and dashes, get first sequence of digits
  const matches = numero.match(/(\d+)/);
  return matches ? parseInt(matches[1], 10) : 0;
}

/**
 * Get first product name from invoice
 */
function getFirstProductName(invoice) {
  if (invoice.products && Array.isArray(invoice.products) && invoice.products.length > 0) {
    // Sort by position if available
    const sorted = [...invoice.products].sort((a, b) => (a.position || 0) - (b.position || 0));
    return sorted[0].designation || sorted[0].name || '';
  }
  return '';
}

/**
 * Format date string for Excel display (DD/MM/YYYY)
 */
function formatDateForExcel(dateStr) {
  if (!dateStr) return '';
  try {
    // Handle YYYY-MM-DD format
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    // Try parsing as Date
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    }
    return dateStr;
  } catch (e) {
    return dateStr || '';
  }
}

/**
 * Get payment mode display text
 */
function getPaymentModeDisplay(status, method) {
  if (!status || (status !== 'payé' && status !== 'partiellement payé')) {
    return 'En attente de paiement';
  }
  // If method is 'Non spécifié', treat as no method specified
  if (method && method !== 'Non spécifié') {
    return method;
  }
  return status === 'payé' ? 'Payé' : 'Paiement Partiel';
}

module.exports = { exportInvoicesToExcel };
