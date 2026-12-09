// Backup tests that need no database: .env parsing, schedule, encrypted zip + parts, Telegram client, PC data, manual start rules.
// Run in backend-api: npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { parseEnv } = require('../backup/env');
const { createEncryptedZip, splitFile, joinParts, extractEncryptedZip, listFiles } = require('../backup/archive');
const { createTelegramClient } = require('../backup/telegram');
const { createBackupService, readConfig, nextRunAfter } = require('../backup/backup-service');
const { createFakeTelegramChat } = require('./fake-telegram');

function tmpDir(name) {
    return fs.mkdtempSync(path.join(os.tmpdir(), `gf-backup-${name}-`));
}

test('.env parsing: values, quotes, comments, invalid lines', () => {
    const env = parseEnv('# comment\nA=1\nB = "two words"\nC=\'x=y\'\n\nbad line\n1X=no\nTOKEN=12:AB-cd_ef\r\n');
    assert.deepStrictEqual(env, { A: '1', B: 'two words', C: 'x=y', TOKEN: '12:AB-cd_ef' });
});

test('config: defaults and limits (part size never above Telegram 50 MB)', () => {
    const cfg = readConfig({ BACKUP_PART_MB: '500', BACKUP_HOUR: '99', BACKUP_KEEP_LOCAL: '0' });
    assert.strictEqual(cfg.partBytes, 49 * 1000 * 1000);
    assert.strictEqual(cfg.hour, 23);
    assert.strictEqual(cfg.keepLocal, 1);
    const def = readConfig({});
    assert.strictEqual(def.hour, 2);
    assert.strictEqual(def.partBytes, 19 * 1000 * 1000);
    assert.strictEqual(def.enabled, true);
    assert.strictEqual(readConfig({ BACKUP_ENABLED: 'false' }).enabled, false);
});

test('schedule: next run is today at the hour if still ahead, otherwise tomorrow', () => {
    const before = new Date(2026, 11, 8, 1, 30);
    assert.deepStrictEqual(nextRunAfter(before, 2, 0), new Date(2026, 11, 8, 2, 0));
    const after = new Date(2026, 11, 8, 2, 0);
    assert.deepStrictEqual(nextRunAfter(after, 2, 0), new Date(2026, 11, 9, 2, 0));
    const endOfYear = new Date(2026, 11, 31, 23, 0);
    assert.deepStrictEqual(nextRunAfter(endOfYear, 2, 0), new Date(2027, 0, 1, 2, 0));
});

test('archive: AES zip with many files, split into parts, joined, extracted identical; wrong password refused', async () => {
    const dir = tmpDir('zip');
    const src = path.join(dir, 'src');
    fs.mkdirSync(path.join(src, 'skm', '2026'), { recursive: true });
    fs.mkdirSync(path.join(src, 'vide'), { recursive: true });
    const files = {
        'skm/2026/Facture SKM é.pdf': crypto.randomBytes(300000),
        'skm/2026/texte.txt': Buffer.from('bonjour '.repeat(5000)),
        'notes ـ عربي.db': crypto.randomBytes(1000),
        'vide.txt': Buffer.alloc(0)
    };
    for (const [name, bytes] of Object.entries(files)) fs.writeFileSync(path.join(src, name), bytes);

    const zipPath = path.join(dir, 'b.zip');
    const entries = [{ name: 'info.json', text: '{"a":"é"}' }, ...listFiles(src, 'files'), { name: 'files/missing.pdf', file: path.join(src, 'nope.pdf') }];
    const zipped = await createEncryptedZip(entries, zipPath, 'Mot-de-passe-1');
    assert.strictEqual(zipped.files, 4);
    assert.strictEqual(zipped.skipped.length, 1, 'an unreadable file is skipped, not fatal');

    const parts = await splitFile(zipPath, 100000);
    assert.ok(parts.length >= 3, `expected several parts, got ${parts.length}`);
    assert.ok(parts.every((p) => fs.statSync(p).size <= 100000));
    assert.ok(parts[0].endsWith('.zip.001'));
    assert.ok(!fs.existsSync(zipPath), 'the unsplit zip is removed');

    const joined = joinParts(parts, path.join(dir, 'joined.zip'));
    const out = path.join(dir, 'out');
    await extractEncryptedZip(joined, 'Mot-de-passe-1', out);
    for (const [name, bytes] of Object.entries(files)) {
        assert.ok(fs.readFileSync(path.join(out, 'files', name)).equals(bytes), name);
    }
    assert.strictEqual(fs.readFileSync(path.join(out, 'info.json'), 'utf8'), '{"a":"é"}');

    await assert.rejects(extractEncryptedZip(joined, 'mauvais-mdp', path.join(dir, 'bad')), /password/i);
    await assert.rejects(createEncryptedZip([], path.join(dir, 'x.zip'), 'court'), /8 characters/);
    fs.rmSync(dir, { recursive: true, force: true });
});

