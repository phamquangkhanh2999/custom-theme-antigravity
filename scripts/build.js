#!/usr/bin/env node
'use strict';
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const candidates = process.env.PYTHON ? [[process.env.PYTHON, []]]
    : process.platform === 'win32' ? [['py', ['-3']], ['python', []], ['python3', []]]
    : [['python3', []], ['python', []]];
for (const [command, prefix] of candidates) {
    const probe = spawnSync(command, [...prefix, '-c', 'import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)'], { stdio: 'ignore' });
    if (probe.status !== 0) continue;
    const result = spawnSync(command, [...prefix, path.join(__dirname, 'build_payload.py')], { stdio: 'inherit' });
    process.exit(result.status ?? 1);
}
console.error('Python 3.10+ not found. Install Python, or use the bundled dist/theme_payload.js.');
process.exitCode = 1;
