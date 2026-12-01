#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const version = require('../package.json').version;
const folder = path.join(root, 'release');
const name = `antigravity-custom-theme-${version}`;
fs.mkdirSync(folder, { recursive: true });
const stage = path.join(folder, name);
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage);
for (const file of ['README.md', 'LICENSE', 'NOTICE.md', 'CHANGELOG.md', 'VALIDATION.md', 'SKILL.md', 'package.json', 'package-lock.json', 'theme_config.example.json', '.gitattributes', '.gitignore']) {
    if (fs.existsSync(path.join(root, file))) fs.copyFileSync(path.join(root, file), path.join(stage, file));
}
for (const folder of ['engine', 'daemon', 'scripts', 'themes', 'references', 'tests', 'docs']) {
    fs.cpSync(path.join(root, folder), path.join(stage, folder), { recursive: true, filter: p => !p.split(path.sep).includes('__pycache__') && !p.endsWith('.pyc') });
}
fs.mkdirSync(path.join(stage, 'dist'));
fs.copyFileSync(path.join(root, 'dist', 'theme_payload.js'), path.join(stage, 'dist', 'theme_payload.js'));
const archive = path.join(folder, `${name}.zip`);
fs.rmSync(archive, { force: true });
const result = process.platform === 'win32'
    ? spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Compress-Archive -LiteralPath '${stage.replaceAll("'", "''")}' -DestinationPath '${archive.replaceAll("'", "''")}' -Force`], { stdio: 'inherit' })
    : spawnSync('zip', ['-qr', archive, name], { cwd: folder, stdio: 'inherit' });
if (result.status !== 0) throw new Error('ZIP creation failed; install zip or use the source directory.');
const checksum = crypto.createHash('sha256').update(fs.readFileSync(archive)).digest('hex');
fs.writeFileSync(`${archive}.sha256`, `${checksum}  ${path.basename(archive)}\n`);
console.log(archive);
