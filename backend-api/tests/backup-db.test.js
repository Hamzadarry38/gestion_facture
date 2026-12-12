// Backup <-> restore on a real PostgreSQL with every difficult case (types, identity, generated columns,
// functions, triggers, views, foreign keys, 25 000 rows), then a full backup run with Telegram mocked.
// Needs a PostgreSQL TEST server (never the real one), e.g.:
//   BACKUP_TEST_PG=postgres://postgres:testpw@localhost:54329/postgres npm test
// Without BACKUP_TEST_PG these tests are skipped.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { Pool } = require('pg');
const { dumpDatabase, restoreDatabase } = require('../backup/db-dump');
const { createBackupService } = require('../backup/backup-service');
const { joinParts, extractEncryptedZip } = require('../backup/archive');

const ADMIN_URL = process.env.BACKUP_TEST_PG;
const skip = ADMIN_URL ? false : 'BACKUP_TEST_PG not set (needs a test PostgreSQL)';
const RAW = { getTypeParser: () => (v) => v };
const suffix = `${process.pid}_${Date.now()}`;
const SOURCE = `bk_src_${suffix}`;
const TARGET = `bk_dst_${suffix}`;
const TARGET2 = `bk_dst2_${suffix}`;

function dbUrl(name) {
    const u = new URL(ADMIN_URL);
    u.pathname = '/' + name;
    return u.toString();
}

const EDGE_SCHEMA = `
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TYPE statut AS ENUM ('brouillon', 'validée', 'l''autre');
CREATE TABLE clients (
    id SERIAL PRIMARY KEY,
    nom VARCHAR(255) NOT NULL,
    ice TEXT UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE factures (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    numero TEXT NOT NULL,
    etat statut DEFAULT 'brouillon',
    montant NUMERIC(14,2) CHECK (montant >= 0),
    tva NUMERIC(5,2) DEFAULT 20,
    ttc NUMERIC(16,4) GENERATED ALWAYS AS (montant * (1 + tva / 100)) STORED,
    taux DOUBLE PRECISION,
    date_doc DATE,
    heure TIME,
    cree TIMESTAMP DEFAULT now(),
    modifie TIMESTAMPTZ,
    duree INTERVAL,
    pdf BYTEA,
    meta JSONB,
    brut JSON,
    tags TEXT[],
    notes TEXT,
    actif BOOLEAN DEFAULT true,
    jeton UUID DEFAULT gen_random_uuid(),
    UNIQUE (client_id, numero)
);
CREATE INDEX factures_date_idx ON factures (date_doc DESC) WHERE actif;
CREATE INDEX factures_lower_numero ON factures (lower(numero));
CREATE TABLE lignes (
    id SERIAL PRIMARY KEY,
    facture_id BIGINT NOT NULL REFERENCES factures(id),
    designation TEXT,
    position INT
);
CREATE TABLE "Table Mixte" ("Colonne ""bizarre""" TEXT, valeur INT);
CREATE TABLE gros (id SERIAL PRIMARY KEY, texte TEXT);
CREATE SEQUENCE compteur_global START 1000 INCREMENT 5;
CREATE FUNCTION maj_modifie() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.modifie := now(); RETURN NEW; END $$;
CREATE TRIGGER factures_maj BEFORE UPDATE ON factures FOR EACH ROW EXECUTE FUNCTION maj_modifie();
CREATE FUNCTION total_client(cid INT) RETURNS NUMERIC LANGUAGE sql AS $$ SELECT coalesce(sum(montant), 0) FROM factures WHERE client_id = cid $$;
CREATE VIEW vue_totaux AS SELECT c.nom, total_client(c.id) AS total FROM clients c;
CREATE VIEW vue_sur_vue AS SELECT nom FROM vue_totaux WHERE total > 0;
`;