test('archive: a small file stays in one part', async () => {
    const dir = tmpDir('one');
    const zipPath = path.join(dir, 'a.zip');
    await createEncryptedZip([{ name: 'a.txt', text: 'x' }], zipPath, '12345678');
    assert.deepStrictEqual(await splitFile(zipPath, 45000000), [zipPath]);
    fs.rmSync(dir, { recursive: true, force: true });
});

function fakeFetch(responses, calls) {
    return async (url, init) => {
        calls.push({ url, body: init.body });
        const next = responses.shift();
        if (next instanceof Error) throw next;
        return { status: next.status, json: async () => next.body };
    };
}

test('telegram: sends the document, retries on 429, never puts the token in errors', async () => {
    const token = '123456:SECRET-TOKEN-VALUE';
    const calls = [];
    const fetchImpl = fakeFetch([
        { status: 429, body: { ok: false, description: 'Too Many Requests', parameters: { retry_after: 0 } } },
        { status: 200, body: { ok: true, result: { message_id: 7 } } }
    ], calls);
    const dir = tmpDir('tg');
    const file = path.join(dir, 'part.zip.001');
    fs.writeFileSync(file, 'abc');
    const tg = createTelegramClient({ token, chatId: '-100123', fetchImpl });
    const res = await tg.sendDocument(file, 'légende');
    assert.strictEqual(res.message_id, 7);
    assert.strictEqual(calls.length, 2);
    const form = calls[1].body;
    assert.strictEqual(form.get('chat_id'), '-100123');
    assert.strictEqual(form.get('caption'), 'légende');
    assert.strictEqual(form.get('document').name, 'part.zip.001');

    const fail = createTelegramClient({ token, chatId: '1', fetchImpl: fakeFetch([{ status: 401, body: { ok: false, description: 'Unauthorized' } }], []) });
    await assert.rejects(fail.sendMessage('x'), (err) => {
        assert.match(err.message, /Unauthorized/);
        assert.ok(!err.message.includes('SECRET'), 'token leaked in error');
        return true;
    });

    const net = new TypeError(`fetch failed https://api.telegram.org/bot${token}/sendMessage`);
    const down = createTelegramClient({ token, chatId: '1', fetchImpl: fakeFetch([net, net, net, net], []) });
    const realSetTimeout = global.setTimeout;
    global.setTimeout = (fn) => realSetTimeout(fn, 0);
    try {
        await assert.rejects(down.sendMessage('x'), (err) => !err.message.includes('SECRET') && /network error/.test(err.message));
    } finally {
        global.setTimeout = realSetTimeout;
    }
    fs.rmSync(dir, { recursive: true, force: true });
});

