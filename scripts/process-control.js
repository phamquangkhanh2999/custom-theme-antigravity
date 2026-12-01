#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function isAlive(pid) { try { process.kill(pid, 0); return true; } catch (_) { return false; } }
function isOwnedDaemon(pid, root) {
    if (!Number.isInteger(pid) || pid <= 0 || pid === process.pid) return false;
    const target = path.join(path.resolve(root), 'daemon', 'theme_daemon.js');
    try {
        if (process.platform === 'linux') return fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').includes(target);
        const command = process.platform === 'win32'
            ? execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `(Get-CimInstance Win32_Process -Filter 'ProcessId = ${pid}').CommandLine`], { encoding: 'utf8', timeout: 3000 })
            : execFileSync('ps', ['-p', String(pid), '-o', 'command='], { encoding: 'utf8', timeout: 3000 });
        return command.includes(target);
    } catch (_) { return false; }
}
async function stopOwnedDaemon(root) {
    const file = path.join(root, 'daemon.pid');
    if (!fs.existsSync(file)) return;
    const pid = Number(fs.readFileSync(file, 'utf8').trim());
    if (isAlive(pid) && isOwnedDaemon(pid, root)) {
        process.kill(pid, 'SIGTERM');
        for (let i = 0; i < 70 && isAlive(pid); i++) await delay(100);
        if (isAlive(pid)) throw new Error(`Theme daemon ${pid} did not stop; preserving its lock`);
    } else if (Number.isInteger(pid) && pid > 0 && isAlive(pid)) {
        console.log('[theme] Ignoring stale PID belonging to another process');
    }
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8').trim() === String(pid)) fs.unlinkSync(file);
}
module.exports = { isOwnedDaemon, stopOwnedDaemon };
if (require.main === module) {
    if (process.argv[2] !== 'stop' || !process.argv[3]) { console.error('Usage: process-control.js stop <theme-root>'); process.exitCode = 2; }
    else stopOwnedDaemon(path.resolve(process.argv[3])).catch(error => { console.error(error.message); process.exitCode = 1; });
}
