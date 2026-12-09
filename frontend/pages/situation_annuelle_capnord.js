// SITUATION - Annual Report Generator for CAP NORD CHANTIERS
// This file handles the generation of annual situation reports for clients

// Show SITUATION Modal
window.showSituationAnnuelleModalCapNord = async function () {
    try {
        // Get all clients from CapNord database
        const clientsResult = await window.electron.dbCapNord.getAllClients();
        const clients = clientsResult.success ? clientsResult.data : [];

        const currentYear = new Date().getFullYear();
        const years = [currentYear, currentYear - 1, currentYear - 2, currentYear - 3, currentYear - 4];

        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.9);z-index:999999;display:flex;align-items:center;justify-content:center;animation:fadeIn 0.2s;padding:2rem;';

        const modal = document.createElement('div');
        modal.style.cssText = 'background:linear-gradient(145deg, #2a2a2e 0%, #1a1a1e 100%);border:2px solid #e53935;border-radius:20px;padding:2rem;width:600px;max-height:85vh;overflow-y:auto;box-shadow:0 25px 80px rgba(0,0,0,0.95);';

        modal.innerHTML = `
            <style>
                @keyframes fadeIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
            </style>
            <div style="display:flex;align-items:center;gap:1rem;margin-bottom:2rem;padding-bottom:1.5rem;border-bottom:2px solid #3a3a3e;">
                <div style="background:linear-gradient(135deg, #ef5350 0%, #c62828 100%);padding:1rem;border-radius:12px;box-shadow:0 4px 15px rgba(229,57,53,0.3);">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                        <line x1="16" y1="2" x2="16" y2="6"></line>
                        <line x1="8" y1="2" x2="8" y2="6"></line>
                        <line x1="3" y1="10" x2="21" y2="10"></line>
                    </svg>
                </div>
                <div style="flex:1;">
                    <h2 style="color:#fff;margin:0;font-size:1.6rem;font-weight:700;letter-spacing:-0.5px;">SITUATION (CapNord)</h2>
                    <p style="color:#999;margin:0.25rem 0 0 0;font-size:0.9rem;">Générer un rapport annuel détaillé</p>
                </div>
            </div>
            
            <div style="margin-bottom:1.25rem;position:relative;">
                <label style="display:block;color:#ef5350;margin-bottom:0.5rem;font-weight:600;font-size:0.9rem;text-transform:uppercase;letter-spacing:0.5px;">Client</label>
                <input type="text" id="situationAnnuelleClientInputCapNord" placeholder="Rechercher un client..." 
                       autocomplete="off"
                       style="width:100%;padding:0.875rem 1rem;background:#2d2d30;border:1px solid #3e3e42;border-radius:10px;color:#fff;font-size:0.95rem;outline:none;transition:all 0.2s;"
                       oninput="searchSituationAnnuelleClientsCapNord(this.value)"
                       onfocus="this.style.borderColor='#ef5350';this.style.boxShadow='0 0 0 3px rgba(239,83,80,0.1)';showSituationAnnuelleClientsListCapNord()"
                       onblur="this.style.borderColor='#3e3e42';this.style.boxShadow='none';hideSituationAnnuelleClientsListCapNord()">
                <input type="hidden" id="situationAnnuelleClientIdCapNord" value="">
                <div id="situationAnnuelleClientsDropdownCapNord" style="display:none;position:absolute;top:100%;left:0;right:0;background:#2d2d30;border:1px solid #3e3e42;border-top:none;border-radius:0 0 10px 10px;max-height:250px;overflow-y:auto;z-index:1000;margin-top:-10px;box-shadow:0 8px 20px rgba(0,0,0,0.4);"></div>
            </div>
            <style>
                .situation-annuelle-dropdown-item {
                    padding: 0.75rem 1rem;
                    cursor: pointer;
                    border-bottom: 1px solid #3e3e42;
                    transition: all 0.2s;
                }
                .situation-annuelle-dropdown-item:hover {
                    background: #ef5350;
                }
                .situation-annuelle-dropdown-item:last-child {
                    border-bottom: none;
                }
            </style>
            
            <div style="display:flex;gap:1.5rem;margin-bottom:1.5rem;">
                <div style="flex:1;">
                    <label style="display:block;color:#ef5350;margin-bottom:0.5rem;font-weight:600;font-size:0.9rem;text-transform:uppercase;letter-spacing:0.5px;">Année</label>
                    <select id="situationAnnuelleYearCapNord" style="width:100%;padding:0.75rem 1rem;background:#2d2d30;border:1px solid #3e3e42;border-radius:10px;color:#fff;font-size:0.95rem;outline:none;cursor:pointer;transition:all 0.2s;" onfocus="this.style.borderColor='#ef5350';this.style.boxShadow='0 0 0 3px rgba(239,83,80,0.1)'" onblur="this.style.borderColor='#3e3e42';this.style.boxShadow='none'">
                        ${years.map(y => `<option value="${y}" ${y === currentYear ? 'selected' : ''}>${y}</option>`).join('')}
                    </select>
                </div>
                
                <div style="flex:1;">
                    <label style="display:block;color:#ef5350;margin-bottom:0.5rem;font-weight:600;font-size:0.9rem;text-transform:uppercase;letter-spacing:0.5px;">Types de documents</label>
                    <div style="display:flex;gap:1rem;padding:0.55rem 0;">
                        <label style="display:flex;align-items:center;color:#fff;cursor:pointer;font-size:0.95rem;">
                            <input type="checkbox" id="situationAnnuelleTypeFactureCapNord" checked style="margin-right:0.5rem;accent-color:#ef5350;width:18px;height:18px;">
                            Facture
                        </label>
                        <label style="display:flex;align-items:center;color:#fff;cursor:pointer;font-size:0.95rem;">
                            <input type="checkbox" id="situationAnnuelleTypeDevisCapNord" checked style="margin-right:0.5rem;accent-color:#ef5350;width:18px;height:18px;">
                            Devis
                        </label>
                    </div>
                </div>
            </div>

            <div style="margin-bottom:1.5rem;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">
                    <label style="color:#ef5350;font-weight:600;font-size:0.9rem;text-transform:uppercase;letter-spacing:0.5px;">Mois à inclure</label>
                    <div>
                        <button type="button" onclick="toggleAllMonthsCapNord(true)" style="background:none;border:none;color:#ef5350;cursor:pointer;font-size:0.85rem;margin-right:0.5rem;text-decoration:underline;">Tout sélectionner</button>
                        <button type="button" onclick="toggleAllMonthsCapNord(false)" style="background:none;border:none;color:#999;cursor:pointer;font-size:0.85rem;text-decoration:underline;">Tout désélectionner</button>
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(4, 1fr);gap:0.75rem;">
                    ${['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'].map((m, i) => `
                        <label style="display:flex;align-items:center;background:#2d2d30;padding:0.6rem;border-radius:8px;border:1px solid #3e3e42;cursor:pointer;transition:all 0.2s;" onmouseover="this.style.borderColor='#ef5350'" onmouseout="this.style.borderColor='#3e3e42'">
                            <input type="checkbox" class="month-checkbox-capnord" value="${i + 1}" checked style="margin-right:0.5rem;accent-color:#ef5350;">
                            <span style="color:#fff;font-size:0.9rem;">${m}</span>
                        </label>
                    `).join('')}
                </div>
            </div>
            
            <div style="display:flex;gap:0.75rem;margin-top:2rem;">
                <button id="situationAnnuelleCancelCapNord" style="flex:1;padding:0.875rem 1.5rem;background:#3e3e42;color:#fff;border:none;border-radius:10px;cursor:pointer;font-size:0.95rem;font-weight:600;transition:all 0.2s;" onmouseover="this.style.background='#4e4e52'" onmouseout="this.style.background='#3e3e42'">
                    Annuler
                </button>
                <button id="situationAnnuelleGenerateCapNord" style="flex:2;padding:0.875rem 1.5rem;background:linear-gradient(135deg, #ef5350 0%, #c62828 100%);color:#fff;border:none;border-radius:10px;cursor:pointer;font-size:0.95rem;font-weight:600;transition:all 0.2s;box-shadow:0 4px 12px rgba(239,83,80,0.3);display:flex;align-items:center;justify-content:center;gap:0.5rem;" onmouseover="this.style.transform='translateY(-2px)';this.style.boxShadow='0 6px 20px rgba(239,83,80,0.4)'" onmouseout="this.style.transform='translateY(0)';this.style.boxShadow='0 4px 12px rgba(239,83,80,0.3)'">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"></path>
                        <polyline points="14 2 14 8 20 8"></polyline>
                        <line x1="12" y1="18" x2="12" y2="12"></line>
                        <line x1="9" y1="15" x2="15" y2="15"></line>
                    </svg>
                    <span>Générer PDF</span>
                </button>
            </div>
        `;

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        let filteredClients = clients;

        window.toggleAllMonthsCapNord = function (selectAll) {
            document.querySelectorAll('.month-checkbox-capnord').forEach(cb => cb.checked = selectAll);
        };

        window.searchSituationAnnuelleClientsCapNord = function (query) {
            if (!query || query.trim().length === 0) {
                filteredClients = clients;
            } else {
                const searchTerm = query.toLowerCase().trim();
                filteredClients = clients.filter(client =>
                    (client.nom || '').toLowerCase().includes(searchTerm) ||
                    (client.ice || '').toLowerCase().includes(searchTerm)
                );
            }
            displaySituationAnnuelleClientsListCapNord();
        };

        function displaySituationAnnuelleClientsListCapNord() {
            const dropdown = document.getElementById('situationAnnuelleClientsDropdownCapNord');
            if (!dropdown) return;

            if (filteredClients.length === 0) {
                dropdown.innerHTML = '<div style="padding:1rem;text-align:center;color:#999;">Aucun client trouvé</div>';
                dropdown.style.display = 'block';
                return;
            }

            dropdown.innerHTML = filteredClients.slice(0, 10).map(client => `
                <div class="situation-annuelle-dropdown-item" onmousedown="selectSituationAnnuelleClientCapNord(${client.id}, '${client.nom.replace(/'/g, "\\'")}', '${client.ice}')">
                    <div style="color:#fff;font-weight:600;margin-bottom:0.25rem;">${client.nom}</div>
                    ${client.ice && client.ice !== '0' ? `<div style="color:#999;font-size:0.85rem;">ICE: ${client.ice}</div>` : ''}
                </div>
            `).join('');
            dropdown.style.display = 'block';
        }

        window.showSituationAnnuelleClientsListCapNord = function () {
            if (clients.length > 0) {
                filteredClients = clients;
                displaySituationAnnuelleClientsListCapNord();
            }
        };

        window.hideSituationAnnuelleClientsListCapNord = function () {
            setTimeout(() => {
                const dropdown = document.getElementById('situationAnnuelleClientsDropdownCapNord');
                if (dropdown) dropdown.style.display = 'none';
            }, 200);
        };

        window.selectSituationAnnuelleClientCapNord = function (id, nom, ice) {
            document.getElementById('situationAnnuelleClientInputCapNord').value = `${nom} (${ice})`;
            document.getElementById('situationAnnuelleClientIdCapNord').value = id;
            document.getElementById('situationAnnuelleClientsDropdownCapNord').style.display = 'none';
        };

        document.getElementById('situationAnnuelleCancelCapNord').onclick = () => overlay.remove();

        document.getElementById('situationAnnuelleGenerateCapNord').onclick = async () => {
            const clientId = document.getElementById('situationAnnuelleClientIdCapNord').value;
            const year = parseInt(document.getElementById('situationAnnuelleYearCapNord').value);

            const selectedMonths = Array.from(document.querySelectorAll('.month-checkbox-capnord:checked')).map(cb => parseInt(cb.value));
            const includeFacture = document.getElementById('situationAnnuelleTypeFactureCapNord').checked;
            const includeDevis = document.getElementById('situationAnnuelleTypeDevisCapNord').checked;

            if (!clientId) {
                window.notify.error('Erreur', 'Veuillez sélectionner un client', 3000);
                return;
            }

            if (selectedMonths.length === 0) {
                window.notify.error('Erreur', 'Veuillez sélectionner au moins un mois', 3000);
                return;
            }

            if (!includeFacture && !includeDevis) {
                window.notify.error('Erreur', 'Veuillez sélectionner au moins un type de document', 3000);
                return;
            }

            overlay.remove();
            await generateSituationAnnuelleCapNord(clientId, year, selectedMonths, includeFacture, includeDevis);
        };

        // Prevent closing on overlay click
        overlay.onclick = (e) => {
            e.stopPropagation();
        };

    } catch (error) {
        console.error('Error showing SITUATION modal:', error);
        window.notify.error('Erreur', 'Impossible d\'afficher la fenêtre', 3000);
    }
};

