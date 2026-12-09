// App side of the server backup (Electron main process):
//  - sends this PC's local databases (*.db in the app data folder) to the server once a day,
//    so the server's nightly backup includes them
//  - "backup:run" / "backup:status" for the admin button
const fs = require('fs');
const os = require('os');
const path = require('path');
const apiClient = require('./api-client');

const MAX_DB_SIZE = 50 * 1024 * 1024;
const STATE_FILE = 'backup-pcdata.json';
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

function listLocalDbFiles(userDataDir) {
    if (!fs.existsSync(userDataDir)) return [];
    return fs.readdirSync(userDataDir, { withFileTypes: true })
        .filter((e) => e.isFile() && /^[A-Za-z0-9_.-]{1,80}\.db$/.test(e.name))
        .map((e) => path.join(userDataDir, e.name))
        .filter((file) => {
            const size = fs.statSync(file).size;
            return size > 0 && size <= MAX_DB_SIZE;
        })
        .map((file) => ({ name: path.basename(file), buffer: fs.readFileSync(file) }));
}

async function sendPcData(userDataDir, api = apiClient) {
    const files = listLocalDbFiles(userDataDir);
    if (!files.length) return { success: true, data: { saved: 0 } };
    const result = await api.uploadBackupPcData(os.hostname(), files);
    try {
        fs.writeFileSync(path.join(userDataDir, STATE_FILE), JSON.stringify({ lastSentAt: new Date().toISOString(), files: files.length }));
    } catch (err) {
        // state file is only an optimisation
    }
    return result;
}

function sentToday(userDataDir) {
    try {
        const state = JSON.parse(fs.readFileSync(path.join(userDataDir, STATE_FILE), 'utf8'));
        return new Date(state.lastSentAt).toDateString() === new Date().toDateString();
    } catch (err) {
        return false;
    }
}

/**
 * Puts the chosen backup files in order and checks nothing is missing:
 * either one .zip, or all the parts .zip.001, .zip.002, ... of the same backup.
 */
function orderImportFiles(paths) {
    const files = (paths || []).map((p) => ({ path: p, name: path.basename(p) }));
    if (!files.length) throw new Error('Aucun fichier choisi');
    const parts = files.map((f) => {
        const m = f.name.match(/^(.*\.zip)\.(\d{3})$/i);
        return m ? { ...f, base: m[1].toLowerCase(), n: parseInt(m[2], 10) } : { ...f, base: f.name.toLowerCase(), n: null };
    });
    if (parts.length === 1 && parts[0].n === null) {
        if (!/\.zip$/i.test(parts[0].name)) throw new Error('Choisissez le fichier .zip de la sauvegarde (ou toutes ses parties .zip.001, .zip.002…)');
        return [parts[0].path];
    }
    if (parts.some((p) => p.n === null)) throw new Error('Mélange de fichiers: choisissez seulement les parties .zip.001, .zip.002… d\'une même sauvegarde');
    if (new Set(parts.map((p) => p.base)).size > 1) throw new Error('Ces parties viennent de sauvegardes différentes: choisissez les parties d\'une seule sauvegarde');
    parts.sort((a, b) => a.n - b.n);
    const missing = [];
    for (let i = 1; i <= parts[parts.length - 1].n; i++) {
        if (!parts.some((p) => p.n === i)) missing.push(String(i).padStart(3, '0'));
    }
    if (missing.length) throw new Error(`Parties manquantes: ${missing.join(', ')} (téléchargez toutes les parties depuis Telegram)`);
    if (parts.length !== parts[parts.length - 1].n) throw new Error('Une partie est choisie deux fois');
    return parts.map((p) => p.path);
}

/**
 * Sends the backup to the server in chunks (smaller chunks if a proxy refuses big requests), then starts the import.
 * onProgress({ sent, total }) is called after each chunk.
 */
