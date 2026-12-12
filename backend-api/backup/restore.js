#!/usr/bin/env node
// Restores a backup made by backup-service.js. Never overwrites anything:
//   - the database goes into a NEW database (default: facture_db_restore_<date>)
//   - the files are extracted into a NEW folder (default: ../restore_<date>/ next to backend-api)
//
// Usage (in the backend-api folder):
//   node backup/restore.js <facture_backup_....zip | facture_backup_....zip.001> [more archives...] [options]
// Incremental backups: give the last COMPLETE backup first, then every later one, the newest LAST
// (or simply use 'Importer depuis Telegram' in the app, which fetches everything itself).
// Options:
//   --database NAME   name of the new database to create
//   --out DIR         folder to extract the archive into
//   --password PW     archive password (default: BACKUP_PASSWORD from backend-api/.env)
//   --files-only      only extract the files, do not create the database
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const { loadEnvFile } = require('./env');
const { poolConfig } = require('./db-config');
const { joinParts, extractEncryptedZip, hashFile } = require('./archive');
const { restoreDatabase } = require('./db-dump');

function parseArgs(argv) {
    const args = { _: [] };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--files-only') args.filesOnly = true;
        else if (a.startsWith('--')) args[a.slice(2)] = argv[++i];
        else args._.push(a);
    }
    return args;
}

function findParts(archive) {
    const m = archive.match(/^(.*)\.(\d{3})$/);
    if (!m) return [archive];
    const parts = [];
    for (let i = 1; ; i++) {
        const p = `${m[1]}.${String(i).padStart(3, '0')}`;
        if (!fs.existsSync(p)) break;
        parts.push(p);
    }
    if (!parts.length) throw new Error(`no part found next to ${archive} (expected ${m[1]}.001)`);
    return parts;
}

async function main() {
    loadEnvFile(path.join(__dirname, '..', '.env'));
    const args = parseArgs(process.argv.slice(2));
    const archive = args._[args._.length - 1]; // the newest one
    if (!archive) {
        console.log('Usage: node backup/restore.js <oldest.zip(.001)> ... <newest.zip(.001)> [--database NAME] [--out DIR] [--password PW] [--files-only]');
        process.exit(1);
    }
    const password = args.password || process.env.BACKUP_PASSWORD;
    if (!password) throw new Error('archive password missing: --password or BACKUP_PASSWORD in backend-api/.env');

    const stamp = (path.basename(archive).match(/(\d{4}-\d{2}-\d{2}_\d{2}-\d{2}(-\d{2})?)/) || [null, new Date().toISOString().slice(0, 10)])[1];
    const outDir = path.resolve(args.out || path.join(__dirname, '..', '..', `restore_${stamp}`));
    if (fs.existsSync(outDir) && fs.readdirSync(outDir).length) throw new Error(`folder not empty: ${outDir}`);
    fs.mkdirSync(outDir, { recursive: true });

    // Oldest first: a newer archive replaces the files (and the database) of an older one
    for (const one of args._) {
        const parts = findParts(path.resolve(one));
        let zipPath = parts[0];
        if (parts.length > 1) {
            console.log(`🔗 ${path.basename(one)}: joining ${parts.length} parts...`);
            zipPath = joinParts(parts, path.join(outDir, '_archive.zip'));
        }
        console.log(`📦 ${path.basename(one)}: extracting (checking the password)...`);
        const count = await extractEncryptedZip(zipPath, password, outDir);
        if (zipPath !== parts[0]) fs.unlinkSync(zipPath);
        console.log(`✅ ${count} files extracted into ${outDir}`);
    }

    // catalog.json (newest archive) lists every file: are they all there, with the right content?
    const catalogPath = path.join(outDir, 'catalog.json');
    if (fs.existsSync(catalogPath)) {
        const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
        const missing = new Map();
        for (const [name, f] of Object.entries(catalog.files || {})) {
            const file = path.join(outDir, name);
            if (!fs.existsSync(file) || (await hashFile(file)) !== f.sha256) missing.set(f.in, (missing.get(f.in) || 0) + 1);
        }
        if (missing.size) {
            console.log('⚠️  Some files are missing or older: extract these backups too (oldest first, newest last):');
            for (const [id, n] of missing) console.log(`   - backup ${id}: ${n} file(s)`);
            if (!args.filesOnly) throw new Error('files missing: the database was NOT restored. Add the backups listed above.');
        } else {
            console.log(`✅ All ${Object.keys(catalog.files || {}).length} files checked (SHA-256)`);
        }
    }

    if (!args.filesOnly) {
        const dbName = args.database || `facture_db_restore_${stamp.slice(0, 10).replace(/-/g, '')}`;
        if (!/^[A-Za-z0-9_]{1,60}$/.test(dbName)) throw new Error('database name: letters, digits and _ only');
        const admin = new Pool(poolConfig(process.env, { database: 'postgres' }));
        try {
            const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
            if (exists.rows.length) throw new Error(`database "${dbName}" already exists: choose another name with --database`);
            await admin.query(`CREATE DATABASE "${dbName}"`);
        } finally {
            await admin.end();
        }
        console.log(`🗄  Restoring the database into "${dbName}"...`);
        const pool = new Pool(poolConfig(process.env, { database: dbName }));
        try {
            const result = await restoreDatabase(pool, path.join(outDir, 'database'), (line) => console.log(line));
            console.log(`✅ ${result.tables} tables, ${result.rows} rows restored into "${dbName}"`);
        } finally {
            await pool.end();
        }
    }

    console.log('\nNext steps (only once you have checked the restored data):');
    console.log(`  - PDFs:         ${path.join(outDir, 'files', 'uploads')}  ->  uploads/`);
    console.log(`  - Attachments:  ${path.join(outDir, 'files', 'attachments')}  ->  attachments/`);
    if (!args.filesOnly) console.log('  - Database:     point PGDATABASE in backend-api/.env to the restored database, or rename it');
}

main().catch((err) => {
    console.error(`❌ ${err.message}`);
    process.exit(1);
});
