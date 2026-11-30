#!/usr/bin/env node
// Dependency-free check of app.json against the documented rules
// (https://kiro.dev/docs/crew/apps/manifest, "Validation rules (enforced at install)").
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, isAbsolute, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const errors = [];
const err = (m) => errors.push(m);
let m;
try { m = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')); }
catch (e) { console.error(`FAIL cannot read app.json: ${e.message}`); process.exit(1); }

for (const k of ['name', 'version', 'displayName', 'description'])
  if (typeof m[k] !== 'string' || !m[k].trim()) err(`required field "${k}" must be a non-empty string`);
if (typeof m.name === 'string' && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(m.name)) err(`name "${m.name}" fails ^[a-z0-9]+(?:-[a-z0-9]+)*$`);
if (typeof m.version === 'string' && !/^\d+\.\d+\.\d+$/.test(m.version)) err(`version "${m.version}" is not X.Y.Z`);

// Paths must be relative and stay inside the root; also check they exist.
function checkPath(label, p, base = root, kind = 'any') {
  if (typeof p !== 'string' || !p) return err(`${label}: not a non-empty string`);
  if (isAbsolute(p) || p.split(/[\\/]/).includes('..')) return err(`${label}: "${p}" must be relative with no ".."`);
  const full = resolve(base, p);
  if (full !== root && !full.startsWith(root + sep)) return err(`${label}: "${p}" escapes the app root`);
  if (!existsSync(full)) return err(`${label}: "${p}" does not exist`);
  const dir = statSync(full).isDirectory();
  if (kind === 'dir' && !dir) err(`${label}: "${p}" must be a directory`);
  if (kind === 'file' && dir) err(`${label}: "${p}" must be a file`);
}
for (const [i, p] of (m.agents ?? []).entries()) checkPath(`agents[${i}]`, p, root, 'file');
for (const [i, p] of (m.skills ?? []).entries()) {
  checkPath(`skills[${i}]`, p, root, 'dir');
  if (typeof p === 'string' && !existsSync(join(root, p, 'SKILL.md'))) err(`skills[${i}]: ${p}/SKILL.md missing`);
}
for (const [i, p] of (m.sops ?? []).entries()) checkPath(`sops[${i}]`, p);
if (m.ui) {
  // Docs examples give ui.entry relative to ui/ ("dist/index.mjs" lives at ui/dist/index.mjs).
  if (m.ui.entry) checkPath('ui.entry', m.ui.entry, join(root, 'ui'), 'file');
  for (const [i, pg] of (m.ui.pages ?? []).entries()) {
    if (!pg.route || !pg.label) err(`ui.pages[${i}] needs route and label`);
    if (pg.entryPoint) checkPath(`ui.pages[${i}].entryPoint`, pg.entryPoint, join(root, 'ui'), 'file');
  }
}
if (m.backend?.entryPoint) checkPath('backend.entryPoint', m.backend.entryPoint);

// mcpServers: command/args/url/env, not path-checked.
for (const [n, s] of Object.entries(m.mcpServers ?? {})) {
  if (!s.command && !s.url) err(`mcpServers.${n}: needs command or url`);
  if (s.args && !Array.isArray(s.args)) err(`mcpServers.${n}.args must be an array`);
}
// crons: exactly one of every / cron_expr.
const cronNames = new Set();
for (const [i, c] of (m.crons ?? []).entries()) {
  const has = ['every', 'cron_expr'].filter((k) => c[k] !== undefined);
  if (has.length !== 1) err(`crons[${i}] needs exactly one of every / cron_expr`);
  if (c.every !== undefined && !(Number.isInteger(c.every) && c.every > 0)) err(`crons[${i}].every must be a positive integer (seconds)`);
  if (c.cron_expr !== undefined && !(typeof c.cron_expr === 'string' && c.cron_expr.trim().split(/\s+/).length === 5)) err(`crons[${i}].cron_expr must have 5 fields`);
  if (!c.name || !c.message) err(`crons[${i}] needs name and message`);
  if (cronNames.has(c.name)) err(`crons[${i}] duplicate name ${c.name}`);
  cronNames.add(c.name);
  if (c.agent && !(m.agents ?? []).some((p) => p.endsWith(`/${c.agent}.json`))) err(`crons[${i}].agent "${c.agent}" is not in agents[]`);
}
if (m.permissions?.memory !== undefined && !['', 'app-scoped', 'shared'].includes(m.permissions.memory)) err('permissions.memory must be "", "app-scoped" or "shared"');
// Kiro Crew 0.13.1 refuses an app that declares crons without permissions.cron (observed on install).
if (Array.isArray(m.crons) && m.crons.length > 0 && m.permissions?.cron !== true) err('crons are declared, so permissions.cron must be true');
if (m.permissions?.api && !m.permissions.api.every((p) => typeof p === 'string' && p.startsWith('/'))) err('permissions.api entries must be path prefixes starting with /');

// Local extras: agent files parse and carry the fields used in the docs example.
for (const p of m.agents ?? []) {
  try {
    const a = JSON.parse(readFileSync(join(root, p), 'utf8'));
    for (const k of ['name', 'description', 'prompt', 'tools']) if (!a[k]) err(`${p}: missing "${k}"`);
  } catch (e) { err(`${p}: ${e.message}`); }
}

const placeholder = JSON.stringify(m.mcpServers ?? {}).includes('/ABSOLUTE/PATH');
if (errors.length) { console.error(errors.map((e) => `FAIL ${e}`).join('\n')); process.exit(1); }
console.log(`OK ${m.name}@${m.version}: ${(m.agents ?? []).length} agents, ${(m.skills ?? []).length} skills, ${(m.crons ?? []).length} crons, ${Object.keys(m.mcpServers ?? {}).length} mcp server(s)`);
if (placeholder) console.log('NOTE mcpServers.lotzero still has the placeholder path: run scripts/configure.mjs <path to dist/index.js>');
