// Payment Modal for Invoice Creation
// Shows after creating a facture to ask about payment status

// Delete ALL payment records of an invoice (used when resetting an invoice back to
// "en attente de paiement" so it becomes exactly as if it was never paid).
// Uses only existing endpoints (no dedicated bulk-delete endpoint on the API).
window.deleteAllInvoicePayments = async function(dbApi, invoiceId) {
    try {
        const res = await dbApi.getInvoicePayments(invoiceId);
        if (res && res.success && Array.isArray(res.payments)) {
            for (const p of res.payments) {
                await dbApi.deleteInvoicePayment(invoiceId, p.id);
            }
        }
        return true;
    } catch (e) {
        console.error('[deleteAllInvoicePayments] error for invoice', invoiceId, e);
        return false;
    }
};

window.showPaymentModalMulti = function(invoiceId, clientName) {
    const modal = document.createElement('div');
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
    `;

    modal.innerHTML = `
        <div style="background: #2d2d30; border-radius: 12px; padding: 2rem; max-width: 500px; width: 90%; box-shadow: 0 10px 40px rgba(0,0,0,0.3);">
            <h2 style="color: #fff; margin: 0 0 1.5rem 0; font-size: 1.3rem;">💳 Statut de paiement</h2>
            <p style="color: #ccc; margin-bottom: 1.5rem;">Client: <strong style="color: #fff;">${clientName}</strong></p>
            
            <div style="margin-bottom: 1.5rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Statut:</label>
                <select id="paymentStatusSelect" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem;">
                    <option value="en attente de paiement" selected>En attente de paiement</option>
                    <option value="payé">Payé</option>
                </select>
            </div>

            <div id="paymentMethodContainer" style="display: none; margin-bottom: 1.5rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Méthode de paiement:</label>
                <select id="paymentMethodSelect" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem;">
                    <option value="">Sélectionner...</option>
                    <option value="Chèque">Chèque</option>
                    <option value="LCN">LCN</option>
                    <option value="Virement">Virement</option>
                    <option value="PRL">PRL</option>
                    <option value="Espèces">Espèces</option>
                </select>
            </div>

            <div id="paymentDateContainer" style="display: none; margin-bottom: 1.5rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Date de paiement:</label>
                <input type="date" id="paymentDateInput" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem; box-sizing: border-box;">
            </div>

            <div style="display: flex; gap: 1rem; justify-content: flex-end;">
                <button id="cancelPaymentBtn" style="padding: 0.75rem 1.5rem; background: #3e3e42; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 1rem;">
                    Annuler
                </button>
                <button id="confirmPaymentBtn" style="padding: 0.75rem 1.5rem; background: #4caf50; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 1rem; font-weight: 600;">
                    Confirmer
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const statusSelect = document.getElementById('paymentStatusSelect');
    const methodContainer = document.getElementById('paymentMethodContainer');
    const methodSelect = document.getElementById('paymentMethodSelect');
    const dateContainer = document.getElementById('paymentDateContainer');
    const dateInput = document.getElementById('paymentDateInput');
    const cancelBtn = document.getElementById('cancelPaymentBtn');
    const confirmBtn = document.getElementById('confirmPaymentBtn');

    // Show/hide payment method and date based on status
    statusSelect.addEventListener('change', () => {
        if (statusSelect.value === 'payé') {
            methodContainer.style.display = 'block';
            dateContainer.style.display = 'block';
            dateInput.value = new Date().toISOString().split('T')[0];
        } else {
            methodContainer.style.display = 'none';
            dateContainer.style.display = 'none';
            methodSelect.value = '';
            dateInput.value = '';
        }
    });

    // Cancel button - just close and navigate
    cancelBtn.addEventListener('click', () => {
        modal.remove();
        router.navigate('/dashboard-multi');
    });

    // Confirm button - save payment info
    confirmBtn.addEventListener('click', async () => {
        const paymentStatus = statusSelect.value;
        const paymentMethod = statusSelect.value === 'payé' ? methodSelect.value : null;
        const paymentDate = statusSelect.value === 'payé' ? dateInput.value : null;

        // Validate payment method if status is "payé"
        if (paymentStatus === 'payé' && !paymentMethod) {
            window.notify.error('Erreur', 'Veuillez sélectionner une méthode de paiement', 3000);
            return;
        }

        try {
            confirmBtn.disabled = true;
            confirmBtn.textContent = 'Enregistrement...';

            const result = await window.electron.dbMulti.updateInvoice(invoiceId, {
                payment_status: paymentStatus,
                payment_method: paymentMethod,
                payment_date: paymentDate
            });

            if (result.success) {
                modal.remove();
                window.notify.success('Succès', 'Statut de paiement enregistré', 2000);
                setTimeout(() => {
                    router.navigate('/dashboard-multi');
                }, 500);
            } else {
                throw new Error(result.error);
            }
        } catch (error) {
            console.error('Error saving payment status:', error);
            window.notify.error('Erreur', 'Impossible d\'enregistrer le statut de paiement', 3000);
            confirmBtn.disabled = false;
            confirmBtn.textContent = 'Confirmer';
        }
    });

    // Close on outside click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
            router.navigate('/dashboard-multi');
        }
    });
};

// CAP NORD CHANTIERS: same payment modal as Multi
window.showPaymentModalCapNord = function(invoiceId, clientName) {
    const modal = document.createElement('div');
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
    `;

    modal.innerHTML = `
        <div style="background: #2d2d30; border-radius: 12px; padding: 2rem; max-width: 500px; width: 90%; box-shadow: 0 10px 40px rgba(0,0,0,0.3);">
            <h2 style="color: #fff; margin: 0 0 1.5rem 0; font-size: 1.3rem;">💳 Statut de paiement</h2>
            <p style="color: #ccc; margin-bottom: 1.5rem;">Client: <strong style="color: #fff;">${clientName}</strong></p>
            
            <div style="margin-bottom: 1.5rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Statut:</label>
                <select id="paymentStatusSelect" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem;">
                    <option value="en attente de paiement" selected>En attente de paiement</option>
                    <option value="payé">Payé</option>
                </select>
            </div>

            <div id="paymentMethodContainer" style="display: none; margin-bottom: 1.5rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Méthode de paiement:</label>
                <select id="paymentMethodSelect" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem;">
                    <option value="">Sélectionner...</option>
                    <option value="Chèque">Chèque</option>
                    <option value="LCN">LCN</option>
                    <option value="Virement">Virement</option>
                    <option value="PRL">PRL</option>
                    <option value="Espèces">Espèces</option>
                </select>
            </div>

            <div id="paymentDateContainer" style="display: none; margin-bottom: 1.5rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Date de paiement:</label>
                <input type="date" id="paymentDateInput" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem; box-sizing: border-box;">
            </div>

            <div style="display: flex; gap: 1rem; justify-content: flex-end;">
                <button id="cancelPaymentBtn" style="padding: 0.75rem 1.5rem; background: #3e3e42; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 1rem;">
                    Annuler
                </button>
                <button id="confirmPaymentBtn" style="padding: 0.75rem 1.5rem; background: #4caf50; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 1rem; font-weight: 600;">
                    Confirmer
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const statusSelect = document.getElementById('paymentStatusSelect');
    const methodContainer = document.getElementById('paymentMethodContainer');
    const methodSelect = document.getElementById('paymentMethodSelect');
    const dateContainer = document.getElementById('paymentDateContainer');
    const dateInput = document.getElementById('paymentDateInput');
    const cancelBtn = document.getElementById('cancelPaymentBtn');
    const confirmBtn = document.getElementById('confirmPaymentBtn');

    // Show/hide payment method and date based on status
    statusSelect.addEventListener('change', () => {
        if (statusSelect.value === 'payé') {
            methodContainer.style.display = 'block';
            dateContainer.style.display = 'block';
            dateInput.value = new Date().toISOString().split('T')[0];
        } else {
            methodContainer.style.display = 'none';
            dateContainer.style.display = 'none';
            methodSelect.value = '';
            dateInput.value = '';
        }
    });

    // Cancel button - just close and navigate
    cancelBtn.addEventListener('click', () => {
        modal.remove();
        router.navigate('/dashboard-capnord');
    });

    // Confirm button - save payment info
    confirmBtn.addEventListener('click', async () => {
        const paymentStatus = statusSelect.value;
        const paymentMethod = statusSelect.value === 'payé' ? methodSelect.value : null;
        const paymentDate = statusSelect.value === 'payé' ? dateInput.value : null;

        // Validate payment method if status is "payé"
        if (paymentStatus === 'payé' && !paymentMethod) {
            window.notify.error('Erreur', 'Veuillez sélectionner une méthode de paiement', 3000);
            return;
        }

        try {
            confirmBtn.disabled = true;
            confirmBtn.textContent = 'Enregistrement...';

            const result = await window.electron.dbCapNord.updateInvoice(invoiceId, {
                payment_status: paymentStatus,
                payment_method: paymentMethod,
                payment_date: paymentDate
            });

            if (result.success) {
                modal.remove();
                window.notify.success('Succès', 'Statut de paiement enregistré', 2000);
                setTimeout(() => {
                    router.navigate('/dashboard-capnord');
                }, 500);
            } else {
                throw new Error(result.error);
            }
        } catch (error) {
            console.error('Error saving payment status:', error);
            window.notify.error('Erreur', 'Impossible d\'enregistrer le statut de paiement', 3000);
            confirmBtn.disabled = false;
            confirmBtn.textContent = 'Confirmer';
        }
    });

    // Close on outside click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
            router.navigate('/dashboard-capnord');
        }
    });
};

