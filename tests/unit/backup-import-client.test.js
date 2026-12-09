// App side of "Importer une sauvegarde": choosing the files and sending them to the server in chunks.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { orderImportFiles, importBackup } = require('../../database/backup-client');

test('file choice: one .zip, or every part of the same backup in order', () => {
    assert.deepStrictEqual(orderImportFiles(['C:/d/facture_backup_1.zip']), ['C:/d/facture_backup_1.zip']);
    assert.deepStrictEqual(
        orderImportFiles(['C:/d/b.zip.003', 'C:/d/b.zip.001', 'C:/d/b.zip.002']),
        ['C:/d/b.zip.001', 'C:/d/b.zip.002', 'C:/d/b.zip.003']
    );
    assert.throws(() => orderImportFiles([]), /Aucun fichier/);
    assert.throws(() => orderImportFiles(['C:/d/photo.pdf']), /\.zip/);
    assert.throws(() => orderImportFiles(['C:/d/b.zip.001', 'C:/d/b.zip.003']), /manquantes: 002/);
    assert.throws(() => orderImportFiles(['C:/d/b.zip.002', 'C:/d/b.zip.003']), /manquantes: 001/);
    assert.throws(() => orderImportFiles(['C:/d/a.zip.001', 'C:/d/b.zip.002']), /différentes/);
    assert.throws(() => orderImportFiles(['C:/d/b.zip.001', 'C:/d/b.zip']), /Mélange/);
});

test('upload: all bytes sent in order, smaller chunks after a 413, cancelled on error', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gf-imp-'));
    const p1 = path.join(dir, 'b.zip.001');
    const p2 = path.join(dir, 'b.zip.002');
    const a = crypto.randomBytes(9 * 1024 * 1024);
    const b = crypto.randomBytes(1234567);
    fs.writeFileSync(p1, a);
    fs.writeFileSync(p2, b);

    const received = [];
    let refusedOnce = false;
    const calls = [];
    const api = {
        backupImportStart: async (pw) => (pw === 'ok-password' ? { success: true, data: { importId: 'id1', maxChunkBytes: 50 * 1024 * 1024 } } : { success: false, error: 'Mot de passe incorrect' }),
        backupImportChunk: async (id, index, buffer) => {
            if (!refusedOnce && buffer.length > 4 * 1024 * 1024) { refusedOnce = true; return { status: 413, data: null }; }
            received[index] = Buffer.from(buffer);
            return { status: 200, data: { success: true } };
        },
        backupImportFinish: async (id) => { calls.push(['finish', id]); return { success: true }; },
        backupImportCancel: async (id) => { calls.push(['cancel', id]); return { success: true }; }
    };
    const progress = [];
    const res = await importBackup([p2, p1], 'ok-password', (p) => progress.push(p), api);
    assert.strictEqual(res.success, true);
    assert.ok(Buffer.concat(received).equals(Buffer.concat([a, b])), 'server gets the exact bytes, parts in order');
    assert.ok(received.every((c) => c.length <= 4 * 1024 * 1024), 'chunks halved after the 413');
    assert.deepStrictEqual(progress[progress.length - 1], { sent: a.length + b.length, total: a.length + b.length });
    assert.deepStrictEqual(calls, [['finish', 'id1']]);

    await assert.rejects(importBackup([p1, p2], 'wrong', () => {}, api), /Mot de passe incorrect/);

    const failing = { ...api, backupImportChunk: async () => ({ status: 500, data: { success: false, error: 'disque plein' } }) };
    calls.length = 0;
    await assert.rejects(importBackup([p1, p2], 'ok-password', () => {}, failing), /disque plein/);
    assert.deepStrictEqual(calls, [['cancel', 'id1']]);
    fs.rmSync(dir, { recursive: true, force: true });
});
