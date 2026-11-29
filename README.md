# LOT ZERO · Recall Warden (`lotzero-crew`)

A Kiro Crew app for a food-safety QA manager: a weekly mock-recall drill, a parallel supplier data-gap check and a daily openFDA radar watch, all running on the `lotzero-mcp` traceability tools. It never sends or files anything; every outward action is a draft for a human.

Main project: LOT ZERO, `<link to the main repo: add before submission>`.

## Install (one command, then enable)

```bash
kirocrew app install <path-to-this-repo or git URL>
kirocrew app enable lotzero-crew
```

Install runs `setup.onInstall` (`cd ui && npm install && npm run build`); the built `ui/dist/` is also committed. Third-party apps are disabled until you enable them, and enabling shows Crew's trust dialog. Enabling registers the two crons.

## Configure the MCP connection

Crew's relative-path resolution for `mcpServers` args is unverified, so use an absolute path. Either edit `app.json` or run the helper (rewrites `mcpServers.lotzero`):

```bash
# (a) stdio, local build of the main repo (pnpm --filter @lotzero/mcp-server build first)
node scripts/configure.mjs /abs/path/to/lot-zero/packages/mcp-server/dist/index.js
# (b) remote, the deployed app's Streamable HTTP endpoint
node scripts/configure.mjs --url https://<host>/api/mcp
```

The remote form writes `"mcpServers": {"lotzero": {"url": "..."}}`. The manifest docs list `url` as a valid `mcpServers` field, and the MCP-tools page says remote servers are supported, but neither says the transport is Streamable HTTP, so (b) is unverified against Crew. Re-run `kirocrew app update lotzero-crew` (or reinstall) after changing `app.json`, then validate with `node scripts/validate-manifest.mjs`.

## Crew features used

- **App**: `app.json` bundles 2 agents, 3 skills, the MCP server, 2 crons and a dashboard page.
- **Cron schedule**: `weekly-mock-recall-drill` (Mondays 07:00) and `daily-radar-watch` (08:00 daily), both routed to the `recall-warden` agent.
- **Parallel subagents**: the `supplier-gap-check` skill has the Warden spawn one `supplier-worker` per trading partner through `@kirocrew-core` and consolidate their replies.
- **MCP tools**: `lotzero` server exposing `trace_lot`, `scope_shrink`, `export_fda_sheet`, `export_epcis`, `list_data_gaps`, `openfda_search`, `ingest_edi`.
- **Skills**: `mock-recall-drill`, `supplier-gap-check`, `draft-recall-notice` (directories with `SKILL.md`, trigger words).
- **App-scoped memory**: `permissions.memory: "app-scoped"`; the Warden saves each run's summary to rotate lots and avoid re-reporting gaps.
- **Dashboard**: React page at `/apps/lotzero-crew` (drill history, time-to-trace trend, gaps by partner, last radar check).

## Try the drill without Crew

`scripts/drill.mjs` runs the same logic as the skill with `@modelcontextprotocol/sdk` (pinned 1.32.2):

```bash
npm install
node scripts/drill.mjs --server /abs/path/to/lot-zero/packages/mcp-server/dist/index.js   # stdio
node scripts/drill.mjs --url https://<host>/api/mcp                                       # HTTP
```

Options: `--lot TLC-...` (skip rotation), `--lots a,b,c`, `--week N`, `--window-days 3`, `--json-only`. Exit code 1 if any tool call failed.

