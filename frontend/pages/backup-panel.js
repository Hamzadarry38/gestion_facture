// "Sauvegarde" panel (admin): status of the server's automatic backup, "Sauvegarder maintenant" and
// "Importer" (directly from Telegram, or from downloaded files). Every text is in French + Arabic.
// The backup itself runs on the server (database + all companies' PDFs + attachments -> Telegram).
(function () {
    const esc = (v) => String(v === undefined || v === null ? '' : v)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    /** French text with its Arabic translation underneath. */
    const bi = (fr, ar) => `<span class="bk-fr">${fr}</span><span class="bk-ar" dir="rtl">${ar}</span>`;
    /** Same, on one line (buttons). */
    const bi1 = (fr, ar) => `${fr} · <span dir="rtl">${ar}</span>`;
    /** A server message (French line + Arabic line), safely escaped. */
    const msg = (text) => String(text || '').split('\n').map((line) => `<div dir="auto">${esc(line)}</div>`).join('');

    const STYLE = `
        <style>
            @keyframes backupSpin { to { transform: rotate(360deg); } }
            .bk-ar { display:block; font-family:Tahoma,'Segoe UI',Arial,sans-serif; font-size:0.86em; color:#9e9e9e; margin-top:0.1rem; }
            .bk-tabs { display:flex; gap:0.5rem; margin-bottom:1rem; }
            .bk-tab { flex:1; padding:0.6rem; border-radius:8px; border:1px solid #3e3e42; background:#1a1a1a; color:#b0b0b0; cursor:pointer; font-size:0.9rem; }
            .bk-tab.active { border-color:#2196f3; background:#1e3a5f; color:#e3f2fd; }
            .bk-item { display:flex; gap:0.6rem; align-items:flex-start; padding:0.6rem 0.7rem; border:1px solid #3e3e42; border-radius:8px; margin-bottom:0.45rem; cursor:pointer; }
            .bk-item.selected { border-color:#4caf50; background:#1b2e1c; }
            .bk-item.disabled { opacity:0.5; cursor:not-allowed; }
            .bk-badge { display:inline-block; padding:0.05rem 0.45rem; border-radius:10px; background:#2e7d32; color:#fff; font-size:0.75rem; margin-left:0.3rem; }
        </style>`;

    const TRIGGERS = {
        manual: ['manuelle', 'يدوية'],
        auto: ['automatique', 'تلقائية'],
        'before-import': ['de sécurité (avant un import)', 'نسخة أمان (قبل الاستيراد)']
    };

    // Steps the server reports while it works -> Arabic
    const STEPS_AR = [
        [/^Téléchargement depuis Telegram \(partie (\d+)\/(\d+)\)/, (m) => `التحميل من تيليجرام (الجزء ${m[1]}/${m[2]})`],
        [/^Recherche de la sauvegarde sur Telegram/, () => 'البحث عن النسخة في تيليجرام'],
        [/^Sauvegarde de sécurité/, () => 'نسخة أمان للبيانات الحالية'],
        [/^Assemblage/, () => 'تجميع الأرشيف'],
        [/^Ouverture de l'archive/, () => 'فتح الأرشيف'],
        [/^Restauration de la base/, () => 'استرجاع قاعدة البيانات'],
        [/^Restauration des fichiers/, () => 'استرجاع الملفات (PDF والمرفقات)'],
        [/^Lecture de la base/, () => 'قراءة قاعدة البيانات'],
        [/^Création de l'archive/, () => 'إنشاء الأرشيف المشفّر'],
        [/^Envoi vers Telegram/, () => 'الإرسال إلى تيليجرام'],
        [/^Mise à jour de la liste/, () => 'تحديث قائمة النسخ في تيليجرام'],
        [/^Démarrage/, () => 'بدء العملية']
    ];

    function stepHtml(step) {
        for (const [re, ar] of STEPS_AR) {
            const m = re.exec(step || '');
            if (m) return bi(esc(step), ar(m));
        }
        return esc(step);
    }

    function fmtDate(iso) {
        if (!iso) return '—';
        const d = new Date(iso);
        if (isNaN(d)) return '—';
        const p = (n) => String(n).padStart(2, '0');
        return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
    }

    function fmtSize(bytes) {
        if (!bytes) return '0 Ko';
        if (bytes >= 1e9) return (bytes / 1e9).toFixed(2) + ' Go';
        if (bytes >= 1e6) return (bytes / 1e6).toFixed(1) + ' Mo';
        return Math.max(1, Math.round(bytes / 1e3)) + ' Ko';
    }

    const green = (html) => `<span style="color:#4caf50;">${html}</span>`;
    const orange = (html) => `<span style="color:#ff9800;">${html}</span>`;
    const red = (html) => `<span style="color:#f44336;">${html}</span>`;
    const grey = (html) => `<span style="color:#9e9e9e;font-size:0.85rem;">${html}</span>`;

    function row(label, value) {
        return `<div style="display:flex;justify-content:space-between;gap:1rem;padding:0.55rem 0;border-bottom:1px solid #2d2d30;">
            <span style="color:#9e9e9e;min-width:40%;">${label}</span><span style="color:#e0e0e0;text-align:right;">${value}</span></div>`;
    }

    function render(status, error) {
        if (error) {
            return red(bi('❌ Serveur injoignable', '❌ تعذّر الاتصال بالسيرفر')) + grey(msg(error));
        }
        const s = status || {};
        const last = s.lastRun;
        let lastHtml = orange(bi('Aucune sauvegarde pour le moment', 'لا توجد أي نسخة احتياطية بعد'));
        if (last && last.ok) {
            const trig = TRIGGERS[last.trigger] || [last.trigger, last.trigger];
            lastHtml = green(`✅ ${fmtDate(last.startedAt)}`) + '<br>'
                + grey(`${esc(last.invoices ?? '?')} factures · ${esc(last.files)} fichiers (${esc(last.pdf)} PDF) · ${fmtSize(last.size)}${last.parts > 1 ? ` · ${esc(last.parts)} parties` : ''}`
                + `<br><span dir="rtl">${esc(last.invoices ?? '?')} فاتورة · ${esc(last.files)} ملف</span><br>`
                + bi(esc(trig[0]), trig[1]) + '<br>'
                + (last.sentToTelegram ? bi('📨 Envoyée sur Telegram', '📨 أُرسلت إلى تيليجرام') : bi('⚠️ Gardée seulement sur le serveur', '⚠️ محفوظة في السيرفر فقط')));
        } else if (last) {
            lastHtml = red(bi(`❌ Échec le ${fmtDate(last.startedAt)}`, `❌ فشلت يوم ${fmtDate(last.startedAt)}`)) + grey(stepHtml(last.step) + msg(last.error));
        }
        const okSince = s.lastSuccessAt && last && !last.ok ? row(bi('Dernière réussie', 'آخر نسخة ناجحة'), fmtDate(s.lastSuccessAt)) : '';
        const imp = s.lastImport;
        const importRow = !imp ? '' : row(bi('Dernier import', 'آخر استيراد'), imp.ok
            ? green(`✅ ${fmtDate(imp.startedAt)}`) + '<br>' + grey(bi(`Sauvegarde du ${fmtDate(imp.backupDate)} · ${esc(imp.rows)} lignes · ${esc(imp.files)} fichiers`,
                `نسخة يوم ${fmtDate(imp.backupDate)} · ${esc(imp.rows)} سطر · ${esc(imp.files)} ملف`))
            : red(bi(`❌ Échec le ${fmtDate(imp.startedAt)}`, `❌ فشل يوم ${fmtDate(imp.startedAt)}`)) + grey(stepHtml(imp.step) + msg(imp.error)));
        const runningHtml = s.running
            ? `<div style="margin-top:1rem;padding:0.8rem;border-radius:8px;background:#1e3a5f;color:#90caf9;display:flex;gap:0.6rem;">
                 <span style="display:inline-block;animation:backupSpin 1s linear infinite;height:1.2em;">⏳</span>
                 <div>${s.running.trigger === 'import' ? bi('Import en cours…', 'الاستيراد جارٍ…') : bi('Sauvegarde en cours…', 'النسخ الاحتياطي جارٍ…')}
                 <div style="margin-top:0.3rem;">${stepHtml(s.running.step)}</div></div></div>`
            : '';
        const next = s.nextRunLabel || fmtDate(s.nextRunAt);
        return `
            ${row(bi('Configuration serveur', 'إعداد السيرفر'), s.configured ? green(bi('✅ Prête', '✅ جاهز')) : red(bi('❌ BACKUP_PASSWORD manquant', '❌ كلمة سر النسخ غير موجودة')))}
            ${row(bi('Envoi Telegram', 'الإرسال إلى تيليجرام'), s.telegramConfigured ? green(bi('✅ Activé', '✅ مفعّل')) : orange(bi('⚠️ Non configuré', '⚠️ غير مُعدّ')))}
            ${row(bi('Sauvegarde automatique', 'النسخ التلقائي'), s.enabled && s.configured ? bi(`Chaque jour à ${esc(s.scheduleTime)}`, `كل يوم على الساعة ${esc(s.scheduleTime)}`) : orange(bi('Désactivée', 'متوقف')))}
            ${row(bi('Prochaine', 'النسخة القادمة'), esc(next))}
            ${row(bi('Dernière sauvegarde', 'آخر نسخة احتياطية'), lastHtml)}
            ${okSince}
            ${importRow}
            ${runningHtml}`;
    }

    /** The backup chosen by default: the newest normal one (a safety backup holds the data from BEFORE an import). */
    function defaultBackup(backups) {
        return backups.find((b) => b.downloadable && b.trigger !== 'before-import') || backups.find((b) => b.downloadable) || null;
    }

    function backupItem(b, latestId, selectedId) {
        const trig = TRIGGERS[b.trigger] || [b.trigger, b.trigger];
        const disabled = !b.downloadable;
        const safety = b.trigger === 'before-import'
            ? `<div style="color:#ff9800;font-size:0.82rem;">${bi('🛟 Données d\'AVANT un import (pour annuler un import)', '🛟 بيانات ما قبل الاستيراد (لإلغاء استيراد سابق)')}</div>`
            : grey(bi(`Sauvegarde ${esc(trig[0])}`, `نسخة ${trig[1]}`));
        return `<label class="bk-item${b.id === selectedId ? ' selected' : ''}${disabled ? ' disabled' : ''}" data-id="${esc(b.id)}">
            <input type="radio" name="bk-backup" value="${esc(b.id)}" ${b.id === selectedId ? 'checked' : ''} ${disabled ? 'disabled' : ''} style="margin-top:0.25rem;">
            <div style="flex:1;">
                <div style="color:#e0e0e0;">📅 <b>${fmtDate(b.createdAt)}</b>${b.id === latestId ? `<span class="bk-badge">${bi1('La plus récente', 'الأحدث')}</span>` : ''}</div>
                ${safety}
                ${b.kind === 'incremental'
                    ? grey(bi(`🧩 Incrémentale : base complète + ${esc(b.newFiles ?? 0)} fichier(s) nouveau(x) — les autres fichiers viennent des sauvegardes précédentes (automatique)`,
                        `🧩 تزايدية: قاعدة البيانات كاملة + ${esc(b.newFiles ?? 0)} ملف جديد — باقي الملفات تُحمّل تلقائياً من النسخ السابقة`))
                    : grey(bi('🗂 Complète : base + tous les fichiers', '🗂 كاملة: قاعدة البيانات + كل الملفات'))}
                ${grey(`${esc(b.invoices ?? '?')} factures · ${esc(b.files)} fichiers · ${bi1('à télécharger', 'للتحميل')} ${fmtSize(b.size)}${b.parts > 1 ? ` · ${esc(b.parts)} parties` : ''}`)}
                ${disabled ? `<div style="color:#ff9800;font-size:0.82rem;">${bi('Une partie manque sur Telegram ou dépasse 20 Mo : choisissez une autre sauvegarde', 'جزء غير موجود في تيليجرام أو أكبر من 20 ميغا: اختر نسخة أخرى')}</div>` : ''}
            </div>
        </label>`;
    }

    // "Importer une sauvegarde": directly from Telegram (default) or from downloaded files; password; confirmation.
    function showImportDialog(onStarted) {
        const overlay = document.createElement('div');
        overlay.className = 'custom-modal-overlay';
        overlay.style.zIndex = '10001';
        overlay.innerHTML = `
            ${STYLE}
            <div class="custom-modal" style="max-width:620px;max-height:92vh;display:flex;flex-direction:column;">
                <div class="custom-modal-header">
                    <span class="custom-modal-icon warning">📥</span>
                    <h3 class="custom-modal-title">${bi('Importer une sauvegarde', 'استيراد نسخة احتياطية')}</h3>
                </div>
                <div class="custom-modal-body" style="font-size:0.92rem;overflow-y:auto;">
                    <div style="padding:0.8rem;border-radius:8px;background:#4a1c1c;color:#ffcdd2;margin-bottom:1rem;line-height:1.5;">
                        <div>⚠️ Toutes les données actuelles du serveur (factures, devis, clients… de <b>toutes les sociétés</b>) seront <b>remplacées</b> par celles de la sauvegarde. Les PDF et pièces jointes de la sauvegarde sont remis en place.</div>
                        <div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;margin-top:0.3rem;">⚠️ كل البيانات الحالية في السيرفر (الفواتير، عروض الأسعار، العملاء… لكل الشركات) <b>ستُستبدل</b> ببيانات النسخة الاحتياطية. وتُعاد ملفات PDF والمرفقات الموجودة في النسخة.</div>
                        <div style="margin-top:0.5rem;">🛟 Avant de remplacer, une <b>sauvegarde de sécurité</b> des données actuelles est faite automatiquement (et envoyée sur Telegram).</div>
                        <div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;margin-top:0.3rem;">🛟 قبل الاستبدال، تُصنع تلقائياً <b>نسخة أمان</b> من البيانات الحالية (وتُرسل إلى تيليجرام).</div>
                    </div>
                    <div class="bk-tabs">
                        <button class="bk-tab active" data-role="tab-telegram">📨 ${bi1('Depuis Telegram', 'من تيليجرام')}</button>
                        <button class="bk-tab" data-role="tab-file">📂 ${bi1('Depuis un fichier', 'من ملف')}</button>
                    </div>
                    <div data-role="pane-telegram">
                        <p style="color:#b0b0b0;margin:0 0 0.5rem;">${bi('1. Choisissez la sauvegarde (la plus récente est déjà choisie) :', '1. اختر النسخة (الأحدث مختارة مسبقاً):')}</p>
                        <div data-role="list" style="color:#9e9e9e;">${bi('Chargement de la liste depuis Telegram…', 'جارٍ تحميل القائمة من تيليجرام…')}</div>
                    </div>
                    <div data-role="pane-file" style="display:none;">
                        <p style="color:#b0b0b0;margin:0 0 0.4rem;">${bi('1. Le fichier <b>.zip</b> de la sauvegarde, ou <b>toutes</b> ses parties (.zip.001, .zip.002…) :', '1. ملف <b>.zip</b> للنسخة، أو <b>كل</b> أجزائها (.zip.001، .zip.002…):')}</p>
                        <button class="custom-modal-btn secondary" data-role="pick" style="width:100%;">📂 ${bi1('Choisir les fichiers…', 'اختر الملفات…')}</button>
                        <div data-role="files" style="color:#e0e0e0;margin:0.5rem 0 0;font-size:0.85rem;"></div>
                    </div>
                    <p style="color:#b0b0b0;margin:1rem 0 0.4rem;">${bi('2. Le mot de passe des sauvegardes (BACKUP_PASSWORD du serveur) :', '2. كلمة سر النسخ الاحتياطي (BACKUP_PASSWORD الموجودة في السيرفر):')}</p>
                    <input type="password" data-role="password" autocomplete="off" style="width:100%;padding:0.6rem 0.8rem;background:#1a1a1a;border:1px solid #3e3e42;border-radius:8px;color:#e0e0e0;font-size:0.95rem;box-sizing:border-box;">
                    <label style="display:flex;gap:0.5rem;align-items:flex-start;margin-top:1rem;color:#e0e0e0;cursor:pointer;">
                        <input type="checkbox" data-role="confirm" style="margin-top:0.2rem;">
                        <span>${bi('J\'ai compris : les données actuelles seront remplacées par celles de cette sauvegarde.', 'فهمت: البيانات الحالية ستُستبدل ببيانات هذه النسخة.')}</span>
                    </label>
                    <div data-role="progress" style="display:none;margin-top:1rem;">
                        <div style="height:10px;background:#2d2d30;border-radius:5px;overflow:hidden;"><div data-role="bar" style="height:100%;width:0;background:#4caf50;transition:width .2s;"></div></div>
                        <div data-role="progressText" style="color:#9e9e9e;font-size:0.85rem;margin-top:0.4rem;"></div>
                    </div>
                    <div data-role="error" style="color:#f44336;margin-top:0.8rem;"></div>
                </div>
                <div class="custom-modal-footer">
                    <button class="custom-modal-btn secondary" data-role="cancel">${bi1('Annuler', 'إلغاء')}</button>
                    <button class="custom-modal-btn primary" data-role="go" disabled style="opacity:0.5;background:#c62828;">📥 ${bi1('Importer', 'استيراد')}</button>
                </div>
            </div>`;
        document.body.appendChild(overlay);
        const $ = (role) => overlay.querySelector(`[data-role="${role}"]`);
        let mode = 'telegram';
        let files = [];
        let backups = [];
        let selectedId = null;
        let busy = false;

        const update = () => {
            const source = mode === 'telegram' ? !!selectedId : files.length > 0;
            const ok = source && $('password').value.length >= 8 && $('confirm').checked && !busy;
            $('go').disabled = !ok;
            $('go').style.opacity = ok ? '1' : '0.5';
        };
        const showError = (text) => { $('error').innerHTML = text ? '❌ ' + msg(text) : ''; };

        const setMode = (m) => {
            mode = m;
            $('tab-telegram').classList.toggle('active', m === 'telegram');
            $('tab-file').classList.toggle('active', m === 'file');
            $('pane-telegram').style.display = m === 'telegram' ? '' : 'none';
            $('pane-file').style.display = m === 'file' ? '' : 'none';
            showError('');
            update();
        };
        $('tab-telegram').addEventListener('click', () => { if (!busy) setMode('telegram'); });
        $('tab-file').addEventListener('click', () => { if (!busy) setMode('file'); });

        const renderList = () => {
            const latest = defaultBackup(backups);
            $('list').innerHTML = backups.map((b) => backupItem(b, latest && latest.id, selectedId)).join('');
            $('list').querySelectorAll('.bk-item:not(.disabled)').forEach((el) => {
                el.addEventListener('click', () => {
                    if (busy) return;
                    selectedId = el.getAttribute('data-id');
                    renderList();
                    update();
                });
            });
        };

        (async () => {
            let res;
            try {
                res = await window.electron.backup.telegramList();
            } catch (err) {
                res = { success: false, error: err.message };
            }
            if (!res || !res.success) {
                $('list').innerHTML = red(msg((res && res.error) || 'Liste indisponible\nالقائمة غير متاحة'))
                    + grey(bi('Vous pouvez utiliser « Depuis un fichier ».', 'يمكنك استعمال «من ملف».'));
                return;
            }
            backups = res.data.backups || [];
            if (!backups.length) {
                $('list').innerHTML = orange(bi('Aucune sauvegarde dans la liste Telegram pour le moment.', 'لا توجد أي نسخة في قائمة تيليجرام حالياً.'))
                    + grey(bi('La liste est créée à chaque sauvegarde : cliquez d\'abord sur « Sauvegarder maintenant », ou utilisez « Depuis un fichier ».',
                        'القائمة تُنشأ مع كل نسخة احتياطية: اضغط أولاً «نسخ الآن»، أو استعمل «من ملف».'));
                return;
            }
            const first = defaultBackup(backups);
            selectedId = first ? first.id : null;
            renderList();
            if (res.data.source === 'server') {
                $('list').insertAdjacentHTML('beforeend', grey(bi('ℹ️ Liste lue sur le serveur (Telegram ne répond pas pour le moment).', 'ℹ️ القائمة مقروءة من السيرفر (تيليجرام لا يستجيب حالياً).')));
            }
            update();
        })();

        const close = () => { if (!busy) overlay.remove(); };
        $('cancel').addEventListener('click', close);
        $('password').addEventListener('input', update);
        $('confirm').addEventListener('change', update);
        $('pick').addEventListener('click', async () => {
            showError('');
            const res = await window.electron.backup.importPick();
            if (res && res.canceled) return;
            if (!res || !res.success) {
                files = [];
                $('files').innerHTML = '';
                showError((res && res.error) || 'Fichiers non valides\nملفات غير صالحة');
            } else {
                files = res.files;
                const total = files.reduce((sum, f) => sum + f.size, 0);
                $('files').innerHTML = files.map((f) => `✅ ${esc(f.name)} <span style="color:#9e9e9e;">(${fmtSize(f.size)})</span>`).join('<br>')
                    + `<br><span style="color:#9e9e9e;">${files.length} fichier(s) · ${fmtSize(total)}</span>`;
            }
            update();
        });

        $('go').addEventListener('click', async () => {
            busy = true;
            update();
            showError('');
            $('cancel').disabled = true;
            let res;
            let stop = () => {};
            if (mode === 'telegram') {
                $('progress').style.display = 'block';
                $('bar').style.width = '100%';
                $('progressText').innerHTML = bi('Démarrage de l\'import depuis Telegram…', 'بدء الاستيراد من تيليجرام…');
                try {
                    res = await window.electron.backup.importTelegram($('password').value, selectedId);
                } catch (err) {
                    res = { success: false, error: err.message };
                }
            } else {
                $('progress').style.display = 'block';
                stop = window.electron.backup.onImportProgress(({ sent, total }) => {
                    const pct = total ? Math.round((sent / total) * 100) : 100;
                    $('bar').style.width = pct + '%';
                    $('progressText').innerHTML = bi(`Envoi vers le serveur… ${pct}% (${fmtSize(sent)} / ${fmtSize(total)})`, `الإرسال إلى السيرفر… ${pct}%`);
                });
                try {
                    res = await window.electron.backup.importRun(files.map((f) => f.path), $('password').value);
                } catch (err) {
                    res = { success: false, error: err.message };
                }
            }
            stop();
            busy = false;
            $('cancel').disabled = false;
            if (res && res.success) {
                overlay.remove();
                window.notify && window.notify.info(bi1('Import', 'استيراد'), mode === 'telegram'
                    ? bi('Le serveur télécharge la sauvegarde depuis Telegram, fait la sauvegarde de sécurité puis l\'import…', 'السيرفر يحمّل النسخة من تيليجرام، ثم يصنع نسخة الأمان، ثم يستورد…')
                    : bi('Fichiers envoyés : le serveur fait la sauvegarde de sécurité puis l\'import…', 'تم إرسال الملفات: السيرفر يصنع نسخة الأمان ثم يستورد…'), 6000);
                onStarted();
            } else {
                $('progress').style.display = 'none';
                showError((res && res.error) || 'Import impossible\nتعذّر الاستيراد');
                update();
            }
        });
    }

    window.showBackupPanel = async function () {
        if (!window.electron || !window.electron.backup) return;
        const overlay = document.createElement('div');
        overlay.className = 'custom-modal-overlay';
        overlay.innerHTML = `
            ${STYLE}
            <div class="custom-modal" style="max-width:620px;max-height:92vh;display:flex;flex-direction:column;">
                <div class="custom-modal-header">
                    <span class="custom-modal-icon info">💾</span>
                    <h3 class="custom-modal-title">${bi('Sauvegarde automatique', 'النسخ الاحتياطي التلقائي')}</h3>
                </div>
                <div class="custom-modal-body" style="overflow-y:auto;">
                    <p style="color:#b0b0b0;font-size:0.85rem;margin:0 0 0.8rem;">${bi(
                        'Toutes les données (toutes les sociétés), tous les PDF (y compris SKM, SAAISS, BENALI…) et les pièces jointes, dans une archive chiffrée envoyée sur Telegram.',
                        'كل البيانات (كل الشركات)، وكل ملفات PDF (ومنها SKM وSAAISS وBENALI…) والمرفقات، في أرشيف مشفّر يُرسل إلى تيليجرام.')}</p>
                    <div data-role="content" style="font-size:0.92rem;">${bi('Chargement…', 'جارٍ التحميل…')}</div>
                </div>
                <div class="custom-modal-footer" style="flex-wrap:wrap;">
                    <button class="custom-modal-btn secondary" data-role="close">${bi1('Fermer', 'إغلاق')}</button>
                    <button class="custom-modal-btn secondary" data-role="import">📥 ${bi1('Importer', 'استيراد')}</button>
                    <button class="custom-modal-btn primary" data-role="run">💾 ${bi1('Sauvegarder maintenant', 'نسخ الآن')}</button>
                </div>
            </div>`;
        document.body.appendChild(overlay);
        const content = overlay.querySelector('[data-role="content"]');
        const runBtn = overlay.querySelector('[data-role="run"]');
        const importBtn = overlay.querySelector('[data-role="import"]');
        const runLabel = runBtn.innerHTML;
        let timer = null;
        let closed = false;
        let wasRunning = false;

        importBtn.addEventListener('click', () => showImportDialog(() => {
            wasRunning = 'import';
            if (timer) clearTimeout(timer);
            refresh();
        }));

        const close = () => {
            closed = true;
            if (timer) clearTimeout(timer);
            overlay.remove();
        };

        const refresh = async () => {
            if (closed) return;
            let status = null;
            let error = null;
            try {
                const res = await window.electron.backup.status();
                if (res && res.success) status = res.data;
                else error = (res && res.error) || 'réponse invalide';
            } catch (err) {
                error = err.message;
            }
            if (closed) return;
            content.innerHTML = render(status, error);
            const running = !!(status && status.running);
            runBtn.disabled = !status || !status.configured || running;
            runBtn.style.opacity = runBtn.disabled ? '0.5' : '1';
            importBtn.disabled = runBtn.disabled;
            importBtn.style.opacity = runBtn.disabled ? '0.5' : '1';
            if (wasRunning && !running && status && window.notify) {
                if (wasRunning === 'import' && status.lastImport) {
                    if (status.lastImport.ok) window.notify.success(bi1('Import', 'استيراد'), bi('Import terminé : les données de la sauvegarde sont restaurées', 'انتهى الاستيراد: تم استرجاع بيانات النسخة'), 7000);
                    else window.notify.error(bi1('Import', 'استيراد'), bi('Échec de l\'import', 'فشل الاستيراد') + msg(status.lastImport.error), 10000);
                } else if (status.lastRun) {
                    if (status.lastRun.ok) {
                        window.notify.success(bi1('Sauvegarde', 'نسخ احتياطي'), status.lastRun.sentToTelegram
                            ? bi('Sauvegarde terminée et envoyée sur Telegram', 'انتهت النسخة وأُرسلت إلى تيليجرام')
                            : bi('Sauvegarde terminée', 'انتهت النسخة'), 5000);
                    } else {
                        window.notify.error(bi1('Sauvegarde', 'نسخ احتياطي'), bi('Échec de la sauvegarde', 'فشل النسخ الاحتياطي') + msg(status.lastRun.error), 8000);
                    }
                }
            }
            wasRunning = running ? (status.running.trigger === 'import' ? 'import' : 'backup') : false;
            timer = setTimeout(refresh, running ? 2000 : 15000);
        };

        overlay.querySelector('[data-role="close"]').addEventListener('click', close);
        overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
        runBtn.addEventListener('click', async () => {
            runBtn.disabled = true;
            runBtn.style.opacity = '0.5';
            runBtn.innerHTML = '⏳ ' + bi1('Démarrage…', 'بدء…');
            try {
                const res = await window.electron.backup.run();
                if (!res || !res.success) {
                    window.notify && window.notify.warning(bi1('Sauvegarde', 'نسخ احتياطي'), msg((res && res.error) || 'Démarrage impossible\nتعذّر البدء'), 6000);
                } else {
                    wasRunning = true;
                }
            } catch (err) {
                window.notify && window.notify.error(bi1('Sauvegarde', 'نسخ احتياطي'), msg(err.message), 6000);
            }
            runBtn.innerHTML = runLabel;
            if (timer) clearTimeout(timer);
            refresh();
        });
        refresh();
    };
})();
