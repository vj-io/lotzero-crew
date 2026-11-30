---
name: mock-recall-drill
description: Run a timed mock-recall drill on one finished lot through the lotzero MCP tools and write the drill report.
triggers: [mock recall, recall drill, drill, time to trace]
always: false
---

# Mock-recall drill

Goal: prove, with measured numbers, how fast this operation can trace a finished lot both ways and hand over an FDA sortable spreadsheet. Same logic as `scripts/drill.mjs` in this app.

## 1. Pick the lot (deterministic rotation)
- Candidates: the configured finished-lot list. Default for the LOT ZERO demo tenant, in this order: `TLC-ROM-0412`, `TLC-CSK-4390`, `TLC-SRM-5268`, `TLC-GDK-3089` (each verified to reach stores).
- Index = ISO week number of today modulo the list length. If memory holds the last drilled lot, never repeat it; take the next in the list.
- Say which lot and why.

## 2. Trace both ways
- Call `trace_lot { tlc, direction: "both" }`. Record `durationMs` exactly as returned (engine time) and note your own wall-clock time for the call separately. Record `lots`, `locations`, `massBalance` flags and `truncated`.
- If `truncated` is true, say the trace hit the engine cap.

## 3. Scope shrink
- Call `scope_shrink { tlc, windowDays: 3 }`. Record lot-level versus SKU-level pounds and stores, and `shrinkPct`.

## 4. Export
- `export_fda_sheet { tlc, format: "xlsx" }`: record `rowCount`, `generationMs`, `fileName`, `url` if present.
- `export_epcis { tlc }`: record `eventCount`, `generationMs`. Do not paste the document.

## 5. Gaps
- `list_data_gaps {}`: record the count and the kinds (orphan_lot, missing_kde, no_upstream_events, missing_ship, mass_balance).

## 6. Report
Write a Markdown report with: lot and rotation reason; time-to-trace (engine ms, wall ms); affected lots (count and TLCs) and locations (count and names, root and forward sides are affected, back side is source candidates); mass-balance flags; scope shrink; export files with row/event counts and generation time; gaps by kind with their messages; and a "Failures" section. Anything that failed or was skipped is stated plainly there, with the tool name and error text; write "none" only if every call succeeded.

Copy every number from tool results. Never estimate. Save a one-line summary to memory. Do not send the report anywhere.

## 7. Record line (the dashboard reads this)
When the drill runs from the weekly cron, the final reply contains no URLs at all (the export file links belong in the report you save to memory), and its last line is this single line, with nothing after it (no sign-off, no code fence):

`LZ-DRILL1|<tlc>|<engineMs>|<lots>|<locations>|<shrinkPct>|<gaps>|<ok|failed>`

- `tlc`: the lot drilled. `engineMs`: the `durationMs` from `trace_lot`. `lots` and `locations`: the counts from `trace_lot`. `shrinkPct`: from `scope_shrink`. `gaps`: the total from `list_data_gaps`.
- Plain numbers copied from the tool results, no units, no thousands separators.
- A number whose tool call failed is written `-`. Write `failed` as the last field if any call failed, else `ok`.
- Keep the line under 100 characters, and keep every URL out of the final reply. Crew cuts a cron run's summary (default 200 characters) and keeps whole URLs before the end of the final line, so with URLs in the reply the line can lose its `LZ-DRILL1` tag and the dashboard drops the run.
