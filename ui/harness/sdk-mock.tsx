// Mock of the host SDK for the plain-Vite preview. Everything below is MOCK data, not from a real drill.
// It serves the two routes the page reads, with the response shapes read from KiroCrew
// (commit 4889ed556a9f0b8b43b15ed3b4f0509329efc6f1):
//   GET /api/crons                       -> { jobs: [...] }   src/kiro_crew/dashboard/handlers/cron_board.py
//   GET /api/crons/history?job_id=&limit -> { runs, total }   src/kiro_crew/dashboard/handlers/cron_runs.py
// Pick a scenario with ?scenario=sample (default) | empty | norecord | unregistered | error | forbidden.
const scenario = new URLSearchParams(window.location.search).get('scenario') ?? 'sample';
const T0 = Date.UTC(2026, 10, 2, 7, 0) / 1000; // Mon 2026-11-02 07:00 UTC
const DAY = 86400;

const job = (id: string, name: string, extra: object = {}) => ({
  id, name: `lotzero-crew/${name}`, app: 'lotzero-crew', enabled: true, last_status: 'success',
  last_run_ts: null, next_run_ts: T0 + 28 * DAY, last_error: null, ...extra,
});

const drill = [
  ['TLC-CSK-0931', '41.20', 9, 14, '62.5', 4, 'ok'],
  ['TLC-GDK-0644', '38.05', 7, 12, '58.1', 4, 'ok'],
  ['TLC-SRM-5268', '-', '-', '-', '-', '-', 'failed'],
  ['TLC-SRM-0277', '52.90', 8, 13, '60.0', 3, 'ok'],
  ['TLC-ROM-0412', '45.31', 11, 19, '64.2', 3, 'ok'],
];
const drillRuns = drill.map((d, i) => ({
  run_id: `d${i}`, job_id: 'job-drill', trigger: 'scheduled', started_at: T0 + i * 7 * DAY,
  status: d[6] === 'ok' ? 'success' : 'failure',
  summary: `Drill report saved to memory.\nLZ-DRILL1|${d.join('|')}`,
})).reverse(); // Crew returns newest first

const radarRuns = [
  { run_id: 'r1', job_id: 'job-radar', trigger: 'scheduled', started_at: T0 + 27 * DAY + 3600, status: 'success', summary: 'Radar done, nothing to trace.\nLZ-RADAR1|3|0|ok' },
  { run_id: 'r0', job_id: 'job-radar', trigger: 'scheduled', started_at: T0 + 26 * DAY + 3600, status: 'success', summary: 'Radar done.\nLZ-RADAR1|1|0|ok' },
];

function fail(status: number, path: string, body: string): never {
  throw Object.assign(new Error(`API ${status}: ${body}`), { name: 'AppApiError', status, body, path });
}

export const useAppApi = () => ({
  get: async (path: string) => {
    const u = new URL(path, 'http://localhost');
    if (u.pathname === '/api/crons') {
      if (scenario === 'forbidden') fail(403, path, '{"error":"app token out of scope"}');
      if (scenario === 'unregistered') return { jobs: [] };
      return { jobs: [job('job-drill', 'weekly-mock-recall-drill', { last_run_ts: T0 + 28 * DAY - 7 * DAY }), job('job-radar', 'daily-radar-watch', { next_run_ts: T0 + 28 * DAY + 3600 })], server_tz: 'UTC' };
    }
    if (u.pathname === '/api/crons/history') {
      const id = u.searchParams.get('job_id');
      if (scenario === 'error') fail(503, path, 'history store unavailable');
      if (scenario === 'empty') return { runs: [], total: 0 };
      if (scenario === 'norecord') return { runs: [{ run_id: 'x', job_id: id, trigger: 'scheduled', started_at: T0, status: 'success', summary: 'Report saved to memory.' }], total: 1 };
      const runs = id === 'job-drill' ? drillRuns : radarRuns;
      return { runs, total: runs.length };
    }
    return fail(404, path, 'not found');
  },
});