async function importBackup(paths, password, onProgress = () => {}, api = apiClient) {
    const ordered = orderImportFiles(paths);
    const total = ordered.reduce((sum, p) => sum + fs.statSync(p).size, 0);
    const start = await api.backupImportStart(password);
    if (!start || !start.success) throw new Error((start && start.error) || 'Import refusé par le serveur');
    const importId = start.data.importId;
    let chunkSize = Math.min(8 * 1024 * 1024, start.data.maxChunkBytes || 8 * 1024 * 1024);
    let index = 0;
    let sent = 0;
    try {
        for (const file of ordered) {
            const fd = fs.openSync(file, 'r');
            try {
                const size = fs.statSync(file).size;
                let offset = 0;
                while (offset < size) {
                    const length = Math.min(chunkSize, size - offset);
                    const buffer = Buffer.alloc(length);
                    fs.readSync(fd, buffer, 0, length, offset);
                    const res = await api.backupImportChunk(importId, index, buffer);
                    if (res.status === 413 && chunkSize > 256 * 1024) {
                        chunkSize = Math.floor(chunkSize / 2); // a proxy limits the request size: retry smaller
                        continue;
                    }
                    if (res.status !== 200 || !res.data || !res.data.success) {
                        throw new Error((res.data && res.data.error) || `envoi refusé (HTTP ${res.status})`);
                    }
                    index += 1;
                    offset += length;
                    sent += length;
                    onProgress({ sent, total });
                }
            } finally {
                fs.closeSync(fd);
            }
        }
    } catch (err) {
        await api.backupImportCancel(importId).catch(() => {});
        throw err;
    }
    const finish = await api.backupImportFinish(importId);
    if (!finish || !finish.success) throw new Error((finish && finish.error) || 'Démarrage de l\'import refusé');
    return { success: true, chunks: index, bytes: sent };
}

function registerBackupHandlers(ipcMain, app) {
    ipcMain.handle('backup:import:pick', async (event) => {
        const { dialog, BrowserWindow } = require('electron');
        const win = BrowserWindow.fromWebContents(event.sender);
        const res = await dialog.showOpenDialog(win, {
            title: 'Choisir la sauvegarde (le .zip ou toutes les parties .zip.001, .zip.002…)',
            properties: ['openFile', 'multiSelections'],
            filters: [{ name: 'Sauvegarde', extensions: ['zip', '001', '002', '003', '004', '005', '006', '007', '008', '009', '*'] }]
        });
        if (res.canceled) return { success: false, canceled: true };
        try {
            const ordered = orderImportFiles(res.filePaths);
            return {
                success: true,
                files: ordered.map((p) => ({ path: p, name: path.basename(p), size: fs.statSync(p).size }))
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('backup:import:run', async (event, paths, password) => {
        try {
            return await importBackup(paths, password, (progress) => {
                if (!event.sender.isDestroyed()) event.sender.send('backup:import:progress', progress);
            });
        } catch (error) {
            return { success: false, error: error.response?.data?.error || error.message };
        }
    });

    ipcMain.handle('backup:telegram:list', async () => {
        try {
            return await apiClient.backupTelegramList();
        } catch (error) {
            return { success: false, error: error.response?.data?.error || error.message };
        }
    });

    ipcMain.handle('backup:import:telegram', async (event, password, backupId) => {
        try {
            return await apiClient.backupImportTelegram(password, backupId);
        } catch (error) {
            return { success: false, error: error.response?.data?.error || error.message };
        }
    });

    const userDataDir = app.getPath('userData');

    ipcMain.handle('backup:status', async () => {
        try {
            return await apiClient.getBackupStatus();
        } catch (error) {
            return { success: false, error: error.response?.data?.error || error.message };
        }
    });

    ipcMain.handle('backup:run', async () => {
        let pcData = null;
        try {
            pcData = await sendPcData(userDataDir);
        } catch (error) {
            pcData = { success: false, error: error.message }; // the server backup still runs
        }
        try {
            const result = await apiClient.runBackup();
            return { ...result, pcData };
        } catch (error) {
            return { success: false, error: error.response?.data?.error || error.message, pcData };
        }
    });

    // Once a day, a few minutes after start (then checked every 6 hours while the app stays open)
    const tick = async () => {
        if (sentToday(userDataDir)) return;
        try {
            const res = await sendPcData(userDataDir);
            console.log(`💾 [BACKUP] Local databases sent to the server: ${res.data?.saved ?? 0}`);
        } catch (error) {
            console.warn(`⚠️ [BACKUP] Local databases not sent (will retry): ${error.message}`);
        }
    };
    const first = setTimeout(tick, 3 * 60 * 1000);
    const again = setInterval(tick, CHECK_EVERY_MS);
    if (first.unref) first.unref();
    if (again.unref) again.unref();
}

module.exports = { registerBackupHandlers, listLocalDbFiles, sendPcData, orderImportFiles, importBackup };