// Generate SITUATION PDF for CapNord
window.generateSituationAnnuelleCapNord = async function (clientId, year, selectedMonths, includeFacture, includeDevis) {
    try {
        window.notify.info('Info', 'Génération du rapport annuel en cours...', 2000);

        // Get client info
        const clientsResult = await window.electron.dbCapNord.getAllClients();
        const client = clientsResult.data.find(c => c.id == clientId);

        if (!client) {
            window.notify.error('Erreur', 'Client introuvable', 3000);
            return;
        }

        // Get all invoices for this client
        const invoicesResult = await window.electron.dbCapNord.getAllInvoices('CAPNORD');
        if (!invoicesResult.success) {
            window.notify.error('Erreur', 'Impossible de charger les factures', 3000);
            return;
        }

        // Filter invoices for the selected year and client
        const yearInvoices = invoicesResult.data.filter(inv => {
            const invDate = (window.safeParseDate||function(d){return new Date(d)})(inv.document_date);
            return inv.client_id == clientId && invDate.getFullYear() === year;
        });

        if (yearInvoices.length === 0) {
            window.notify.warning('Attention', 'Aucune facture trouvée pour cette année', 4000);
            return;
        }

        // Aggregate data by month
        const monthsData = [];
        const monthNames = ['', 'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

        let grandTotalHT = 0;
        let grandTotalTVA = 0;
        let grandTotalTTC = 0;

        for (const m of selectedMonths.sort((a, b) => a - b)) {
            const monthInvoices = yearInvoices.filter(inv => {
                const d = (window.safeParseDate||function(d){return new Date(d)})(inv.document_date);
                const invType = (inv.document_type || '').toLowerCase();

                const isMonthMatch = d.getMonth() + 1 === m;
                const isTypeMatch = (includeFacture && invType === 'facture') || (includeDevis && invType === 'devis');

                return isMonthMatch && isTypeMatch;
            });

            if (monthInvoices.length > 0) {
                let facturesCount = 0;
                let devisCount = 0;
                let monthTotalHT = 0;
                let monthTotalTTC = 0;
                let monthTotalTVA = 0;

                monthInvoices.forEach(inv => {
                    const invHT = parseFloat(inv.total_ht || 0);
                    const invTTC = parseFloat(inv.total_ttc || 0);
                    // Smart fallback for TVA: use stored value, or calculate difference
                    const invTVA = parseFloat(inv.montant_tva || 0) || (invTTC - invHT);

                    monthTotalHT += invHT;
                    monthTotalTVA += invTVA;
                    monthTotalTTC += invTTC;

                    grandTotalTVA += invTVA;
                    grandTotalTTC += invTTC;

                    if (inv.document_type === 'facture') facturesCount++;
                    else if (inv.document_type === 'devis') devisCount++;
                });

                grandTotalHT += monthTotalHT;

                monthsData.push({
                    monthName: monthNames[m],
                    facturesCount,
                    devisCount,
                    totalHT: monthTotalHT,
                    totalTTC: monthTotalTTC
                });
            }
        }

        if (monthsData.length === 0) {
            window.notify.warning('Attention', 'Aucune donnée trouvée pour les critères sélectionnés', 4000);
            return;
        }

        // PDF Generation
        if (typeof window.jspdf === 'undefined') {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
            await new Promise((resolve) => { script.onload = resolve; document.head.appendChild(script); });
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // Same CAP NORD design as the facture: header, table, totals and footer (pdf_helpers_capnord.js)
        const kit = await window.createCapNordPdfKit(doc);

        kit.header({
            title: 'SITUATION',
            left: [
                { label: 'PÉRIODE : ', value: periodLabelCapNord(year, selectedMonths, `${year}`) },
                { label: 'DATE : ', value: new Date().toLocaleDateString('fr-FR') }
            ],
            client: { name: client.nom, ice: client.ice }
        });

        const countColumns = [];
        if (includeFacture) countColumns.push({ label: 'Nbr FACTURES', key: 'facturesCount' });
        if (includeDevis) countColumns.push({ label: 'Nbr DEVIS', key: 'devisCount' });
        const monthWidth = 40;
        const countWidth = 28;
        const moneyWidth = (kit.TABLE_WIDTH - monthWidth - countWidth * countColumns.length) / 2;

        kit.table([
            { label: 'MOIS', width: monthWidth, align: 'left' },
            ...countColumns.map((c) => ({ label: c.label, width: countWidth, align: 'center' })),
            { label: 'TOTAL H.T', width: moneyWidth, align: 'right' },
            { label: 'TOTAL T.T.C', width: moneyWidth, align: 'right' }
        ], monthsData.map((row) => ({
            cells: [row.monthName, ...countColumns.map((c) => String(row[c.key])), kit.format(row.totalHT), kit.format(row.totalTTC)]
        })));
        kit.totals([
            { label: 'TOTAL HT', value: grandTotalHT, dark: true },
            { label: 'TOTAL TVA', value: grandTotalTVA, dark: false },
            { label: 'TOTAL TTC', value: grandTotalTTC, dark: true }
        ]);
        kit.footers();

        // Save
        const filename = `Situation_Annuelle_${client.nom.replace(/\s+/g, '_')}_${year}_CAPNORD.pdf`;
        doc.save(filename);

        window.notify.success('Succès', 'Rapport annuel généré avec succès', 3000);

    } catch (error) {
        console.error('Error generating annual report for CapNord:', error);
        window.notify.error('Erreur', 'Impossible de générer le rapport: ' + error.message, 4000);
    }
};

function formatAmountCapNord(amount) {
    if (isNaN(amount) || amount === null || amount === undefined) {
        return '0.00';
    }
    const num = parseFloat(amount);
    const parts = num.toFixed(2).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return parts.join('.');
}

/** "JANVIER 2026", "DE JANVIER À MARS 2026", "JANVIER, MARS 2026" or the whole year. */
function periodLabelCapNord(year, selectedMonths, wholeYear) {
    const names = ['', 'JANVIER', 'FÉVRIER', 'MARS', 'AVRIL', 'MAI', 'JUIN', 'JUILLET', 'AOÛT', 'SEPTEMBRE', 'OCTOBRE', 'NOVEMBRE', 'DÉCEMBRE'];
    if (!selectedMonths || selectedMonths.length === 0 || selectedMonths.length >= 12) return wholeYear;
    const sorted = [...selectedMonths].sort((x, y) => x - y);
    const contiguous = sorted.every((v, i) => i === 0 || v === sorted[i - 1] + 1);
    if (sorted.length === 1) return `${names[sorted[0]]} ${year}`;
    if (contiguous) {
        const start = names[sorted[0]];
        const prefix = ['AVRIL', 'AOÛT', 'OCTOBRE'].includes(start) ? "D'" : 'DE ';
        return `${prefix}${start} À ${names[sorted[sorted.length - 1]]} ${year}`;
    }
    return sorted.map((v) => names[v]).join(', ') + ` ${year}`;
}

// ==========================================
// PART 2: Global Clients Annual Report (New Logic)
// ==========================================

// Show SITUATION Modal for Multiple Clients
window.showSituationAnnuelleClientsModalCapNord = async function () {
    try {
        // Get all clients from CapNord database
        const clientsResult = await window.electron.dbCapNord.getAllClients();
        const clients = clientsResult.success ? clientsResult.data : [];

        const currentYear = new Date().getFullYear();
        const years = [currentYear, currentYear - 1, currentYear - 2, currentYear - 3, currentYear - 4];

        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.9);z-index:999999;display:flex;align-items:center;justify-content:center;animation:fadeIn 0.2s;padding:2rem;';

        const modal = document.createElement('div');
        modal.style.cssText = 'background:linear-gradient(145deg, #2a2a2e 0%, #1a1a1e 100%);border:2px solid #4a90e2;border-radius:20px;padding:2rem;width:700px;max-height:85vh;overflow-y:auto;box-shadow:0 25px 80px rgba(0,0,0,0.95);';

        modal.innerHTML = `
            <style>
                @keyframes fadeIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
                @keyframes slideDown { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
                .client-checkbox-item-glob:hover { background: rgba(74,144,226,0.1); }
            </style>
            <div style="display:flex;align-items:center;gap:1rem;margin-bottom:2rem;padding-bottom:1.5rem;border-bottom:2px solid #3a3a3e;">
                <div style="background:linear-gradient(135deg, #667eea 0%, #764ba2 100%);padding:1rem;border-radius:12px;box-shadow:0 4px 15px rgba(102,126,234,0.3);">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                        <circle cx="9" cy="7" r="4"></circle>
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                        <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                    </svg>
                </div>
                <div style="flex:1;">
                    <h2 style="color:#fff;margin:0;font-size:1.6rem;font-weight:700;letter-spacing:-0.5px;">Situation Globale</h2>
                    <p style="color:#999;margin:0.25rem 0 0 0;font-size:0.9rem;">Générer un rapport global pour plusieurs clients</p>
                </div>
            </div>

            <div style="margin-bottom:1.25rem;position:relative;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
                    <label style="display:block;color:#4a90e2;font-weight:600;font-size:0.9rem;text-transform:uppercase;letter-spacing:0.5px;">Clients</label>
                    <div>
                        <button type="button" onclick="toggleAllClientsCapNordGlob(true)" style="background:none;border:none;color:#4a90e2;cursor:pointer;font-size:0.85rem;margin-right:0.5rem;text-decoration:underline;">Tout sélectionner</button>
                        <button type="button" onclick="toggleAllClientsCapNordGlob(false)" style="background:none;border:none;color:#999;cursor:pointer;font-size:0.85rem;text-decoration:underline;">Tout désélectionner</button>
                    </div>
                </div>
                <input type="text" id="situationClientsSearchCapNordGlob" placeholder="Rechercher un client..."
                       autocomplete="off"
                       style="width:100%;padding:0.875rem 1rem;background:#2d2d30;border:1px solid #3e3e42;border-radius:10px 10px 0 0;color:#fff;font-size:0.95rem;outline:none;transition:all 0.2s;"
                       onfocus="this.style.borderColor='#4a90e2';this.style.boxShadow='0 0 0 3px rgba(74,144,226,0.1)'"
                       onblur="this.style.borderColor='#3e3e42';this.style.boxShadow='none'"
                       oninput="filterClientsCapNordGlob(this.value)">
                <div id="clientsSelectionListCapNordGlob" style="max-height:200px;overflow-y:auto;background:#2d2d30;border:1px solid #3e3e42;border-top:none;border-radius:0 0 10px 10px;">
                    ${clients.map(client => `
                        <label class="client-checkbox-item-glob" style="display:flex;align-items:center;padding:0.75rem 1rem;cursor:pointer;border-bottom:1px solid #3e3e42;transition:all 0.2s;">
                            <input type="checkbox" class="client-checkbox-capnord-glob" value="${client.id}" data-name="${client.nom}" style="margin-right:1rem;accent-color:#4a90e2;width:18px;height:18px;">
                            <span style="color:#fff;font-size:0.95rem;">${client.nom}</span>
                            ${client.ice ? `<span style="color:#999;font-size:0.8rem;margin-left:auto;">${client.ice}</span>` : ''}
                        </label>
                    `).join('')}
                </div>
                <div style="margin-top:0.5rem;font-size:0.85rem;color:#999;text-align:right;">
                    <span id="selectedClientsCountCapNordGlob">0</span> client(s) sélectionné(s)
                </div>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-bottom:1.25rem;">
                <div>
                    <label style="display:block;color:#4a90e2;margin-bottom:0.5rem;font-weight:600;font-size:0.9rem;text-transform:uppercase;letter-spacing:0.5px;">Année</label>
                    <select id="situationAnnuelleCapNordYearCapNord" style="width:100%;padding:0.875rem 1rem;background:#2d2d30;border:1px solid #3e3e42;border-radius:10px;color:#fff;font-size:0.95rem;outline:none;cursor:pointer;transition:all 0.2s;" onfocus="this.style.borderColor='#4a90e2';this.style.boxShadow='0 0 0 3px rgba(74,144,226,0.1)'" onblur="this.style.borderColor='#3e3e42';this.style.boxShadow='none'">
                        ${years.map(y => `<option value="${y}" ${y === currentYear ? 'selected' : ''}>${y}</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label style="display:block;color:#4a90e2;margin-bottom:0.5rem;font-weight:600;font-size:0.9rem;text-transform:uppercase;letter-spacing:0.5px;">Types de documents</label>
                    <div style="display:flex;gap:1rem;padding:0.875rem 0;">
                        <label style="display:flex;align-items:center;color:#fff;cursor:pointer;font-size:0.95rem;">
                            <input type="checkbox" id="situationAnnuelleCapNordTypeFactureCapNord" checked style="margin-right:0.5rem;accent-color:#4a90e2;width:18px;height:18px;">
                            Facture
                        </label>
                        <label style="display:flex;align-items:center;color:#fff;cursor:pointer;font-size:0.95rem;">
                            <input type="checkbox" id="situationAnnuelleCapNordTypeDevisCapNord" checked style="margin-right:0.5rem;accent-color:#4a90e2;width:18px;height:18px;">
                            Devis
                        </label>
                    </div>
                </div>
            </div>

            <div style="margin-bottom:1.5rem;padding:1.25rem;background:linear-gradient(135deg, #2d3436 0%, #252729 100%);border:1px solid #3e3e42;border-radius:12px;">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;">
                    <div style="display:flex;align-items:center;gap:0.5rem;">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4a90e2" stroke-width="2">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                            <line x1="16" y1="2" x2="16" y2="6"></line>
                            <line x1="8" y1="2" x2="8" y2="6"></line>
                            <line x1="3" y1="10" x2="21" y2="10"></line>
                        </svg>
                        <span style="color:#4a90e2;font-weight:700;font-size:0.95rem;">Mois à inclure</span>
                    </div>
                    <div>
                        <button type="button" onclick="toggleAllMonthsCapNordGlobal(true)" style="background:none;border:none;color:#4a90e2;cursor:pointer;font-size:0.85rem;margin-right:0.5rem;text-decoration:underline;">Tout sélectionner</button>
                        <button type="button" onclick="toggleAllMonthsCapNordGlobal(false)" style="background:none;border:none;color:#999;cursor:pointer;font-size:0.85rem;text-decoration:underline;">Tout désélectionner</button>
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(4, 1fr);gap:0.6rem;">
                    ${['Janv', 'Févr', 'Mars', 'Avril', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'].map((m, i) => `
                        <label style="display:flex;align-items:center;background:#1e1e1e;padding:0.6rem 0.75rem;border-radius:8px;border:1px solid #3e3e42;cursor:pointer;transition:all 0.2s;" onmouseover="this.style.borderColor='#4a90e2';this.style.background='rgba(74,144,226,0.08)'" onmouseout="this.style.borderColor='#3e3e42';this.style.background='#1e1e1e'">
                            <input type="checkbox" class="month-checkbox-capnord-global" value="${i + 1}" checked style="margin-right:0.5rem;accent-color:#4a90e2;">
                            <span style="color:#fff;font-size:0.85rem;">${m}</span>
                        </label>
                    `).join('')}
                </div>
            </div>

            <div style="display:flex;gap:0.75rem;margin-top:1.5rem;">
                <button id="situationAnnuelleCapNordCancelCapNord" style="flex:1;padding:0.875rem 1.5rem;background:#3e3e42;color:#fff;border:none;border-radius:10px;cursor:pointer;font-size:0.95rem;font-weight:600;transition:all 0.2s;" onmouseover="this.style.background='#4e4e52'" onmouseout="this.style.background='#3e3e42'">
                    Annuler
                </button>
                <button id="situationAnnuelleCapNordGenerateCapNord" style="flex:2;padding:0.875rem 1.5rem;background:linear-gradient(135deg, #4a90e2 0%, #357abd 100%);color:#fff;border:none;border-radius:10px;cursor:pointer;font-size:0.95rem;font-weight:600;transition:all 0.2s;box-shadow:0 4px 12px rgba(74,144,226,0.3);display:flex;align-items:center;justify-content:center;gap:0.5rem;" onmouseover="this.style.transform='translateY(-2px)';this.style.boxShadow='0 6px 20px rgba(74,144,226,0.4)'" onmouseout="this.style.transform='translateY(0)';this.style.boxShadow='0 4px 12px rgba(74,144,226,0.3)'">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"></path>
                        <polyline points="7 10 12 15 17 10"></polyline>
                        <line x1="12" y1="15" x2="12" y2="3"></line>
                    </svg>
                    <span>Générer PDF</span>
                </button>
            </div>
        `;

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        // Scripts for interaction
        window.toggleAllClientsCapNordGlob = function (selectAll) {
            document.querySelectorAll('.client-checkbox-capnord-glob').forEach(cb => {
                if (cb.closest('label').style.display !== 'none') {
                    cb.checked = selectAll;
                }
            });
            updateSelectedCountCapNordGlob();
        };

        window.toggleAllMonthsCapNordGlobal = function (selectAll) {
            document.querySelectorAll('.month-checkbox-capnord-global').forEach(cb => cb.checked = selectAll);
        };

        window.filterClientsCapNordGlob = function (query) {
            const term = query.toLowerCase();
            document.querySelectorAll('.client-checkbox-item-glob').forEach(item => {
                const name = item.querySelector('span').textContent.toLowerCase();
                item.style.display = name.includes(term) ? 'flex' : 'none';
            });
        };

        function updateSelectedCountCapNordGlob() {
            const count = document.querySelectorAll('.client-checkbox-capnord-glob:checked').length;
            const el = document.getElementById('selectedClientsCountCapNordGlob');
            if (el) el.innerText = count;
        }

        document.querySelectorAll('.client-checkbox-capnord-glob').forEach(cb => {
            cb.addEventListener('change', updateSelectedCountCapNordGlob);
        });

        document.getElementById('situationAnnuelleCapNordCancelCapNord').onclick = () => overlay.remove();

        document.getElementById('situationAnnuelleCapNordGenerateCapNord').onclick = async () => {
            const selectedClientIds = Array.from(document.querySelectorAll('.client-checkbox-capnord-glob:checked')).map(cb => cb.value);
            const selectedMonths = Array.from(document.querySelectorAll('.month-checkbox-capnord-global:checked')).map(cb => parseInt(cb.value));
            const year = parseInt(document.getElementById('situationAnnuelleCapNordYearCapNord').value);
            const includeFacture = document.getElementById('situationAnnuelleCapNordTypeFactureCapNord').checked;
            const includeDevis = document.getElementById('situationAnnuelleCapNordTypeDevisCapNord').checked;

            if (selectedClientIds.length === 0) {
                window.notify.error('Erreur', 'Veuillez sélectionner au moins un client', 3000);
                return;
            }

            if (!includeFacture && !includeDevis) {
                window.notify.error('Erreur', 'Veuillez sélectionner au moins un type de document', 3000);
                return;
            }

            if (selectedMonths.length === 0) {
                window.notify.error('Erreur', 'Veuillez sélectionner au moins un mois', 3000);
                return;
            }

            overlay.remove();
            await generateSituationAnnuelleClientsCapNord(selectedClientIds, year, selectedMonths, includeFacture, includeDevis);
        };

        overlay.onclick = (e) => { e.stopPropagation(); };

    } catch (error) {
        console.error('Error showing SITUATION Global modal:', error);
        window.notify.error('Erreur', 'Impossible d\'afficher la fenêtre', 3000);
    }
};

// Generate SITUATION PDF for Multiple Clients (CapNord) - Summary table with Mensuelle-style design
window.generateSituationAnnuelleClientsCapNord = async function (clientIds, year, selectedMonths, includeFacture, includeDevis) {
    try {
        window.notify.info('Info', 'Génération du rapport global en cours...', 2000);

        const invoicesResult = await window.electron.dbCapNord.getAllInvoices('CAPNORD');
        if (!invoicesResult.success) {
            window.notify.error('Erreur', 'Impossible de charger les factures', 3000);
            return;
        }

        const clientsResult = await window.electron.dbCapNord.getAllClients();
        const allClients = clientsResult.success ? clientsResult.data : [];

        const yearInvoices = invoicesResult.data.filter(inv => {
            const invDate = (window.safeParseDate||function(d){return new Date(d)})(inv.document_date);
            const month = invDate.getMonth() + 1;
            return clientIds.includes(String(inv.client_id)) &&
                invDate.getFullYear() === year &&
                selectedMonths.includes(month);
        });

        if (yearInvoices.length === 0) {
            window.notify.warning('Attention', 'Aucun document trouvé pour cette année et ces clients', 4000);
            return;
        }

        // Aggregate data by CLIENT (original logic)
        const clientsData = [];
        let grandTotalHT = 0;
        let grandTotalTVA = 0;
        let grandTotalTTC = 0;

        for (const clientId of clientIds) {
            const client = allClients.find(c => String(c.id) === String(clientId));
            const clientName = client ? client.nom : `Client #${clientId}`;

            const clientInvoices = yearInvoices.filter(inv => {
                const invType = (inv.document_type || '').toLowerCase();
                let isTypeMatch = false;
                if (invType === 'facture' && includeFacture) isTypeMatch = true;
                else if (invType === 'devis' && includeDevis) isTypeMatch = true;
                return String(inv.client_id) === String(clientId) && isTypeMatch;
            });

            if (clientInvoices.length > 0) {
                let clientTotalHT = 0;
                let clientTotalTVA = 0;
                let clientTotalTTC = 0;

                clientInvoices.forEach(inv => {
                    const invHT = parseFloat(inv.total_ht || 0);
                    const invTTC = parseFloat(inv.total_ttc || 0);
                    const invTVA = parseFloat(inv.montant_tva || 0) || (invTTC - invHT);
                    clientTotalHT += invHT;
                    clientTotalTVA += invTVA;
                    clientTotalTTC += invTTC;
                });

                grandTotalHT += clientTotalHT;
                grandTotalTVA += clientTotalTVA;
                grandTotalTTC += clientTotalTTC;

                clientsData.push({
                    clientName: clientName.toUpperCase(),
                    nbDocs: clientInvoices.length,
                    totalHT: clientTotalHT,
                    totalTTC: clientTotalTTC
                });
            }
        }

        if (clientsData.length === 0) {
            window.notify.warning('Attention', 'Aucune donnée trouvée pour les critères sélectionnés', 4000);
            return;
        }

        // PDF Generation
        if (typeof window.jspdf === 'undefined') {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
            await new Promise((resolve) => { script.onload = resolve; document.head.appendChild(script); });
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // Same CAP NORD design as the facture: header, table, totals and footer (pdf_helpers_capnord.js)
        const kit = await window.createCapNordPdfKit(doc);

        kit.header({
            title: 'SITUATION GLOBALE',
            left: [
                { label: 'PÉRIODE : ', value: periodLabelCapNord(year, selectedMonths, `ANNÉE ${year}`) },
                { label: 'DATE : ', value: new Date().toLocaleDateString('fr-FR') }
            ],
            client: clientsData.length === 1
                ? { name: clientsData[0].clientName }
                : { label: 'CLIENTS: ', name: `${clientsData.length} CLIENTS` }
        });

        kit.table([
            { label: 'CLIENT', width: 76, align: 'left', wrap: true },
            { label: 'NB DOCS', width: 22, align: 'center' },
            { label: 'TOTAL H.T', width: 35.25, align: 'right' },
            { label: 'TOTAL T.T.C', width: 35.25, align: 'right' }
        ], clientsData.map((row) => ({
            cells: [row.clientName, String(row.nbDocs), kit.format(row.totalHT), kit.format(row.totalTTC)]
        })));
        kit.totals([
            { label: 'TOTAL HT', value: grandTotalHT, dark: true },
            { label: 'TOTAL TVA', value: grandTotalTVA, dark: false },
            { label: 'TOTAL TTC', value: grandTotalTTC, dark: true }
        ]);
        kit.footers();

        const filename = `Situation_Globale_${year}_CAPNORD.pdf`;
        doc.save(filename);

        window.notify.success('Succès', 'Rapport global généré avec succès', 3000);

    } catch (error) {
        console.error('Error generating global report for CapNord:', error);
        window.notify.error('Erreur', 'Impossible de générer le rapport: ' + error.message, 4000);
    }
};