window.showPaymentModalMRY = function(invoiceId, clientName) {
    const modal = document.createElement('div');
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
    `;

    modal.innerHTML = `
        <div style="background: #2d2d30; border-radius: 12px; padding: 2rem; max-width: 500px; width: 90%; box-shadow: 0 10px 40px rgba(0,0,0,0.3);">
            <h2 style="color: #fff; margin: 0 0 1.5rem 0; font-size: 1.3rem;">💳 Statut de paiement</h2>
            <p style="color: #ccc; margin-bottom: 1.5rem;">Client: <strong style="color: #fff;">${clientName}</strong></p>
            
            <div style="margin-bottom: 1.5rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Statut:</label>
                <select id="paymentStatusSelect" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem;">
                    <option value="en attente de paiement" selected>En attente de paiement</option>
                    <option value="payé">Payé</option>
                </select>
            </div>

            <div id="paymentMethodContainer" style="display: none; margin-bottom: 1.5rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Méthode de paiement:</label>
                <select id="paymentMethodSelect" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem;">
                    <option value="">Sélectionner...</option>
                    <option value="Chèque">Chèque</option>
                    <option value="LCN">LCN</option>
                    <option value="Virement">Virement</option>
                    <option value="PRL">PRL</option>
                    <option value="Espèces">Espèces</option>
                </select>
            </div>

            <div id="paymentDateContainer" style="display: none; margin-bottom: 1.5rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Date de paiement:</label>
                <input type="date" id="paymentDateInput" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem; box-sizing: border-box;">
            </div>

            <div style="display: flex; gap: 1rem; justify-content: flex-end;">
                <button id="cancelPaymentBtn" style="padding: 0.75rem 1.5rem; background: #3e3e42; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 1rem;">
                    Annuler
                </button>
                <button id="confirmPaymentBtn" style="padding: 0.75rem 1.5rem; background: #4caf50; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 1rem; font-weight: 600;">
                    Confirmer
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const statusSelect = document.getElementById('paymentStatusSelect');
    const methodContainer = document.getElementById('paymentMethodContainer');
    const methodSelect = document.getElementById('paymentMethodSelect');
    const dateContainer = document.getElementById('paymentDateContainer');
    const dateInput = document.getElementById('paymentDateInput');
    const cancelBtn = document.getElementById('cancelPaymentBtn');
    const confirmBtn = document.getElementById('confirmPaymentBtn');

    statusSelect.addEventListener('change', () => {
        if (statusSelect.value === 'payé') {
            methodContainer.style.display = 'block';
            dateContainer.style.display = 'block';
            dateInput.value = new Date().toISOString().split('T')[0];
        } else {
            methodContainer.style.display = 'none';
            dateContainer.style.display = 'none';
            methodSelect.value = '';
            dateInput.value = '';
        }
    });

    cancelBtn.addEventListener('click', () => {
        modal.remove();
        router.navigate('/dashboard-mry');
    });

    confirmBtn.addEventListener('click', async () => {
        const paymentStatus = statusSelect.value;
        const paymentMethod = statusSelect.value === 'payé' ? methodSelect.value : null;
        const paymentDate = statusSelect.value === 'payé' ? dateInput.value : null;

        if (paymentStatus === 'payé' && !paymentMethod) {
            window.notify.error('Erreur', 'Veuillez sélectionner une méthode de paiement', 3000);
            return;
        }

        try {
            confirmBtn.disabled = true;
            confirmBtn.textContent = 'Enregistrement...';

            const result = await window.electron.db.updateInvoice(invoiceId, {
                payment_status: paymentStatus,
                payment_method: paymentMethod,
                payment_date: paymentDate
            });

            if (result.success) {
                modal.remove();
                window.notify.success('Succès', 'Statut de paiement enregistré', 2000);
                setTimeout(() => {
                    router.navigate('/dashboard-mry');
                }, 500);
            } else {
                throw new Error(result.error);
            }
        } catch (error) {
            console.error('Error saving payment status:', error);
            window.notify.error('Erreur', 'Impossible d\'enregistrer le statut de paiement', 3000);
            confirmBtn.disabled = false;
            confirmBtn.textContent = 'Confirmer';
        }
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
            router.navigate('/dashboard-mry');
        }
    });
};

window.showPaymentModalChaimae = function(invoiceId, clientName) {
    const modal = document.createElement('div');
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
    `;

    modal.innerHTML = `
        <div style="background: #2d2d30; border-radius: 12px; padding: 2rem; max-width: 500px; width: 90%; box-shadow: 0 10px 40px rgba(0,0,0,0.3);">
            <h2 style="color: #fff; margin: 0 0 1.5rem 0; font-size: 1.3rem;">💳 Statut de paiement</h2>
            <p style="color: #ccc; margin-bottom: 1.5rem;">Client: <strong style="color: #fff;">${clientName}</strong></p>
            
            <div style="margin-bottom: 1.5rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Statut:</label>
                <select id="paymentStatusSelect" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem;">
                    <option value="en attente de paiement" selected>En attente de paiement</option>
                    <option value="payé">Payé</option>
                </select>
            </div>

            <div id="paymentMethodContainer" style="display: none; margin-bottom: 1.5rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Méthode de paiement:</label>
                <select id="paymentMethodSelect" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem;">
                    <option value="">Sélectionner...</option>
                    <option value="Chèque">Chèque</option>
                    <option value="LCN">LCN</option>
                    <option value="Virement">Virement</option>
                    <option value="PRL">PRL</option>
                    <option value="Espèces">Espèces</option>
                </select>
            </div>

            <div id="paymentDateContainer" style="display: none; margin-bottom: 1.5rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Date de paiement:</label>
                <input type="date" id="paymentDateInput" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem; box-sizing: border-box;">
            </div>

            <div style="display: flex; gap: 1rem; justify-content: flex-end;">
                <button id="cancelPaymentBtn" style="padding: 0.75rem 1.5rem; background: #3e3e42; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 1rem;">
                    Annuler
                </button>
                <button id="confirmPaymentBtn" style="padding: 0.75rem 1.5rem; background: #4caf50; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 1rem; font-weight: 600;">
                    Confirmer
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const statusSelect = document.getElementById('paymentStatusSelect');
    const methodContainer = document.getElementById('paymentMethodContainer');
    const methodSelect = document.getElementById('paymentMethodSelect');
    const dateContainer = document.getElementById('paymentDateContainer');
    const dateInput = document.getElementById('paymentDateInput');
    const cancelBtn = document.getElementById('cancelPaymentBtn');
    const confirmBtn = document.getElementById('confirmPaymentBtn');

    statusSelect.addEventListener('change', () => {
        if (statusSelect.value === 'payé') {
            methodContainer.style.display = 'block';
            dateContainer.style.display = 'block';
            dateInput.value = new Date().toISOString().split('T')[0];
        } else {
            methodContainer.style.display = 'none';
            dateContainer.style.display = 'none';
            methodSelect.value = '';
            dateInput.value = '';
        }
    });

    cancelBtn.addEventListener('click', () => {
        modal.remove();
        router.navigate('/dashboard-chaimae');
    });

    confirmBtn.addEventListener('click', async () => {
        const paymentStatus = statusSelect.value;
        const paymentMethod = statusSelect.value === 'payé' ? methodSelect.value : null;
        const paymentDate = statusSelect.value === 'payé' ? dateInput.value : null;

        if (paymentStatus === 'payé' && !paymentMethod) {
            window.notify.error('Erreur', 'Veuillez sélectionner une méthode de paiement', 3000);
            return;
        }

        try {
            confirmBtn.disabled = true;
            confirmBtn.textContent = 'Enregistrement...';

            const result = await window.electron.dbChaimae.updateInvoice(invoiceId, {
                payment_status: paymentStatus,
                payment_method: paymentMethod,
                payment_date: paymentDate
            });

            if (result.success) {
                modal.remove();
                window.notify.success('Succès', 'Statut de paiement enregistré', 2000);
                setTimeout(() => {
                    router.navigate('/dashboard-chaimae');
                }, 500);
            } else {
                throw new Error(result.error);
            }
        } catch (error) {
            console.error('Error saving payment status:', error);
            window.notify.error('Erreur', 'Impossible d\'enregistrer le statut de paiement', 3000);
            confirmBtn.disabled = false;
            confirmBtn.textContent = 'Confirmer';
        }
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
            router.navigate('/dashboard-chaimae');
        }
    });
};

