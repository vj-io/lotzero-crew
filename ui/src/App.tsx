import { useEffect, useState } from 'react';
import { useAppApi } from '@kirocrew/app-sdk';
import { Card, CardTitle } from '@kirocrew/app-sdk/ui';
import { parseDrill, parseRadar, type DrillRecord, type RadarRecord } from './records';

// Data sources. Both paths sit under the `/api/crons` prefix, which is the only entry app.json
// `permissions.api` needs for this page.
//
// GET /api/crons
//   Docs: https://kiro.dev/docs/crew/apps/sdk.md, "Cron jobs" (`listCrons()`), and
//   https://kiro.dev/docs/crew/apps/manifest.md, "Permissions" (`permissions.api`).
//   Source: KiroCrew src/kiro_crew/dashboard/server_runtime/mcp_routes.py (route),
//   src/kiro_crew/dashboard/handlers/cron_board.py `_jobs_response` (response `{ jobs: [...] }`;
//   an app token sees only jobs it owns; row fields id, name, app, enabled, last_run_ts,
//   last_status, next_run_ts, last_error), commit 4889ed556a9f0b8b43b15ed3b4f0509329efc6f1.
//   A manifest cron is registered as "<app>/<cron name>"
//   (src/kiro_crew/apps/bridges_crons.py `_cron_defs_from_manifest`, same commit).
//
// GET /api/crons/history?job_id=<id>&limit=<n>
//   Source: mcp_routes.py (route), src/kiro_crew/dashboard/handlers/cron_runs.py
//   `api_cron_history_all` (response `{ runs: [...], total }`; an app token gets only runs of its own
//   jobs), src/kiro_crew/cron_history.py `CronRunRecord` (run_id, started_at in epoch seconds,
//   status, summary, trigger), same commit. The docs name no history route, so this one is
//   source-confirmed only.
//
// Crew has no route that reads app-scoped memory (README, "Dashboard data"), so memory is not read.
const CRONS_PATH = '/api/crons';
const HISTORY_PATH = '/api/crons/history';
const APP_NAME = 'lotzero-crew';
const DRILL_JOB = 'weekly-mock-recall-drill';
const RADAR_JOB = 'daily-radar-watch';
const HISTORY_LIMIT = 50;

type Job = { id: string; name: string; app?: string | null; enabled?: boolean; last_run_ts?: number | null; last_status?: string | null; next_run_ts?: number | null; last_error?: string | null };
type Run = { run_id?: string; started_at?: number; status?: string; summary?: string; trigger?: string };
type Fail = { path: string; status: number | null; message: string };
type Section<T> = { ok: true; value: T } | { ok: false; fail: Fail };

type DrillRow = { run: Run; rec: DrillRecord | null };
type RadarRow = { run: Run; rec: RadarRecord | null };
type Loaded = {
  jobs: Section<{ drill: Job | null; radar: Job | null }>;
  drills?: Section<DrillRow[]>;
  radar?: Section<RadarRow[]>;
};

function toFail(path: string, e: unknown): Fail {
  const x = e as { status?: unknown; message?: unknown } | null;
  const status = typeof x?.status === 'number' ? x.status : null;
  return { path, status, message: String(x?.message ?? e) };
}

