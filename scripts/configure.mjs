#!/usr/bin/env node
// Point app.json's lotzero MCP server at your lot-zero build (absolute path) or at a remote URL.
//   node scripts/configure.mjs /abs/path/to/lot-zero/packages/mcp-server/dist/index.js
//   node scripts/configure.mjs --url https://<host>/api/mcp
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../app.json', import.meta.url));
const [a, b] = process.argv.slice(2);
if (!a) { console.error('usage: configure.mjs <path to dist/index.js> | --url <https://host/api/mcp>'); process.exit(2); }
const m = JSON.parse(readFileSync(file, 'utf8'));
if (a === '--url') {
  if (!/^https?:\/\//.test(b ?? '')) { console.error('--url needs an http(s) URL'); process.exit(2); }
  m.mcpServers.lotzero = { url: b };
} else {
  const p = resolve(a);
  if (!existsSync(p)) { console.error(`not found: ${p} (build it: pnpm --filter @lotzero/mcp-server build)`); process.exit(1); }
  m.mcpServers.lotzero = { command: 'node', args: [p], env: {} };
}
writeFileSync(file, JSON.stringify(m, null, 2) + '\n');
console.log('app.json mcpServers.lotzero =', JSON.stringify(m.mcpServers.lotzero));