test('PC data: only .db files are kept, names cleaned, no path escape', () => {
    const root = tmpDir('pc');
    const service = createBackupService({ pool: null, rootDir: root, env: {}, log: () => {} });
    const res = service.savePcData('PC/../BUREAU 1', [
        { originalname: 'multi.db', buffer: Buffer.from('m'), size: 1 },
        { originalname: '../../evil.db', buffer: Buffer.from('e'), size: 1 },
        { originalname: 'virus.exe', buffer: Buffer.from('v'), size: 1 }
    ]);
    assert.deepStrictEqual(res, { saved: 1, pc: 'PC_.._BUREAU_1' });
    const pcDir = path.join(root, 'backups', 'pc-data', 'PC_.._BUREAU_1');
    assert.deepStrictEqual(fs.readdirSync(pcDir).sort(), ['multi.db', 'received.json']);
    assert.throws(() => service.savePcData('..', [{ originalname: 'a.db', buffer: Buffer.from('a') }]), /invalide/);
    assert.throws(() => service.savePcData('PC2', [{ originalname: 'a.txt', buffer: Buffer.from('a') }]), /aucun/);
    fs.rmSync(root, { recursive: true, force: true });
});

test('manual start: refused when not configured, then rate limited', () => {
    const root = tmpDir('manual');
    const noPw = createBackupService({ pool: null, rootDir: root, env: {}, log: () => {} });
    assert.strictEqual(noPw.startManualBackup().status, 503);
    assert.strictEqual(noPw.getStatus().configured, false);

    // A pool that fails immediately: the background run ends with an error, the rate limit still applies
    const failingPool = { connect: async () => { throw new Error('db down'); } };
    const service = createBackupService({ pool: failingPool, rootDir: root, env: { BACKUP_PASSWORD: '12345678', BACKUP_MANUAL_INTERVAL_MIN: '10' }, log: () => {} });
    assert.strictEqual(service.startManualBackup().status, 202);
    const second = service.startManualBackup();
    assert.ok([409, 429].includes(second.status), `got ${second.status}`);
    fs.rmSync(root, { recursive: true, force: true });
});

test('failed backup is recorded and reported to Telegram without the token', async () => {
    const root = tmpDir('fail');
    const messages = [];
    const service = createBackupService({
        pool: { connect: async () => { throw new Error('connection refused'); } },
        rootDir: root,
        env: { BACKUP_PASSWORD: '12345678', TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: 'c' },
        telegramFactory: () => ({ sendMessage: async (text) => messages.push(text) }),
        log: () => {}
    });
    await assert.rejects(service.runBackup('auto'), /connection refused/);
    const status = service.getStatus();
    assert.strictEqual(status.lastRun.ok, false);
    assert.match(status.lastRun.error, /connection refused/);
    assert.strictEqual(status.lastSuccessAt, null);
    assert.strictEqual(status.running, null);
    assert.strictEqual(messages.length, 1);
    assert.match(messages[0], /Sauvegarde échouée/);
    fs.rmSync(root, { recursive: true, force: true });
});

test('telegram: downloads a file by id (getFile then the file URL), token never in errors', async () => {
    const token = '123456:SECRET-TOKEN-VALUE';
    const calls = [];
    const fetchImpl = async (url, init) => {
        calls.push({ url, method: init.method });
        if (url.endsWith('/getFile')) return { status: 200, json: async () => ({ ok: true, result: { file_id: 'F', file_path: 'documents/file_1.001' } }) };
        if (url.includes('/file/bot')) {
            if (url.endsWith('missing')) return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
            return { ok: true, status: 200, arrayBuffer: async () => Uint8Array.from([1, 2, 3]).buffer };
        }
        throw new Error('unexpected ' + url);
    };
    const tg = createTelegramClient({ token, chatId: '1', fetchImpl });
    const bytes = await tg.downloadById('F');
    assert.deepStrictEqual([...bytes], [1, 2, 3]);
    assert.strictEqual(calls[1].method, 'GET');
    assert.ok(calls[1].url.endsWith('/documents/file_1.001'));

    const missing = createTelegramClient({
        token,
        chatId: '1',
        fetchImpl: async (url) => (url.endsWith('/getFile')
            ? { status: 200, json: async () => ({ ok: true, result: { file_path: 'missing' } }) }
            : { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) })
    });
    await assert.rejects(missing.downloadById('X'), (err) => /HTTP 404/.test(err.message) && !err.message.includes('SECRET'));
});

