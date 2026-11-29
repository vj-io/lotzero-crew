#!/usr/bin/env node
// Plain-Node run of the same drill the mock-recall-drill + supplier-gap-check skills describe,
// against lotzero-mcp over stdio or Streamable HTTP. Prints a Markdown report, then JSON.
//   node scripts/drill.mjs --server /abs/lot-zero/packages/mcp-server/dist/index.js [--lot TLC-..] [--week N] [--json-only]
//   node scripts/drill.mjs --url https://<host>/api/mcp
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { parseArgs } from 'node:util';

// Same defaults as skills/mock-recall-drill/SKILL.md (LOT ZERO demo tenant finished lots, then the patient-zero raw lot).
const DEFAULT_LOTS = ['TLC-CSK-0931', 'TLC-GDK-0644', 'TLC-SRM-0277', 'TLC-ROM-0412'];

const { values: o } = parseArgs({ options: {
  server: { type: 'string' }, url: { type: 'string' }, lot: { type: 'string' }, lots: { type: 'string' },
  week: { type: 'string' }, 'window-days': { type: 'string', default: '3' }, 'json-only': { type: 'boolean', default: false },
} });
if (!o.server === !o.url) { console.error('give exactly one of --server <dist/index.js> or --url <https://host/api/mcp>'); process.exit(2); }

export function isoWeek(d = new Date()) { // ISO-8601 week number
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}
export function pickLot(lots, week) { return lots[week % lots.length]; }

const client = new Client({ name: 'lotzero-crew-drill', version: '0.1.0' });
try {
  await client.connect(o.server
    ? new StdioClientTransport({ command: 'node', args: [o.server] })
    : new StreamableHTTPClientTransport(new URL(o.url)));
} catch (e) {
  console.error(`cannot connect to lotzero-mcp (${o.server ?? o.url}): ${e.message}`);
  process.exit(3);
}

const failures = [];
// One call; never throws. Returns the parsed payload or null and records the failure.
async function call(name, args) {
  const t0 = performance.now();
  try {
    const r = await client.callTool({ name, arguments: args });
    const wallMs = Math.round(performance.now() - t0);
    const text = r.content?.find((c) => c.type === 'text')?.text;
    if (r.isError) throw new Error(text ?? 'tool returned isError');
    const data = r.structuredContent ?? (text ? JSON.parse(text) : null);
    if (data === null) throw new Error('empty result');
    return { data, wallMs };
  } catch (e) {
    failures.push({ tool: name, args, error: String(e.message ?? e) });
    return null;
  }
}

const lots = o.lots ? o.lots.split(',') : DEFAULT_LOTS;
const week = o.week ? Number(o.week) : isoWeek();
const tlc = o.lot ?? pickLot(lots, week);
const reason = o.lot ? 'given with --lot' : `ISO week ${week} mod ${lots.length} of [${lots.join(', ')}]`;

const trace = await call('trace_lot', { tlc, direction: 'both' });
const scope = await call('scope_shrink', { tlc, windowDays: Number(o['window-days']) });
const sheet = await call('export_fda_sheet', { tlc, format: 'xlsx' });
const epcis = await call('export_epcis', { tlc });
const gaps = await call('list_data_gaps', {});

// Supplier check: one list_data_gaps per partner (the Crew skill fans these out as parallel worker subagents).
const gapList = Array.isArray(gaps?.data) ? gaps.data : (gaps?.data?.gaps ?? []);
const partnerIds = [...new Set(gapList.map((g) => g.partnerId).filter(Boolean))].sort();
const suppliers = await Promise.all(partnerIds.map(async (partnerId) => {
  const r = await call('list_data_gaps', { partnerId });
  const g = Array.isArray(r?.data) ? r.data : (r?.data?.gaps ?? []);
  return { partnerId, gapCount: r ? g.length : null, ok: !!r };
}));
await client.close();

