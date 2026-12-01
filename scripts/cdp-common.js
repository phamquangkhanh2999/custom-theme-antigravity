'use strict';
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

function resolvePortFile() {
    if (process.env.AGY_PORT_FILE) return process.env.AGY_PORT_FILE;
    const home = os.homedir();
    const base = process.platform === 'win32' ? (process.env.APPDATA || path.join(home, 'AppData', 'Roaming'))
        : process.platform === 'darwin' ? path.join(home, 'Library', 'Application Support')
        : (process.env.XDG_CONFIG_HOME || path.join(home, '.config'));
    const files = ['antigravity', 'Antigravity'].map(name => path.join(base, name, 'DevToolsActivePort'));
    return files.find(file => fs.existsSync(file)) || files[0];
}

function fetchJson(url, timeout = 2500) {
    return new Promise((resolve, reject) => {
        const request = http.get(url, { timeout }, response => {
            let body = '';
            response.on('data', chunk => {
                body += chunk;
                if (body.length > 16 * 1024 * 1024) request.destroy(new Error('CDP response too large'));
            });
            response.on('error', reject);
            response.on('end', () => {
                try {
                    if (response.statusCode !== 200) throw new Error(`CDP HTTP ${response.statusCode}`);
                    resolve(JSON.parse(body));
                } catch (error) { reject(error); }
            });
        });
        request.on('timeout', () => request.destroy(new Error('CDP HTTP timeout')));
        request.on('error', reject);
    });
}

function isThemeTarget(target) {
    if (!target || target.type !== 'page' || !target.webSocketDebuggerUrl) return false;
    try {
        const url = new URL(target.url);
        return (['http:', 'https:'].includes(url.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
            || (url.protocol === 'file:' && /(?:workbench|launchpad)/i.test(url.pathname));
    } catch (_) { return false; }
}

function connectCdp(url, { timeout = 5000, onEvent = () => {}, onClose = () => {} } = {}) {
    return new Promise((resolve, reject) => {
        const ws = new WebSocket(url);
        const pending = new Map();
        let nextId = 0;
        let closed = false;
        const startup = setTimeout(() => { reject(new Error('CDP connection timeout')); ws.close(); }, timeout);
        function cleanup() {
            if (closed) return;
            closed = true;
            clearTimeout(startup);
            reject(new Error('CDP connection closed'));
            for (const command of pending.values()) {
                clearTimeout(command.timer);
                command.reject(new Error('CDP connection closed'));
            }
            pending.clear();
            onClose();
        }
        const connection = {
            send(method, params = {}) {
                if (closed || ws.readyState !== WebSocket.OPEN) return Promise.reject(new Error('CDP socket is closed'));
                const id = ++nextId;
                return new Promise((done, fail) => {
                    const timer = setTimeout(() => { pending.delete(id); fail(new Error(`CDP command timeout: ${method}`)); }, timeout);
                    pending.set(id, { resolve: done, reject: fail, timer });
                    try { ws.send(JSON.stringify({ id, method, params })); }
                    catch (error) { clearTimeout(timer); pending.delete(id); fail(error); }
                });
            },
            close() { ws.close(); cleanup(); },
        };
        ws.addEventListener('open', () => { clearTimeout(startup); resolve(connection); });
        ws.addEventListener('message', event => {
            let message;
            try { message = JSON.parse(String(event.data)); } catch (_) { return; }
            const command = pending.get(message.id);
            if (command) {
                clearTimeout(command.timer);
                pending.delete(message.id);
                if (message.error) command.reject(new Error(message.error.message || 'CDP error'));
                else command.resolve(message.result);
            } else if (message.method) {
                Promise.resolve().then(() => onEvent(message)).catch(() => {});
            }
        });
        ws.addEventListener('close', cleanup);
        ws.addEventListener('error', cleanup);
    });
}
module.exports = { resolvePortFile, fetchJson, isThemeTarget, connectCdp };
