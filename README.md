# LOT ZERO · Recall Warden (`lotzero-crew`)

A Kiro Crew app for a food-safety QA manager: a weekly mock-recall drill, a parallel supplier data-gap check and a daily openFDA radar watch, all running on the `lotzero-mcp` traceability tools. It never sends or files anything; every outward action is a draft for a human.

Main project: [LOT ZERO](https://github.com/vj-io/lot-zero) — Find Patient Zero. Exorcise the recall. (Kiroween 2026, Frankenstein.)

## Install (one command, then enable)

```bash
kirocrew app install https://github.com/vj-io/lotzero-crew   # or a local path
kirocrew app enable lotzero-crew
```

The built `ui/dist/` is committed, so install runs no shell code (Kiro Crew 0.13.1 blocks a third-party app's manifest shell steps until the app is trusted). Third-party apps are disabled until you trust and enable them in the dashboard (App Store → LOT ZERO · Recall Warden → Enable); enabling registers the two crons. Rebuild the UI yourself with `cd ui && npm install && npm run build` after changing it.

## Configure the MCP connection

Crew's relative-path resolution for `mcpServers` args is unverified, so use an absolute path. Either edit `app.json` or run the helper (rewrites `mcpServers.lotzero`):

```bash
# (a) stdio, local build of the main repo (pnpm --filter @lotzero/mcp-server build first)
node scripts/configure.mjs /abs/path/to/lot-zero/packages/mcp-server/dist/index.js
# (b) remote, the deployed app's Streamable HTTP endpoint
node scripts/configure.mjs --url https://lot-zero.onrender.com/api/mcp   # the default in app.json: the live LOT ZERO deployment
```

The remote form writes `"mcpServers": {"lotzero": {"url": "..."}}`. Verified in Kiro Crew 0.13.1 on 30 Nov 2026: Crew mounts it over Streamable HTTP, and the Warden's cron runs called `trace_lot`, `scope_shrink` and `list_data_gaps` on the live endpoint. Crew registers an app's server as `<app>:<server>`, so agents must name it `@lotzero-crew:lotzero` (a plain `@lotzero` is logged as a dangling ref and never mounts). The gateway also logs `Refusing unusable backend URL https://lot-zero.onrender.com/api/mcp`: that check is for app *backends* (loopback only) and does not affect the MCP mount. Re-run `kirocrew app update lotzero-crew` (or reinstall) after changing `app.json`, then validate with `node scripts/validate-manifest.mjs`.

## Crew features used

- **App**: `app.json` bundles 2 agents, 3 skills, the MCP server, 2 crons and a dashboard page.
- **Cron schedule**: `weekly-mock-recall-drill` (Mondays 07:00) and `daily-radar-watch` (08:00 daily), both routed to the `recall-warden` agent.
- **Parallel subagents**: the `supplier-gap-check` skill has the Warden spawn one `supplier-worker` per trading partner through `@kirocrew-core` and consolidate their replies.
- **MCP tools**: `lotzero` server exposing `trace_lot`, `scope_shrink`, `export_fda_sheet`, `export_epcis`, `list_data_gaps`, `openfda_search`, `ingest_edi`, `hold_lists` (8 tools, the same server Kiro and the LOT ZERO app use).
- **Skills**: `mock-recall-drill`, `supplier-gap-check`, `draft-recall-notice` (directories with `SKILL.md`, trigger words).
- **Memory**: the Warden saves each run's one-line summary with `kirocrew-core` `learn_add` (Crew's lesson store) and reads it back with `memory_recall`. `permissions.memory: "app-scoped"` is declared but, in Crew 0.13.1, only shown in the install dialog.
- **Approvals**: the four read-only trace tools are pre-approved through the agent's `allowedTools`; exports, `resource_status`, worker spawns, `memory_recall` and `learn_add` go through the owner's approval bell (an unanswered approval in a cron run is denied after 180 s). Skills are mapped as `skill://` resources on the namespaced path.
- **Dashboard**: React page at `/apps/lotzero-crew` (drill history, time-to-trace trend, last radar check). See "Dashboard data" below.

## Dashboard data

The page at `/apps/lotzero-crew` reads only what Crew's app API supports. `permissions.api` lists one prefix, `/api/crons`, which covers both calls below.

| Item on the page | Where it comes from |
|---|---|
| Drill history table, last drill, time-to-trace trend | `GET /api/crons` finds the job `lotzero-crew/weekly-mock-recall-drill`; `GET /api/crons/history?job_id=<id>&limit=50` lists its runs. Each run's `summary` ends with a drill record line (below). The run time is the run's `started_at`. |
| Last radar check | The same two calls for `lotzero-crew/daily-radar-watch`: latest run time and status, plus the radar record line when present. |
| Job not registered, next scheduled run | `GET /api/crons` (`next_run_ts`, `last_error`). |

Citations:
- `GET /api/crons`: [SDK / API reference, "Cron jobs"](https://kiro.dev/docs/crew/apps/sdk.md) (`listCrons()`), and [Manifest reference, "Permissions"](https://kiro.dev/docs/crew/apps/manifest.md) (`permissions.api`, enforced today). Response shape `{ "jobs": [...] }`, one row per job with `id`, `name`, `app`, `last_run_ts`, `next_run_ts`, `last_error`: KiroCrew `src/kiro_crew/dashboard/handlers/cron_board.py` (`_jobs_response`) at commit `4889ed556a9f0b8b43b15ed3b4f0509329efc6f1`. For an app token the list holds only that app's own jobs, and a manifest cron is named `<app>/<cron name>` (`src/kiro_crew/apps/bridges_crons.py`, same commit).
- `GET /api/crons/history`: not in the docs. Confirmed in KiroCrew `src/kiro_crew/dashboard/server_runtime/mcp_routes.py` (route), `src/kiro_crew/dashboard/handlers/cron_runs.py` (`api_cron_history_all`: `{ "runs": [...], "total": n }`, an app sees only runs of its own jobs) and `src/kiro_crew/cron_history.py` (`CronRunRecord`: `run_id`, `started_at` in epoch seconds, `status`, `summary`), all at the same commit.
- `permissions.api`, `crons`, `ui.pages`: [Manifest reference](https://kiro.dev/docs/crew/apps/manifest.md), sections "Permissions", "Scheduling / crons", "Frontend UI". `useAppApi()` and its scoping: [SDK / API reference, "Dashboard UI - App SDK hooks"](https://kiro.dev/docs/crew/apps/sdk.md). The error's `status` field: KiroCrew `website/src/app-sdk/scopedApi.ts` (`AppApiError`), same commit.

### Why not memory

The drill history and radar results are also saved to app-scoped memory by the Warden, but the page does not read that memory. [Memory](https://kiro.dev/docs/crew/features/memory.md) describes no route a dashboard page can call, and in the KiroCrew source at the commit above `permissions.memory` is only shown in the install dialog (`src/kiro_crew/apps/permissions.py`). The `/api/memory/*` routes serve Crew's shared stores, not a per-app one, so reading them would be a guess about shape and would expose more than this app wrote. Instead the same run result that goes to memory also carries a record line, and the page reads that.

### Record lines (the shape the Warden must write)

The last line of the final reply of each scheduled run, nothing after it:

```
LZ-DRILL1|<tlc>|<engineMs>|<lots>|<locations>|<shrinkPct>|<gaps>|<ok|failed>
LZ-RADAR1|<newReports>|<matches>|<ok|failed>
```

Numbers are plain, copied from tool results. A number whose tool call failed is `-` (shown as n/a); `failed` as the last field marks a run where any call failed. Crew cuts a run's `summary` to 200 characters by default (setting `cron_history.cron_summary_cap`). Cutting is done by `truncate_summary` in KiroCrew `src/kiro_crew/cron_history.py` (commit `4889ed556a9f0b8b43b15ed3b4f0509329efc6f1`), which spends the budget in this order: head, a `...` marker, whole URLs (newest first), and only then the end of the final non-blank line, at most half the cap and clipped from the left (`_outcome_tail`). So a short line is not enough on its own: the line survives only if the reply contains no URLs (or very few short ones). Two URLs of about 90 characters leave about 12 characters for the tail, and the `LZ-DRILL1` tag is lost. For that reason the Warden is told to keep every URL out of the final reply of a scheduled run (links go in the report saved to memory), to make the record line the last line, and to keep it under 100 characters. This is written into the cron messages in `app.json`, rule 7 of `agents/recall-warden.json` and step 7 of `skills/mock-recall-drill/SKILL.md`. The parser is `ui/src/records.ts`; a line it cannot parse is ignored and counted as "no record".

### Limits

- A run whose final reply carries URLs can lose its record line to the summary cut and then is not listed (the page counts it as a run without a record line). The Warden is told not to put URLs in that reply, but a model can ignore that, and a tool or error text that includes a URL can leak into the reply.
- Only scheduled runs appear. A drill started in chat is not a cron run, so it is not listed. To fill the page, start `lotzero-crew/weekly-mock-recall-drill` from Crew's Schedule page, or wait for Monday 07:00.
- History is the newest 50 runs Crew still keeps (Crew caps stored runs per job, `_MAX_RECORDS_PER_JOB = 100` in `cron_history.py`).
- Runs from before version 0.2.0 have no record line, so they are not listed. The page says so.
- The page shows lot, time, counts, shrink and gap totals only. The old "open gaps by partner" table and per-run lot or location names are gone: they do not fit in a 100-character line, and there is no source for them.
- Crons are registered when the app is enabled. After updating to 0.2.0, disable and enable the app so the new cron messages take effect.
- The page is read-only. It sends and files nothing.

## Try the drill without Crew

`scripts/drill.mjs` runs the same logic as the skill with `@modelcontextprotocol/sdk` (pinned 1.32.2):

```bash
npm install
node scripts/drill.mjs --server /abs/path/to/lot-zero/packages/mcp-server/dist/index.js   # stdio
node scripts/drill.mjs --url https://<host>/api/mcp                                       # HTTP
```

Options: `--lot TLC-...` (skip rotation), `--lots a,b,c`, `--week N`, `--window-days 3`, `--json-only`. Exit code 1 if any tool call failed.

The lot rotation is deterministic: ISO week number modulo the candidate list (default: `TLC-ROM-0412`, `TLC-CSK-4390`, `TLC-SRM-5268`, `TLC-GDK-3089`, each checked to reach stores in the demo seed). There is no list-lots tool, so change the list in the skill or pass `--lots`.

## Sample drill report

Produced 2026-11-30 (generated 2026-11-29T23:04Z UTC) by `node scripts/drill.mjs --server <lot-zero>/packages/mcp-server/dist/index.js --lot TLC-ROM-0412` against the main repo's seed tenant over stdio. Real tool output, copied unedited.

> # Mock-recall drill: TLC-ROM-0412
>
> Generated 2026-11-29T23:04:55.431Z. Lot chosen by: given with --lot.
>
> ## Time to trace
> - Engine `durationMs`: **29.71 ms** (trace_lot, direction both)
> - Wall-clock round trip: 91 ms
> - Truncated: false
>
> ## Affected
> - Lots: 7 (TLC-ROM-0412, TLC-CSK-0931, TLC-CSK-4390, TLC-GDK-0644, TLC-GDK-3089, TLC-SRM-0277, TLC-SRM-5268)
> - Locations: 30, of which affected (root or forward side): 30
> - Locations: Marrow Field (affected); Coldharbour Cooling (affected); Hollow Creek Plant 1 (affected); Northgate DC (affected); Southmere DC (affected); Lantern Market #01 (affected); Lantern Market #02 (affected); Lantern Market #03 (affected); Lantern Market #06 (affected); Lantern Market #08 (affected); Lantern Market #09 (affected); Lantern Market #11 (affected); Lantern Market #12 (affected); Lantern Market #13 (affected); Lantern Market #14 (affected); Lantern Market #15 (affected); Lantern Market #16 (affected); Lantern Market #20 (affected); Lantern Market #25 (affected); Lantern Market #26 (affected); Lantern Market #27 (affected); Lantern Market #29 (affected); Lantern Market #30 (affected); Lantern Market #31 (affected); Lantern Market #33 (affected); Lantern Market #35 (affected); Lantern Market #37 (affected); Lantern Market #38 (affected); Lantern Market #39 (affected); Lantern Market #40 (affected)
> - Mass-balance flags: 1
>
> ## Scope shrink
> - Window 3 d: lot-level 2544 lb / 25 stores vs SKU-level 76704 lb / 40 stores
> - Shrink: 96.7%
>
> ## Files
> - FDA sheet (xlsx): lotzero_fda_TLC-ROM-0412_20261129T230455Z.xlsx, 78 rows, 76.61 ms
> - EPCIS: 72 events, 8.82 ms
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
- The dashboard component renders in a plain Vite harness (`cd ui && npm run harness`) with the SDK mocked; `?scenario=sample|empty|norecord|unregistered|error|forbidden` picks the mock data. That preview says nothing about real drills.
- `scripts/drill.mjs` ran end to end against the real `lotzero-mcp` stdio build (exit 0, all five tool calls plus per-partner `list_data_gaps` succeeded). It was not run over HTTP (`--url`) and `ingest_edi` / `openfda_search` are not exercised by it.

Verified in a live Kiro Crew 0.13.1 gateway (macOS, 30 Nov 2026), app installed from this repo and trusted by the owner:
- Crew accepts the manifest, registers 2 agents and 3 skills, and schedules both crons (`kirocrew cron list`).
- Weekly drill, triggered with `kirocrew cron trigger` at 14:19 IST, lot TLC-ROM-0412: `trace_lot` 48.18 ms; lot-level recall 2,544 lb at 25 stores vs a SKU-level recall of 76,704 lb at 40 stores (96.68 % less); 54 data gaps; 3.17 credits. It exposed three bugs (dangling `@lotzero` ref, skills not mapped, no named memory tool), fixed in this repo with Kiro (`docs/kiro-evidence/01-crew-runtime.md`).
- After the fix, 14:41 IST, lot TLC-CSK-4390 picked by ISO-week rotation: the skill read and `trace_lot` (81.86 ms, 2 lots, 20 locations), `scope_shrink` (990 lb at 15 stores vs 15,111 lb at 40, 93.45 %) and `list_data_gaps` (54) ran with no approval prompt; `export_fda_sheet` and `export_epcis` waited for the owner and were auto-denied after 180 s.

- With the owner approving the gated calls in the dashboard bell (19:12 IST), the full drill ran end to end, lot TLC-CSK-4390: `trace_lot` 301.57 ms; FDA sheet (xlsx) 47 rows in 1,184.84 ms; EPCIS 42 events in 91.25 ms; `resource_status` ("posture is ample"), then two `supplier-worker` sub-agents in parallel (Coldharbour Cooling 2 gaps, Fernhollow Root Co. 49); `memory_recall`, then `learn_add` saved the summary ("Lesson saved"); the reply ended with `LZ-DRILL1|TLC-CSK-4390|301.57|2|19|93.44848123883264|54|ok`. Screenshot: `docs/kiro-evidence/02-full-drill-approved.png`.
- The dashboard page read that run from `/api/crons/history` and shows it as the last drill and the first history row; the daily radar watch (triggered at 19:13 IST) shows "status success. 0 new report(s), 0 possible match(es)". Screenshot: `docs/kiro-evidence/03-dashboard-live.png`.

Still to verify in a live gateway:
- The SDK components' exact props (`Card`, `CardTitle`, `Btn`) are typed from the docs' example only (they render, but the types are not checked against the SDK).
- The time-to-trace trend needs a second scheduled drill.

## Docs this was built against (checked 2026-11-30)

- Apps: https://kiro.dev/docs/crew/apps.md and https://kiro.dev/docs/crew/apps/manifest
- Build your first app (Vite externals, skill front matter): https://kiro.dev/docs/crew/apps/build-first-app
- UI SDK: https://kiro.dev/docs/crew/apps/sdk
- Cron: https://kiro.dev/docs/crew/features/cron (manifest `crons` shape taken from the manifest page)
- Subagents: https://kiro.dev/docs/crew/features/subagents
- MCP tools: https://kiro.dev/docs/crew/capabilities/mcp-tools

MIT licensed, see `LICENSE`.
