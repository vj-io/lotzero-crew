// Record lines the Recall Warden ends each cron run with (contract: README "Dashboard data",
// agents/recall-warden.json rule 6, skills/mock-recall-drill/SKILL.md step 7).
//
//   LZ-DRILL1|<tlc>|<engineMs>|<lots>|<locations>|<shrinkPct>|<gaps>|<ok|failed>
//   LZ-RADAR1|<newReports>|<matches>|<ok|failed>
//
// A number the run could not get from a tool is written as "-" and parsed to null.
// The line is read from a cron run's `summary` (GET /api/crons/history), which Crew cuts to
// a short length but keeps the end of the final non-blank line
// (KiroCrew src/kiro_crew/cron_history.py `truncate_summary` / `_outcome_tail`, commit 4889ed556a9f0b8b43b15ed3b4f0509329efc6f1).

export type DrillRecord = {
  tlc: string;
  engineMs: number | null;
  lots: number | null;
  locations: number | null;
  shrinkPct: number | null;
  gaps: number | null;
  ok: boolean;
};
export type RadarRecord = { newReports: number | null; matches: number | null; ok: boolean };

function num(s: string): number | null | undefined {
  const t = s.trim();
  if (t === '-') return null;
  if (!/^\d+(\.\d+)?$/.test(t)) return undefined; // undefined = malformed
  return Number(t);
}

function lastLine(text: string, tag: string): string[] | null {
  const re = new RegExp(`${tag}\\|([^\\n\`]+)`, 'g');
  let found: string | null = null;
  for (const m of text.matchAll(re)) found = m[1];
  return found === null ? null : found.split('|').map((p) => p.trim());
}

function status(s: string): boolean | undefined {
  return s === 'ok' ? true : s === 'failed' ? false : undefined;
}

export function parseDrill(summary: string | null | undefined): DrillRecord | null {
  const f = lastLine(summary ?? '', 'LZ-DRILL1');
  if (!f || f.length !== 7 || !f[0]) return null;
  const n = f.slice(1, 6).map(num);
  const ok = status(f[6]);
  if (n.some((x) => x === undefined) || ok === undefined) return null;
  const [engineMs, lots, locations, shrinkPct, gaps] = n as (number | null)[];
  return { tlc: f[0], engineMs, lots, locations, shrinkPct, gaps, ok };
}

export function parseRadar(summary: string | null | undefined): RadarRecord | null {
  const f = lastLine(summary ?? '', 'LZ-RADAR1');
  if (!f || f.length !== 3) return null;
  const n = f.slice(0, 2).map(num);
  const ok = status(f[2]);
  if (n.some((x) => x === undefined) || ok === undefined) return null;
  return { newReports: n[0] as number | null, matches: n[1] as number | null, ok };
}
