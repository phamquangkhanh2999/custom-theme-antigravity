#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const normalizeConfig = require('../engine/config');
const { resolvePortFile, fetchJson, isThemeTarget, connectCdp } = require('../scripts/cdp-common');
if (typeof WebSocket !== 'function') throw new Error('Node.js >= 22 is required');
const ROOT = path.resolve(__dirname, '..');
const PID_FILE = path.join(ROOT, 'daemon.pid');
const CONFIG_FILE = process.env.AGY_CONFIG_PATH || path.join(ROOT, 'theme_config.json');
const PAYLOAD = path.join(ROOT, 'dist', 'theme_payload.js');
const LOG = path.join(ROOT, 'daemon.log');
let themeKeys = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'themes', 'themes.json'), 'utf8')));
const sessions = new Map();
let currentConfig;
let stopping = false;
let scanning = false;
let lastPort;
let reloadTimer;
let watcher;
let scanTimer;

function log(message) {
    const line = `[${new Date().toISOString()}] ${message}\n`;
    try {
        if (fs.existsSync(LOG) && fs.statSync(LOG).size > 512 * 1024) fs.writeFileSync(LOG, '');
        fs.appendFileSync(LOG, line);
    } catch (_) {}
    if (process.stdout.isTTY || process.env.AGY_DAEMON_STDOUT === '1') process.stdout.write(line);
}
function readConfig() {
    try { return normalizeConfig(JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')), themeKeys); }
    catch (_) { return normalizeConfig({}, themeKeys); }
}
function saveConfig(value) {
    const normalized = normalizeConfig(value, themeKeys);
    if (JSON.stringify(normalized) === JSON.stringify(currentConfig)) return false;
    const temp = `${CONFIG_FILE}.${process.pid}.tmp`;
    try {
        fs.writeFileSync(temp, JSON.stringify(normalized, null, 2) + '\n', { mode: 0o600 });
        fs.renameSync(temp, CONFIG_FILE);
        currentConfig = normalized;
        return true;
    } catch (error) {
        try { fs.unlinkSync(temp); } catch (_) {}
        log(`Config save failed: ${error.message}`);
        return false;
    }
}
function acquireLock() {
    if (fs.existsSync(PID_FILE)) {
        const previous = Number(fs.readFileSync(PID_FILE, 'utf8').trim());
        if (Number.isInteger(previous) && previous > 0 && previous !== process.pid) {
            try { process.kill(previous, 0); return false; } catch (_) {}
        }
        try { fs.unlinkSync(PID_FILE); } catch (_) {}
    }
    try { fs.writeFileSync(PID_FILE, String(process.pid), { flag: 'wx' }); return true; }
    catch (_) { return false; }
}
function bootstrapSource(payload) {
    const config = JSON.stringify(currentConfig);
    // A named one-shot bootstrap survives early document injection without requiring DOM.
    return `(() => {
      window.__AGY_INITIAL_CONFIG__ = ${config};
      window.__AGY_DAEMON_BOOT_AC__?.abort();
      const controller = new AbortController();
      window.__AGY_DAEMON_BOOT_AC__ = controller;
      const boot = () => {
        ${payload}
        window.__ANTIGRAVITY_APPLY_CUSTOM_THEME__?.(${config}, {persist:false});
      };
      if (document.head && document.body) boot();
      else document.addEventListener('DOMContentLoaded', boot, {once:true, signal:controller.signal});
    })();`;
}
async function evaluate(connection, expression) {
    const result = await connection.send('Runtime.evaluate', { expression, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'Theme runtime exception');
}
function queue(session, operation) {
    session.queue = session.queue.then(async () => {
        if (!stopping && sessions.get(session.id) === session) await operation();
    }).catch(error => log(`Target ${session.id}: ${error.message}`));
    return session.queue;
}
async function registerBootstrap(session, source) {
    if (session.source === source) return;
    if (session.scriptId) {
        await session.connection.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: session.scriptId });
        session.scriptId = null;
    }
    const result = await session.connection.send('Page.addScriptToEvaluateOnNewDocument', { source });
    session.scriptId = result.identifier;
    session.source = source;
    await evaluate(session.connection, `window.__AGY_DAEMON_SCRIPT_ID__=${JSON.stringify(session.scriptId)}`);
}
function reinject(session) {
    return queue(session, async () => {
        const source = bootstrapSource(fs.readFileSync(PAYLOAD, 'utf8'));
        await registerBootstrap(session, source);
        await evaluate(session.connection, source);
    });
}
function syncPreferences(session) {
    return queue(session, async () => {
        await registerBootstrap(session, bootstrapSource(fs.readFileSync(PAYLOAD, 'utf8')));
        const config = JSON.stringify(currentConfig);
        const fallback = bootstrapSource(fs.readFileSync(PAYLOAD, 'utf8'));
        await evaluate(session.connection, `if(typeof window.__ANTIGRAVITY_APPLY_CUSTOM_THEME__==='function'){window.__AGY_INITIAL_CONFIG__=${config};window.__ANTIGRAVITY_APPLY_CUSTOM_THEME__(${config},{persist:false});}else{${fallback}}`);
    });
}
async function createSession(target) {
    const session = { id: target.id, queue: Promise.resolve(), connection: null, scriptId: null, source: null };
    sessions.set(target.id, session);
    try {
        session.connection = await connectCdp(target.webSocketDebuggerUrl, {
            onClose: () => { if (sessions.get(target.id) === session) sessions.delete(target.id); },
            onEvent: async message => {
                if (message.method !== 'Runtime.bindingCalled' || message.params?.name !== 'agySaveThemeConfig') return;
                try {
                    const value = JSON.parse(message.params.payload);
                    if (!value || typeof value !== 'object' || Array.isArray(value) || !saveConfig(value)) return;
                    // Persisted config is authoritative; receivers never save or rebuild their engine.
                    for (const other of sessions.values()) if (other.connection) syncPreferences(other);
                } catch (error) { log(`Config binding ignored: ${error.message}`); }
            },
        });
        if (stopping || sessions.get(target.id) !== session) { session.connection.close(); return; }
        await session.connection.send('Page.enable');
        await session.connection.send('Runtime.enable');
        await session.connection.send('Runtime.addBinding', { name: 'agySaveThemeConfig' });
        await reinject(session);
        log(`Attached target ${target.id}`);
    } catch (error) {
        log(`Attach failed for ${target.id}: ${error.message}`);
        session.connection?.close();
        if (sessions.get(target.id) === session) sessions.delete(target.id);
    }
}
async function scanPages() {
    if (stopping || scanning) return;
    scanning = true;
    try {
        const port = Number(fs.readFileSync(resolvePortFile(), 'utf8').split(/\r?\n/)[0]);
        if (!Number.isInteger(port) || port <= 0 || port > 65535) return;
        if (lastPort && lastPort !== port) {
            for (const session of sessions.values()) session.connection?.close();
            sessions.clear();
        }
        lastPort = port;
        const targets = await fetchJson(`http://127.0.0.1:${port}/json`);
        if (!Array.isArray(targets)) return;
        const pages = targets.filter(isThemeTarget);
        const live = new Set(pages.map(p => p.id));
        for (const [id, session] of sessions) if (!live.has(id)) { session.connection?.close(); sessions.delete(id); }
        for (const page of pages) if (!sessions.has(page.id)) void createSession(page);
    } catch (_) {
        // App closed or is restarting; the next bounded scan reconnects.
    } finally { scanning = false; }
}
async function shutdown(signal) {
    if (stopping) return;
    stopping = true;
    clearInterval(scanTimer);
    clearTimeout(reloadTimer);
    watcher?.close();
    fs.unwatchFile(CONFIG_FILE);
    log(`Shutting down on ${signal}`);
    await Promise.all([...sessions.values()].map(async session => {
        try {
            if (session.scriptId && session.connection) await session.connection.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: session.scriptId });
        } catch (_) {} finally { session.connection?.close(); }
    }));
    sessions.clear();
    try { if (fs.readFileSync(PID_FILE, 'utf8').trim() === String(process.pid)) fs.unlinkSync(PID_FILE); } catch (_) {}
    process.exit(0);
}
if (!acquireLock()) { log('Another daemon is already running'); process.exit(0); }
currentConfig = readConfig();
fs.mkdirSync(path.dirname(PAYLOAD), { recursive: true });
watcher = fs.watch(path.dirname(PAYLOAD), (_, file) => {
    if (file && String(file) !== path.basename(PAYLOAD)) return;
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => {
        try {
            themeKeys = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'themes', 'themes.json'), 'utf8')));
            currentConfig = normalizeConfig(currentConfig, themeKeys);
        } catch (error) { log(`Theme schema reload failed: ${error.message}`); return; }
        for (const session of sessions.values()) if (session.connection) reinject(session);
        log('Payload changed; updated navigation bootstraps and open pages');
    }, 250);
});
fs.watchFile(CONFIG_FILE, { interval: 750, persistent: false }, () => {
    if (stopping) return;
    try {
        const value = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
        if (!value || typeof value !== 'object' || Array.isArray(value)) return;
        const next = normalizeConfig(value, themeKeys);
        if (JSON.stringify(next) === JSON.stringify(currentConfig)) return;
        currentConfig = next;
        for (const session of sessions.values()) if (session.connection) syncPreferences(session);
    } catch (_) { log('Invalid external config ignored; keeping the last valid preferences'); }
});
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
log('Theme daemon started');
void scanPages();
scanTimer = setInterval(() => void scanPages(), 1500);
