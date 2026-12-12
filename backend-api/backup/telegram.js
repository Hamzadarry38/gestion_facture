// Telegram Bot API client (Node 18+ fetch / FormData / Blob). The bot token is never logged:
// errors only carry Telegram's own description, never the request URL.
const fs = require('fs');
const path = require('path');

const API = 'https://api.telegram.org';
const MAX_ATTEMPTS = 4;

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function createTelegramClient({ token, chatId, apiBase = API, fetchImpl = globalThis.fetch }) {
    if (!token || !chatId) throw new Error('Telegram bot token or chat id missing');
    if (typeof fetchImpl !== 'function') throw new Error('fetch is not available: Node.js 18 or newer is required');

    async function call(method, buildBody) {
        let lastError;
        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            let res;
            let data;
            try {
                res = await fetchImpl(`${apiBase}/bot${token}/${method}`, { method: 'POST', body: buildBody() });
                data = await res.json().catch(() => ({}));
            } catch (err) {
                // Network error: never rethrow the raw error, its message may contain the URL
                lastError = new Error(`Telegram ${method}: network error (${err.cause?.code || err.name || 'unknown'})`);
                await sleep(2000 * attempt);
                continue;
            }
            if (data.ok) return data.result;
            const description = data.description || `HTTP ${res.status}`;
            lastError = new Error(`Telegram ${method}: ${description}`);
            if (res.status === 429) {
                await sleep(((data.parameters && data.parameters.retry_after) || 5) * 1000 + 500);
                continue;
            }
            if (res.status >= 500) {
                await sleep(2000 * attempt);
                continue;
            }
            throw lastError; // 400/401/403: retrying will not help (wrong token, chat id, file too big...)
        }
        throw lastError;
    }

    function form(fields) {
        const f = new FormData();
        f.append('chat_id', String(chatId));
        for (const [key, value] of Object.entries(fields || {})) f.append(key, String(value));
        return f;
    }

    /** Downloads a file the bot can see (Telegram allows bots to download files up to 20 MB). */
    async function downloadFile(telegramPath) {
        let lastError;
        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            let res;
            try {
                res = await fetchImpl(`${apiBase}/file/bot${token}/${telegramPath}`, { method: 'GET' });
            } catch (err) {
                lastError = new Error(`Telegram download: network error (${err.cause?.code || err.name || 'unknown'})`);
                await sleep(2000 * attempt);
                continue;
            }
            if (res.ok) return Buffer.from(await res.arrayBuffer());
            lastError = new Error(`Telegram download: HTTP ${res.status}`);
            if (res.status === 429 || res.status >= 500) {
                await sleep(2000 * attempt);
                continue;
            }
            throw lastError;
        }
        throw lastError;
    }

    return {
        async getMe() {
            return call('getMe', () => undefined); // an empty multipart body is refused by Telegram (HTTP 400)
        },
        async getChat() {
            return call('getChat', () => form());
        },
        async pinChatMessage(messageId) {
            return call('pinChatMessage', () => form({ message_id: messageId, disable_notification: 'true' }));
        },
        async unpinChatMessage(messageId) {
            return call('unpinChatMessage', () => form({ message_id: messageId }));
        },
        async deleteMessage(messageId) {
            return call('deleteMessage', () => form({ message_id: messageId }));
        },
        /** Checks that a file can still be downloaded, without downloading it: { file_id, file_size, file_path }. */
        async fileInfo(fileId) {
            const file = await call('getFile', () => {
                const f = new FormData();
                f.append('file_id', String(fileId));
                return f;
            });
            if (!file || !file.file_path) throw new Error('Telegram getFile: file not available');
            return file;
        },
        /** Returns the file's bytes (Buffer). */
        async downloadById(fileId) {
            const file = await call('getFile', () => {
                const f = new FormData();
                f.append('file_id', String(fileId));
                return f;
            });
            if (!file || !file.file_path) throw new Error('Telegram getFile: file not available');
            return downloadFile(file.file_path);
        },
        /** Sends bytes held in memory as a document. */
        async sendBuffer(buffer, fileName, caption) {
            return call('sendDocument', () => {
                const f = form(caption ? { caption: caption.slice(0, 1024) } : {});
                f.append('document', new Blob([buffer]), fileName);
                return f;
            });
        },
        async sendMessage(text) {
            return call('sendMessage', () => {
                const form = new FormData();
                form.append('chat_id', String(chatId));
                form.append('text', text);
                form.append('disable_web_page_preview', 'true');
                return form;
            });
        },
        async sendDocument(filePath, caption) {
            const bytes = fs.readFileSync(filePath);
            return call('sendDocument', () => {
                const form = new FormData();
                form.append('chat_id', String(chatId));
                if (caption) form.append('caption', caption.slice(0, 1024));
                form.append('document', new Blob([bytes]), path.basename(filePath));
                return form;
            });
        }
    };
}

module.exports = { createTelegramClient };
