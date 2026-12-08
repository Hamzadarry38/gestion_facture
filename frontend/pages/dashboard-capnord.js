// CAP NORD CHANTIERS Dashboard
function DashboardCapNordPage() {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const username = user.username || 'User';

    return `
        <div class="desktop-app">
            <div class="window-header">
                <div class="window-title">
                    <img src="assets/logos/capnord.png" class="header-logo" alt="CAP NORD CHANTIERS" data-asset="assets/logos/capnord.png">
                    <span>CAP NORD CHANTIERS</span>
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

            <div class="window-content dashboard-content">
                <div class="dashboard-header">
                    <div class="dashboard-logo">
                        <img src="assets/logos/capnord.png" alt="CAP NORD CHANTIERS" data-asset="assets/logos/capnord.png">
                    </div>
                    <h1>CAP NORD CHANTIERS</h1>
                    <h2>Bienvenue dans votre tableau de bord</h2>
                    <p>Sélectionnez une option pour continuer</p>
                </div>

                <div class="dashboard-options">
                    <div class="option-card" data-action="create-invoice">
                        <div class="option-icon">📄</div>
                        <div class="option-info">
                            <h2>Créer une nouvelle facture</h2>
                            <p>Créer une facture, un devis ou une situation pour les clients</p>
                        </div>
                        <div class="option-arrow">→</div>
                    </div>

                    <div class="option-card" data-action="view-invoices">
                        <div class="option-icon">📋</div>
                        <div class="option-info">
                            <h2>Afficher les factures</h2>
                            <p>Liste de toutes les factures, devis et situations</p>
                        </div>
                        <div class="option-arrow">→</div>
                    </div>

                    ${(user.email === 'redouanerrebbahi99@gmail.com' || user.can_auto_validate === true) ? `
                    <div class="option-card" data-action="capnord-company-info">
                        <div class="option-icon">✏️</div>
                        <div class="option-info">
                            <h2>Informations de la société</h2>
                            <p>Modifier l'email, l'adresse, le téléphone, ICE, RIB... affichés sur les PDF CAP NORD</p>
                        </div>
                        <div class="option-arrow">→</div>
                    </div>` : ''}
                </div>

                <div class="dashboard-footer">
                    <button class="back-btn" data-action="back-to-select">
                        <span class="icon">←</span>
                        <span>Retour à l'accueil</span>
                    </button>
                </div>
            </div>
        </div>
    `;
}

// Initialize CapNord Dashboard
function initDashboardCapNordPage() {
    // Event listeners are handled by global event delegation
}

// Event delegation for dashboard actions
document.addEventListener('click', function (e) {
    const card = e.target.closest('[data-action]');
    if (!card) return;

    const action = card.dataset.action;

    // Check if we're on CapNord dashboard
    const selectedCompany = JSON.parse(localStorage.getItem('selectedCompany') || '{}');
    if (selectedCompany.code !== 'CAPNORD') return;

    if (action === 'create-invoice') {
        router.navigate('/create-invoice-capnord');
    } else if (action === 'view-invoices') {
        // Check if user has a saved year preference
        const rememberYear = localStorage.getItem('capnord_remember_year');
        const savedYear = localStorage.getItem('capnord_selected_year');

        if (rememberYear === 'true' && savedYear !== null) {
            // User has saved preference, go directly to invoices list
            sessionStorage.setItem('capnord_current_year', savedYear);
            router.navigate('/invoices-list-capnord');
        } else {
            // No saved preference, go to year selector first
            router.navigate('/year-selector-capnord');
        }
    } else if (action === 'capnord-company-info') {
        showCapNordCompanyInfoModal();
    } else if (action === 'back-to-select') {
        localStorage.removeItem('selectedCompany');
        router.navigate('/company-select');
    }
});

// Form to change the CAP NORD company information printed on the PDFs (CAP NORD only)
async function showCapNordCompanyInfoModal() {
    const fields = [
        { key: 'name', label: 'Nom de la société' },
        { key: 'email', label: 'Email' },
        { key: 'address', label: 'Adresse' },
        { key: 'tel', label: 'Téléphone' },
        { key: 'tp', label: 'TP N°' },
        { key: 'nif', label: 'NIF' },
        { key: 'rc', label: 'RC N°' },
        { key: 'cnss', label: 'CNSS' },
        { key: 'ice', label: 'ICE' },
        { key: 'bank', label: 'Banque' },
        { key: 'rib', label: 'RIB' }
    ];
    if (window.clearPdfTextCache) window.clearPdfTextCache('CAPNORD');
    const info = await window.loadCapNordCompanyInfo();
    const escapeAttr = (v) => String(v || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const inputStyle = 'width:100%;padding:0.6rem 0.8rem;background:#1a1a1a;border:1px solid #3e3e42;border-radius:8px;color:#e0e0e0;font-size:0.95rem;box-sizing:border-box;';

    const overlay = document.createElement('div');
    overlay.className = 'custom-modal-overlay';
    overlay.innerHTML = `
        <div class="custom-modal" style="max-width:620px;">
            <div class="custom-modal-header">
                <span class="custom-modal-icon info">🏢</span>
                <h3 class="custom-modal-title">Informations de la société - CAP NORD</h3>
            </div>
            <div class="custom-modal-body" style="max-height:65vh;overflow-y:auto;">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.8rem 1rem;">
                    ${fields.map(f => `
                        <label style="display:block;${['name', 'email', 'address', 'rib'].includes(f.key) ? 'grid-column:1 / -1;' : ''}">
                            <span style="display:block;color:#b0b0b0;font-size:0.8rem;font-weight:600;margin-bottom:0.3rem;">${f.label}</span>
                            <input type="text" data-key="${f.key}" value="${escapeAttr(info[f.key])}" style="${inputStyle}">
                        </label>`).join('')}
                </div>
                <p style="color:#888;font-size:0.8rem;margin:1rem 0 0;">Un champ laissé vide reprend la valeur par défaut. Les modifications s'appliquent à tous les PDF CAP NORD (facture, devis, bon de travaux, situations).</p>
            </div>
            <div class="custom-modal-footer">
                <button class="custom-modal-btn secondary" data-role="cancel">Annuler</button>
                <button class="custom-modal-btn primary" data-role="save">Enregistrer</button>
            </div>
        </div>`;
    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    overlay.querySelector('[data-role="cancel"]').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    overlay.querySelector('[data-role="save"]').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const values = {};
        overlay.querySelectorAll('input[data-key]').forEach(input => { values[input.dataset.key] = input.value; });
        btn.disabled = true;
        try {
            await window.saveCapNordCompanyInfo(values);
            close();
            window.notify.success('Succès', 'Informations de la société enregistrées', 3000);
        } catch (err) {
            btn.disabled = false;
            window.notify.error('Erreur', 'Enregistrement impossible: ' + err.message, 5000);
        }
    });
}
