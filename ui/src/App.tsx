import { useEffect, useState } from 'react';
import { useAppApi } from '@kirocrew/app-sdk';
import { Card, CardTitle, Btn } from '@kirocrew/app-sdk/ui';

const STATE_PATH = '/api/apps/lotzero-crew/state'; // must be covered by permissions.api in app.json

type Drill = { date: string; tlc: string; engineMs: number; lots: number; locations: number; shrinkPct: number; gaps: number; ok: boolean };
type PartnerGaps = { partnerId: string; count: number; kinds: string[] };
type State = { drills: Drill[]; partners: PartnerGaps[]; radar?: { checkedAt: string; newReports: number; matches: number } };

function isState(x: unknown): x is State {
  const s = x as State | null;
  return !!s && Array.isArray(s.drills) && Array.isArray(s.partners);
}

function Trend({ drills }: { drills: Drill[] }) {
  if (drills.length < 2) return <p style={{ opacity: 0.7 }}>Need two drills for a trend.</p>;
  const w = 320, h = 80, max = Math.max(...drills.map((d) => d.engineMs), 1);
  const pts = drills.map((d, i) => `${(i / (drills.length - 1)) * w},${h - (d.engineMs / max) * (h - 8) - 4}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={`Time to trace in ms over ${drills.length} drills, latest ${drills[drills.length - 1].engineMs}`}>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export default function App() {
  const api = useAppApi();
  const [state, setState] = useState<State | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.get(STATE_PATH).then((r) => (isState(r) ? setState(r) : setErr('State endpoint returned an unexpected shape.'))).catch((e) => setErr(String(e?.message ?? e)));
  }, []);

  const last = state?.drills[state.drills.length - 1];
  return (
    <div style={{ display: 'grid', gap: 16, padding: 16, maxWidth: 960 }}>
      <h1 style={{ margin: 0 }}>LOT ZERO · Recall Warden</h1>
      <p style={{ margin: 0, opacity: 0.8 }}>Drafts only. The Warden never sends or files anything.</p>
      {!state && (
        <Card>
          <CardTitle>{err ? 'No history source available' : 'Loading'}</CardTitle>
          <p>{err ?? 'Reading drill history...'}</p>
          {err && <p>Ask the Recall Warden in chat: "show the drill history from memory". Drill history lives in app-scoped memory; this page shows it when a state endpoint is provided.</p>}
        </Card>
      )}
      {state && (
        <>
          <Card>
            <CardTitle>Last drill</CardTitle>
            {last ? <p><code>{last.tlc}</code> on {last.date}: <strong>{last.engineMs} ms</strong> to trace, {last.lots} lots, {last.locations} locations, shrink {last.shrinkPct.toFixed(1)}%, {last.gaps} gaps{last.ok ? '' : ' (some calls failed)'}.</p> : <p>No drill recorded yet.</p>}
          </Card>
          <Card><CardTitle>Time-to-trace trend (engine ms)</CardTitle><Trend drills={state.drills} /></Card>
          <Card>
            <CardTitle>Open data gaps by partner</CardTitle>
            {state.partners.length === 0 ? <p>None open.</p> : (
              <table style={{ width: '100%', textAlign: 'left' }}>
                <thead><tr><th>Partner</th><th>Gaps</th><th>Kinds</th></tr></thead>
                <tbody>{state.partners.map((p) => <tr key={p.partnerId}><td>{p.partnerId}</td><td>{p.count}</td><td>{p.kinds.join(', ')}</td></tr>)}</tbody>
              </table>
            )}
          </Card>
          <Card>
            <CardTitle>Last radar check</CardTitle>
            {state.radar ? <p>{state.radar.checkedAt}: {state.radar.newReports} new report(s), {state.radar.matches} possible match(es).</p> : <p>No radar check recorded yet.</p>}
          </Card>
        </>
      )}
    </div>
  );
}