// ==================== EDIT PAYMENT MODALS (from detail views) ====================

// Helper function to format currency
function formatCurrency(amount) {
    return parseFloat(amount || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' DH';
}

// Helper function to format date for display
function formatDateDisplay(dateStr) {
    if (!dateStr) return '-';
    try {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        return d.toLocaleDateString('fr-FR');
    } catch(e) { return dateStr; }
}

function createEditPaymentModal(invoiceId, currentStatus, currentMethod, dbApi, refreshFn, invoiceDate, currentPaymentDate, totalTtc, totalTva) {
    const modal = document.createElement('div');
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
    `;

    // Determine initial payment date value:
    let initialPaymentDate = currentPaymentDate || '';
    if (!initialPaymentDate && invoiceDate) {
        try {
            const d = new Date(invoiceDate);
            if (!isNaN(d.getTime())) {
                initialPaymentDate = d.toISOString().split('T')[0];
            }
        } catch(e) { initialPaymentDate = invoiceDate; }
    }

    const isPartiallyPaid = currentStatus === 'partiellement payé';
    const isPaid = currentStatus === 'payé';
    
    // Calculate TVA deduction values (75% of TVA)
    const invoiceTva = parseFloat(totalTva) || 0;
    const tvaDeduction75 = invoiceTva * 0.75;
    const ttcAfterDeduction = (parseFloat(totalTtc) || 0) - tvaDeduction75;

    modal.innerHTML = `
        <div style="background: #2d2d30; border-radius: 12px; padding: 2rem; max-width: 600px; width: 90%; box-shadow: 0 10px 40px rgba(0,0,0,0.3); max-height: 90vh; overflow-y: auto;">
            <h2 style="color: #fff; margin: 0 0 1.5rem 0; font-size: 1.3rem;">💳 Modifier le statut de paiement</h2>
            
            <!-- Payment Summary Section -->
            <div id="paymentSummarySection" style="background: #1e1e1e; border-radius: 8px; padding: 1rem; margin-bottom: 1.5rem;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                    <span style="color: #aaa;">Total TTC:</span>
                    <span id="summaryTotalTtc" style="color: #fff; font-weight: 600;">${formatCurrency(totalTtc || 0)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                    <span style="color: #aaa;">Total payé:</span>
                    <span id="summaryTotalPaid" style="color: #4caf50; font-weight: 600;">0.00 DH</span>
                </div>
                <div id="tvaDeductionSummary" style="display: none; flex-direction: column; gap: 0.3rem; margin-bottom: 0.5rem; padding: 0.5rem; background: #2a2a2e; border-radius: 4px; border-left: 3px solid #ff9800;">
                    <div style="display: flex; justify-content: space-between;">
                        <span style="color: #ff9800; font-size: 0.9rem;">Retenue TVA (75%):</span>
                        <span id="summaryTvaDeduction" style="color: #ff9800; font-weight: 600;">-${formatCurrency(tvaDeduction75)}</span>
                    </div>
                </div>
                <div style="display: flex; justify-content: space-between; border-top: 1px solid #3e3e42; padding-top: 0.5rem; margin-top: 0.5rem;">
                    <span style="color: #aaa;">Reste à payer:</span>
                    <span id="summaryRemaining" style="color: #ff9800; font-weight: 600;">${formatCurrency(totalTtc || 0)}</span>
                </div>
            </div>

            <!-- Payment Mode Selection -->
            <div style="margin-bottom: 1.5rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Mode de paiement:</label>
                <select id="editPaymentModeSelect" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem;">
                    <option value="full" ${isPaid ? 'selected' : ''}>Paiement complet</option>
                    <option value="partial" ${isPartiallyPaid ? 'selected' : ''}>Paiements multiples (partiels)</option>
                    <option value="pending" ${!isPaid && !isPartiallyPaid ? 'selected' : ''}>En attente de paiement</option>
                </select>
            </div>

            <!-- TVA Deduction Option (Retenue à la source) -->
            <div id="tvaDeductionOption" style="background: #1e1e1e; border-radius: 6px; padding: 0.75rem; margin-bottom: 1.5rem; border: 1px solid #3e3e42; display: none;">
                <label style="display: flex; align-items: center; cursor: pointer; color: #e0e0e0;">
                    <input type="checkbox" id="applyTvaDeduction" style="margin-right: 0.5rem; width: 18px; height: 18px; cursor: pointer;">
                    <span>Appliquer retenue à la source (75% TVA)</span>
                </label>
                <div id="tvaDeductionDetails" style="display: none; margin-top: 0.75rem; padding-top: 0.75rem; border-top: 1px solid #3e3e42;">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; font-size: 0.85rem;">
                        <div style="color: #aaa;">TVA facture:</div>
                        <div style="color: #fff; text-align: right;">${formatCurrency(invoiceTva)}</div>
                        <div style="color: #aaa;">Retenue 75%:</div>
                        <div style="color: #ff9800; text-align: right;">-${formatCurrency(tvaDeduction75)}</div>
                        <div style="color: #aaa; font-weight: 600;">Montant à payer:</div>
                        <div style="color: #4caf50; text-align: right; font-weight: 600;" id="ttcAfterDeduction">${formatCurrency(ttcAfterDeduction)}</div>
                    </div>
                </div>
            </div>

            <!-- Full Payment Section -->
            <div id="fullPaymentSection" style="display: ${isPaid ? 'block' : 'none'};">
                <div style="margin-bottom: 1.5rem;">
                    <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Méthode de paiement:</label>
                    <select id="editPaymentMethodSelect" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem;">
                        <option value="">Sélectionner...</option>
                        <option value="Chèque" ${currentMethod === 'Chèque' ? 'selected' : ''}>Chèque</option>
                        <option value="LCN" ${currentMethod === 'LCN' ? 'selected' : ''}>LCN</option>
                        <option value="Virement" ${currentMethod === 'Virement' ? 'selected' : ''}>Virement</option>
                        <option value="PRL" ${currentMethod === 'PRL' ? 'selected' : ''}>PRL</option>
                        <option value="Espèces" ${currentMethod === 'Espèces' ? 'selected' : ''}>Espèces</option>
                    </select>
                </div>

                <div style="margin-bottom: 1.5rem;">
                    <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Date de paiement:</label>
                    <input type="date" id="editPaymentDateInput" value="${initialPaymentDate}" style="width: 100%; padding: 0.75rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem; box-sizing: border-box;">
                </div>
            </div>

            <!-- Partial Payments Section -->
            <div id="partialPaymentSection" style="display: ${isPartiallyPaid ? 'block' : 'none'};">
                <!-- Existing Payments List -->
                <div style="margin-bottom: 1rem;">
                    <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 600;">Paiements enregistrés:</label>
                    <div id="paymentsList" style="background: #1e1e1e; border-radius: 6px; max-height: 200px; overflow-y: auto;">
                        <p style="color: #888; padding: 1rem; text-align: center; margin: 0;">Chargement...</p>
                    </div>
                </div>

                <!-- Add New Payment Form -->
                <div style="background: #252526; border-radius: 8px; padding: 1rem; margin-bottom: 1rem;">
                    <h4 style="color: #fff; margin: 0 0 1rem 0; font-size: 1rem;">Ajouter un paiement</h4>
                    

                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1rem;">
                        <div>
                            <label style="color: #aaa; display: block; margin-bottom: 0.3rem; font-size: 0.9rem;">Montant:</label>
                            <input type="number" id="newPaymentAmount" step="0.01" min="0" placeholder="0.00" style="width: 100%; padding: 0.5rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 4px; box-sizing: border-box;">
                        </div>
                        <div>
                            <label style="color: #aaa; display: block; margin-bottom: 0.3rem; font-size: 0.9rem;">Date:</label>
                            <input type="date" id="newPaymentDate" value="${new Date().toISOString().split('T')[0]}" style="width: 100%; padding: 0.5rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 4px; box-sizing: border-box;">
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1rem;">
                        <div>
                            <label style="color: #aaa; display: block; margin-bottom: 0.3rem; font-size: 0.9rem;">Méthode:</label>
                            <select id="newPaymentMethod" style="width: 100%; padding: 0.5rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 4px;">
                                <option value="">Sélectionner...</option>
                                <option value="Chèque">Chèque</option>
                                <option value="LCN">LCN</option>
                                <option value="Virement">Virement</option>
                                <option value="PRL">PRL</option>
                                <option value="Espèces">Espèces</option>
                            </select>
                        </div>
                        <div>
                            <label style="color: #aaa; display: block; margin-bottom: 0.3rem; font-size: 0.9rem;">Notes (optionnel):</label>
                            <input type="text" id="newPaymentNotes" placeholder="Ex: Chèque #123" style="width: 100%; padding: 0.5rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 4px; box-sizing: border-box;">
                        </div>
                    </div>
                    
                    <button id="addPaymentBtn" style="width: 100%; padding: 0.6rem; background: #0e639c; color: #fff; border: none; border-radius: 4px; cursor: pointer; font-size: 0.9rem;">
                        + Ajouter ce paiement
                    </button>
                </div>
            </div>

            <div style="display: flex; gap: 1rem; justify-content: flex-end; margin-top: 1.5rem;">
                <button id="editCancelPaymentBtn" style="padding: 0.75rem 1.5rem; background: #3e3e42; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 1rem;">
                    Fermer
                </button>
                <button id="editConfirmPaymentBtn" style="padding: 0.75rem 1.5rem; background: #4caf50; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 1rem; font-weight: 600; display: none;">
                    Enregistrer
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const modeSelect = document.getElementById('editPaymentModeSelect');
    const fullPaymentSection = document.getElementById('fullPaymentSection');
    const partialPaymentSection = document.getElementById('partialPaymentSection');
    const methodSelect = document.getElementById('editPaymentMethodSelect');
    const dateInput = document.getElementById('editPaymentDateInput');
    const cancelBtn = document.getElementById('editCancelPaymentBtn');
    const confirmBtn = document.getElementById('editConfirmPaymentBtn');
    const paymentsList = document.getElementById('paymentsList');
    const addPaymentBtn = document.getElementById('addPaymentBtn');
    const tvaDeductionCheckbox = document.getElementById('applyTvaDeduction');
    const tvaDeductionDetails = document.getElementById('tvaDeductionDetails');
    const tvaDeductionSummary = document.getElementById('tvaDeductionSummary');
    const tvaDeductionOption = document.getElementById('tvaDeductionOption');
    
    // Summary elements
    const summaryTotalPaid = document.getElementById('summaryTotalPaid');
    const summaryRemaining = document.getElementById('summaryRemaining');
    
    let currentPayments = [];
    let invoiceTotalTtc = parseFloat(totalTtc) || 0;
    let invoiceTotalTva = parseFloat(totalTva) || 0;

    // TVA deduction checkbox handler
    if (tvaDeductionCheckbox) {
        tvaDeductionCheckbox.addEventListener('change', () => {
            const currentMode = modeSelect.value;
            if (tvaDeductionCheckbox.checked) {
                tvaDeductionDetails.style.display = 'block';
                // Show deduction in summary
                if (tvaDeductionSummary) {
                    tvaDeductionSummary.style.display = 'flex';
                    document.getElementById('summaryTvaDeduction').textContent = '-' + formatCurrency(tvaDeduction75);
                }
                if (currentMode === 'partial') {
                    // Auto-fill amount with TTC after deduction
                    const amountInput = document.getElementById('newPaymentAmount');
                    const remaining = calculateRemaining(currentPayments);
                    const deductedAmount = Math.min(remaining, ttcAfterDeduction);
                    amountInput.value = deductedAmount.toFixed(2);
                    updateSummary(currentPayments);
                } else if (currentMode === 'full') {
                    // Update remaining for full payment with deduction
                    const remaining = Math.max(0, invoiceTotalTtc - tvaDeduction75);
                    summaryRemaining.textContent = formatCurrency(remaining);
                    summaryRemaining.style.color = remaining > 0 ? '#ff9800' : '#4caf50';
                }
            } else {
                tvaDeductionDetails.style.display = 'none';
                if (tvaDeductionSummary) tvaDeductionSummary.style.display = 'none';
                if (currentMode === 'partial') {
                    updateSummary(currentPayments);
                } else if (currentMode === 'full') {
                    summaryRemaining.textContent = formatCurrency(invoiceTotalTtc);
                    summaryRemaining.style.color = invoiceTotalTtc > 0 ? '#ff9800' : '#4caf50';
                }
            }
        });
    }

    // Function to calculate remaining amount considering TVA deductions
    function calculateRemaining(payments) {
        const totalPaid = payments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
        const totalDeductions = payments.reduce((sum, p) => sum + parseFloat(p.tva_deduction_amount || 0), 0);
        return Math.max(0, invoiceTotalTtc - totalPaid - totalDeductions);
    }

    // Function to update payment summary
    function updateSummary(payments) {
        const totalPaid = payments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
        const totalDeductions = payments.reduce((sum, p) => sum + parseFloat(p.tva_deduction_amount || 0), 0);
        const remaining = Math.max(0, invoiceTotalTtc - totalPaid - totalDeductions);
        
        summaryTotalPaid.textContent = formatCurrency(totalPaid);
        summaryTotalPaid.style.color = totalPaid > 0 ? '#4caf50' : '#888';
        
        // Show TVA deduction summary if any payment has deduction
        if (totalDeductions > 0) {
            tvaDeductionSummary.style.display = 'flex';
            document.getElementById('summaryTvaDeduction').textContent = '-' + formatCurrency(totalDeductions);
        } else {
            tvaDeductionSummary.style.display = 'none';
        }
        
        summaryRemaining.textContent = formatCurrency(remaining);
        summaryRemaining.style.color = remaining > 0 ? '#ff9800' : '#4caf50';
        
        // Update remaining amount placeholder
        const amountInput = document.getElementById('newPaymentAmount');
        if (amountInput && !tvaDeductionCheckbox?.checked) {
            amountInput.placeholder = remaining > 0 ? remaining.toFixed(2) : '0.00';
        }
    }

    // Convert a stored date to the YYYY-MM-DD format required by <input type="date">
    function toInputDate(dateStr) {
        if (!dateStr) return '';
        const s = String(dateStr);
        if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
        const d = new Date(s);
        if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
        return '';
    }

    // Change a payment's date WITHOUT losing its other data.
    // The remote API has no "update payment" endpoint, so we re-create the payment
    // (add new first, then delete the old one) to avoid any data loss on failure.
    async function changePaymentDate(payment, newDate, newMethod) {
        const restored = {
            amount: parseFloat(payment.amount) || 0,
            payment_method: newMethod !== undefined ? newMethod : (payment.payment_method || null),
            payment_date: newDate,
            notes: payment.notes || null,
            tva_deduction: payment.tva_deduction || false,
            tva_deduction_amount: parseFloat(payment.tva_deduction_amount) || 0
        };
        const addRes = await dbApi.addInvoicePayment(invoiceId, restored);
        if (!addRes || !addRes.success) {
            throw new Error(addRes && addRes.error ? addRes.error : 'Échec de la mise à jour de la date');
        }
        // Old payment kept until the new one is safely added, then removed.
        const delRes = await dbApi.deleteInvoicePayment(invoiceId, payment.id);
        if (!delRes || !delRes.success) {
            console.warn('[Change Payment Date] New payment added but old one could not be deleted (id:', payment.id, ')');
        }
    }

    // Function to render payments list
    function renderPaymentsList(payments) {
        currentPayments = payments || [];
        
        if (currentPayments.length === 0) {
            paymentsList.innerHTML = '<p style="color: #888; padding: 1rem; text-align: center; margin: 0;">Aucun paiement enregistré</p>';
        } else {
            paymentsList.innerHTML = currentPayments.map(p => `
                <div style="padding: 0.75rem 1rem; border-bottom: 1px solid #3e3e42;" data-payment-id="${p.id}">
                    <div style="display: flex; align-items: center; justify-content: space-between;">
                        <div style="flex: 1;">
                            <div style="color: #fff; font-weight: 600;">
                                ${formatCurrency(p.amount)}
                                ${p.tva_deduction ? `<span style="color: #ff9800; font-size: 0.8rem; margin-left: 0.5rem;">(Retenue TVA: -${formatCurrency(p.tva_deduction_amount)})</span>` : ''}
                            </div>
                            <div style="color: #888; font-size: 0.85rem;">${p.payment_method || 'N/A'} - ${formatDateDisplay(p.payment_date)}</div>
                            ${p.notes ? `<div style="color: #666; font-size: 0.8rem; font-style: italic;">${p.notes}</div>` : ''}
                        </div>
                        <div style="display: flex; gap: 0.4rem;">
                            <button class="edit-date-btn" data-id="${p.id}" style="background: #0e639c; color: #fff; border: none; border-radius: 4px; padding: 0.3rem 0.6rem; cursor: pointer; font-size: 0.8rem;">
                                📅 Date
                            </button>
                            <button class="delete-payment-btn" data-id="${p.id}" style="background: #c53030; color: #fff; border: none; border-radius: 4px; padding: 0.3rem 0.6rem; cursor: pointer; font-size: 0.8rem;">
                                Supprimer
                            </button>
                        </div>
                    </div>
                    <div class="date-edit-row" data-id="${p.id}" style="display: none; margin-top: 0.6rem; gap: 0.5rem; align-items: center;">
                        <input type="date" class="date-edit-input" value="${toInputDate(p.payment_date)}" style="flex: 1; padding: 0.4rem; background: #1e1e1e; color: #fff; border: 1px solid #3e3e42; border-radius: 4px;">
                        <button class="date-save-btn" data-id="${p.id}" style="background: #4caf50; color: #fff; border: none; border-radius: 4px; padding: 0.4rem 0.7rem; cursor: pointer; font-size: 0.8rem;">Enregistrer</button>
                        <button class="date-cancel-btn" data-id="${p.id}" style="background: #3e3e42; color: #fff; border: none; border-radius: 4px; padding: 0.4rem 0.7rem; cursor: pointer; font-size: 0.8rem;">Annuler</button>
                    </div>
                </div>
            `).join('');

            // Toggle date editor
            paymentsList.querySelectorAll('.edit-date-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const id = e.target.dataset.id;
                    const row = paymentsList.querySelector(`.date-edit-row[data-id="${id}"]`);
                    if (row) row.style.display = (row.style.display === 'none' || !row.style.display) ? 'flex' : 'none';
                });
            });

            // Cancel date editor
            paymentsList.querySelectorAll('.date-cancel-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const id = e.target.dataset.id;
                    const row = paymentsList.querySelector(`.date-edit-row[data-id="${id}"]`);
                    if (row) row.style.display = 'none';
                });
            });

            // Save new date (via re-create, since there is no update endpoint)
            paymentsList.querySelectorAll('.date-save-btn').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    const id = e.target.dataset.id;
                    const row = paymentsList.querySelector(`.date-edit-row[data-id="${id}"]`);
                    const input = row ? row.querySelector('.date-edit-input') : null;
                    const newDate = input ? input.value : '';
                    if (!newDate) {
                        window.notify.error('Erreur', 'Veuillez choisir une date valide', 3000);
                        return;
                    }
                    const payment = currentPayments.find(pp => String(pp.id) === String(id));
                    if (!payment) return;
                    try {
                        e.target.disabled = true;
                        e.target.textContent = '...';
                        await changePaymentDate(payment, newDate);
                        window.notify.success('Succès', 'Date du paiement mise à jour', 2000);
                        loadPayments();
                        if (refreshFn) refreshFn();
                    } catch (error) {
                        console.error('Error updating payment date:', error);
                        window.notify.error('Erreur', 'Impossible de modifier la date', 3000);
                        e.target.disabled = false;
                        e.target.textContent = 'Enregistrer';
                    }
                });
            });

            // Add delete event listeners
            paymentsList.querySelectorAll('.delete-payment-btn').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    const paymentId = e.target.dataset.id;
                    if (confirm('Êtes-vous sûr de vouloir supprimer ce paiement?')) {
                        try {
                            console.log(`[Delete Payment] Deleting payment ID ${paymentId} for invoice ID ${invoiceId}`);
                            const result = await dbApi.deleteInvoicePayment(invoiceId, paymentId);
                            if (result.success) {
                                console.log('[Delete Payment] Deleted successfully');
                                window.notify.success('Succès', 'Paiement supprimé', 2000);
                                loadPayments();
                            } else {
                                throw new Error(result.error);
                            }
                        } catch (error) {
                            console.error('Error deleting payment:', error);
                            window.notify.error('Erreur', 'Impossible de supprimer le paiement', 3000);
                        }
                    }
                });
            });
        }
        
        updateSummary(currentPayments);
    }

    // Function to load payments from API
    async function loadPayments() {
        try {
            console.log(`[Load Payments] Fetching payments for invoice ID ${invoiceId} using api`, dbApi);
            const result = await dbApi.getInvoicePayments(invoiceId);
            console.log('[Load Payments] API Result:', result);
            if (result.success) {
                invoiceTotalTtc = parseFloat(result.summary?.total_ttc) || invoiceTotalTtc;
                document.getElementById('summaryTotalTtc').textContent = formatCurrency(invoiceTotalTtc);
                renderPaymentsList(result.payments || []);
            } else {
                renderPaymentsList([]);
            }
        } catch (error) {
            console.error('Error loading payments:', error);
            renderPaymentsList([]);
        }
    }

    // Mode change handler
    modeSelect.addEventListener('change', () => {
        const mode = modeSelect.value;
        
        // Show/hide TVA deduction option
        if (tvaDeductionOption && invoiceTotalTva > 0) {
            tvaDeductionOption.style.display = (mode === 'full' || mode === 'partial') ? 'block' : 'none';
        }
        
        // Reset TVA checkbox when switching modes
        if (tvaDeductionCheckbox) {
            tvaDeductionCheckbox.checked = false;
            if (tvaDeductionDetails) tvaDeductionDetails.style.display = 'none';
            if (tvaDeductionSummary) tvaDeductionSummary.style.display = 'none';
        }
        
        if (mode === 'full') {
            fullPaymentSection.style.display = 'block';
            partialPaymentSection.style.display = 'none';
            confirmBtn.style.display = 'block';
            confirmBtn.textContent = 'Marquer comme payé';
            // Reset summary for full payment
            const paidVal = isPaid ? invoiceTotalTtc : 0;
            const remainingVal = isPaid ? 0 : invoiceTotalTtc;
            summaryTotalPaid.textContent = formatCurrency(paidVal);
            summaryTotalPaid.style.color = paidVal > 0 ? '#4caf50' : '#888';
            summaryRemaining.textContent = formatCurrency(remainingVal);
            summaryRemaining.style.color = remainingVal > 0 ? '#ff9800' : '#4caf50';
        } else if (mode === 'partial') {
            fullPaymentSection.style.display = 'none';
            partialPaymentSection.style.display = 'block';
            confirmBtn.style.display = 'none';
            loadPayments();
        } else {
            fullPaymentSection.style.display = 'none';
            partialPaymentSection.style.display = 'none';
            confirmBtn.style.display = 'block';
            confirmBtn.textContent = 'Marquer en attente';
            // Reset summary for pending
            summaryTotalPaid.textContent = formatCurrency(0);
            summaryTotalPaid.style.color = '#888';
            summaryRemaining.textContent = formatCurrency(invoiceTotalTtc);
            summaryRemaining.style.color = invoiceTotalTtc > 0 ? '#ff9800' : '#4caf50';
        }
    });

    // Trigger initial state
    modeSelect.dispatchEvent(new Event('change'));

    // Add payment button handler
    addPaymentBtn.addEventListener('click', async () => {
        const amount = parseFloat(document.getElementById('newPaymentAmount').value);
        const paymentDate = document.getElementById('newPaymentDate').value;
        const paymentMethod = document.getElementById('newPaymentMethod').value;
        const notes = document.getElementById('newPaymentNotes').value;
        const applyTvaDeduction = tvaDeductionCheckbox?.checked || false;

        if (!amount || amount <= 0) {
            window.notify.error('Erreur', 'Veuillez entrer un montant valide', 3000);
            return;
        }

        if (!paymentMethod) {
            window.notify.error('Erreur', 'Veuillez sélectionner une méthode de paiement', 3000);
            return;
        }

        try {
            addPaymentBtn.disabled = true;
            addPaymentBtn.textContent = 'Ajout en cours...';

            const paymentData = {
                amount: amount,
                payment_method: paymentMethod,
                payment_date: paymentDate,
                notes: applyTvaDeduction ? (notes ? notes + ' | Retenue TVA 75%' : 'Retenue TVA 75%') : notes,
                tva_deduction: applyTvaDeduction,
                tva_deduction_amount: applyTvaDeduction ? tvaDeduction75 : 0
            };

            console.log(`[Add Payment] Adding payment for invoice ID ${invoiceId}:`, paymentData);
            const result = await dbApi.addInvoicePayment(invoiceId, paymentData);
            console.log('[Add Payment] API Result:', result);

            if (result.success) {
                window.notify.success('Succès', applyTvaDeduction ? 'Paiement avec retenue TVA ajouté' : 'Paiement ajouté', 2000);
                // Clear form
                document.getElementById('newPaymentAmount').value = '';
                document.getElementById('newPaymentNotes').value = '';
                if (tvaDeductionCheckbox) {
                    tvaDeductionCheckbox.checked = false;
                    tvaDeductionDetails.style.display = 'none';
                }
                // Reload payments list
                loadPayments();
                // Refresh parent list if needed
                if (refreshFn) refreshFn();
            } else {
                throw new Error(result.error);
            }
        } catch (error) {
            console.error('Error adding payment:', error);
            window.notify.error('Erreur', 'Impossible d\'ajouter le paiement', 3000);
        } finally {
            addPaymentBtn.disabled = false;
            addPaymentBtn.textContent = '+ Ajouter ce paiement';
        }
    });

    cancelBtn.addEventListener('click', () => {
        modal.remove();
        if (refreshFn) refreshFn();
    });

    // Confirm button for full payment or reset to pending
    confirmBtn.addEventListener('click', async () => {
        const mode = modeSelect.value;
        
        if (mode === 'full') {
            const paymentMethod = methodSelect.value;
            const paymentDate = dateInput.value;
            const applyTvaDeduction = tvaDeductionCheckbox?.checked || false;

            if (!paymentMethod) {
                window.notify.error('Erreur', 'Veuillez sélectionner une méthode de paiement', 3000);
                return;
            }

            try {
                confirmBtn.disabled = true;
                confirmBtn.textContent = 'Enregistrement...';

                console.log(`[Confirm Payment] Setting full payment for invoice ID ${invoiceId}. method: ${paymentMethod}, date: ${paymentDate}, applyTvaDeduction: ${applyTvaDeduction}`);
                let result;
                if (applyTvaDeduction) {
                    const paymentData = {
                        amount: invoiceTotalTtc - tvaDeduction75,
                        payment_method: paymentMethod,
                        payment_date: paymentDate,
                        notes: 'Paiement complet avec retenue TVA 75%',
                        tva_deduction: true,
                        tva_deduction_amount: tvaDeduction75
                    };
                    console.log(`[Confirm Payment] Adding TVA deduction payment:`, paymentData);
                    result = await dbApi.addInvoicePayment(invoiceId, paymentData);
                } else {
                    result = await dbApi.updateInvoice(invoiceId, {
                        payment_status: 'payé',
                        payment_method: paymentMethod,
                        payment_date: paymentDate
                    });
                    // The displayed date/method come from the payment records when they exist,
                    // so update those records too (date + method) to reflect the change.
                    if (result && result.success) {
                        try {
                            const payRes = await dbApi.getInvoicePayments(invoiceId);
                            const existing = (payRes && payRes.success && payRes.payments) ? payRes.payments : [];
                            for (const p of existing) {
                                await changePaymentDate(p, paymentDate, paymentMethod);
                            }
                        } catch (syncErr) {
                            console.warn('[Confirm Payment] Could not sync payment record date/method:', syncErr);
                        }
                    }
                }
                console.log('[Confirm Payment] API Result:', result);

                if (result.success) {
                    modal.remove();
                    window.notify.success('Succès', 'Statut de paiement mis à jour', 2000);
                    if (refreshFn) refreshFn();
                } else {
                    throw new Error(result.error);
                }
            } catch (error) {
                console.error('Error updating payment status:', error);
                window.notify.error('Erreur', 'Impossible de mettre à jour le statut de paiement', 3000);
                confirmBtn.disabled = false;
                confirmBtn.textContent = 'Marquer comme payé';
            }
        } else if (mode === 'pending') {
            try {
                confirmBtn.disabled = true;
                confirmBtn.textContent = 'Enregistrement...';

                console.log(`[Confirm Payment] Marking invoice ID ${invoiceId} as pending`);
                // Full reset: remove every payment record so the invoice is exactly as if
                // it was never paid (otherwise a later bulk payment would see it as "déjà payé").
                await window.deleteAllInvoicePayments(dbApi, invoiceId);
                const result = await dbApi.updateInvoice(invoiceId, {
                    payment_status: 'en attente de paiement',
                    payment_method: null,
                    payment_date: null
                });
                console.log('[Confirm Payment] API Result:', result);

                if (result.success) {
                    modal.remove();
                    window.notify.success('Succès', 'Statut de paiement mis à jour', 2000);
                    if (refreshFn) refreshFn();
                } else {
                    throw new Error(result.error);
                }
            } catch (error) {
                console.error('Error updating payment status:', error);
                window.notify.error('Erreur', 'Impossible de mettre à jour le statut de paiement', 3000);
                confirmBtn.disabled = false;
                confirmBtn.textContent = 'Marquer en attente';
            }
        }
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
            if (refreshFn) refreshFn();
        }
    });
}