function when(ts: number | null | undefined): string {
  return typeof ts === 'number' && ts > 0 ? new Date(ts * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'unknown time';
}

function findJob(jobs: Job[], name: string): Job | null {
  return jobs.find((j) => (j.app ?? APP_NAME) === APP_NAME && (j.name === name || j.name === `${APP_NAME}/${name}`)) ?? null;
}

const fmt = (n: number | null, digits = 0) => (n === null ? 'n/a' : n.toFixed(digits));

function Trend({ rows }: { rows: { engineMs: number }[] }) {
  if (rows.length < 2) return <p style={{ opacity: 0.7 }}>Need two drills with a measured time for a trend.</p>;
  const w = 320, h = 80, max = Math.max(...rows.map((d) => d.engineMs), 1);
  const pts = rows.map((d, i) => `${(i / (rows.length - 1)) * w},${h - (d.engineMs / max) * (h - 8) - 4}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={`Time to trace in ms over ${rows.length} drills, latest ${rows[rows.length - 1].engineMs}`}>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function ErrorBody({ fail, what }: { fail: Fail; what: string }) {
  return (
    <p role="alert">
      Could not read {what}: <code>GET {fail.path}</code> failed{fail.status !== null ? <> with HTTP status <strong>{fail.status}</strong></> : <> before an HTTP status was returned</>}. {fail.message}
    </p>
  );
}

export default function App() {
  const api = useAppApi();
  const [data, setData] = useState<Loaded | null>(null);

  useEffect(() => {
    let live = true;
    const get = async <T,>(path: string): Promise<Section<T>> => {
      try { return { ok: true, value: (await api.get(path)) as T }; } catch (e) { return { ok: false, fail: toFail(path, e) }; }
    };
    (async () => {
      const list = await get<{ jobs?: Job[] }>(CRONS_PATH);
      if (!list.ok) return live && setData({ jobs: list });
      if (!Array.isArray(list.value?.jobs)) return live && setData({ jobs: { ok: false, fail: { path: CRONS_PATH, status: null, message: 'The response has no "jobs" list.' } } });
      const drill = findJob(list.value.jobs, DRILL_JOB);
      const radar = findJob(list.value.jobs, RADAR_JOB);
      const history = async (job: Job | null): Promise<Section<Run[]> | undefined> => {
        if (!job) return undefined;
        const path = `${HISTORY_PATH}?job_id=${encodeURIComponent(job.id)}&limit=${HISTORY_LIMIT}`;
        const r = await get<{ runs?: Run[] }>(path);
        if (!r.ok) return r;
        return Array.isArray(r.value?.runs) ? { ok: true, value: r.value.runs } : { ok: false, fail: { path, status: null, message: 'The response has no "runs" list.' } };
      };
      const [d, r] = await Promise.all([history(drill), history(radar)]);
      const byTime = (a: Run, b: Run) => (a.started_at ?? 0) - (b.started_at ?? 0);
      const drills: Section<DrillRow[]> | undefined = d && (d.ok ? { ok: true, value: [...d.value].sort(byTime).map((run) => ({ run, rec: parseDrill(run.summary) })) } : d);
      const radars: Section<RadarRow[]> | undefined = r && (r.ok ? { ok: true, value: [...r.value].sort(byTime).map((run) => ({ run, rec: parseRadar(run.summary) })) } : r);
      if (live) setData({ jobs: { ok: true, value: { drill, radar } }, drills, radar: radars });
    })();
    return () => { live = false; };
  }, []);

  return (
    <div style={{ display: 'grid', gap: 16, padding: 16, maxWidth: 960 }}>
      <h1 style={{ margin: 0 }}>LOT ZERO · Recall Warden</h1>
      <p style={{ margin: 0, opacity: 0.8 }}>Drafts only. The Warden never sends or files anything.</p>
      {!data && <Card><CardTitle>Loading</CardTitle><p>Reading the app's scheduled jobs and their run history...</p></Card>}
      {data && !data.jobs.ok && <Card><CardTitle>Cannot read the scheduled jobs</CardTitle><ErrorBody fail={data.jobs.fail} what="the app's scheduled jobs" /></Card>}
      {data && data.jobs.ok && (
        <>
          <DrillSection job={data.jobs.value.drill} section={data.drills} />
          <RadarSection job={data.jobs.value.radar} section={data.radar} />
          <p style={{ margin: 0, opacity: 0.7, fontSize: 12 }}>
            Source: this app's scheduled jobs and their run results (<code>{CRONS_PATH}</code>). Crew gives apps no route to read memory, so only what a scheduled run reported appears here. Drills run in chat are not listed.
          </p>
        </>
      )}
    </div>
  );
}

function NotRegistered({ name }: { name: string }) {
  return <p>The scheduled job <code>{APP_NAME}/{name}</code> is not registered. Enabling the app registers it (App Store → LOT ZERO · Recall Warden → Enable). If the app is already enabled, disable and enable it again.</p>;
}

function DrillSection({ job, section }: { job: Job | null; section?: Section<DrillRow[]> }) {
  if (!job) return <Card><CardTitle>Drill history</CardTitle><NotRegistered name={DRILL_JOB} /></Card>;
  if (!section) return null;
  if (!section.ok) return <Card><CardTitle>Drill history</CardTitle><ErrorBody fail={section.fail} what="the drill history" /></Card>;
  const rows = section.value;
  const recs = rows.flatMap((r) => (r.rec ? [{ run: r.run, rec: r.rec }] : []));
  const last = recs[recs.length - 1];
  const unreadable = rows.length - recs.length;
  if (recs.length === 0) {
    return (
      <Card>
        <CardTitle>Drill history</CardTitle>
        <p>No drill history yet. {rows.length === 0 ? `The job ${job.name} has not run.` : `The job ${job.name} has ${rows.length} recorded run(s), but none ended with a drill record line (runs from before the record was added, or a run that failed early).`}</p>
        <p>To run a drill now, start the job <code>{job.name}</code> from Crew's Schedule page. The next scheduled run is {when(job.next_run_ts)}. A drill run in chat is not recorded here.</p>
        {job.last_error ? <p>Last error reported by the job: {job.last_error}</p> : null}
      </Card>
    );
  }
  const timed = recs.flatMap((r) => (r.rec.engineMs === null ? [] : [{ engineMs: r.rec.engineMs }]));
  return (
    <>
      <Card>
        <CardTitle>Last drill</CardTitle>
        <p>
          <code>{last.rec.tlc}</code> on {when(last.run.started_at)}: <strong>{fmt(last.rec.engineMs, 2)} ms</strong> to trace, {fmt(last.rec.lots)} lots, {fmt(last.rec.locations)} locations, shrink {fmt(last.rec.shrinkPct, 1)}%, {fmt(last.rec.gaps)} gaps{last.rec.ok && last.run.status !== 'failure' ? '' : ' (some calls failed)'}.
        </p>
      </Card>
      <Card><CardTitle>Time-to-trace trend (engine ms)</CardTitle><Trend rows={timed} /></Card>
      <Card>
        <CardTitle>Drill history ({recs.length})</CardTitle>
        <table style={{ width: '100%', textAlign: 'left' }}>
          <thead><tr><th>Run</th><th>Lot</th><th>ms</th><th>Lots</th><th>Locations</th><th>Shrink %</th><th>Gaps</th><th>Result</th></tr></thead>
          <tbody>
            {[...recs].reverse().map(({ run, rec }, i) => (
              <tr key={run.run_id ?? i}>
                <td>{when(run.started_at)}</td><td><code>{rec.tlc}</code></td><td>{fmt(rec.engineMs, 2)}</td><td>{fmt(rec.lots)}</td><td>{fmt(rec.locations)}</td><td>{fmt(rec.shrinkPct, 1)}</td><td>{fmt(rec.gaps)}</td><td>{rec.ok ? 'ok' : 'some calls failed'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {unreadable > 0 && <p style={{ opacity: 0.7 }}>{unreadable} other run(s) of this job carry no drill record line and are not listed. The newest {HISTORY_LIMIT} runs are read.</p>}
      </Card>
    </>
  );
}

function RadarSection({ job, section }: { job: Job | null; section?: Section<RadarRow[]> }) {
  if (!job) return <Card><CardTitle>Last radar check</CardTitle><NotRegistered name={RADAR_JOB} /></Card>;
  if (!section) return null;
  if (!section.ok) return <Card><CardTitle>Last radar check</CardTitle><ErrorBody fail={section.fail} what="the radar history" /></Card>;
  const rows = section.value;
  const latest = rows[rows.length - 1];
  if (!latest) {
    return <Card><CardTitle>Last radar check</CardTitle><p>No radar check yet. The job <code>{job.name}</code> has not run. The next scheduled run is {when(job.next_run_ts)}.</p></Card>;
  }
  const lastRec = [...rows].reverse().find((r) => r.rec);
  return (
    <Card>
      <CardTitle>Last radar check</CardTitle>
      <p>
        Latest run: {when(latest.run.started_at)}, status <strong>{latest.run.status ?? 'unknown'}</strong>.{' '}
        {latest.rec
          ? <>{fmt(latest.rec.newReports)} new report(s), {fmt(latest.rec.matches)} possible match(es){latest.rec.ok ? '' : ' (some calls failed)'}.</>
          : 'That run ended without a radar record line, so the report and match counts are not known.'}
      </p>
      {!latest.rec && lastRec?.rec && <p>Last run with a record ({when(lastRec.run.started_at)}): {fmt(lastRec.rec.newReports)} new report(s), {fmt(lastRec.rec.matches)} possible match(es).</p>}
      {!latest.rec && !lastRec && <p>No run of this job has carried a radar record line yet.</p>}
    </Card>
  );
}