test('import from Telegram: list from the pinned message, checks before anything starts', async () => {
    const root = tmpDir('tglist');
    const { chat, client, factory } = createFakeTelegramChat();
    const env = { BACKUP_PASSWORD: 'Bon-Mot-De-Passe', TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: 'c' };

    const noTelegram = createBackupService({ pool: null, rootDir: root, env: { BACKUP_PASSWORD: 'Bon-Mot-De-Passe' }, log: () => {} });
    await assert.rejects(noTelegram.listTelegramBackups(), (e) => e.status === 503 && /\n/.test(e.message), 'French + Arabic message');

    const service = createBackupService({ pool: null, rootDir: root, env, telegramFactory: factory, log: () => {} });
    assert.deepStrictEqual(await service.listTelegramBackups(), { source: 'telegram', backups: [] }, 'nothing pinned yet');

    // A list pinned in the chat (as a previous server left it): one normal backup, one with a 25 MB part
    const index = {
        app: 'gestion-factures',
        version: 1,
        backups: [
            { id: 'B2', createdAt: '2026-12-08T02:00:00.000Z', trigger: 'auto', rows: 9, invoices: 3, files: 2, pdf: 1, size: 100, parts: [{ name: 'b2.zip', size: 100, fileId: 'x' }] },
            { id: 'B1', createdAt: '2026-12-07T02:00:00.000Z', trigger: 'manual', rows: 9, invoices: 3, files: 2, pdf: 1, size: 25e6, parts: [{ name: 'b1.zip.001', size: 25e6, fileId: 'y' }] }
        ]
    };
    const msg = await client.sendBuffer(Buffer.from(JSON.stringify(index)), 'gestion-factures-index.json', 'liste');
    await client.pinChatMessage(msg.message_id);
    const fresh = createBackupService({ pool: null, rootDir: root, env, telegramFactory: factory, log: () => {} });
    const list = await fresh.listTelegramBackups();
    assert.strictEqual(list.source, 'telegram');
    assert.deepStrictEqual(list.backups.map((b) => [b.id, b.downloadable, b.parts]), [['B2', true, 1], ['B1', false, 1]]);
    assert.ok(!JSON.stringify(list).includes('fileId'), 'file ids never leave the server');

    await assert.rejects(fresh.startTelegramImport('faux', 'B2'), (e) => e.status === 403);
    await assert.rejects(fresh.startTelegramImport('Bon-Mot-De-Passe', 'B1'), (e) => e.status === 400 && /20 Mo/.test(e.message) && /20 ميغا/.test(e.message));
    await assert.rejects(fresh.startTelegramImport('Bon-Mot-De-Passe', 'NOPE'), (e) => e.status === 404);
    assert.strictEqual(fresh.getStatus().running, null, 'a refused import leaves nothing running');
    assert.ok(chat.downloaded.every((id) => id === msg.document.file_id), 'only the small list was downloaded, never a backup part');

    // Telegram unreachable: the copy kept on the server is used
    fs.mkdirSync(path.join(root, 'backups'), { recursive: true });
    fs.writeFileSync(path.join(root, 'backups', 'telegram-index.json'), JSON.stringify({ ...index, chatId: 'old-chat' }));
    chat.failGetChat = true;
    const otherChat = createBackupService({ pool: null, rootDir: root, env, telegramFactory: factory, log: () => {} });
    await assert.rejects(otherChat.listTelegramBackups(), (e) => e.status === 502, 'the copy of another chat (old TELEGRAM_CHAT_ID) is not used');
    fs.writeFileSync(path.join(root, 'backups', 'telegram-index.json'), JSON.stringify({ ...index, chatId: 'c' }));
    const offline = createBackupService({ pool: null, rootDir: root, env, telegramFactory: factory, log: () => {} });
    assert.strictEqual((await offline.listTelegramBackups()).source, 'server');
    fs.rmSync(root, { recursive: true, force: true });
});