async function fillEdgeData(pool) {
    await pool.query(EDGE_SCHEMA);
    await pool.query(`INSERT INTO clients (nom, ice) VALUES ('Société L''Étoile', '001'), ('شركة الأمل', '002'), ('Café 😀 "Rabat"', NULL)`);
    const bin = Buffer.concat([Buffer.from([0, 1, 2, 0x27, 0x5c, 255]), crypto.randomBytes(3000)]);
    for (let i = 1; i <= 40; i++) {
        await pool.query(
            `INSERT INTO factures (client_id, numero, etat, montant, taux, date_doc, heure, modifie, duree, pdf, meta, brut, tags, notes, actif)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
            [(i % 3) + 1, `F${String(i).padStart(3, '0')}2026`, ['brouillon', 'validée', "l'autre"][i % 3],
             (i * 1234.567).toFixed(2), i / 3, `2026-0${(i % 9) + 1}-1${i % 9}`, '23:59:59.999',
             i % 2 ? '2026-03-29T01:30:00.123456+01:00' : null, `${i} days 03:04:05`,
             i % 4 ? bin : null, { a: i, nested: { 'clé': 'valeur é' }, arr: [1, 'deux', null] }, '{"ordre": 2, "garde": "les espaces"}',
             i % 5 ? ['urgent', 'a,b', '"cité"', null] : null, i % 7 ? `note\nmulti-ligne\t${i} \\ fin` : null, i % 2 === 0]);
    }
    await pool.query(`UPDATE factures SET notes = notes WHERE id < 5`); // fires the trigger
    await pool.query(`INSERT INTO lignes (facture_id, designation, position) SELECT id, 'Ligne ' || id, 1 FROM factures`);
    await pool.query(`INSERT INTO "Table Mixte" VALUES ('ok', 1), (NULL, NULL)`);
    await pool.query(`INSERT INTO gros (texte) SELECT repeat('x', (g % 50)) || g FROM generate_series(1, 25000) g`);
    await pool.query(`SELECT nextval('compteur_global'), nextval('compteur_global')`);
    await pool.query(`DELETE FROM gros WHERE id % 1000 = 0`); // holes in the ids
}

async function snapshot(pool) {
    const c = await pool.connect();
    try {
        await c.query("SET TIME ZONE 'UTC'");
        const q = async (sql) => (await c.query({ text: sql, types: RAW })).rows;
        const snap = {
            columns: await q(`SELECT table_name, column_name, data_type, udt_name, character_maximum_length, numeric_precision, numeric_scale, is_nullable, column_default, is_identity, identity_generation, is_generated, generation_expression FROM information_schema.columns WHERE table_schema='public' ORDER BY 1,2`),
            constraints: await q(`SELECT conrelid::regclass::text, conname, contype, pg_get_constraintdef(oid) FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY 1,2`),
            indexes: await q(`SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname='public' ORDER BY 1,2`),
            triggers: await q(`SELECT tgrelid::regclass::text, tgname, pg_get_triggerdef(oid) FROM pg_trigger WHERE NOT tgisinternal ORDER BY 1,2`),
            views: await q(`SELECT viewname, definition FROM pg_views WHERE schemaname='public' ORDER BY 1`),
            functions: await q(`SELECT proname, pg_get_functiondef(p.oid) FROM pg_proc p WHERE pronamespace='public'::regnamespace AND prokind='f' AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid=p.oid AND d.deptype='e') ORDER BY 1`),
            enums: await q(`SELECT t.typname, e.enumlabel, e.enumsortorder FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid ORDER BY 1,3`),
            sequences: [],
            data: {}
        };
        for (const s of await q(`SELECT relname FROM pg_class WHERE relkind='S' AND relnamespace='public'::regnamespace ORDER BY 1`)) {
            snap.sequences.push({ name: s.relname, ...(await q(`SELECT last_value, is_called FROM "${s.relname}"`))[0] });
        }
        for (const t of await q(`SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY 1`)) {
            const name = t.tablename.replace(/"/g, '""');
            snap.data[t.tablename] = (await c.query({ text: `SELECT * FROM "${name}"`, rowMode: 'array', types: RAW })).rows.map((r) => JSON.stringify(r)).sort();
        }
        return snap;
    } finally {
        c.release();
    }
}

test('backup/restore on PostgreSQL', { skip }, async (t) => {
    const admin = new Pool({ connectionString: ADMIN_URL });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gf-backup-db-'));
    const pools = [];
    const open = (name) => { const p = new Pool({ connectionString: dbUrl(name) }); pools.push(p); return p; };
    try {
        for (const db of [SOURCE, TARGET, TARGET2]) await admin.query(`CREATE DATABASE "${db}" ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C'`);
        const source = open(SOURCE);
        await fillEdgeData(source);

        await t.test('dump then restore gives an identical database', async () => {
            const manifest = await dumpDatabase(source, path.join(tmp, 'dump'));
            assert.strictEqual(manifest.tables.find((x) => x.name === 'gros').rows, 24975);
            assert.ok(!manifest.tables.find((x) => x.name === 'factures').columns.some((c) => c.name === 'ttc'), 'generated column not dumped');
            const target = open(TARGET);
            const res = await restoreDatabase(target, path.join(tmp, 'dump'));
            assert.strictEqual(res.rows, manifest.totalRows);
            const [a, b] = [await snapshot(source), await snapshot(target)];
            for (const key of Object.keys(a)) assert.deepStrictEqual(b[key], a[key], key);

            // The restored database keeps working: sequences continue, identity, trigger, defaults, foreign keys
            const ins = await target.query(`INSERT INTO factures (client_id, numero, montant) VALUES (1, 'NEW', 10) RETURNING id, ttc, jeton`);
            assert.strictEqual(ins.rows[0].id, '41');
            assert.strictEqual(ins.rows[0].ttc, '12.0000');
            assert.ok(ins.rows[0].jeton);
            assert.strictEqual((await target.query(`SELECT nextval('compteur_global') AS v`)).rows[0].v, '1010');
            assert.strictEqual((await target.query(`INSERT INTO gros (texte) VALUES ('n') RETURNING id`)).rows[0].id, 25001);
            await assert.rejects(target.query(`INSERT INTO lignes (facture_id) VALUES (999999)`), /foreign key/);
            await assert.rejects(target.query(`INSERT INTO factures (client_id, numero, montant) VALUES (1, 'NEG', -1)`), /check constraint/);
            const upd = await target.query(`UPDATE factures SET notes = 'x' WHERE numero = 'NEW' RETURNING modifie`);
            assert.ok(upd.rows[0].modifie, 'trigger works');
        });

        await t.test('restore refuses a database that already has tables', async () => {
            await assert.rejects(restoreDatabase(source, path.join(tmp, 'dump')), /already has tables/);
        });

        await t.test('full backup run: encrypted parts sent to Telegram (mocked), restorable from the parts', async () => {
            const root = path.join(tmp, 'server');
            fs.mkdirSync(path.join(root, 'uploads', 'skm', '2026'), { recursive: true });
            fs.mkdirSync(path.join(root, 'attachments', 'MULTI'), { recursive: true });
            const pdf = crypto.randomBytes(1500000);
            fs.writeFileSync(path.join(root, 'uploads', 'skm', '2026', 'Facture_SKM_1.pdf'), pdf);
            fs.writeFileSync(path.join(root, 'attachments', 'MULTI', 'photo.jpg'), crypto.randomBytes(5000));
            const sent = [];
            const service = createBackupService({
                pool: source,
                rootDir: root,
                env: { BACKUP_PASSWORD: 'Test-Pass-123', TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: 'c', BACKUP_PART_MB: '1', BACKUP_KEEP_LOCAL: '1' },
                telegramFactory: () => ({ sendDocument: async (file, caption) => sent.push({ file, caption, size: fs.statSync(file).size }) }),
                log: () => {}
            });
            const result = await service.runBackup('manual');
            assert.strictEqual(result.ok, true);
            assert.strictEqual(result.sentToTelegram, true);
            assert.strictEqual(result.files, 2);
            assert.strictEqual(result.pdf, 1);
            assert.ok(result.parts >= 2, `parts: ${result.parts}`);
            assert.strictEqual(sent.length, result.parts);
            assert.ok(sent.every((s) => s.size <= 1000000), 'every part under the limit');
            assert.match(sent[0].caption, /Sauvegarde Gestion Factures \(manuelle\)/);
            assert.match(sent[0].caption, /2 fichiers au total \(dont 1 PDF\)/);
            assert.match(sent[1].caption, /Partie 2\//);
            assert.ok(!fs.existsSync(path.join(root, 'backups', 'work')) || fs.readdirSync(path.join(root, 'backups', 'work')).length === 0, 'work folder cleaned');

            const joined = joinParts(sent.map((s) => s.file), path.join(tmp, 'joined.zip'));
            const out = path.join(tmp, 'extracted');
            await extractEncryptedZip(joined, 'Test-Pass-123', out);
            assert.ok(fs.readFileSync(path.join(out, 'files', 'uploads', 'skm', '2026', 'Facture_SKM_1.pdf')).equals(pdf));
            const info = JSON.parse(fs.readFileSync(path.join(out, 'backup-info.json'), 'utf8'));
            assert.strictEqual(info.tables.gros, 24975);
            const target2 = open(TARGET2);
            await restoreDatabase(target2, path.join(out, 'database'));
            const [a, b] = [await snapshot(source), await snapshot(target2)];
            assert.deepStrictEqual(b.data, a.data);

            // Only BACKUP_KEEP_LOCAL archives are kept on the server
            await new Promise((r) => setTimeout(r, 1100));
            await service.runBackup('auto');
            assert.strictEqual(fs.readdirSync(path.join(root, 'backups', 'archives')).length, 1);
        });
    } finally {
        for (const p of pools) await p.end().catch(() => {});
        for (const db of [SOURCE, TARGET, TARGET2]) await admin.query(`DROP DATABASE IF EXISTS "${db}"`).catch(() => {});
        await admin.end();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});

test('import from the app: safety backup, then the database and files are replaced by the backup', { skip }, async () => {
    const admin = new Pool({ connectionString: ADMIN_URL });
    const db = `bk_imp_${suffix}`;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gf-backup-imp-'));
    let pool;
    try {
        await admin.query(`CREATE DATABASE "${db}" ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C'`);
        pool = new Pool({ connectionString: dbUrl(db) });
        await fillEdgeData(pool);
        const root = path.join(tmp, 'server');
        fs.mkdirSync(path.join(root, 'uploads', 'skm', '2026'), { recursive: true });
        const pdf = crypto.randomBytes(400000);
        fs.writeFileSync(path.join(root, 'uploads', 'skm', '2026', 'F1.pdf'), pdf);
        const messages = [];
        const docs = [];
        const service = createBackupService({
            pool,
            rootDir: root,
            env: { BACKUP_PASSWORD: 'Import-Pass-1', TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: 'c', BACKUP_PART_MB: '1', BACKUP_KEEP_LOCAL: '5' },
            telegramFactory: () => ({ sendDocument: async (f) => docs.push(f), sendMessage: async (m) => messages.push(m) }),
            log: () => {}
        });
        await service.runBackup('manual');
        const original = await snapshot(pool);
        const archiveDir = path.join(root, 'backups', 'archives', fs.readdirSync(path.join(root, 'backups', 'archives'))[0]);
        const parts = fs.readdirSync(archiveDir).filter((f) => /\.zip(\.\d{3})?$/.test(f)).sort().map((f) => path.join(archiveDir, f));
        assert.ok(parts.length >= 1);

        // Later the data changes / gets lost
        await pool.query(`DELETE FROM lignes; DELETE FROM factures WHERE id > 10; UPDATE clients SET nom = 'ABIMÉ'; CREATE TABLE intrus (x int)`);
        fs.rmSync(path.join(root, 'uploads', 'skm', '2026', 'F1.pdf'));
        fs.writeFileSync(path.join(root, 'uploads', 'skm', '2026', 'nouveau.pdf'), 'n');

        // Wrong password: refused before anything is uploaded
        assert.throws(() => service.startImport('mauvais'), (e) => e.status === 403);

        // The app sends the parts in small chunks
        const { importId } = service.startImport('Import-Pass-1');
        let index = 0;
        for (const p of parts) {
            const bytes = fs.readFileSync(p);
            for (let off = 0; off < bytes.length; off += 300000) service.addImportChunk(importId, index++, bytes.subarray(off, off + 300000));
        }
        const result = await service.finishImport(importId);
        assert.strictEqual(result.ok, true);

        const restored = await snapshot(pool);
        for (const key of Object.keys(original)) assert.deepStrictEqual(restored[key], original[key], key);
        assert.ok(fs.readFileSync(path.join(root, 'uploads', 'skm', '2026', 'F1.pdf')).equals(pdf), 'PDF restored');
        assert.ok(fs.existsSync(path.join(root, 'uploads', 'skm', '2026', 'nouveau.pdf')), 'newer files are kept');
        const status = service.getStatus();
        assert.strictEqual(status.lastImport.ok, true);
        assert.strictEqual(status.running, null);
        assert.strictEqual(status.lastRun.trigger, 'before-import', 'safety backup made just before');
        assert.ok(messages.some((m) => /Import terminé/.test(m)));
        assert.ok(!fs.existsSync(path.join(root, 'backups', 'import', importId)), 'uploaded chunks cleaned');

        // The safety backup really holds the data from before the import (with the "intrus" table)
        const safetyDir = path.join(root, 'backups', 'archives', fs.readdirSync(path.join(root, 'backups', 'archives')).sort().pop());
        const safetyParts = fs.readdirSync(safetyDir).filter((f) => /\.zip(\.\d{3})?$/.test(f)).sort().map((f) => path.join(safetyDir, f));
        const out = path.join(tmp, 'safety');
        await extractEncryptedZip(joinParts(safetyParts, path.join(tmp, 's.zip')), 'Import-Pass-1', out);
        assert.ok(JSON.parse(fs.readFileSync(path.join(out, 'database', 'manifest.json'), 'utf8')).tables.some((t) => t.name === 'intrus'));

        // A damaged / incomplete archive: the import fails and the database is NOT touched
        const before = await snapshot(pool);
        const bad = service.startImport('Import-Pass-1');
        service.addImportChunk(bad.importId, 0, fs.readFileSync(parts[0]).subarray(0, 50000));
        await assert.rejects(service.finishImport(bad.importId), /illisible|incompl/);
        assert.deepStrictEqual((await snapshot(pool)).data, before.data);
        assert.strictEqual(service.getStatus().lastImport.ok, false);
        assert.ok(messages.some((m) => /Import échoué/.test(m)));
    } finally {
        if (pool) await pool.end().catch(() => {});
        await admin.query(`DROP DATABASE IF EXISTS "${db}"`).catch(() => {});
        await admin.end();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});

test('import directly from Telegram: a brand-new server finds the latest backup through the pinned list', { skip }, async () => {
    const { createFakeTelegramChat } = require('./fake-telegram');
    const admin = new Pool({ connectionString: ADMIN_URL });
    const db = `bk_tg_${suffix}`;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gf-backup-tg-'));
    let pool;
    try {
        await admin.query(`CREATE DATABASE "${db}" ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C'`);
        pool = new Pool({ connectionString: dbUrl(db) });
        await fillEdgeData(pool);
        const oldServer = path.join(tmp, 'old-server');
        fs.mkdirSync(path.join(oldServer, 'uploads', 'saaiss', '2026'), { recursive: true });
        const pdf = crypto.randomBytes(700000);
        fs.writeFileSync(path.join(oldServer, 'uploads', 'saaiss', '2026', 'Devis_1.pdf'), pdf);
        const { chat, factory } = createFakeTelegramChat();
        const env = { BACKUP_PASSWORD: 'Telegram-Pass-1', TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: 'c', BACKUP_PART_MB: '1', BACKUP_KEEP_LOCAL: '5' };
        const make = (root) => createBackupService({ pool, rootDir: root, env, telegramFactory: factory, log: () => {} });

        // Two backups on the old server: the list is pinned in the chat, only the newest list message stays
        const old = make(oldServer);
        await old.runBackup('auto');
        await new Promise((r) => setTimeout(r, 1100));
        const second = await old.runBackup('manual');
        assert.ok(second.parts >= 1);
        assert.strictEqual(chat.documents(/^gestion-factures-index\.json$/).length, 1, 'old list message deleted');
        const original = await snapshot(pool);

        // Data lost, and the old server is gone: a NEW server folder with nothing in it
        await pool.query(`DELETE FROM lignes; UPDATE clients SET nom = 'ABIMÉ'`);
        const newServer = path.join(tmp, 'new-server');
        fs.mkdirSync(newServer);
        const fresh = make(newServer);
        const list = await fresh.listTelegramBackups();
        assert.strictEqual(list.source, 'telegram');
        assert.strictEqual(list.backups.length, 2);
        assert.strictEqual(list.backups[0].trigger, 'manual', 'newest first');
        assert.ok(list.backups.every((b) => b.downloadable));

        // A part deleted from Telegram: the import stops BEFORE anything is done (no safety backup, data untouched)
        const firstPartId = [...chat.messages.values()].find((m) => /\.zip/.test(m.document && m.document.file_name || '')).document.file_id;
        const saved = chat.files.get(firstPartId);
        chat.files.delete(firstPartId);
        const damaged = await snapshot(pool);
        const broken = await fresh.startTelegramImport('Telegram-Pass-1', list.backups[1].id);
        await assert.rejects(broken.done, /file_id/);
        assert.strictEqual(fresh.getStatus().lastRun, null, 'no safety backup when the download fails');
        assert.strictEqual(fresh.getStatus().lastImport.ok, false);
        assert.deepStrictEqual((await snapshot(pool)).data, damaged.data, 'database untouched');
        chat.files.set(firstPartId, saved);

        // Default = the newest backup
        const started = await fresh.startTelegramImport('Telegram-Pass-1');
        assert.strictEqual(started.backup.id, list.backups[0].id);
        assert.strictEqual(fresh.getStatus().running.trigger, 'import');
        await assert.rejects(fresh.startTelegramImport('Telegram-Pass-1'), (e) => e.status === 409, 'one import at a time');
        const result = await started.done;
        assert.strictEqual(result.ok, true);

        const restored = await snapshot(pool);
        for (const key of Object.keys(original)) assert.deepStrictEqual(restored[key], original[key], key);
        assert.ok(fs.readFileSync(path.join(newServer, 'uploads', 'saaiss', '2026', 'Devis_1.pdf')).equals(pdf), 'PDF downloaded back from Telegram');
        const status = fresh.getStatus();
        assert.strictEqual(status.lastImport.ok, true);
        assert.strictEqual(status.lastRun.trigger, 'before-import');
        assert.strictEqual(status.running, null);

        // The safety backup joined the list (newest first), still one list message in the chat
        const after = await make(path.join(tmp, 'third')).listTelegramBackups();
        assert.deepStrictEqual(after.backups.map((b) => b.trigger), ['before-import', 'manual', 'auto']);
        assert.strictEqual(chat.documents(/^gestion-factures-index\.json$/).length, 1);
        assert.ok(chat.texts.some((m) => /Import terminé/.test(m)));
    } finally {
        if (pool) await pool.end().catch(() => {});
        await admin.query(`DROP DATABASE IF EXISTS "${db}"`).catch(() => {});
        await admin.end();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});

test('incremental backups: only new / changed files are sent; an empty server is restored from Telegram alone', { skip }, async () => {
    const { createFakeTelegramChat } = require('./fake-telegram');
    const admin = new Pool({ connectionString: ADMIN_URL });
    const db = `bk_inc_${suffix}`;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gf-backup-inc-'));
    let pool;
    try {
        await admin.query(`CREATE DATABASE "${db}" ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C'`);
        pool = new Pool({ connectionString: dbUrl(db) });
        await pool.query(`CREATE TABLE invoices (id SERIAL PRIMARY KEY, numero TEXT, total NUMERIC(12,2)); INSERT INTO invoices (numero, total) VALUES ('F1', 100), ('F2', 250.5)`);
        const server = path.join(tmp, 'server');
        const up = (...p) => path.join(server, 'uploads', ...p);
        fs.mkdirSync(up('saaiss', '2026'), { recursive: true });
        fs.mkdirSync(path.join(server, 'attachments', 'MULTI'), { recursive: true });
        const big = crypto.randomBytes(1500000); // the first (complete) backup needs several parts
        fs.writeFileSync(up('saaiss', '2026', 'Big.pdf'), big);
        fs.writeFileSync(up('saaiss', '2026', 'Old.pdf'), 'old version');
        fs.writeFileSync(up('saaiss', '2026', 'Gone.pdf'), 'deleted later');
        fs.writeFileSync(path.join(server, 'attachments', 'MULTI', 'bon.jpg'), crypto.randomBytes(5000));
        const { chat, factory } = createFakeTelegramChat();
        const env = { BACKUP_PASSWORD: 'Incremental-1', TELEGRAM_BOT_TOKEN: '12345:abc', TELEGRAM_CHAT_ID: 'c', BACKUP_PART_MB: '1', BACKUP_KEEP_LOCAL: '3' };
        const make = (root, extra = {}) => createBackupService({ pool, rootDir: root, env: { ...env, ...extra }, telegramFactory: factory, log: () => {} });
        const zips = () => chat.documents(/\.zip/).length;
        const catalogOf = (root) => JSON.parse(fs.readFileSync(path.join(root, 'backups', 'catalog.json'), 'utf8'));

        // 1. First backup: complete, every file
        const a = make(server);
        const first = await a.runBackup('auto');
        assert.strictEqual(first.kind, 'full');
        assert.strictEqual(first.newFiles, 4);
        assert.ok(first.parts >= 2, 'several parts');
        assert.ok(first.check && first.check.missing === 0, 'first check: everything on Telegram');

        // 2. Nothing changed: incremental, the database only (one small part, no file)
        let before = zips();
        const second = await a.runBackup('auto');
        assert.strictEqual(second.kind, 'incremental');
        assert.strictEqual(second.newFiles, 0);
        assert.strictEqual(second.files, 4, 'the catalog still lists every file');
        assert.strictEqual(second.parts, 1);
        assert.strictEqual(zips() - before, 1);
        assert.ok(second.size < 200000, 'small');
        assert.ok(!second.check, 'no check again before 7 days');

        // 3. One new PDF, one changed, one deleted, the database changed
        fs.writeFileSync(up('saaiss', '2026', 'New.pdf'), 'brand new');
        fs.writeFileSync(up('saaiss', '2026', 'Old.pdf'), 'NEW version of the same file');
        fs.rmSync(up('saaiss', '2026', 'Gone.pdf'));
        await pool.query(`INSERT INTO invoices (numero, total) VALUES ('F3', 999.99)`);
        const third = await a.runBackup('manual');
        assert.strictEqual(third.kind, 'incremental');
        assert.strictEqual(third.newFiles, 2, 'only New.pdf and the changed Old.pdf');
        assert.strictEqual(third.files, 4);
        const cat = catalogOf(server);
        assert.strictEqual(cat.files['files/uploads/saaiss/2026/Big.pdf'].in, first.backupId, 'Big.pdf stays in the first backup');
        assert.strictEqual(cat.files['files/uploads/saaiss/2026/Old.pdf'].in, third.backupId);
        assert.ok(!cat.files['files/uploads/saaiss/2026/Gone.pdf']);
        const original = await snapshot(pool);

        // Telegram list: newest first, size = everything to download (this backup + the first one)
        const list = await a.listTelegramBackups();
        assert.deepStrictEqual(list.backups.map((b) => b.kind), ['incremental', 'incremental', 'full']);
        assert.strictEqual(list.backups[0].newFiles, 2);
        assert.strictEqual(list.backups[0].parts, first.parts + third.parts);
        assert.ok(list.backups.every((b) => b.downloadable));

        // 4. Server lost: an EMPTY server (same .env) restores everything from Telegram only
        await pool.query(`DELETE FROM invoices`);
        const fresh = path.join(tmp, 'fresh');
        fs.mkdirSync(fresh);
        const b = make(fresh);
        const started = await b.startTelegramImport('Incremental-1');
        assert.strictEqual(started.backup.id, third.backupId);
        const result = await started.done;
        assert.strictEqual(result.ok, true);
        assert.strictEqual(result.previousBackupsUsed, 1, 'the first backup gave the unchanged files');
        assert.deepStrictEqual((await snapshot(pool)).data, original.data, 'database = newest backup');
        const restored = (...p) => path.join(fresh, 'uploads', ...p);
        assert.ok(fs.readFileSync(restored('saaiss', '2026', 'Big.pdf')).equals(big));
        assert.strictEqual(fs.readFileSync(restored('saaiss', '2026', 'Old.pdf'), 'utf8'), 'NEW version of the same file', 'newest version');
        assert.strictEqual(fs.readFileSync(restored('saaiss', '2026', 'New.pdf'), 'utf8'), 'brand new');
        assert.ok(!fs.existsSync(restored('saaiss', '2026', 'Gone.pdf')), 'a deleted file does not come back');
        assert.ok(fs.existsSync(path.join(fresh, 'attachments', 'MULTI', 'bon.jpg')));
        assert.ok(chat.texts.some((m) => /Import terminé/.test(m) && /précédente/.test(m)));

        // The restored server goes on incrementally: nothing to send again
        const afterRestore = await b.runBackup('auto');
        assert.strictEqual(afterRestore.kind, 'incremental');
        assert.strictEqual(afterRestore.newFiles, 0);

        // 5. 12 more daily backups: the first (complete) one is no longer listed but stays in the list's archives
        for (let i = 0; i < 12; i++) await a.runBackup('auto');
        const index = JSON.parse(fs.readFileSync(path.join(server, 'backups', 'telegram-index.json'), 'utf8'));
        assert.strictEqual(index.backups.length, 10);
        assert.ok(!index.backups.some((x) => x.id === first.backupId));
        assert.ok(index.archives[first.backupId], 'still needed, still known');
        assert.ok((await make(path.join(tmp, 'x')).listTelegramBackups()).backups.every((x) => x.downloadable));

        // 6. A part of the first backup disappears from Telegram: an import stops before touching anything
        const lostId = index.archives[first.backupId].parts[0].fileId;
        const lostBytes = chat.files.get(lostId);
        chat.files.delete(lostId);
        const other = path.join(tmp, 'other');
        fs.mkdirSync(other);
        const c = make(other);
        const broken = await c.startTelegramImport('Incremental-1');
        await assert.rejects(broken.done, /file_id/);
        assert.strictEqual(c.getStatus().lastRun, null, 'no safety backup: nothing was changed');

        // 7. The weekly check finds it, warns in the chat, and the next backup is complete again
        const catalogPath = path.join(server, 'backups', 'catalog.json');
        fs.writeFileSync(catalogPath, JSON.stringify({ ...catalogOf(server), lastCheckAt: '2020-01-01T00:00:00.000Z' }));
        const checked = await a.runBackup('auto');
        assert.ok(checked.check.missing >= 1);
        assert.ok(chat.texts.some((m) => /Vérification des sauvegardes/.test(m)));
        const repaired = await a.runBackup('auto');
        assert.strictEqual(repaired.kind, 'full');
        assert.strictEqual(repaired.newFiles, 4);
        chat.files.set(lostId, lostBytes);

        // 8. Complete backup again after BACKUP_FULL_EVERY_DAYS, or when asked
        fs.writeFileSync(catalogPath, JSON.stringify({ ...catalogOf(server), lastFullAt: new Date(Date.now() - 91 * 86400000).toISOString() }));
        assert.strictEqual((await a.runBackup('auto')).kind, 'full');
        assert.strictEqual((await a.runBackup('auto')).kind, 'incremental');
        assert.strictEqual((await a.runBackup('manual', { full: true })).kind, 'full');

        // 9. Another bot or chat: the next backup is complete (its archives are not reachable from the new chat)
        const moved = make(server, { TELEGRAM_CHAT_ID: 'another-chat' });
        assert.strictEqual((await moved.runBackup('auto')).kind, 'full');
    } finally {
        if (pool) await pool.end().catch(() => {});
        await admin.query(`DROP DATABASE IF EXISTS "${db}"`).catch(() => {});
        await admin.end();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});
