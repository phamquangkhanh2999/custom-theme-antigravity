#!/usr/bin/env node
'use strict';

/**
 * Cleanly uninstalls Antigravity Custom Theme across Windows, macOS, and Linux:
 * 1. Removes OS auto-start registration (Startup .lnk / LaunchAgent / systemd unit).
 * 2. Stops the running theme_daemon.js process and deletes daemon.pid / silent-start.vbs.
 * 3. Calls window.__ANTIGRAVITY_REMOVE_CUSTOM_THEME__() on open CDP targets.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('node:child_process');
const { stopOwnedDaemon } = require('./process-control');
const { resolvePortFile, fetchJson, isThemeTarget, connectCdp } = require('./cdp-common');

const ROOT_DIR = path.resolve(__dirname, '..');
const VBS_FILE = path.join(ROOT_DIR, 'silent-start.vbs');

function removeAutoStart() {
    if (process.platform === 'win32') {
        const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
        const lnk = path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'AntigravityCustomTheme.lnk');
        if (fs.existsSync(lnk)) {
            fs.unlinkSync(lnk);
            console.log(`[uninstall] Removed Windows Startup shortcut: ${lnk}`);
        }
        if (fs.existsSync(VBS_FILE)) {
            fs.unlinkSync(VBS_FILE);
            console.log(`[uninstall] Removed helper script: ${VBS_FILE}`);
        }
        return;
    }

    if (process.platform === 'darwin') {
        const label = 'io.antigravity.custom-theme';
        const plist = path.join(os.homedir(), 'Library', 'LaunchAgents', `${label}.plist`);
        try {
            execFileSync('launchctl', ['bootout', `gui/${process.getuid()}/${label}`], { stdio: 'ignore' });
        } catch (_) {
            try {
                if (fs.existsSync(plist)) execFileSync('launchctl', ['unload', plist], { stdio: 'ignore' });
            } catch (_) {}
        }
        if (fs.existsSync(plist)) {
            fs.unlinkSync(plist);
            console.log(`[uninstall] Removed LaunchAgent plist: ${plist}`);
        }
        return;
    }

    const xdg = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
    const unitName = 'antigravity-custom-theme.service';
    const unitPath = path.join(xdg, 'systemd', 'user', unitName);
    try {
        execFileSync('systemctl', ['--user', 'disable', '--now', unitName], { stdio: 'ignore' });
    } catch (_) {}
    if (fs.existsSync(unitPath)) {
        fs.unlinkSync(unitPath);
        try {
            execFileSync('systemctl', ['--user', 'daemon-reload'], { stdio: 'ignore' });
        } catch (_) {}
        console.log(`[uninstall] Removed systemd user unit: ${unitPath}`);
    }
}

async function cleanupPage(wsUrl) {
    const connection = await connectCdp(wsUrl);
    try {
        const result = await connection.send('Runtime.evaluate', {
            expression: `(() => {
              window.__AGY_DAEMON_BOOT_AC__?.abort();
              window.__AGY_BOOT_AC__?.abort();
              window.__ANTIGRAVITY_REMOVE_CUSTOM_THEME__?.();
              return window.__AGY_DAEMON_SCRIPT_ID__ || null;
            })()`, returnByValue: true,
        });
        if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'Theme cleanup failed');
        const identifier = result.result?.value;
        if (identifier) {
            // The daemon normally removes registrations on graceful shutdown.
            try { await connection.send('Page.removeScriptToEvaluateOnNewDocument', { identifier }); } catch (_) {}
        }
    } finally { connection.close(); }
}

async function clearOpenPages() {
    const portFile = resolvePortFile();
    if (!fs.existsSync(portFile)) {
        console.log('[uninstall] Antigravity is not running (no DevToolsActivePort).');
        return;
    }
    const port = parseInt(fs.readFileSync(portFile, 'utf8').trim().split(/\r?\n/)[0], 10);
    if (!Number.isFinite(port) || port <= 0) return;

    try {
        const targets = await fetchJson(`http://127.0.0.1:${port}/json`);
        const pages = (Array.isArray(targets) ? targets : []).filter(isThemeTarget);
        for (const p of pages) {
            await cleanupPage(p.webSocketDebuggerUrl);
            console.log(`[uninstall] Cleared theme from page ${p.id}.`);
        }
    } catch (err) {
        console.log(`[uninstall] CDP cleanup unavailable (${err.message}).`);
        if (!/ECONNREFUSED|ENOENT/.test(err.message)) throw err;
    }
}

async function main() {
    if (!process.argv.includes('--keep-autostart')) removeAutoStart();
    await stopOwnedDaemon(ROOT_DIR);
    await clearOpenPages();
    console.log('[uninstall] Done. Theme daemon stopped and reachable pages cleaned.');
}

main().catch(error => { console.error(`[uninstall] ${error.message}`); process.exitCode = 1; });