window.showEditPaymentModalMulti = function(invoiceId, currentStatus, currentMethod, invoiceDate, currentPaymentDate, totalTtc, totalTva) {
    createEditPaymentModal(invoiceId, currentStatus, currentMethod, window.electron.dbMulti, () => {
        if (typeof loadInvoicesMulti === 'function') loadInvoicesMulti();
    }, invoiceDate, currentPaymentDate, totalTtc, totalTva);
};

window.showEditPaymentModalCapNord = function(invoiceId, currentStatus, currentMethod, invoiceDate, currentPaymentDate, totalTtc, totalTva) {
    createEditPaymentModal(invoiceId, currentStatus, currentMethod, window.electron.dbCapNord, () => {
        if (typeof loadInvoicesCapNord === 'function') loadInvoicesCapNord();
    }, invoiceDate, currentPaymentDate, totalTtc, totalTva);
};

window.showEditPaymentModalMRY = function(invoiceId, currentStatus, currentMethod, invoiceDate, currentPaymentDate, totalTtc, totalTva) {
    createEditPaymentModal(invoiceId, currentStatus, currentMethod, window.electron.db, () => {
        if (typeof loadInvoices === 'function') loadInvoices();
    }, invoiceDate, currentPaymentDate, totalTtc, totalTva);
};

