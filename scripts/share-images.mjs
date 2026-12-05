#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// PNGs are committed under public so publishing never needs Windows or fonts.
// Regenerate locally with Node and Windows PowerShell, without npm packages.
const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const options = {
  messages: path.join(projectDirectory, 'messages.json'),
  output: path.join(projectDirectory, 'public', 'assets', 'share'),
  baseUrl: 'https://miroslavreznik.github.io/jiny-pohled/',
};
const optionNames = new Map([
  ['--messages', 'messages'],
  ['--output', 'output'],
  ['--base-url', 'baseUrl'],
]);

for (let index = 2; index < process.argv.length; index += 2) {
  const argument = process.argv[index];
  const option = optionNames.get(argument);
  if (!option || !process.argv[index + 1]) {
    throw new Error('Usage: node scripts/share-images.mjs [--messages messages.json] [--output public/assets/share] [--base-url https://example.com/]');
  }
  options[option] = process.argv[index + 1];
}

options.messages = path.resolve(projectDirectory, options.messages);
options.output = path.resolve(projectDirectory, options.output);
const outputRelativePath = path.relative(projectDirectory, options.output);
if (outputRelativePath.startsWith('..') || path.isAbsolute(outputRelativePath)) {
  throw new Error('The image output directory must be inside this project.');
}
if (process.platform !== 'win32') {
  throw new Error('PNG regeneration uses Windows System.Drawing. Use the committed PNG files on other platforms.');
}
if (!existsSync(options.messages)) {
  throw new Error(`Messages file does not exist: ${options.messages}`);
}

const parsedMessages = JSON.parse(readFileSync(options.messages, 'utf8').replace(/^\uFEFF/, ''));
const messages = Array.isArray(parsedMessages) ? parsedMessages : parsedMessages.messages;
if (!Array.isArray(messages)) {
  throw new Error('Messages must be an array, or an object containing a messages array.');
}

const ids = new Set(['social', 'favicon']);
for (const message of messages) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(message.id) || ids.has(message.id)) {
    throw new Error(`Message id is missing, unsafe or duplicated: ${message.id}`);
  }
  for (const field of ['title', 'number', 'fact']) {
    if (typeof message[field] !== 'string' || !message[field].trim()) {
      throw new Error(`Message ${message.id} requires a nonempty ${field}.`);
    }
  }
  ids.add(message.id);
}

const baseUrl = new URL(options.baseUrl);
if (!['http:', 'https:'].includes(baseUrl.protocol)) {
  throw new Error('The base URL must use HTTP or HTTPS.');
}

mkdirSync(options.output, { recursive: true });
const payload = {
  output: options.output,
  fonts: path.join(projectDirectory, 'scripts', 'fonts'),
  address: `${baseUrl.host}${baseUrl.pathname}`.replace(/\/$/, ''),
  messages,
};
const renderer = path.join(projectDirectory, 'scripts', 'share-images.ps1');
const command = `$ErrorActionPreference = 'Stop'; $rendererSource = [System.IO.File]::ReadAllText('${renderer.replaceAll("'", "''")}', [System.Text.Encoding]::UTF8); & ([scriptblock]::Create($rendererSource))`;
const result = spawnSync('powershell.exe', [
  '-NoProfile',
  '-NonInteractive',
  '-ExecutionPolicy', 'Bypass',
  '-EncodedCommand', Buffer.from(command, 'utf16le').toString('base64'),
], {
  input: JSON.stringify(payload),
  encoding: 'utf8',
  windowsHide: true,
  maxBuffer: 1024 * 1024,
});

if (result.error) throw result.error;
if (result.status !== 0) {
  throw new Error(result.stderr.trim() || result.stdout.trim() || 'Share-image generation failed.');
}
process.stdout.write(result.stdout);
