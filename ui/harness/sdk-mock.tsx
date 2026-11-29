// Mock of the host SDK for the plain-Vite preview. Data below is MOCK, not from a real drill.
export const useAppApi = () => ({
  get: async () => ({
    drills: [
      { date: '2026-11-02', tlc: 'TLC-CSK-0931', engineMs: 41, lots: 9, locations: 14, shrinkPct: 62.5, gaps: 4, ok: true },
      { date: '2026-11-09', tlc: 'TLC-GDK-0644', engineMs: 38, lots: 7, locations: 12, shrinkPct: 58.1, gaps: 4, ok: true },
      { date: '2026-11-16', tlc: 'TLC-SRM-0277', engineMs: 52, lots: 8, locations: 13, shrinkPct: 60.0, gaps: 3, ok: true },
      { date: '2026-11-23', tlc: 'TLC-ROM-0412', engineMs: 45, lots: 11, locations: 19, shrinkPct: 64.2, gaps: 3, ok: true },
    ],
    partners: [{ partnerId: 'partner-fernhollow', count: 2, kinds: ['no_upstream_events'] }, { partnerId: 'partner-coldharbour', count: 1, kinds: ['missing_ship'] }],
    radar: { checkedAt: '2026-11-24T08:00:00-08:00', newReports: 3, matches: 0 },
  }),
});
