#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
let failed = false;
for (const folder of ['engine', 'daemon', 'scripts', 'dist']) {
    for (const name of fs.readdirSync(path.join(root, folder)).filter(n => n.endsWith('.js'))) {
        const result = spawnSync(process.execPath, ['--check', path.join(root, folder, name)], { stdio: 'inherit' });
        if (result.status !== 0) failed = true;
    }
}
for (const name of ['package.json', 'theme_config.example.json', 'themes/themes.json']) JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
if (failed) process.exitCode = 1;
else console.log('JavaScript syntax and JSON checks passed.');
