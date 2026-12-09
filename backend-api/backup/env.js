// Minimal .env loader (no dependency): KEY=VALUE lines, # comments, optional quotes.
// Values already set in the real environment win over the file.
const fs = require('fs');

function parseEnv(text) {
    const out = {};
    for (const rawLine of String(text).split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq <= 0) continue;
        const key = line.slice(0, eq).trim();
        let value = line.slice(eq + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }
        if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) out[key] = value;
    }
    return out;
}

function loadEnvFile(filePath) {
    if (!fs.existsSync(filePath)) return {};
    const values = parseEnv(fs.readFileSync(filePath, 'utf8'));
    for (const [key, value] of Object.entries(values)) {
        if (process.env[key] === undefined) process.env[key] = value;
    }
    return values;
}

module.exports = { parseEnv, loadEnvFile };