window.showEditPaymentModalChaimae = function(invoiceId, currentStatus, currentMethod, invoiceDate, currentPaymentDate, totalTtc, totalTva) {
    createEditPaymentModal(invoiceId, currentStatus, currentMethod, window.electron.dbChaimae, () => {
        if (typeof loadInvoicesChaimae === 'function') loadInvoicesChaimae();
    }, invoiceDate, currentPaymentDate, totalTtc, totalTva);
};

// Bulk Payment logic
window.showBulkPaymentModal = async function(companyCode) {
    // Use the correct checkbox class based on company
    let checkboxClass = '.invoice-checkbox';
    if (companyCode === 'CHAIMAE') checkboxClass = '.invoice-checkbox-chaimae';
    else if (companyCode === 'MULTI') checkboxClass = '.invoice-checkbox-multi';
    else if (companyCode === 'CAPNORD') checkboxClass = '.invoice-checkbox-capnord';

    const checkboxes = document.querySelectorAll(checkboxClass + ':checked');
    if (checkboxes.length === 0) {
        window.notify.warning('Aucune sélection', 'Veuillez sélectionner au moins une facture à payer.');
        return;
    }

    const selectedIds = Array.from(checkboxes).map(cb => cb.dataset.invoiceId);
    
    let invoicesArray = [];
    let dbProvider;
    if (companyCode === 'MRY') {
        if (typeof allInvoices !== 'undefined') invoicesArray = allInvoices;
        dbProvider = window.electron.db;
    } else if (companyCode === 'CHAIMAE') {
        if (typeof allInvoicesChaimae !== 'undefined') invoicesArray = allInvoicesChaimae;
        dbProvider = window.electron.dbChaimae;
    } else if (companyCode === 'MULTI') {
        if (typeof allInvoicesMulti !== 'undefined') invoicesArray = allInvoicesMulti;
        dbProvider = window.electron.dbMulti;
    } else if (companyCode === 'CAPNORD') {
        if (typeof allInvoicesCapNord !== 'undefined') invoicesArray = allInvoicesCapNord;
        dbProvider = window.electron.dbCapNord;
    }

    // Get all selected documents (without filtering yet) so we can validate the selection
    const selectedDocuments = invoicesArray.filter(i => selectedIds.includes(i.id.toString()));

    // 1) Reject any non-facture document (devis, bon de livraison, etc.)
    const nonFactures = selectedDocuments.filter(i => i.document_type !== 'facture');
    if (nonFactures.length > 0) {
        const labels = nonFactures
            .map(i => (i.document_numero || i.document_numero_devis || `#${i.id}`))
            .join(', ');
        window.notify.warning(
            'Sélection invalide',
            `Seules les factures peuvent être payées. Veuillez désélectionner : ${labels}.`,
            6000
        );
        return;
    }

    // 2) Reject any facture that is already fully paid ("payé")
    const alreadyPaid = selectedDocuments.filter(i => i.payment_status === 'payé');
    if (alreadyPaid.length > 0) {
        const labels = alreadyPaid
            .map(i => (i.document_numero || `#${i.id}`))
            .join(', ');
        window.notify.warning(
            'Sélection invalide',
            `Ces factures sont déjà payées et ne peuvent pas être incluses : ${labels}. Sélectionnez uniquement des factures en attente ou partiellement payées.`,
            6000
        );
        return;
    }

    const selectedInvoices = selectedDocuments;

    if (selectedInvoices.length === 0) {
        window.notify.warning('Aucune sélection', 'Veuillez sélectionner au moins une facture à payer.');
        return;
    }

    // Show a loading overlay while we fetch each invoice's payments (can take a few seconds).
    const loadingOverlay = document.createElement('div');
    loadingOverlay.id = 'bulkPaymentLoadingOverlay';
    loadingOverlay.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0, 0, 0, 0.7); display: flex; align-items: center; justify-content: center;
        z-index: 10001; backdrop-filter: blur(3px);
    `;
    loadingOverlay.innerHTML = `
        <div style="background:#1e1e1e; border:1px solid #333; border-radius:12px; padding:2rem 2.5rem; display:flex; flex-direction:column; align-items:center; gap:1rem; box-shadow:0 10px 40px rgba(0,0,0,0.5);">
            <div style="width:44px; height:44px; border:4px solid #333; border-top-color:#1976d2; border-radius:50%; animation: bulkPaySpin 0.8s linear infinite;"></div>
            <div style="color:#fff; font-size:0.95rem;">Chargement des données de paiement...</div>
            <div id="bulkPayLoadingProgress" style="color:#888; font-size:0.82rem;">0 / ${selectedInvoices.length}</div>
        </div>
        <style>@keyframes bulkPaySpin { to { transform: rotate(360deg); } }</style>
    `;
    document.body.appendChild(loadingOverlay);
    const removeLoading = () => { const el = document.getElementById('bulkPaymentLoadingOverlay'); if (el) el.remove(); };
    const progressEl = () => document.getElementById('bulkPayLoadingProgress');

    // Prepare exact balances before showing modal
    const invoicesWithBalances = [];
    let baseTotalRemaining = 0;
    let possibleTvaDeductionTotal = 0;

    let processedCount = 0;
    for (const inv of selectedInvoices) {
        processedCount++;
        const p = progressEl();
        if (p) p.textContent = `${processedCount} / ${selectedInvoices.length}`;
        console.log(`[Bulk Payment] Fetching payments for invoice ID ${inv.id}`);
        let paymentsResult = null;
        try {
            paymentsResult = await dbProvider.getInvoicePayments(inv.id);
        } catch (fetchErr) {
            console.error(`[Bulk Payment] Failed to fetch payments for invoice ID ${inv.id}:`, fetchErr);
        }
        let totalPaid = 0;
        let existingTvaDeduction = false;

        if (paymentsResult && paymentsResult.success && paymentsResult.payments) {
            totalPaid = paymentsResult.payments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
            if (paymentsResult.payments.some(p => p.tva_deduction)) existingTvaDeduction = true;
        }

        let remainingTtc = parseFloat(inv.total_ttc || 0) - totalPaid;
        if (remainingTtc > 0) {
            const eligibleForTva = !existingTvaDeduction && !inv.tva_deduction;
            const possibleTvaDeduction = eligibleForTva ? parseFloat(inv.montant_tva || 0) * 0.75 : 0;
            invoicesWithBalances.push({ inv, remainingTtc, existingTvaDeduction, eligibleForTva, possibleTvaDeduction });
            baseTotalRemaining += remainingTtc;

            if (eligibleForTva) {
                possibleTvaDeductionTotal += possibleTvaDeduction;
            }
        }
    }

    // Data ready: remove the loading overlay before showing the modal.
    removeLoading();

    if (invoicesWithBalances.length === 0) {
        window.notify.warning('Information', 'Toutes les factures sélectionnées sont déjà payées.');
        return;
    }

    // Build the per-invoice R.A.S. (75% TVA) selection list
    const tvaRowsHtml = invoicesWithBalances.map((item, index) => {
        const inv = item.inv;
        const num = inv.document_numero || inv.document_numero_devis || `#${inv.id}`;
        const tvaAmount = parseFloat(inv.montant_tva || 0);
        if (item.eligibleForTva) {
            return `
                <label data-tva-row="${index}" style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.5rem 0.6rem; border-radius: 5px; cursor: pointer; color: #e0e0e0; background: #242424;">
                    <span style="display: flex; align-items: center; gap: 0.5rem; min-width: 0;">
                        <input type="checkbox" class="bulkTvaItem" data-index="${index}" style="width: 16px; height: 16px; cursor: pointer; flex-shrink: 0;">
                        <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${num}</span>
                    </span>
                    <span style="color: #ff9800; font-size: 0.85rem; white-space: nowrap;">R.A.S: -${(tvaAmount * 0.75).toFixed(2)}</span>
                </label>`;
        }
        return `
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.5rem 0.6rem; border-radius: 5px; color: #777; background: #1a1a1a;">
                <span style="display: flex; align-items: center; gap: 0.5rem; min-width: 0;">
                    <input type="checkbox" disabled style="width: 16px; height: 16px; flex-shrink: 0;">
                    <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${num}</span>
                </span>
                <span style="font-size: 0.8rem; font-style: italic; white-space: nowrap;">Déjà retenue</span>
            </div>`;
    }).join('');

    const hasEligibleTva = invoicesWithBalances.some(item => item.eligibleForTva);

    const modal = document.createElement('div');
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
        backdrop-filter: blur(4px);
    `;

    modal.innerHTML = `
        <div style="background: #1e1e1e; border: 1px solid #333; border-radius: 12px; padding: 2rem; max-width: 500px; width: 90%; box-shadow: 0 10px 40px rgba(0,0,0,0.5);">
            <h2 style="color: #fff; margin: 0 0 1.5rem 0; font-size: 1.3rem;">💳 Paiement en masse (${invoicesWithBalances.length} factures)</h2>
            <p style="color: #aaa; margin-bottom: 1.5rem; font-size: 0.9rem;">
                Le système a calculé automatiquement le reste à payer. Vous pouvez modifier ce montant pour répartir la somme sur les factures par ordre.
            </p>
            
            <div style="margin-bottom: 1.2rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 500;">Montant total à répartir (DHS)</label>
                <input type="number" id="bulkPaymentTotalAmount" step="0.01" value="${baseTotalRemaining.toFixed(2)}" style="width: 100%; padding: 0.75rem; background: #2d2d30; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1.1rem; font-weight: bold; box-sizing: border-box;">
            </div>

            <div style="margin-bottom: 1.2rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 500;">Méthode de paiement</label>
                <select id="bulkPaymentMethod" style="width: 100%; padding: 0.75rem; background: #2d2d30; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem;">
                    <option value="Virement" selected>Virement</option>
                    <option value="Chèque">Chèque</option>
                    <option value="Espèces">Espèces</option>
                    <option value="LCN">LCN</option>
                    <option value="PRL">PRL</option>
                </select>
            </div>

            <div style="margin-bottom: 1.2rem;">
                <label style="color: #e0e0e0; display: block; margin-bottom: 0.5rem; font-weight: 500;">Date de paiement</label>
                <input type="date" id="bulkPaymentDate" value="${new Date().toISOString().split('T')[0]}" style="width: 100%; padding: 0.75rem; background: #2d2d30; color: #fff; border: 1px solid #3e3e42; border-radius: 6px; font-size: 1rem; box-sizing: border-box;">
            </div>

            <div style="margin-bottom: 1.5rem;">
                <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer; color: #fff;">
                    <input type="checkbox" id="bulkPaymentTva" style="width: 18px; height: 18px; cursor: pointer;" ${hasEligibleTva ? '' : 'disabled'}>
                    Appliquer la retenue à la source (R.A.S. TVA 75%)
                </label>
                <small style="color: #888; display: block; margin-left: 1.8rem; margin-top: 0.25rem;">
                    ${hasEligibleTva
                        ? "Cochez cette case pour tout sélectionner, ou choisissez ci-dessous les factures concernées."
                        : "Aucune facture éligible (toutes ont déjà une retenue)."}
                </small>
                ${hasEligibleTva ? `
                <div style="margin-top: 0.75rem; margin-left: 1.8rem; max-height: 180px; overflow-y: auto; display: flex; flex-direction: column; gap: 0.35rem; padding-right: 0.25rem;">
                    ${tvaRowsHtml}
                </div>
                ` : ''}
            </div>

            <div style="display: flex; gap: 1rem; justify-content: flex-end;">
                <button id="bulkPaymentCancelBtn" style="padding: 0.6rem 1.2rem; background: transparent; color: #aaa; border: 1px solid #444; border-radius: 6px; cursor: pointer; font-size: 0.95rem;">Annuler</button>
                <button id="bulkPaymentConfirmBtn" style="padding: 0.6rem 1.5rem; background: #1976d2; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 0.95rem; font-weight: 600;">Confirmer et Payer</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const amountInput = document.getElementById('bulkPaymentTotalAmount');
    const tvaCheckbox = document.getElementById('bulkPaymentTva');
    const itemCheckboxes = Array.from(modal.querySelectorAll('.bulkTvaItem'));
    let userHasManuallyEditedAmount = false;

    amountInput.addEventListener('input', () => {
        userHasManuallyEditedAmount = true;
    });

    // Sum of R.A.S. for the currently checked invoices
    const getSelectedTvaTotal = () => {
        return itemCheckboxes.reduce((sum, cb) => {
            if (cb.checked) {
                const idx = parseInt(cb.dataset.index);
                return sum + (invoicesWithBalances[idx].possibleTvaDeduction || 0);
            }
            return sum;
        }, 0);
    };

    const recalcAmount = () => {
        if (!userHasManuallyEditedAmount) {
            amountInput.value = Math.max(0, baseTotalRemaining - getSelectedTvaTotal()).toFixed(2);
        }
    };

    // Master checkbox toggles all individual invoice checkboxes
    tvaCheckbox.addEventListener('change', (e) => {
        itemCheckboxes.forEach(cb => { cb.checked = e.target.checked; });
        recalcAmount();
    });

    // Individual invoice checkboxes
    itemCheckboxes.forEach(cb => {
        cb.addEventListener('change', () => {
            // Keep the master checkbox in sync (checked only if all are checked)
            tvaCheckbox.checked = itemCheckboxes.length > 0 && itemCheckboxes.every(c => c.checked);
            recalcAmount();
        });
    });

    document.getElementById('bulkPaymentCancelBtn').onclick = () => modal.remove();

    document.getElementById('bulkPaymentConfirmBtn').onclick = async () => {
        const method = document.getElementById('bulkPaymentMethod').value;
        const date = document.getElementById('bulkPaymentDate').value;
        // Set of invoice indexes that should have R.A.S. (75% TVA) applied
        const selectedTvaIndexes = new Set(
            itemCheckboxes.filter(cb => cb.checked).map(cb => parseInt(cb.dataset.index))
        );
        let poolAmount = parseFloat(document.getElementById('bulkPaymentTotalAmount').value) || 0;

        if (poolAmount <= 0) {
            window.notify.error('Erreur', 'Veuillez entrer un montant valide supérieur à 0.');
            return;
        }

        const confirmBtn = document.getElementById('bulkPaymentConfirmBtn');
        confirmBtn.disabled = true;
        confirmBtn.textContent = 'Traitement...';

        try {
            let successCount = 0;
            for (let i = 0; i < invoicesWithBalances.length; i++) {
                const item = invoicesWithBalances[i];
                if (poolAmount <= 0.001) break; // Finished distributing the pool

                const inv = item.inv;
                let neededForThisInvoice = item.remainingTtc;
                let tvaDeductionAmount = 0;
                let shouldApplyTva = false;

                if (selectedTvaIndexes.has(i) && item.eligibleForTva) {
                    tvaDeductionAmount = parseFloat(inv.montant_tva || 0) * 0.75;
                    neededForThisInvoice -= tvaDeductionAmount;
                    shouldApplyTva = true;
                }

                if (neededForThisInvoice <= 0) {
                    await dbProvider.updateInvoice(inv.id, {
                        payment_status: 'payé',
                        updated_at: new Date().toISOString()
                    });
                    successCount++;
                    continue;
                }

                let amountToPayNow = 0;
                if (poolAmount >= neededForThisInvoice) {
                    amountToPayNow = neededForThisInvoice;
                    poolAmount -= neededForThisInvoice;
                } else {
                    amountToPayNow = poolAmount;
                    poolAmount = 0;
                }

                const paymentData = {
                    amount: amountToPayNow,
                    payment_method: method,
                    payment_date: date,
                    notes: 'Paiement en masse',
                    tva_deduction: shouldApplyTva,
                    tva_deduction_amount: shouldApplyTva ? tvaDeductionAmount : 0
                };

                console.log(`[Bulk Payment] Adding payment to invoice ID ${inv.id}:`, paymentData);
                const addResult = await dbProvider.addInvoicePayment(inv.id, paymentData);
                console.log('[Bulk Payment] Add Payment API Result:', addResult);
                if (addResult && addResult.success) {
                    let newStatus = 'partiellement payé';
                    if (Math.abs(amountToPayNow - neededForThisInvoice) < 0.01) {
                        newStatus = 'payé';
                    }

                    await dbProvider.updateInvoice(inv.id, {
                        payment_status: newStatus,
                        updated_at: new Date().toISOString()
                    });
                    successCount++;
                }
            }

            modal.remove();
            window.notify.success('Succès', `${successCount} factures ont reçu un paiement.`, 3000);
            
            if (companyCode === 'MRY' && typeof window.loadInvoices === 'function') window.loadInvoices();
            else if (companyCode === 'CHAIMAE' && typeof window.loadInvoicesChaimae === 'function') window.loadInvoicesChaimae();
            else if (companyCode === 'MULTI' && typeof window.loadInvoicesMulti === 'function') window.loadInvoicesMulti();
            else if (companyCode === 'CAPNORD' && typeof window.loadInvoicesCapNord === 'function') window.loadInvoicesCapNord();

            document.querySelectorAll(checkboxClass).forEach(cb => cb.checked = false);
            if (typeof window.updateSelectedCount === 'function') window.updateSelectedCount();

        } catch (error) {
            console.error('Bulk payment error:', error);
            window.notify.error('Erreur', 'Une erreur est survenue lors du paiement en masse.');
            confirmBtn.disabled = false;
            confirmBtn.textContent = 'Confirmer et Payer';
        }
    };
};
