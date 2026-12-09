// The installer must never contain secrets or server data: .env files (GitHub token, Telegram bot token,
// backup password), the server code folder, backups, uploads or attachments.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const pkg = require(path.join(__dirname, '..', '..', 'package.json'));

test('build excludes every .env file, the server folder and server data', () => {
    const files = pkg.build.files;
    for (const pattern of ['!.env', '!.env.*', '!**/.env', '!**/.env.*', '!backend-api', '!backups', '!uploads', '!attachments', '!tests']) {
        assert.ok(files.includes(pattern), `build.files must contain "${pattern}"`);
    }
});

test('the app reads the test server URL only from the GESTION_API_URL environment variable', () => {
    const src = require('fs').readFileSync(path.join(__dirname, '..', '..', 'database', 'api-client.js'), 'utf8');
    assert.match(src, /process\.env\.GESTION_API_URL/);
    assert.match(src, /const DEFAULT_LOCAL_API = 'https:\/\/redouan\.ddns\.net\/facture';/, 'the default server stays the real one');
});