test('new TELEGRAM_CHAT_ID: the old list is left alone, nothing is unpinned or deleted in the new chat', async () => {
    const root = tmpDir('tgswitch');
    const entry = (id) => ({ id, createdAt: new Date().toISOString(), trigger: 'auto', rows: 1, invoices: 1, files: 0, pdf: 0, size: 10, parts: [{ name: id + '.zip', size: 10, fileId: 'f' + id }] });
    const oldChat = createFakeTelegramChat();
    const before = createBackupService({ pool: null, rootDir: root, env: { BACKUP_PASSWORD: '12345678', TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '111' }, telegramFactory: oldChat.factory, log: () => {} });
    await before.publishIndex(oldChat.client, entry('A1'));
    await before.publishIndex(oldChat.client, entry('A2'));
    assert.strictEqual(oldChat.chat.documents(/index/).length, 1, 'one list in the old chat');

    // the new group already has messages of its own (message 1, 2, ...)
    const newChat = createFakeTelegramChat();
    for (let i = 0; i < 5; i++) await newChat.client.sendMessage('message of the group ' + i);
    for (let i = 1; i <= 5; i++) newChat.chat.messages.set(i, { message_id: i, text: 'group message ' + i });
    newChat.chat.pinned = 3;
    const after = createBackupService({ pool: null, rootDir: root, env: { BACKUP_PASSWORD: '12345678', TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '-1004481173739' }, telegramFactory: newChat.factory, log: () => {} });
    await after.publishIndex(newChat.client, entry('B1'));
    for (let i = 1; i <= 5; i++) assert.ok(newChat.chat.messages.has(i), 'group message ' + i + ' not deleted');
    const list = await after.listTelegramBackups();
    assert.deepStrictEqual(list.backups.map((b) => b.id), ['B1'], 'the new chat starts its own list');
    fs.rmSync(root, { recursive: true, force: true });
});

test('import: password checked, brute force limited, chunks validated', () => {
    const root = tmpDir('imp');
    const service = createBackupService({ pool: null, rootDir: root, env: { BACKUP_PASSWORD: 'Bon-Mot-De-Passe' }, log: () => {} });
    for (let i = 0; i < 5; i++) assert.throws(() => service.startImport('faux'), (e) => e.status === 403);
    assert.throws(() => service.startImport('Bon-Mot-De-Passe'), (e) => e.status === 429, 'locked after 5 wrong passwords');

    const other = createBackupService({ pool: null, rootDir: root, env: { BACKUP_PASSWORD: 'Bon-Mot-De-Passe' }, log: () => {} });
    const { importId } = other.startImport('Bon-Mot-De-Passe');
    assert.match(importId, /^[0-9a-f]{32}$/);
    assert.throws(() => other.addImportChunk('inconnu', 0, Buffer.from('x')), (e) => e.status === 404);
    assert.throws(() => other.addImportChunk(importId, -1, Buffer.from('x')), (e) => e.status === 400);
    assert.throws(() => other.addImportChunk(importId, 0, Buffer.alloc(0)), (e) => e.status === 400);
    assert.deepStrictEqual(other.addImportChunk(importId, 0, Buffer.from('abc')), { received: 1, bytes: 3 });

    const notConfigured = createBackupService({ pool: null, rootDir: root, env: {}, log: () => {} });
    assert.throws(() => notConfigured.startImport(''), (e) => e.status === 503);
    fs.rmSync(root, { recursive: true, force: true });
});
