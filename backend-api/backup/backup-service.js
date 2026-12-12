// Automatic full backup: database + uploads (all companies' PDFs) + attachments + PCs' local data
// -> one AES-256 encrypted zip -> split into parts -> sent to a private Telegram chat.
// Runs every day at BACKUP_HOUR (server local time) and on demand from the app (POST /backup/run).
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { dumpDatabase, restoreDatabase } = require('./db-dump');
const { listFiles, createEncryptedZip, splitFile, joinParts, extractEncryptedZip, hashFile } = require('./archive');
const { createTelegramClient } = require('./telegram');

const MB = 1000 * 1000;
const IMPORT_CHUNK_MAX = 50 * 1024 * 1024;        // one upload request from the app
const IMPORT_MAX_BYTES = 20 * 1000 * MB;          // whole archive
const IMPORT_TTL_MS = 2 * 60 * 60 * 1000;         // an unfinished upload is dropped after 2 hours
const IMPORT_MAX_BAD_PASSWORDS = 5;               // per 15 minutes
const TRIGGER_LABELS = { manual: 'manuelle', auto: 'automatique', 'before-import': 'de sécurité, avant un import' };
const TELEGRAM_DOWNLOAD_MAX = 20 * 1000 * 1000;   // bots can only download files up to 20 MB
const INDEX_FILE_NAME = 'gestion-factures-index.json';
const INDEX_KEEP = 10;                            // backups listed in "Importer depuis Telegram"
const INDEX_CACHE_MS = 15 * 1000;
const INDEX_CAPTION = '📌 Liste des sauvegardes (pour « Importer depuis Telegram ») — ne pas supprimer\n'
    + '📌 قائمة النسخ الاحتياطية (للاستيراد من تيليجرام) — لا تحذف هذه الرسالة';

/** French message + Arabic translation on a second line (the app shows both). */
function bi(fr, ar) {
    return `${fr}\n${ar}`;
}
const PC_DB_NAME = /^[A-Za-z0-9_.-]{1,80}\.db$/;
const MAX_PC_FOLDERS = 50;

