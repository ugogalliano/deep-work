#!/usr/bin/env node
// Hook Stop: a fine turno formatta con Prettier i file modificati e poi lancia il lint.
// - Nessun file sorgente modificato → esce subito (es. domande o sola lettura).
// - Lint fallito → exit 2: Claude riceve gli errori su stderr e li corregge.
'use strict';

const { execSync, spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.resolve(__dirname, '..', '..');
const EXTENSIONS = /\.(ts|html|scss|json|js)$/;
const EXCLUDED = [/^\.claude\//, /^PLAN\.md$/, /^package-lock\.json$/, /^dist\//, /^\.angular\//];

function readStdin() {
  try {
    return require('node:fs').readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function changedFiles() {
  // -uall elenca i singoli file invece delle cartelle non tracciate
  const out = execSync('git status --porcelain -uall', { cwd: ROOT, encoding: 'utf8' });
  return out
    .split('\n')
    .filter(Boolean)
    .map((line) => line.slice(3).trim().replace(/^"|"$/g, ''))
    .filter((file) => EXTENSIONS.test(file) && !EXCLUDED.some((re) => re.test(file)))
    // Salta i file eliminati: Prettier fallirebbe su percorsi inesistenti.
    .filter((file) => fs.existsSync(path.join(ROOT, file)));
}

function run(cmd, args) {
  return spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32' });
}

function main() {
  let input = {};
  try {
    input = JSON.parse(readStdin() || '{}');
  } catch {
    input = {};
  }
  // Evita il loop: se l'hook ha già fatto ripartire Claude, non ripetere.
  if (input.stop_hook_active) process.exit(0);

  const files = changedFiles();
  if (files.length === 0) process.exit(0);

  const format = run('npx', ['prettier', '--write', '--ignore-unknown', ...files]);
  if (format.status !== 0) {
    process.stderr.write(`Prettier ha fallito:\n${format.stdout}${format.stderr}`);
    process.exit(2);
  }

  const lint = run('npm', ['run', 'lint', '--silent']);
  if (lint.status !== 0) {
    process.stderr.write(
      `Lint fallito: correggi gli errori qui sotto prima di chiudere il lavoro.\n${lint.stdout}${lint.stderr}`,
    );
    process.exit(2);
  }

  process.exit(0);
}

main();
