// Encrypted ZIP (AES-256, opens with 7-Zip / WinRAR) + split into parts that fit Telegram's 50 MB limit.
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { Readable, Writable } = require('stream');
const zipjs = require('@zip.js/zip.js');

zipjs.configure({ useWebWorkers: false });

// Already-compressed formats: storing them is as small and much faster
const STORED_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.zip', '.rar', '.7z', '.gz', '.docx', '.xlsx', '.mp4']);

/** Lists every regular file under `dir` as { file, name } with `name` = prefix + relative path (forward slashes). */
function listFiles(dir, prefix) {
    const out = [];
    if (!fs.existsSync(dir)) return out;
    const walk = (current, rel) => {
        for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
            const full = path.join(current, entry.name);
            const relName = rel ? `${rel}/${entry.name}` : entry.name;
            if (entry.isDirectory()) walk(full, relName);
            else if (entry.isFile()) out.push({ file: full, name: `${prefix}/${relName}` });
        }
    };
    walk(dir, '');
    return out;
}

/**
 * Writes `entries` ({ name, file } or { name, text }) into an AES-256 encrypted zip at `zipPath`.
 * A file that cannot be read is skipped and reported in `skipped` (the backup goes on).
 */
async function createEncryptedZip(entries, zipPath, password) {
    if (!password || password.length < 8) throw new Error('archive password missing or shorter than 8 characters');
    const zipWriter = new zipjs.ZipWriter(Writable.toWeb(fs.createWriteStream(zipPath)), {
        password,
        encryptionStrength: 3,
        zip64: true,
        useWebWorkers: false
    });
    const skipped = [];
    let files = 0;
    let bytes = 0;
    for (const entry of entries) {
        if (entry.text !== undefined) {
            // text may be a function: it is called at this point with the files skipped so far
            const text = typeof entry.text === 'function' ? entry.text(skipped) : entry.text;
            await zipWriter.add(entry.name, new zipjs.TextReader(text), { level: 6 });
            continue;
        }
        let stat;
        try {
            stat = fs.statSync(entry.file);
            fs.accessSync(entry.file, fs.constants.R_OK);
        } catch (err) {
            skipped.push({ name: entry.name, error: err.code || err.message });
            continue;
        }
        const level = STORED_EXTENSIONS.has(path.extname(entry.file).toLowerCase()) ? 0 : 6;
        await zipWriter.add(entry.name, Readable.toWeb(fs.createReadStream(entry.file)), {
            level,
            lastModDate: stat.mtime
        });
        files += 1;
        bytes += stat.size;
    }
    await zipWriter.close();
    return { files, bytes, skipped, size: fs.statSync(zipPath).size };
}

/**
 * Splits `filePath` into `<file>.001`, `.002`, ... of at most `partSize` bytes (7-Zip opens the .001 directly).
 * Returns [filePath] unchanged when it already fits.
 */
async function splitFile(filePath, partSize) {
    const size = fs.statSync(filePath).size;
    if (size <= partSize) return [filePath];
    const parts = [];
    const fd = fs.openSync(filePath, 'r');
    try {
        const buffer = Buffer.alloc(Math.min(partSize, 8 * 1024 * 1024));
        let offset = 0;
        let index = 1;
        while (offset < size) {
            const partPath = `${filePath}.${String(index).padStart(3, '0')}`;
            const out = fs.openSync(partPath, 'w');
            try {
                let written = 0;
                while (written < partSize && offset < size) {
                    const toRead = Math.min(buffer.length, partSize - written, size - offset);
                    const read = fs.readSync(fd, buffer, 0, toRead, offset);
                    fs.writeSync(out, buffer, 0, read);
                    written += read;
                    offset += read;
                }
            } finally {
                fs.closeSync(out);
            }
            parts.push(partPath);
            index += 1;
        }
    } finally {
        fs.closeSync(fd);
    }
    fs.unlinkSync(filePath);
    return parts;
}

/** Joins split parts (in the given order) back into one file. */
function joinParts(parts, outPath) {
    const out = fs.openSync(outPath, 'w');
    try {
        for (const part of parts) fs.writeSync(out, fs.readFileSync(part));
    } finally {
        fs.closeSync(out);
    }
    return outPath;
}

/** SHA-256 (hex) of a file, read as a stream (works for big files). */
function hashFile(file) {
    return new Promise((resolve, reject) => {
        const hash = crypto.createHash('sha256');
        fs.createReadStream(file)
            .on('error', reject)
            .on('data', (chunk) => hash.update(chunk))
            .on('end', () => resolve(hash.digest('hex')));
    });
}

/**
 * Extracts an encrypted zip into `outDir`. Throws on a wrong password or a damaged archive.
 * `filter(name)` (optional): only the entries for which it returns true are extracted.
 */
async function extractEncryptedZip(zipPath, password, outDir, { filter = null } = {}) {
    const blob = fs.openAsBlob ? await fs.openAsBlob(zipPath) : new Blob([fs.readFileSync(zipPath)]);
    const reader = new zipjs.ZipReader(new zipjs.BlobReader(blob), { password, useWebWorkers: false });
    const root = path.resolve(outDir);
    let count = 0;
    try {
        for (const entry of await reader.getEntries()) {
            const target = path.resolve(root, entry.filename);
            if (target !== root && !target.startsWith(root + path.sep)) {
                throw new Error(`unsafe path in archive: ${entry.filename}`);
            }
            if (entry.directory) {
                if (!filter) fs.mkdirSync(target, { recursive: true });
                continue;
            }
            if (filter && !filter(entry.filename)) continue;
            fs.mkdirSync(path.dirname(target), { recursive: true });
            await entry.getData(Writable.toWeb(fs.createWriteStream(target)));
            if (entry.lastModDate) fs.utimesSync(target, entry.lastModDate, entry.lastModDate);
            count += 1;
        }
    } finally {
        await reader.close();
    }
    return count;
}

module.exports = { listFiles, createEncryptedZip, splitFile, joinParts, extractEncryptedZip, hashFile };
