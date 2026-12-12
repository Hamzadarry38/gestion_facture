// In-memory Telegram chat for the tests (never the real Telegram): documents, pinned message, downloads.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function createFakeTelegramChat() {
    const chat = { messages: new Map(), files: new Map(), pinned: null, nextId: 1, texts: [], downloads: 0, downloaded: [], failGetChat: false };

    function store(buffer, name, caption) {
        const id = chat.nextId++;
        const fileId = `file_${id}_${crypto.randomBytes(4).toString('hex')}`;
        chat.files.set(fileId, Buffer.from(buffer));
        const message = { message_id: id, caption, document: { file_id: fileId, file_name: name, file_size: buffer.length } };
        chat.messages.set(id, message);
        return message;
    }

    const client = {
        sendDocument: async (filePath, caption) => store(fs.readFileSync(filePath), path.basename(filePath), caption),
        sendBuffer: async (buffer, name, caption) => store(buffer, name, caption),
        sendMessage: async (text) => {
            chat.texts.push(text);
            return { message_id: chat.nextId++ };
        },
        getChat: async () => {
            if (chat.failGetChat) throw new Error('Telegram getChat: network error (ECONNRESET)');
            return { id: 1, pinned_message: chat.pinned ? chat.messages.get(chat.pinned) : undefined };
        },
        pinChatMessage: async (id) => {
            if (!chat.messages.has(id)) throw new Error('Telegram pinChatMessage: Bad Request: message to pin not found');
            chat.pinned = id;
            return true;
        },
        unpinChatMessage: async (id) => {
            if (chat.pinned === id) chat.pinned = null;
            return true;
        },
        deleteMessage: async (id) => {
            chat.messages.delete(id);
            return true;
        },
        fileInfo: async (fileId) => {
            if (!chat.files.has(fileId)) throw new Error('Telegram getFile: Bad Request: wrong file_id or the file is temporarily unavailable');
            return { file_id: fileId, file_size: chat.files.get(fileId).length, file_path: 'documents/' + fileId };
        },
        downloadById: async (fileId) => {
            chat.downloads++;
            chat.downloaded.push(fileId);
            const bytes = chat.files.get(fileId);
            if (!bytes) throw new Error('Telegram getFile: Bad Request: wrong file_id or the file is temporarily unavailable');
            return Buffer.from(bytes);
        }
    };

    /** Documents still in the chat whose file name matches. */
    chat.documents = (re) => [...chat.messages.values()].filter((m) => m.document && re.test(m.document.file_name));

    return { chat, client, factory: () => client };
}

module.exports = { createFakeTelegramChat };