function intEnv(value, fallback, min, max) {
    const n = parseInt(value, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
}

function readConfig(env = process.env) {
    return {
        botToken: (env.TELEGRAM_BOT_TOKEN || '').trim(),
        chatId: (env.TELEGRAM_CHAT_ID || '').trim(),
        password: env.BACKUP_PASSWORD || '',
        hour: intEnv(env.BACKUP_HOUR, 2, 0, 23),
        minute: intEnv(env.BACKUP_MINUTE, 0, 0, 59),
        keepLocal: intEnv(env.BACKUP_KEEP_LOCAL, 3, 1, 30),
        // 19 MB: Telegram accepts 50 MB uploads but bots can only download 20 MB (needed by "Importer depuis Telegram")
        partBytes: intEnv(env.BACKUP_PART_MB, 19, 1, 49) * MB,
        manualIntervalMs: intEnv(env.BACKUP_MANUAL_INTERVAL_MIN, 10, 0, 1440) * 60 * 1000,
        // Incremental backups: only new / changed files are sent. A complete one is made every N days (0 = never again)
        fullEveryDays: intEnv(env.BACKUP_FULL_EVERY_DAYS, 90, 0, 3650),
        // Every N days, check that every Telegram file the latest backup needs can still be downloaded (0 = never)
        checkEveryDays: intEnv(env.BACKUP_CHECK_EVERY_DAYS, 7, 0, 365),
        enabled: String(env.BACKUP_ENABLED || 'true').toLowerCase() !== 'false'
    };
}

function pad(n) {
    return String(n).padStart(2, '0');
}

function stampOf(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
}

function humanDate(date) {
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function humanSize(bytes) {
    if (bytes >= 1000 * MB) return `${(bytes / (1000 * MB)).toFixed(2)} Go`;
    if (bytes >= MB) return `${(bytes / MB).toFixed(1)} Mo`;
    return `${Math.max(1, Math.round(bytes / 1000))} Ko`;
}

/** Next time (Date) the daily backup must run, strictly after `from`. */
function nextRunAfter(from, hour, minute) {
    const next = new Date(from);
    next.setHours(hour, minute, 0, 0);
    if (next <= from) next.setDate(next.getDate() + 1);
    return next;
}

const README = `GESTION DES FACTURES - SAUVEGARDE
=================================

Contenu
  database/         toute la base PostgreSQL (structure + donnees de toutes les societes), toujours complete
  files/uploads/    les PDF de toutes les societes (SKM, SAAISS, BENALI, ...) par annee
  files/attachments/ les pieces jointes des factures
  files/pc-data/    les bases locales des PC (notes, prefixes, ...)
  catalog.json      la liste de TOUS les fichiers et la sauvegarde qui contient chacun
  backup-info.json  date, type (complete / incrementale), nombre de lignes et de fichiers

Sauvegarde complete ou incrementale
  Une sauvegarde "complete" contient tous les fichiers.
  Une sauvegarde "incrementale" contient la base complete + seulement les fichiers NOUVEAUX ou MODIFIES
  depuis la sauvegarde precedente. Les autres fichiers sont dans les sauvegardes precedentes (voir catalog.json).
  Le plus simple pour tout restaurer: dans le programme, Sauvegarde / Import > Importer > Depuis Telegram
  (le serveur telecharge lui-meme toutes les sauvegardes necessaires et verifie chaque fichier).
  A la main: extrayez la derniere sauvegarde complete, puis chaque sauvegarde suivante dans l'ordre
  (de la plus ancienne a la plus recente) dans le meme dossier, en remplacant les fichiers.

Ouvrir
  Si l'archive est en plusieurs parties (.zip.001, .zip.002, ...), telechargez-les TOUTES
  dans le meme dossier puis ouvrez le fichier .001 avec 7-Zip (ou: copy /b f.zip.001+f.zip.002 f.zip).
  Le mot de passe est celui de BACKUP_PASSWORD (fichier .env du serveur).

Restaurer (sur le serveur, dans le dossier backend-api)
  node backup/restore.js "<chemin>/facture_backup_....zip.001" --database facture_db_restore
  => cree une NOUVELLE base "facture_db_restore" et extrait les fichiers dans ../restore_<date>/
  Ensuite seulement, remplacez l'ancienne base / les dossiers si tout est correct.

استرجاع النسخة: نزّل كل الأجزاء في نفس المجلد وافتح الجزء .001 ببرنامج 7-Zip بكلمة السر.
النسخة "التزايدية" فيها قاعدة البيانات كاملة + الملفات الجديدة فقط. الأسهل: الاستيراد من تيليجرام داخل البرنامج.
`;

/** Public archive list of an index: { id: { createdAt, size, parts } } (old lists only had backups[].parts). */
function archivesOf(index) {
    const map = { ...((index && index.archives) || {}) };
    for (const b of (index && index.backups) || []) {
        if (b.parts && !map[b.id]) map[b.id] = { createdAt: b.createdAt, size: b.size, parts: b.parts };
    }
    return map;
}

/** Backups (ids) whose archives a backup needs: itself + every older one holding some of its files. */
function needsOf(backup) {
    return Array.isArray(backup.needs) && backup.needs.length ? backup.needs : [backup.id];
}

function createBackupService({ pool, rootDir, backupsDir, env = process.env, telegramFactory = createTelegramClient, log = console.log }) {
    const dirs = {
        root: rootDir,
        uploads: path.join(rootDir, 'uploads'),
        attachments: path.join(rootDir, 'attachments'),
        backups: backupsDir || env.BACKUP_DIR || path.join(rootDir, 'backups')
    };
    dirs.archives = path.join(dirs.backups, 'archives');
    dirs.work = path.join(dirs.backups, 'work');
    dirs.pcData = path.join(dirs.backups, 'pc-data');
    const statusFile = path.join(dirs.backups, 'status.json');

    let running = null;      // { trigger, startedAt, step }
    let lastManualStart = 0;
    let timer = null;
    let nextRunAt = null;

    function config() {
        return readConfig(env);
    }

    function readStatusFile() {
        try {
            return JSON.parse(fs.readFileSync(statusFile, 'utf8'));
        } catch (err) {
            return {};
        }
    }

    function writeStatusFile(data) {
        fs.mkdirSync(dirs.backups, { recursive: true });
        fs.writeFileSync(statusFile, JSON.stringify(data, null, 2));
    }

    function getStatus() {
        const cfg = config();
        const saved = readStatusFile();
        return {
            configured: cfg.password.length >= 8,
            telegramConfigured: !!(cfg.botToken && cfg.chatId),
            enabled: cfg.enabled,
            scheduleTime: `${pad(cfg.hour)}:${pad(cfg.minute)}`,
            nextRunAt: nextRunAt ? nextRunAt.toISOString() : null,
            nextRunLabel: nextRunAt ? humanDate(nextRunAt) : null, // server local time (the PC may be in another time zone)
            running: running ? { trigger: running.trigger, startedAt: running.startedAt, step: running.step } : null,
            lastRun: saved.lastRun || null,
            lastSuccessAt: saved.lastSuccessAt || null,
            lastImport: saved.lastImport || null
        };
    }

    function pruneArchives(keep) {
        if (!fs.existsSync(dirs.archives)) return;
        const folders = fs.readdirSync(dirs.archives, { withFileTypes: true })
            .filter((d) => d.isDirectory())
            .map((d) => d.name)
            .sort();
        for (const name of folders.slice(0, Math.max(0, folders.length - keep))) {
            fs.rmSync(path.join(dirs.archives, name), { recursive: true, force: true });
        }
    }

    // ---------------------------------------------------------------------------------------------
    // LIST OF BACKUPS ON TELEGRAM: a small JSON document (file ids of the last backups) sent after each
    // backup and PINNED in the chat. A bot cannot read its chat history, but it can read the pinned
    // message: so even a brand-new server (same bot + chat id) finds the backups again.
    // A copy is kept in backups/telegram-index.json.
    // ---------------------------------------------------------------------------------------------
    const localIndexFile = path.join(dirs.backups, 'telegram-index.json');
    let indexCache = null; // { at, value }

    function validIndex(data) {
        return data && data.app === 'gestion-factures' && Array.isArray(data.backups) ? data : null;
    }

    // The local copy belongs to one Telegram chat: after TELEGRAM_CHAT_ID changes it is ignored, so its
    // message numbers are never used (unpin / delete) in the new chat.
    function readLocalIndex(chatId) {
        try {
            const local = validIndex(JSON.parse(fs.readFileSync(localIndexFile, 'utf8')));
            return local && String(local.chatId || '') === String(chatId || '') ? local : null;
        } catch (err) {
            return null;
        }
    }

    async function readPinnedIndex(telegram) {
        const chat = await telegram.getChat();
        const pinned = chat && chat.pinned_message;
        if (!pinned || !pinned.document || pinned.document.file_name !== INDEX_FILE_NAME) return null;
        const bytes = await telegram.downloadById(pinned.document.file_id);
        const index = validIndex(JSON.parse(bytes.toString('utf8')));
        return index ? { ...index, pinnedMessageId: pinned.message_id } : null;
    }

    async function publishIndex(telegram, entry) {
        const chatId = config().chatId;
        let previous = readLocalIndex(chatId);
        if (!previous) previous = await readPinnedIndex(telegram).catch(() => null);
        const backups = [entry, ...((previous && previous.backups) || []).filter((b) => b.id !== entry.id)].slice(0, INDEX_KEEP);
        // Every archive a listed backup needs stays in the list, even when that older backup itself is no longer listed
        const known = archivesOf(previous);
        known[entry.id] = { createdAt: entry.createdAt, size: entry.size, parts: entry.parts };
        const archives = {};
        for (const b of backups) {
            for (const id of needsOf(b)) if (known[id]) archives[id] = known[id];
        }
        const index = {
            app: 'gestion-factures',
            version: 2,
            updatedAt: new Date().toISOString(),
            backups,
            archives
        };
        const message = await telegram.sendBuffer(Buffer.from(JSON.stringify(index, null, 1)), INDEX_FILE_NAME, INDEX_CAPTION);
        await telegram.pinChatMessage(message.message_id);
        const old = previous && previous.pinnedMessageId;
        if (old && old !== message.message_id) {
            // keep the chat clean: only the newest list stays (best effort, Telegram may refuse old messages)
            await telegram.unpinChatMessage(old).catch(() => {});
            await telegram.deleteMessage(old).catch(() => {});
        }
        fs.mkdirSync(dirs.backups, { recursive: true });
        fs.writeFileSync(localIndexFile, JSON.stringify({ ...index, chatId, pinnedMessageId: message.message_id }, null, 2));
        indexCache = null;
    }

    /** The list as Telegram has it (pinned message), or the local copy if Telegram cannot be read. */
    async function loadIndex() {
        if (indexCache && Date.now() - indexCache.at < INDEX_CACHE_MS) return indexCache.value;
        const cfg = config();
        if (!cfg.botToken || !cfg.chatId) throw httpError(503, bi('Telegram n\'est pas configuré sur le serveur', 'تيليجرام غير مُعدّ في السيرفر'));
        let value = null;
        let telegramError = null;
        try {
            const pinned = await readPinnedIndex(telegramFactory({ token: cfg.botToken, chatId: cfg.chatId }));
            if (pinned) value = { source: 'telegram', index: pinned };
        } catch (err) {
            telegramError = err;
        }
        if (!value) {
            const local = readLocalIndex(cfg.chatId);
            if (local) value = { source: 'server', index: local };
        }
        if (!value && telegramError) throw httpError(502, bi(`Telegram injoignable: ${telegramError.message}`, 'تعذّر الاتصال بتيليجرام'));
        if (!value) value = { source: 'telegram', index: { app: 'gestion-factures', backups: [] } };
        indexCache = { at: Date.now(), value };
        return value;
    }

    /** What the app shows in "Importer depuis Telegram" (never the file ids). */
    async function listTelegramBackups() {
        const { source, index } = await loadIndex();
        const archives = archivesOf(index);
        return {
            source,
            backups: index.backups.map((b) => {
                // size / parts = everything the server downloads to restore it (this backup + the older ones it needs)
                const needed = needsOf(b).map((id) => archives[id]);
                return {
                    id: b.id,
                    createdAt: b.createdAt,
                    trigger: b.trigger,
                    kind: b.kind || 'full',
                    rows: b.rows,
                    invoices: b.invoices,
                    files: b.files,
                    newFiles: b.newFiles !== undefined ? b.newFiles : b.files,
                    pdf: b.pdf,
                    size: needed.reduce((sum, a) => sum + ((a && a.size) || 0), 0),
                    parts: needed.reduce((sum, a) => sum + ((a && a.parts.length) || 0), 0),
                    downloadable: needed.every((a) => a && a.parts.every((p) => p.fileId && p.size <= TELEGRAM_DOWNLOAD_MAX))
                };
            })
        };
    }

    // ---------------------------------------------------------------------------------------------
    // INCREMENTAL BACKUPS. backups/catalog.json remembers every file already on Telegram: its size,
    // date, SHA-256 and the backup ("in") whose archive holds it. A new backup always holds the whole
    // database, but only the files whose SHA-256 is new. Its own catalog.json (inside the encrypted
    // archive) lists ALL the files and where each one is, so a restore knows which older archives to fetch.
    // The local catalog belongs to one bot + chat: if either changes, the next backup is complete.
    // ---------------------------------------------------------------------------------------------
    const catalogFile = path.join(dirs.backups, 'catalog.json');

    function botIdOf(token) {
        return String(token || '').split(':')[0];
    }

    function readCatalogRaw() {
        try {
            const data = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
            return data && data.files && typeof data.files === 'object' ? data : null;
        } catch (err) {
            return null;
        }
    }

    /** The catalog, only if it was written for this bot and this chat. */
    function readCatalog(cfg) {
        const data = readCatalogRaw();
        if (!data || !cfg.botToken || !cfg.chatId) return null;
        return String(data.chatId) === String(cfg.chatId) && String(data.botId) === botIdOf(cfg.botToken) ? data : null;
    }

    function writeCatalog(cfg, data) {
        fs.mkdirSync(dirs.backups, { recursive: true });
        const tmp = `${catalogFile}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify({ ...data, chatId: cfg.chatId, botId: botIdOf(cfg.botToken) }));
        fs.renameSync(tmp, catalogFile);
    }

    /** { name: { file, size, mtimeMs, sha256 } }; the SHA-256 is reused when size and date did not change. */
    async function fingerprints(fileEntries, cache) {
        const out = {};
        const skipped = [];
        for (const entry of fileEntries) {
            try {
                const stat = fs.statSync(entry.file);
                const old = cache && cache.files[entry.name];
                const sha256 = old && old.sha256 && old.size === stat.size && old.mtimeMs === stat.mtimeMs
                    ? old.sha256
                    : await hashFile(entry.file);
                out[entry.name] = { file: entry.file, size: stat.size, mtimeMs: stat.mtimeMs, sha256 };
            } catch (err) {
                skipped.push({ name: entry.name, error: err.code || err.message });
            }
        }
        return { files: out, skipped };
    }

    async function execute(trigger, { full = false } = {}) {
        const cfg = config();
        const startedAt = new Date();
        // Two backups in the same second (e.g. a backup then an import's safety backup) must not share a folder
        let stamp = stampOf(startedAt);
        for (let n = 2; fs.existsSync(path.join(dirs.archives, stamp)) || fs.existsSync(path.join(dirs.work, stamp)); n++) {
            stamp = `${stampOf(startedAt)}-${n}`;
        }
        const backupId = `${stamp}_${crypto.randomBytes(3).toString('hex')}`; // unique even across servers
        const workDir = path.join(dirs.work, stamp);
        const outDir = path.join(dirs.archives, stamp);
        const setStep = (step) => {
            if (running) running.step = step;
            log(`[BACKUP] ${step}`);
        };
        try {
            setStep('Lecture de la base de données');
            const dbDir = path.join(workDir, 'database');
            const manifest = await dumpDatabase(pool, dbDir);

            setStep('Comparaison des fichiers avec la sauvegarde précédente');
            const telegramOn = !!(cfg.botToken && cfg.chatId);
            const previous = telegramOn ? readCatalog(cfg) : null;
            const fullDue = !previous || !previous.lastFullAt
                || (cfg.fullEveryDays > 0 && startedAt.getTime() - Date.parse(previous.lastFullAt) >= cfg.fullEveryDays * 86400000);
            // Without Telegram the archives only stay on this server (3 kept): each one must then be complete
            const incremental = telegramOn && !full && !fullDue;
            const kind = incremental ? 'incremental' : 'full';
            const prints = await fingerprints([
                ...listFiles(dirs.uploads, 'files/uploads'),
                ...listFiles(dirs.attachments, 'files/attachments'),
                ...listFiles(dirs.pcData, 'files/pc-data')
            ], readCatalogRaw());
            const catalogFiles = {};
            const included = [];
            for (const [name, f] of Object.entries(prints.files)) {
                const old = incremental && previous.files[name];
                if (old && old.in && old.sha256 === f.sha256) {
                    catalogFiles[name] = { size: f.size, sha256: f.sha256, in: old.in };
                } else {
                    catalogFiles[name] = { size: f.size, sha256: f.sha256, in: backupId };
                    included.push({ name, file: f.file });
                }
            }

            setStep(incremental
                ? `Création de l'archive chiffrée (${included.length} fichier(s) nouveau(x) ou modifié(s))`
                : 'Création de l\'archive chiffrée (complète)');
            const allNames = Object.keys(catalogFiles);
            const pdfCount = allNames.filter((n) => n.toLowerCase().endsWith('.pdf')).length;
            const invoicesTable = manifest.tables.find((t) => t.name === 'invoices');
            const info = {
                createdAt: startedAt.toISOString(),
                backupId,
                kind,
                trigger,
                host: os.hostname(),
                database: { name: manifest.database, serverVersion: manifest.serverVersion, tables: manifest.tables.length, rows: manifest.totalRows },
                tables: Object.fromEntries(manifest.tables.map((t) => [t.name, t.rows])),
                files: { total: allNames.length, pdf: pdfCount, inThisArchive: included.length }
            };
            const entries = [
                { name: 'LISEZ-MOI.txt', text: README },
                { name: 'backup-info.json', text: JSON.stringify(info, null, 2) },
                ...listFiles(dbDir, 'database'),
                ...included,
                // Written last: a file that could not be read while zipping is removed from the catalog
                {
                    name: 'catalog.json',
                    text: (skipped) => {
                        for (const s of skipped) delete catalogFiles[s.name];
                        return JSON.stringify({ app: 'gestion-factures', version: 1, backupId, kind, createdAt: startedAt.toISOString(), files: catalogFiles });
                    }
                }
            ];
            fs.mkdirSync(outDir, { recursive: true });
            const zipPath = path.join(outDir, `facture_backup_${stamp}.zip`);
            const zipped = await createEncryptedZip(entries, zipPath, cfg.password);
            const parts = await splitFile(zipPath, cfg.partBytes);
            fs.rmSync(workDir, { recursive: true, force: true });
            const skippedCount = prints.skipped.length + zipped.skipped.length;
            const needs = [...new Set([backupId, ...Object.values(catalogFiles).map((f) => f.in)])];

            const result = {
                ok: true,
                trigger,
                kind,
                backupId,
                startedAt: startedAt.toISOString(),
                tables: manifest.tables.length,
                rows: manifest.totalRows,
                invoices: invoicesTable ? invoicesTable.rows : null,
                files: Object.keys(catalogFiles).length,
                newFiles: included.length - zipped.skipped.length,
                pdf: pdfCount,
                skipped: skippedCount,
                size: zipped.size,
                parts: parts.length,
                sentToTelegram: false
            };

            if (telegramOn) {
                setStep('Envoi vers Telegram');
                const telegram = telegramFactory({ token: cfg.botToken, chatId: cfg.chatId });
                const summary = [
                    `💾 Sauvegarde Gestion Factures (${TRIGGER_LABELS[trigger] || trigger})`,
                    `📅 ${humanDate(startedAt)}`,
                    incremental
                        ? `🧩 Incrémentale: base complète + ${result.newFiles} fichier(s) nouveau(x)/modifié(s) (les autres sont dans les sauvegardes précédentes)`
                        : '🗂 Complète: base + tous les fichiers',
                    `🗄 ${result.tables} tables · ${result.rows} lignes${result.invoices !== null ? ` · ${result.invoices} factures` : ''}`,
                    `📄 ${result.files} fichiers au total (dont ${result.pdf} PDF)${result.skipped ? ` · ⚠️ ${result.skipped} illisibles` : ''}`,
                    `📦 ${humanSize(result.size)} chiffré${parts.length > 1 ? ` · ${parts.length} parties` : ''}`,
                    '🔁 Restaurer: programme > Sauvegarde / Import > Importer > Depuis Telegram'
                ].join('\n');
                const sent = [];
                for (let i = 0; i < parts.length; i++) {
                    const caption = i === 0 ? summary : `📦 Partie ${i + 1}/${parts.length} · ${humanDate(startedAt)}`;
                    const message = await telegram.sendDocument(parts[i], caption);
                    sent.push({
                        name: path.basename(parts[i]),
                        size: fs.statSync(parts[i]).size,
                        messageId: message && message.message_id,
                        fileId: message && message.document && message.document.file_id
                    });
                    if (i < parts.length - 1) await new Promise((r) => setTimeout(r, 1500));
                }
                // Kept next to the archive on the server only (never in /backup/status): lets a tool fetch the parts back from Telegram
                fs.writeFileSync(path.join(outDir, 'telegram.json'), JSON.stringify({ chatId: cfg.chatId, parts: sent }, null, 2));
                result.sentToTelegram = true;
                try {
                    setStep('Mise à jour de la liste des sauvegardes sur Telegram');
                    await publishIndex(telegram, {
                        id: backupId,
                        createdAt: startedAt.toISOString(),
                        trigger,
                        kind,
                        tables: result.tables,
                        rows: result.rows,
                        invoices: result.invoices,
                        files: result.files,
                        newFiles: result.newFiles,
                        pdf: result.pdf,
                        size: result.size,
                        parts: sent.map((p) => ({ name: p.name, size: p.size, fileId: p.fileId })),
                        needs
                    });
                    // Only now (archive on Telegram AND in the list) can the next backups rely on these files
                    const files = {};
                    for (const [name, f] of Object.entries(catalogFiles)) {
                        files[name] = { size: f.size, mtimeMs: prints.files[name].mtimeMs, sha256: f.sha256, in: f.in };
                    }
                    writeCatalog(cfg, {
                        updatedAt: startedAt.toISOString(),
                        lastBackupId: backupId,
                        lastFullAt: kind === 'full' ? startedAt.toISOString() : previous.lastFullAt,
                        lastCheckAt: previous ? previous.lastCheckAt || null : null,
                        files
                    });
                } catch (err) {
                    // the backup itself is on Telegram: only "Importer depuis Telegram" will not list it,
                    // and the next backup sends these files again
                    log(`[BACKUP] ⚠️ Liste des sauvegardes non mise à jour sur Telegram: ${err.message}`);
                }
            }
            result.durationMs = Date.now() - startedAt.getTime();
            pruneArchives(cfg.keepLocal);
            return result;
        } catch (err) {
            fs.rmSync(workDir, { recursive: true, force: true });
            throw err;
        }
    }

    /**
     * Checks (without downloading) that every Telegram file the newest backup needs can still be downloaded.
     * Warns in the Telegram chat if some are missing.
     */
    async function checkTelegramArchives(cfg) {
        const index = readLocalIndex(cfg.chatId);
        if (!index || !index.backups.length) return null;
        const archives = archivesOf(index);
        const telegram = telegramFactory({ token: cfg.botToken, chatId: cfg.chatId });
        let checked = 0;
        const missing = [];
        for (const id of needsOf(index.backups[0])) {
            const archive = archives[id];
            if (!archive) {
                missing.push(id);
                continue;
            }
            for (const part of archive.parts) {
                checked += 1;
                try {
                    await telegram.fileInfo(part.fileId);
                } catch (err) {
                    missing.push(`${id} / ${part.name}`);
                }
            }
        }
        if (missing.length) {
            log(`[BACKUP] ⚠️ Vérification: ${missing.length} fichier(s) introuvable(s) sur Telegram`);
            await telegram.sendMessage([
                `⚠️ Vérification des sauvegardes: ${missing.length} partie(s) introuvable(s) sur Telegram.`,
                'La prochaine sauvegarde sera COMPLÈTE pour tout renvoyer.',
                `⚠️ فحص النسخ: ${missing.length} جزء غير موجود في تيليجرام. النسخة القادمة ستكون كاملة لإعادة إرسال كل شيء.`,
                '',
                missing.slice(0, 10).join('\n')
            ].join('\n')).catch(() => {});
        } else {
            log(`[BACKUP] Vérification: les ${checked} partie(s) nécessaires sont toujours sur Telegram`);
        }
        return { checkedAt: new Date().toISOString(), checked, missing: missing.length };
    }

    /** Runs one backup now. Rejects if another one is running. */
    async function runBackup(trigger = 'auto', { full = false } = {}) {
        const cfg = config();
        if (running) throw Object.assign(new Error('Une sauvegarde est déjà en cours'), { code: 'BUSY' });
        if (cfg.password.length < 8) throw Object.assign(new Error('BACKUP_PASSWORD manquant (8 caractères minimum)'), { code: 'NOT_CONFIGURED' });
        running = { trigger, startedAt: new Date().toISOString(), step: 'Démarrage' };
        log(`[BACKUP] Début (${trigger}${full ? ', complète demandée' : ''})`);
        const saved = readStatusFile();
        try {
            const result = await execute(trigger, { full });
            // Weekly: are all the Telegram files the newest backup needs still there?
            const catalog = result.sentToTelegram && cfg.checkEveryDays > 0 ? readCatalog(cfg) : null;
            if (catalog && catalog.lastBackupId === result.backupId
                && (!catalog.lastCheckAt || Date.now() - Date.parse(catalog.lastCheckAt) >= cfg.checkEveryDays * 86400000)) {
                running.step = 'Vérification des sauvegardes sur Telegram';
                try {
                    result.check = await checkTelegramArchives(cfg);
                    if (result.check) {
                        // Something is missing: the next backup is complete, so everything is on Telegram again
                        writeCatalog(cfg, { ...catalog, lastCheckAt: result.check.checkedAt, lastFullAt: result.check.missing ? null : catalog.lastFullAt });
                    }
                } catch (err) {
                    log(`[BACKUP] ⚠️ Vérification impossible: ${err.message}`);
                }
            }
            writeStatusFile({ ...saved, lastRun: result, lastSuccessAt: result.startedAt });
            log(`[BACKUP] ✅ Terminé (${result.kind === 'incremental' ? 'incrémentale' : 'complète'}): ${result.rows} lignes, ${result.files} fichiers dont ${result.newFiles} envoyé(s), ${humanSize(result.size)}, ${result.parts} partie(s)`);
            return result;
        } catch (err) {
            const failure = { ok: false, trigger, startedAt: running.startedAt, step: running.step, error: err.message };
            writeStatusFile({ ...saved, lastRun: failure });
            log(`[BACKUP] ❌ Échec (${running.step}): ${err.message}`);
            if (cfg.botToken && cfg.chatId) {
                try {
                    await telegramFactory({ token: cfg.botToken, chatId: cfg.chatId })
                        .sendMessage(`❌ Sauvegarde échouée (${humanDate(new Date())})\nÉtape: ${failure.step}\nErreur: ${err.message}`);
                } catch (notifyErr) {
                    log(`[BACKUP] Impossible de prévenir Telegram: ${notifyErr.message}`);
                }
            }
            throw err;
        } finally {
            running = null;
        }
    }

    /** Manual start from the app: at most one every BACKUP_MANUAL_INTERVAL_MIN minutes, runs in the background. */
    function startManualBackup() {
        const cfg = config();
        if (running) return { started: false, status: 409, error: bi('Une sauvegarde ou un import est déjà en cours', 'توجد نسخة احتياطية أو عملية استيراد قيد التنفيذ') };
        if (cfg.password.length < 8) {
            return { started: false, status: 503, error: bi('Sauvegarde non configurée sur le serveur (BACKUP_PASSWORD)', 'النسخ الاحتياطي غير مُعدّ في السيرفر (BACKUP_PASSWORD)') };
        }
        const wait = lastManualStart + cfg.manualIntervalMs - Date.now();
        if (wait > 0) {
            const min = Math.ceil(wait / 60000);
            return {
                started: false,
                status: 429,
                error: bi(`Attendez ${min} minute(s) avant une nouvelle sauvegarde manuelle`, `انتظر ${min} دقيقة قبل نسخة يدوية جديدة`),
                retryAfterSec: Math.ceil(wait / 1000)
            };
        }
        lastManualStart = Date.now();
        runBackup('manual').catch(() => {});
        return { started: true, status: 202 };
    }

    function scheduleNext() {
        const cfg = config();
        if (timer) clearTimeout(timer);
        nextRunAt = nextRunAfter(new Date(), cfg.hour, cfg.minute);
        const delay = Math.min(nextRunAt.getTime() - Date.now(), 2147000000);
        timer = setTimeout(async () => {
            try {
                await runBackup('auto');
            } catch (err) {
                // already logged and reported
            }
            scheduleNext();
        }, delay);
        if (timer.unref) timer.unref();
    }

    /** Starts the daily schedule. A missed backup (server off at night) runs a few minutes after start. */
    function startScheduler({ catchUpDelayMs = 5 * 60 * 1000 } = {}) {
        const cfg = config();
        if (!cfg.enabled) {
            log('[BACKUP] Sauvegarde automatique désactivée (BACKUP_ENABLED=false)');
            return false;
        }
        if (cfg.password.length < 8) {
            log('[BACKUP] Sauvegarde automatique inactive: BACKUP_PASSWORD manquant dans backend-api/.env');
            return false;
        }
        if (!cfg.botToken || !cfg.chatId) log('[BACKUP] ⚠️ Telegram non configuré: les sauvegardes restent seulement sur le serveur');
        scheduleNext();
        log(`[BACKUP] Sauvegarde automatique chaque jour à ${pad(cfg.hour)}:${pad(cfg.minute)} (prochaine: ${humanDate(nextRunAt)})`);
        const last = readStatusFile().lastSuccessAt;
        if (!last || Date.now() - new Date(last).getTime() > 26 * 3600 * 1000) {
            const catchUp = setTimeout(() => runBackup('auto').catch(() => {}), catchUpDelayMs);
            if (catchUp.unref) catchUp.unref();
            log(`[BACKUP] Dernière sauvegarde réussie trop ancienne: rattrapage dans ${Math.round(catchUpDelayMs / 60000)} min`);
        }
        return true;
    }

    function stopScheduler() {
        if (timer) clearTimeout(timer);
        timer = null;
        nextRunAt = null;
    }

    /** Saves the local .db files a PC sends, so the next backup includes them. */
    function savePcData(pcName, files) {
        const safePc = String(pcName || '').replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 60);
        if (!safePc || /^[._]+$/.test(safePc)) throw Object.assign(new Error('nom de PC invalide'), { status: 400 });
        const accepted = (files || []).filter((f) => PC_DB_NAME.test(f.originalname || ''));
        if (!accepted.length) throw Object.assign(new Error('aucun fichier .db reçu'), { status: 400 });
        fs.mkdirSync(dirs.pcData, { recursive: true });
        const pcDir = path.join(dirs.pcData, safePc);
        if (!fs.existsSync(pcDir)) {
            const count = fs.readdirSync(dirs.pcData, { withFileTypes: true }).filter((d) => d.isDirectory()).length;
            if (count >= MAX_PC_FOLDERS) throw Object.assign(new Error('trop de PC enregistrés'), { status: 400 });
            fs.mkdirSync(pcDir, { recursive: true });
        }
        for (const file of accepted) fs.writeFileSync(path.join(pcDir, path.basename(file.originalname)), file.buffer);
        fs.writeFileSync(path.join(pcDir, 'received.json'), JSON.stringify({
            receivedAt: new Date().toISOString(),
            files: accepted.map((f) => ({ name: f.originalname, size: f.size }))
        }, null, 2));
        return { saved: accepted.length, pc: safePc };
    }

    // ---------------------------------------------------------------------------------------------
    // IMPORT (restore a backup from the app): the app uploads the archive in chunks, then the server
    //   1. checks the password (it must be this server's BACKUP_PASSWORD: without it nobody can import)
    //   2. makes a safety backup of the current data (sent to Telegram too)
    //   3. opens the archive, replaces the database in ONE transaction (any error = nothing changed)
    //   4. copies the PDFs / attachments / PC data back (existing files are kept, same names overwritten)
    // ---------------------------------------------------------------------------------------------
    const imports = new Map(); // id -> { dir, createdAt, bytes, chunks }
    let badPasswords = [];

    function passwordMatches(given) {
        const expected = config().password;
        if (!expected || typeof given !== 'string') return false;
        const a = crypto.createHash('sha256').update(given).digest();
        const b = crypto.createHash('sha256').update(expected).digest();
        return crypto.timingSafeEqual(a, b);
    }

    function dropImport(id) {
        const session = imports.get(id);
        if (session) fs.rmSync(session.dir, { recursive: true, force: true });
        imports.delete(id);
    }

    function dropExpiredImports() {
        for (const [id, session] of imports) {
            if (Date.now() - session.createdAt > IMPORT_TTL_MS && !session.finishing) dropImport(id);
        }
    }

    function httpError(status, message) {
        return Object.assign(new Error(message), { status });
    }

    const BUSY = () => httpError(409, bi('Une sauvegarde ou un import est déjà en cours', 'توجد نسخة احتياطية أو عملية استيراد قيد التنفيذ'));

    /** Password + "nothing else running" checks shared by both kinds of import. */
    function checkImportAllowed(password) {
        if (config().password.length < 8) {
            throw httpError(503, bi('Sauvegarde non configurée sur le serveur (BACKUP_PASSWORD)', 'النسخ الاحتياطي غير مُعدّ في السيرفر (BACKUP_PASSWORD)'));
        }
        badPasswords = badPasswords.filter((t) => Date.now() - t < 15 * 60 * 1000);
        if (badPasswords.length >= IMPORT_MAX_BAD_PASSWORDS) {
            throw httpError(429, bi('Trop de mots de passe incorrects: réessayez dans 15 minutes', 'محاولات كثيرة بكلمة سر خاطئة: أعد المحاولة بعد 15 دقيقة'));
        }
        if (!passwordMatches(password)) {
            badPasswords.push(Date.now());
            throw httpError(403, bi('Mot de passe incorrect (il doit être celui des sauvegardes de ce serveur)', 'كلمة السر خاطئة (يجب أن تكون كلمة سر النسخ الاحتياطي لهذا السيرفر)'));
        }
        if (running) throw BUSY();
        dropExpiredImports();
    }

    function newImportSession() {
        const id = crypto.randomBytes(16).toString('hex');
        const dir = path.join(dirs.backups, 'import', id);
        fs.mkdirSync(dir, { recursive: true });
        const session = { dir, createdAt: Date.now(), bytes: 0, chunks: new Set() };
        imports.set(id, session);
        return { id, session };
    }

    function startImport(password) {
        checkImportAllowed(password);
        const { id } = newImportSession();
        return { importId: id, maxChunkBytes: IMPORT_CHUNK_MAX };
    }

    /**
     * "Importer depuis Telegram": the server downloads the chosen backup (default: the newest) itself,
     * then imports it exactly like an uploaded one. Resolves once the import has STARTED.
     */
    async function startTelegramImport(password, backupId) {
        checkImportAllowed(password);
        running = { trigger: 'import', startedAt: new Date().toISOString(), step: 'Recherche de la sauvegarde sur Telegram' };
        let entry;
        try {
            indexCache = null;
            const { index } = await loadIndex();
            entry = backupId ? index.backups.find((b) => b.id === String(backupId)) : index.backups[0];
            if (!entry) {
                throw httpError(404, backupId
                    ? bi('Cette sauvegarde n\'est plus dans la liste Telegram', 'هذه النسخة لم تعد موجودة في قائمة تيليجرام')
                    : bi('Aucune sauvegarde trouvée sur Telegram', 'لا توجد أي نسخة احتياطية في تيليجرام'));
            }
            const archives = archivesOf(index);
            const lost = needsOf(entry).find((aid) => !archives[aid]);
            if (lost) {
                throw httpError(400, bi(
                    `Cette sauvegarde a besoin d'une sauvegarde précédente (${lost}) qui n'est plus dans la liste Telegram. Choisissez une sauvegarde plus récente.`,
                    `هذه النسخة تحتاج نسخة سابقة (${lost}) لم تعد في قائمة تيليجرام. اختر نسخة أحدث.`));
            }
            const tooBig = needsOf(entry).flatMap((aid) => archives[aid].parts).find((p) => !p.fileId || p.size > TELEGRAM_DOWNLOAD_MAX);
            if (tooBig) {
                throw httpError(400, bi(
                    `La partie ${tooBig.name} dépasse 20 Mo: Telegram ne permet pas au bot de la télécharger. Téléchargez les parties vous-même puis utilisez « Depuis un fichier ».`,
                    `الجزء ${tooBig.name} أكبر من 20 ميغا، وتيليجرام لا يسمح للبوت بتحميله. حمّل الأجزاء بنفسك ثم استعمل «من ملف».`));
            }
        } catch (err) {
            running = null;
            throw err;
        }
        const { id, session } = newImportSession();
        session.finishing = true;
        const cfg = config();
        const prepare = async (setStep) => {
            const telegram = telegramFactory({ token: cfg.botToken, chatId: cfg.chatId });
            for (let i = 0; i < entry.parts.length; i++) {
                setStep(`Téléchargement depuis Telegram (partie ${i + 1}/${entry.parts.length})`);
                const bytes = await telegram.downloadById(entry.parts[i].fileId);
                fs.writeFileSync(path.join(session.dir, `chunk_${String(i).padStart(5, '0')}`), bytes);
            }
        };
        const done = runImport(id, session, prepare);
        done.catch(() => {});
        return { started: true, backup: { id: entry.id, createdAt: entry.createdAt, trigger: entry.trigger, parts: entry.parts.length, size: entry.size }, done };
    }

    function addImportChunk(id, index, buffer) {
        const session = imports.get(String(id));
        if (!session || session.finishing) throw httpError(404, bi('Import inconnu ou expiré: recommencez', 'عملية الاستيراد غير معروفة أو انتهت مدتها: أعد من البداية'));
        const n = Number(index);
        if (!Number.isInteger(n) || n < 0 || n > 99999) throw httpError(400, 'numéro de morceau invalide');
        if (!buffer || !buffer.length) throw httpError(400, 'morceau vide');
        if (session.bytes + buffer.length > IMPORT_MAX_BYTES) throw httpError(413, bi('archive trop grande', 'الأرشيف كبير جداً'));
        fs.writeFileSync(path.join(session.dir, `chunk_${String(n).padStart(5, '0')}`), buffer);
        if (!session.chunks.has(n)) session.bytes += buffer.length;
        session.chunks.add(n);
        return { received: session.chunks.size, bytes: session.bytes };
    }

    function copyTree(src, dst) {
        if (!fs.existsSync(src)) return 0;
        const files = listFiles(src, '');
        fs.cpSync(src, dst, { recursive: true, force: true });
        return files.length;
    }

    /**
     * Incremental backup: fetches from Telegram the files the chosen archive does not hold itself
     * (catalog.json says which older backup holds each one), extracting only those files.
     * Returns the list of older backups used.
     */
    async function fetchMissingFiles(catalog, extracted, workDir, setStep) {
        const byArchive = new Map();
        for (const [name, f] of Object.entries(catalog.files)) {
            if (f.in === catalog.backupId) continue;
            if (!byArchive.has(f.in)) byArchive.set(f.in, new Set());
            byArchive.get(f.in).add(name);
        }
        if (!byArchive.size) return [];
        const cfg = config();
        if (!cfg.botToken || !cfg.chatId) {
            throw new Error(bi(
                'Sauvegarde incrémentale: les autres fichiers sont sur Telegram, mais Telegram n\'est pas configuré sur ce serveur',
                'نسخة تزايدية: باقي الملفات في تيليجرام، لكن تيليجرام غير مُعدّ في هذا السيرفر'));
        }
        indexCache = null;
        const { index } = await loadIndex();
        const archives = archivesOf(index);
        const ids = [...byArchive.keys()].sort();
        const lost = ids.filter((aid) => !archives[aid]);
        if (lost.length) {
            throw new Error(bi(
                `Sauvegarde(s) précédente(s) introuvable(s) dans la liste Telegram: ${lost.join(', ')}`,
                `نسخ سابقة غير موجودة في قائمة تيليجرام: ${lost.join(', ')}`));
        }
        const telegram = telegramFactory({ token: cfg.botToken, chatId: cfg.chatId });
        for (let a = 0; a < ids.length; a++) {
            const archive = archives[ids[a]];
            const dir = path.join(workDir, `previous_${a}`);
            fs.mkdirSync(dir, { recursive: true });
            const chunkPaths = [];
            for (let i = 0; i < archive.parts.length; i++) {
                setStep(`Téléchargement des sauvegardes précédentes (${a + 1}/${ids.length}, partie ${i + 1}/${archive.parts.length})`);
                const chunk = path.join(dir, `chunk_${String(i).padStart(5, '0')}`);
                fs.writeFileSync(chunk, await telegram.downloadById(archive.parts[i].fileId));
                chunkPaths.push(chunk);
            }
            setStep(`Extraction des fichiers de la sauvegarde précédente ${a + 1}/${ids.length}`);
            const zipPath = joinParts(chunkPaths, path.join(dir, 'archive.zip'));
            for (const c of chunkPaths) fs.rmSync(c, { force: true });
            const wanted = byArchive.get(ids[a]);
            try {
                await extractEncryptedZip(zipPath, cfg.password, extracted, { filter: (name) => wanted.has(name) });
            } catch (err) {
                throw new Error(bi(`sauvegarde précédente ${ids[a]} illisible: ${err.message}`, `النسخة السابقة ${ids[a]} تالفة`));
            }
            fs.rmSync(dir, { recursive: true, force: true });
        }
        return ids;
    }

    /** Every file of the catalog must be there with the right SHA-256 before anything is replaced. */
    async function verifyFiles(catalog, extracted) {
        const bad = [];
        for (const [name, f] of Object.entries(catalog.files)) {
            const file = path.join(extracted, name);
            if (!fs.existsSync(file)) {
                bad.push(`${name} (manquant)`);
            } else if ((await hashFile(file)) !== f.sha256) {
                bad.push(`${name} (différent)`);
            }
        }
        if (bad.length) {
            throw new Error(bi(
                `${bad.length} fichier(s) manquant(s) ou abîmé(s) dans les sauvegardes, rien n'a été modifié: ${bad.slice(0, 5).join(', ')}`,
                `${bad.length} ملف ناقص أو تالف في النسخ، ولم يتم تغيير أي شيء`));
        }
        return Object.keys(catalog.files).length;
    }

    async function runImport(id, session, prepare = null) {
        const cfg = config();
        const startedAt = new Date();
        const workDir = path.join(dirs.work, `import_${stampOf(startedAt)}`);
        const setStep = (step) => {
            running.step = step;
            log(`[IMPORT] ${step}`);
        };
        const saved = () => readStatusFile();
        try {
            // Download first (Telegram import): if it fails, nothing at all happens, not even the safety backup
            if (prepare) await prepare(setStep);

            setStep('Assemblage de l\'archive reçue');
            const chunks = fs.readdirSync(session.dir).filter((f) => f.startsWith('chunk_')).sort();
            const expected = chunks.map((_, i) => `chunk_${String(i).padStart(5, '0')}`);
            if (!chunks.length || chunks.join() !== expected.join()) throw new Error(bi('archive incomplète: des morceaux manquent', 'الأرشيف ناقص: بعض الأجزاء مفقودة'));
            fs.mkdirSync(workDir, { recursive: true });
            const zipPath = joinParts(chunks.map((c) => path.join(session.dir, c)), path.join(workDir, 'archive.zip'));
            fs.rmSync(session.dir, { recursive: true, force: true });

            setStep('Ouverture de l\'archive');
            const extracted = path.join(workDir, 'content');
            try {
                await extractEncryptedZip(zipPath, cfg.password, extracted);
            } catch (err) {
                throw new Error(/password/i.test(err.message)
                    ? bi('cette archive a été créée avec un autre mot de passe', 'هذا الأرشيف أُنشئ بكلمة سر أخرى')
                    : bi(`archive illisible ou incomplète (avez-vous choisi toutes les parties ?): ${err.message}`, 'الأرشيف تالف أو ناقص (هل اخترت كل الأجزاء؟)'));
            }
            fs.rmSync(zipPath, { force: true });
            if (!fs.existsSync(path.join(extracted, 'database', 'manifest.json'))) {
                throw new Error(bi('ce fichier n\'est pas une sauvegarde Gestion Factures', 'هذا الملف ليس نسخة احتياطية لبرنامج الفواتير'));
            }
            let backupDate = null;
            try {
                backupDate = JSON.parse(fs.readFileSync(path.join(extracted, 'backup-info.json'), 'utf8')).createdAt;
            } catch (err) {
                // optional
            }

            // Incremental backup: get the other files from the older backups, then check every file.
            // Still nothing changed on this server if any of this fails.
            let catalog = null;
            try {
                catalog = JSON.parse(fs.readFileSync(path.join(extracted, 'catalog.json'), 'utf8'));
            } catch (err) {
                catalog = null; // backup made before incremental backups existed: it holds every file itself
            }
            let previousUsed = [];
            if (catalog && catalog.files) {
                previousUsed = await fetchMissingFiles(catalog, extracted, workDir, setStep);
                setStep('Vérification de chaque fichier (empreinte SHA-256)');
                await verifyFiles(catalog, extracted);
            }

            setStep('Sauvegarde de sécurité des données actuelles');
            const safety = await execute('before-import');
            writeStatusFile({ ...saved(), lastRun: safety, lastSuccessAt: safety.startedAt });

            setStep('Restauration de la base de données');
            const db = await restoreDatabase(pool, path.join(extracted, 'database'), { replace: true });

            setStep('Restauration des fichiers (PDF, pièces jointes)');
            const files = copyTree(path.join(extracted, 'files', 'uploads'), dirs.uploads)
                + copyTree(path.join(extracted, 'files', 'attachments'), dirs.attachments)
                + copyTree(path.join(extracted, 'files', 'pc-data'), dirs.pcData);

            // The next backup can go on from the restored one (only if all its archives are in this chat's list)
            if (catalog && catalog.files && cfg.botToken && cfg.chatId) {
                try {
                    indexCache = null;
                    const archives = archivesOf((await loadIndex()).index);
                    const ids = new Set(Object.values(catalog.files).map((f) => f.in));
                    if ([...ids].every((aid) => archives[aid]) && archives[catalog.backupId]) {
                        const current = readCatalog(cfg);
                        const restoredFiles = {};
                        for (const [name, f] of Object.entries(catalog.files)) {
                            restoredFiles[name] = { size: f.size, mtimeMs: null, sha256: f.sha256, in: f.in };
                        }
                        // files already on this server that the backup does not have stay known (from the safety backup)
                        const merged = { ...((current && current.files) || {}), ...restoredFiles };
                        writeCatalog(cfg, {
                            updatedAt: new Date().toISOString(),
                            lastBackupId: current ? current.lastBackupId : catalog.backupId,
                            lastFullAt: current ? current.lastFullAt : null,
                            lastCheckAt: current ? current.lastCheckAt : null,
                            files: merged
                        });
                    }
                } catch (err) {
                    log(`[IMPORT] Liste Telegram non lue (la prochaine sauvegarde renverra plus de fichiers): ${err.message}`);
                }
            }

            const result = {
                ok: true, startedAt: startedAt.toISOString(), backupDate, tables: db.tables, rows: db.rows, files,
                kind: catalog ? catalog.kind : 'full', previousBackupsUsed: previousUsed.length, safetyBackup: safety.startedAt
            };
            writeStatusFile({ ...saved(), lastImport: result });
            log(`[IMPORT] ✅ Terminé: ${db.rows} lignes, ${files} fichiers (sauvegarde du ${backupDate || '?'}${previousUsed.length ? ` + ${previousUsed.length} sauvegarde(s) précédente(s)` : ''})`);
            if (cfg.botToken && cfg.chatId) {
                await telegramFactory({ token: cfg.botToken, chatId: cfg.chatId })
                    .sendMessage(`📥 Import terminé (${humanDate(new Date())})\nSauvegarde restaurée: ${backupDate ? humanDate(new Date(backupDate)) : '?'}${previousUsed.length ? ` (+ ${previousUsed.length} sauvegarde(s) précédente(s) pour les fichiers)` : ''}\n${db.tables} tables · ${db.rows} lignes · ${files} fichiers vérifiés\nLes données d'avant l'import sont dans la sauvegarde de sécurité envoyée juste avant.`)
                    .catch((err) => log(`[IMPORT] Telegram: ${err.message}`));
            }
            return result;
        } catch (err) {
            const failure = { ok: false, startedAt: startedAt.toISOString(), step: running.step, error: err.message };
            writeStatusFile({ ...saved(), lastImport: failure });
            log(`[IMPORT] ❌ Échec (${running.step}): ${err.message}`);
            if (cfg.botToken && cfg.chatId) {
                await telegramFactory({ token: cfg.botToken, chatId: cfg.chatId })
                    .sendMessage(`❌ Import échoué (${humanDate(new Date())})\nÉtape: ${failure.step}\nErreur: ${err.message}\nLes données actuelles n'ont pas été modifiées par la base de données.`)
                    .catch(() => {});
            }
            throw err;
        } finally {
            fs.rmSync(workDir, { recursive: true, force: true });
            dropImport(id);
            running = null;
        }
    }

    /** Starts the import in the background (the app follows it with /backup/status). */
    function finishImport(id) {
        const session = imports.get(String(id));
        if (!session || session.finishing) throw httpError(404, bi('Import inconnu ou expiré: recommencez', 'عملية الاستيراد غير معروفة أو انتهت مدتها: أعد من البداية'));
        if (running) throw BUSY();
        session.finishing = true;
        running = { trigger: 'import', startedAt: new Date().toISOString(), step: 'Démarrage de l\'import' };
        const done = runImport(String(id), session);
        done.catch(() => {});
        return done;
    }

    /** Express routes. `multer` is the multer module (memory storage is used for the small local .db files). */
    function registerRoutes(app, multer) {
        const sendError = (res, err) => res.status(err.status || 500).json({ success: false, error: err.message });

        app.post('/backup/import/start', (req, res) => {
            try {
                res.json({ success: true, data: startImport(req.body && req.body.password) });
            } catch (err) {
                sendError(res, err);
            }
        });

        const chunkUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: IMPORT_CHUNK_MAX, files: 1 } });
        app.post('/backup/import/:id/chunk', chunkUpload.single('chunk'), (req, res) => {
            try {
                res.json({ success: true, data: addImportChunk(req.params.id, req.body && req.body.index, req.file && req.file.buffer) });
            } catch (err) {
                sendError(res, err);
            }
        });

        app.post('/backup/import/:id/finish', (req, res) => {
            try {
                finishImport(req.params.id);
                res.status(202).json({ success: true, data: getStatus() });
            } catch (err) {
                sendError(res, err);
            }
        });

        app.get('/backup/telegram/list', async (req, res) => {
            try {
                res.json({ success: true, data: await listTelegramBackups() });
            } catch (err) {
                sendError(res, err);
            }
        });

        app.post('/backup/import/telegram', async (req, res) => {
            try {
                const started = await startTelegramImport(req.body && req.body.password, req.body && req.body.backupId);
                res.status(202).json({ success: true, data: { backup: started.backup, status: getStatus() } });
            } catch (err) {
                sendError(res, err);
            }
        });

        app.delete('/backup/import/:id', (req, res) => {
            const session = imports.get(String(req.params.id));
            if (session && !session.finishing) dropImport(String(req.params.id));
            res.json({ success: true });
        });

        app.get('/backup/status', (req, res) => {
            res.json({ success: true, data: getStatus() });
        });

        app.post('/backup/run', (req, res) => {
            const result = startManualBackup();
            if (result.retryAfterSec) res.set('Retry-After', String(result.retryAfterSec));
            res.status(result.status).json({ success: result.started, error: result.error, data: getStatus() });
        });

        const pcUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024, files: 30 } });
        app.post('/backup/pc-data', pcUpload.array('files', 30), (req, res) => {
            try {
                res.json({ success: true, data: savePcData(req.body && req.body.pc_name, req.files) });
            } catch (err) {
                res.status(err.status || 500).json({ success: false, error: err.message });
            }
        });
    }

    return {
        runBackup, startManualBackup, getStatus, startScheduler, stopScheduler, savePcData,
        startImport, addImportChunk, finishImport, listTelegramBackups, startTelegramImport, registerRoutes, dirs,
        publishIndex // for the tests
    };
}

module.exports = { createBackupService, readConfig, nextRunAfter };
