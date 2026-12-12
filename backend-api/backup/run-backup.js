#!/usr/bin/env node
// Command-line tools for the backup (run in the backend-api folder):
//   node backup/run-backup.js --check   checks backend-api/.env and sends a test message to Telegram
//   node backup/run-backup.js           makes a backup now (same as the daily one: only new / changed files) and sends it
//   node backup/run-backup.js --full    makes a COMPLETE backup now (every file sent again)
const path = require('path');
const { Pool } = require('pg');
const { loadEnvFile } = require('./env');
const { poolConfig } = require('./db-config');
const { createBackupService, readConfig } = require('./backup-service');
const { createTelegramClient } = require('./telegram');

// Lists the chats that wrote to the bot (after you press Start / post in the channel), to find TELEGRAM_CHAT_ID
async function findChatIds(token) {
    try {
        const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates`);
        const data = await res.json();
        if (!data.ok) return `Telegram: ${data.description || res.status}`;
        const chats = new Map();
        for (const u of data.result || []) {
            const m = u.message || u.channel_post || u.my_chat_member || u.edited_message;
            if (m && m.chat) chats.set(String(m.chat.id), `${m.chat.type} ${m.chat.title || m.chat.first_name || ''}`.trim());
        }
        if (!chats.size) return 'no chat yet: open your bot in Telegram, press Start (or add it to your private channel and post a message), then run this again';
        return 'put one of these in TELEGRAM_CHAT_ID: ' + [...chats].map(([id, label]) => `${id} (${label})`).join(', ');
    } catch (err) {
        return `Telegram not reachable (${err.cause?.code || err.name})`;
    }
}

async function check() {
    const cfg = readConfig();
    const problems = [];
    if (cfg.password.length < 8) problems.push('BACKUP_PASSWORD missing or shorter than 8 characters');
    if (!cfg.botToken) problems.push('TELEGRAM_BOT_TOKEN missing');
    if (cfg.botToken && !cfg.chatId) problems.push(`TELEGRAM_CHAT_ID missing - ${await findChatIds(cfg.botToken)}`);
    const pool = new Pool(poolConfig());
    try {
        const r = await pool.query('SELECT current_database() AS db, version() AS v');
        console.log(`✅ Database: ${r.rows[0].db} (${r.rows[0].v.split(',')[0]})`);
    } catch (err) {
        problems.push(`database connection failed: ${err.message}`);
    } finally {
        await pool.end();
    }
    if (cfg.botToken && cfg.chatId) {
        try {
            const tg = createTelegramClient({ token: cfg.botToken, chatId: cfg.chatId });
            const me = await tg.getMe();
            await tg.sendMessage('✅ Test: la sauvegarde automatique Gestion Factures peut écrire ici.');
            console.log(`✅ Telegram: bot @${me.username}, test message sent`);
        } catch (err) {
            problems.push(err.message);
        }
    }
    console.log(`✅ Daily backup time: ${String(cfg.hour).padStart(2, '0')}:${String(cfg.minute).padStart(2, '0')}, ${cfg.keepLocal} copies kept on the server`);
    console.log(`✅ Only new / changed files are sent; a complete backup ${cfg.fullEveryDays ? `every ${cfg.fullEveryDays} days` : 'only the first time'}; Telegram files checked ${cfg.checkEveryDays ? `every ${cfg.checkEveryDays} days` : 'never'}`);
    if (problems.length) {
        problems.forEach((p) => console.log(`❌ ${p}`));
        process.exit(1);
    }
}

async function backupNow() {
    const pool = new Pool(poolConfig());
    try {
        const service = createBackupService({ pool, rootDir: path.join(__dirname, '..', '..') });
        const result = await service.runBackup('manual', { full: process.argv.includes('--full') });
        console.log(JSON.stringify(result, null, 2));
    } finally {
        await pool.end();
    }
}

loadEnvFile(path.join(__dirname, '..', '.env'));
(process.argv.includes('--check') ? check() : backupNow()).catch((err) => {
    console.error(`❌ ${err.message}`);
    process.exit(1);
});