The lot rotation is deterministic: ISO week number modulo the candidate list (default: the demo tenant's `TLC-CSK-0931`, `TLC-GDK-0644`, `TLC-SRM-0277`, `TLC-ROM-0412`). There is no list-lots tool, so change the list in the skill or pass `--lots`.

## Sample drill report

Produced 2026-11-30 (local time; generated 2026-11-29T23:03Z) by `node scripts/drill.mjs --server <lot-zero>/packages/mcp-server/dist/index.js --week 49` against the main repo's seed tenant over stdio. Real tool output, copied unedited. The drill CLI ran on the `lotzero-mcp` build that existed at that moment; the first run an hour earlier had three tools unimplemented and reported them under Failures, which is the behaviour the report promises.

Note: this lot's trace reached only 4 lots and no forward locations (the seed has no downstream events for the finished kit lots), so lot-level scope is 0 lb and the shrink reads 100%. That is the engine's answer for this lot, not a bug in the drill; `--lot TLC-ROM-0412` gives the patient-zero trace.

> # Mock-recall drill: TLC-GDK-0644
>
> Generated 2026-11-29T23:03:47.491Z. Lot chosen by: ISO week 49 mod 4 of [TLC-CSK-0931, TLC-GDK-0644, TLC-SRM-0277, TLC-ROM-0412].
>
> ## Time to trace
> - Engine `durationMs`: **22.6 ms** (trace_lot, direction both)
> - Wall-clock round trip: 74 ms
> - Truncated: false
>
> ## Affected
> - Lots: 4 (TLC-GDK-0644, TLC-CAR-7073, TLC-GRL-0990, TLC-ROM-0412)
> - Locations: 4, of which forward/affected: 0
> - Locations: Ashgrove Farm; Marrow Field; Coldharbour Cooling; Hollow Creek Plant 1
> - Mass-balance flags: 1
>
> ## Scope shrink
> - Window 3 d: lot-level 0 lb / 0 stores vs SKU-level 42210 lb / 40 stores
> - Shrink: 100.0%
>
> ## Files
> - FDA sheet (xlsx): lotzero_fda_TLC-GDK-0644_20261129T230347Z.xlsx, 18 rows, 46.48 ms
> - EPCIS: 15 events, 8.91 ms
>
> ## Data gaps
> - Total: 53 (orphan_lot: 1, missing_ship: 2, no_upstream_events: 49, mass_balance: 1)
> - Partner tp-coldharbour-cooling: 1 gap(s)
> - Partner tp-fernhollow-root-co: 49 gap(s)
>
> ## Failures
> - none

## Status

Verified on this machine:
- `node scripts/validate-manifest.mjs` passes against the documented install rules (name regex, semver, required fields, relative in-root paths, cron shape, skills have `SKILL.md`, agent files parse). It also fails on a deliberately broken manifest, so it can fail.
- `cd ui && npm run build` produces `ui/dist/index.mjs` with `react`, `react-dom`, `react/jsx-runtime`, `lucide-react` and `@kirocrew/app-sdk*` left external.
- The dashboard component renders in a plain Vite harness (`cd ui && npm run harness`) with the SDK mocked. That preview uses mock data and says nothing about real drills.
- `scripts/drill.mjs` ran end to end against the real `lotzero-mcp` stdio build (exit 0, all five tool calls plus per-partner `list_data_gaps` succeeded). It was not run over HTTP (`--url`) and `ingest_edi` / `openfda_search` are not exercised by it.

Needs a live Crew run (not installed here, nothing below is verified):
- That Crew accepts this manifest (`ui.entry` is written relative to `ui/`, following the docs' examples) and loads the agents' `@lotzero` and `@kirocrew-core` tool selectors; the docs only show `@kirocrew-core`.
- The cron-fired agent turns, the parallel `supplier-worker` fan-out (`spawn_run` parameters are not fully documented) and memory saves.
- The dashboard data source: the page reads `GET /api/apps/lotzero-crew/state`, which this app does not serve (no backend ships). Without it the page shows a "no history source" message and points to the Warden's memory. Drill history is therefore not yet visible in the UI; a small backend, or a documented memory read API, is needed.
- The SDK components' exact props (`Card`, `CardTitle`, `Btn`) are typed from the docs' example only.

## Docs this was built against (checked 2026-11-30)

- Apps: https://kiro.dev/docs/crew/apps.md and https://kiro.dev/docs/crew/apps/manifest
- Build your first app (Vite externals, skill front matter): https://kiro.dev/docs/crew/apps/build-first-app
- UI SDK: https://kiro.dev/docs/crew/apps/sdk
- Cron: https://kiro.dev/docs/crew/features/cron (manifest `crons` shape taken from the manifest page)
- Subagents: https://kiro.dev/docs/crew/features/subagents
- MCP tools: https://kiro.dev/docs/crew/capabilities/mcp-tools

MIT licensed, see `LICENSE`.