const t = trace?.data;
const fwd = (t?.locations ?? []).filter((l) => l.side === 'forward');
const byKind = {};
for (const g of gapList) byKind[g.kind] = (byKind[g.kind] ?? 0) + 1;
const report = {
  generatedAt: new Date().toISOString(),
  lot: { tlc, reason },
  timeToTrace: t ? { engineMs: t.durationMs, wallMs: trace.wallMs, truncated: t.truncated } : null,
  trace: t ? {
    lots: t.lots.length, locations: t.locations.length, affectedLocations: fwd.length,
    lotTlcs: t.lots.map((l) => l.tlc), locationNames: t.locations.map((l) => `${l.name}${l.side === 'forward' ? ' (affected)' : ''}`),
    massBalanceFlags: (t.massBalance ?? []).filter((r) => r.flagged).length,
  } : null,
  scopeShrink: scope?.data ? { windowDays: scope.data.windowDays, lotLevel: scope.data.lotLevel, skuLevel: scope.data.skuLevel, shrinkPct: scope.data.shrinkPct } : null,
  files: {
    fdaSheet: sheet?.data ? { fileName: sheet.data.fileName, rowCount: sheet.data.rowCount, generationMs: sheet.data.generationMs, url: sheet.data.url ?? null } : null,
    epcis: epcis?.data ? { eventCount: epcis.data.eventCount, generationMs: epcis.data.generationMs } : null,
  },
  gaps: { count: gapList.length, byKind, partners: suppliers },
  failures,
};
const n = (v) => (v === null || v === undefined ? 'n/a' : v);
const md = [
  `# Mock-recall drill: ${tlc}`, '',
  `Generated ${report.generatedAt}. Lot chosen by: ${reason}.`, '',
  '## Time to trace',
  t ? `- Engine \`durationMs\`: **${t.durationMs} ms** (trace_lot, direction both)\n- Wall-clock round trip: ${trace.wallMs} ms\n- Truncated: ${t.truncated}` : '- FAILED (see Failures)', '',
  '## Affected',
  t ? `- Lots: ${report.trace.lots} (${report.trace.lotTlcs.join(', ')})\n- Locations: ${report.trace.locations}, of which forward/affected: ${report.trace.affectedLocations}\n- Locations: ${report.trace.locationNames.join('; ')}\n- Mass-balance flags: ${report.trace.massBalanceFlags}` : '- not available', '',
  '## Scope shrink',
  scope?.data ? `- Window ${scope.data.windowDays} d: lot-level ${scope.data.lotLevel.lbs} lb / ${scope.data.lotLevel.stores} stores vs SKU-level ${scope.data.skuLevel.lbs} lb / ${scope.data.skuLevel.stores} stores\n- Shrink: ${scope.data.shrinkPct.toFixed?.(1) ?? scope.data.shrinkPct}%` : '- FAILED (see Failures)', '',
  '## Files',
  `- FDA sheet (xlsx): ${sheet?.data ? `${n(sheet.data.fileName)}, ${n(sheet.data.rowCount)} rows, ${n(sheet.data.generationMs)} ms${sheet.data.url ? `, ${sheet.data.url}` : ''}` : 'FAILED'}`,
  `- EPCIS: ${epcis?.data ? `${n(epcis.data.eventCount)} events, ${n(epcis.data.generationMs)} ms` : 'FAILED'}`, '',
  '## Data gaps',
  gaps ? `- Total: ${gapList.length} (${Object.entries(byKind).map(([k, v]) => `${k}: ${v}`).join(', ') || 'none'})` : '- FAILED (see Failures)',
  ...suppliers.map((s) => `- Partner ${s.partnerId}: ${s.ok ? `${s.gapCount} gap(s)` : 'check FAILED'}`), '',
  '## Failures',
  ...(failures.length ? failures.map((f) => `- ${f.tool} ${JSON.stringify(f.args)}: ${f.error}`) : ['- none']), '',
].join('\n');

if (!o['json-only']) console.log(md);
console.log('```json\n' + JSON.stringify(report, null, 2) + '\n```');
process.exit(failures.length ? 1 : 0);
