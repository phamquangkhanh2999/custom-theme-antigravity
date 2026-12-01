#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('Node.js 22+ required');
const config = process.env.AGY_CONFIG_PATH || path.join(root, 'theme_config.json');
if (!fs.existsSync(config)) fs.copyFileSync(path.join(root, 'theme_config.example.json'), config, fs.constants.COPYFILE_EXCL);
if (!fs.existsSync(path.join(root, 'dist', 'theme_payload.js'))) {
    const build = spawnSync(process.execPath, [path.join(__dirname, 'build.js')], { stdio: 'inherit' });
    if (build.status !== 0) process.exit(build.status ?? 1);
}
require('../daemon/theme_daemon');
