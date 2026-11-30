# 01 · Crew runtime: skills, memory and unattended reads (Kiro CLI)

- **Date:** 2026-11-30.
- **Versions:** Kiro Crew 0.13.1 and kiro-cli 3.7.1 (v3 engine). Kiro ran headless with the default agent in this repo.
- **Branch:** `kiro/crew-runtime`, based on `c00625a`. That commit already corrected the agents' MCP reference to `@lotzero-crew:lotzero`.
- **Transcript:** `sessions/01-crew-runtime.jsonl.gz`. This is one Kiro session, resumed once. The resumed turn is appended after the first one.
- **Source paths:** every `file:line` below is relative to the installed `kiro_crew` package, `~/Library/Application Support/pipx/venvs/kirocrew/lib/python3.12/site-packages/kiro_crew/`. I re-read each cited line after Kiro reported it, and corrected one citation (bug 3).

## Credits

These figures are the `meteringUsage` values in the transcript's `"type":"metadata"` lines.

| Turn | Prompt | Duration | Credits |
|---|---|---|---|
| 1 | find root causes and fix | 402.75 s | 23.10645283217247 |
| 1, resumed | call order for unattended cron runs | 111.92 s | 8.596655312437811 |
| **Total** | | | **31.70** |

## The three bugs

The weekly drill's own report from the cron run of 30 Nov, 14:19 IST, named them.

### 1. Skill reads failed with `slot_not_found`

**Root cause.** A Crew agent sees only the skills that its own `resources` map as `skill://` URIs. The recall-warden spec had no `resources`, so its skill scope was empty and every skill read failed.

**Evidence:**
- `agent_materialization/skill_resources.py:3-10` explains the mapping: "a mapping is the ONLY thing that puts a skill in reach of a generated spec … with none, `session_skill_globs` answers `[]` and the catalog answers nothing -- search, the paginated list, an exact read".
- `apps/bridges_skills.py:60-67` says Crew links each app skill at `skills/{app}/{skill}`. It adds: "Only the namespaced path is safe to name in a `skill://` mapping." The flat link `skills/<name>` can be repointed by another app.
- `agent_discovery_parts/spec_fields.py:242-253`: `skill_resource_uris` reads only the `skill://` entries in `resources`.
- `apps/bridges_agents.py:671-676`: `resources` is framework-owned. It is refreshed from the packaged agent JSON on every registration.

**Limit.** Kiro did not find where the `slot_not_found` text itself comes from on the skill path. The fix is grounded in the scoping rule above, and the live drill below shows the mapped read working.

**Change.**
- `agents/recall-warden.json` gains three `resources` entries: `skill://~/.kiro/crew/skills/lotzero-crew/<name>/SKILL.md`.
- The prompt tells the agent to read the skill with its `read` tool. `skill_search` is kept only as a fallback, because in Normal mode it waits for the owner (see bug 3).

### 2. "I have no memory-write tool in this session"

**Root cause.** Crew's only memory-write tool is `learn_add`, on the host-managed `kirocrew-core` server; `memory_recall` only reads. The manifest declares no `permissions.mcpTools`, so no managed tool was withheld, and `learn_add` was mounted all along. The problem was the prompt: it said "save to memory" without naming a tool, so the agent never found one.

**Evidence:**
- `apps/permissions.py:143-144`: `if not manifest.permissions.mcpTools: return ManagedToolExclusion([], [])`, so nothing is excluded.
- `mcp_tools/catalog/learn.py:42,74` declares `memory_recall` and `learn_add`.
- `mcp_core_parts/governance.py:346` gates `learn_add` writes through `capabilities.memory_writes`.
- The memory docs (https://kiro.dev/docs/crew/features/memory.md) describe `learn_add` as the interface exposed to the LLM.
- **`"memory": "app-scoped"` does nothing in 0.13.1.** It is display-only: `apps/permissions.py:56` warns about `"shared"` and `:361-362` prints the value, and nothing else reads it.
- **The app-scoped store an agent cannot reach.** The only app-scoped store is `AppStorage` (`apps/app_storage.py:1-11`, `~/.kiro/crew/apps/{app}/data/kv/`). Only an in-process app backend can reach it (`apps/context.py:307-310`, behind `permissions.storage`), and no agent tool writes to it.

**Change.**
- The prompt names `learn_add` with category `knowledge`, applies `on_topic`, and a rule under 500 characters starting `Recall Warden drill <date>:`. It also names `memory_recall`.
- If a save is refused or still waiting, the agent must say so and print the summary instead; it must never claim the save happened.
- Both skills name `learn_add`.

**Still open (not in this branch's paths).** The dashboard page (`ui/src/App.tsx`) reads `/api/apps/lotzero-crew/state`, and nothing serves that path. `learn_add` writes to Crew's own lesson store, which the page does not read. The page will show history only once a backend serves that state.

### 3. Every tool call waited for the owner in the cron session

**Root cause.** Cron sessions run in Normal approval mode. Nothing pre-approved even the app's own read-only tools. A pending approval blocks the whole turn: in the 14:19 run the gateway log shows `'memory_recall', open 743s` before the turn was "cut before its terminal after 975s".

**Evidence.** What Crew honours, and what it does not:

- **A packaged `allowedTools` list survives; this is the mechanism used.**
  - `apps/bridges_agents.py:284` filters it through `_ceiling_filtered_allowed`. Its docstring (`:202-216`) names entries an app's packaged agent JSON carries, such as `@<app>:<server>`.
  - `platform/governance.py:326-327`: with no ceiling on a non-LTS host, `may_skip_gate` returns True.
  - Kiro checked this in-process: `@lotzero-crew:lotzero/trace_lot True`.
  - On the KAS backend the projection turns `allowedTools` into a `permissions` block (`acp/kas_auto_approve.py:1-13`, `acp/kas_permissions.py:1-20`). That block still passes the ceiling.
- **An `autoApprove` on the app's own server in `app.json` does not survive.**
  - `apps/bridges_agents.py:1197-1201` (Kiro cited 1160-1165, which is the wrong range) calls `_strip_ungoverned_auto_approve(_servers, honour_owner_written=False)`.
  - `platform/governance.py:569-575` keeps only verbs that `declared_auto_approve` returns.
  - `agent_materialization/auto_approve.py:52-68` reads declarations only from `_MANAGED_MCP_SERVERS` and the edition's own servers. An app server therefore keeps nothing. The comment at `apps/bridges_agents.py:1181-1196` says the same: "the verbs a spec DECLARES still survive".
- **Host-managed servers are never auto-approved.**
  - `agent.py:632-637` says "DELIBERATELY NO `autoApprove` KEY, and none may ever be added".
  - `hook_runtime/gate_tiers.py:1068-1072` says the gate's app-own-server tier covers first-party apps only: "A THIRD-PARTY app's server … its own-server calls are NOT auto-approved here".
  - `hooks.py:1090-1098` lists `kirocrew-core`'s read-only `memory_recall` and `skill_search`. They auto-approve only when the session's Reads mode is on (`hook_runtime/gate_tiers.py:1820`, `if facts.trust_reads and ...`). A cron session is in Normal mode.
- **A host `fs_read` passes the read-only tier.** `hooks.py:1036-1038` lists the host read-only built-ins. Kiro checked that `security.path_contains_sensitive` returns `False` for the mapped `SKILL.md`, both the link and its real path.

**Change.**
- **`allowedTools`.** `recall-warden` lists `@lotzero-crew:lotzero/` `trace_lot`, `scope_shrink`, `list_data_gaps` and `openfda_search`. `supplier-worker` lists `list_data_gaps` only.
- **Left to the owner.** All eight lotzero tools carry `readOnlyHint: true`, according to the server's `tools/list`. Even so, `export_fda_sheet` and `export_epcis` still need approval because they generate files and download URLs. `ingest_edi` is never pre-approved.
- **Call order (resumed turn).**
  - The lot is picked by ISO-week rotation without memory.
  - The agent runs `trace_lot`, `scope_shrink` and `list_data_gaps` and reports.
  - Only then does it make the calls that need the owner: the exports, `resource_status` and the spawns, `memory_recall`, and `learn_add`.
  - Each gated call that does not return is reported as "waiting for owner approval".

**Not changed.**
- The cron approval mode (`kirocrew cron update --approval-mode auto` would approve everything).
- `mcp.honour_auto_approve`.
- `permissions.mcpTools`. Declaring it would withhold every undeclared managed tool, a wider change than needed.
- No `autoApprove` and no managed tool is pre-approved anywhere.

## Kiro transcript excerpts

```
$ python -c 'from kiro_crew.platform.governance import may_skip_gate_now; ...'
@lotzero-crew:lotzero/trace_lot True
@lotzero-crew:lotzero True
```
```
$ curl -s -X POST https://lot-zero.onrender.com/api/mcp ... tools/list
{"result":{"tools":[{"name":"trace_lot", ... "annotations":{"readOnlyHint":true,"destructiveHint":false}, ...
```
```
$ python -c '... security.path_contains_sensitive(p) ...'
/Users/mac/.kiro/crew/skills/lotzero-crew/mock-recall-drill/SKILL.md False
```

Kiro's own verdicts, quoted from its final messages:

- "**`autoApprove` in `app.json` does not survive.** … an app server's `autoApprove` is dropped."
- "Only that namespaced path is safe to name in a mapping, because the flat link can be repointed by another app."
- On the skill read in a cron session: "very likely prompt-free in a Normal-mode cron session, but not proven end to end", which it put at about 80%. The live run below settles it.

## Apply and drill

1. **Applied twice.** `kirocrew app update lotzero-crew --source <this checkout>` ran once after each Kiro turn. Both runs reported `updated lotzero-crew v0.1.0 -> v0.1.0`, `Agents registered: 2`, `Skills registered: 3`.
2. **Materialized spec.** `~/.kiro/agents/lotzero-crew--recall-warden.json` keeps the four `allowedTools` and the three `skill://` resources.
3. **Gateway log.** The earlier dangling-ref warnings for `@lotzero` are gone. The only new line on each update is `Refusing unusable backend URL https://lot-zero.onrender.com/api/mcp: ... does not appear to be an IPv4 or IPv6 address`. The same line was already logged at 14:06, before this branch, and the MCP tools still mount.
4. **Trigger.** I ran `kirocrew cron trigger d5ce58be` once, at 14:41:28 IST.

The run was read from the cron's KAS session file (`~/.kiro/sessions/<…>/messages.jsonl`) and from the dashboard API `GET /api/approvals`.

| Time (UTC) | Event |
|---|---|
| 09:12:16 | `read_file …/lotzero-crew/mock-recall-drill/SKILL.md`, approved by Crew's read-only tier in the same second (`interaction_resolved`), with no owner. |
| 09:12:18 | "ISO week 49, 49 mod 4 = 1, so the lot is TLC-CSK-4390." |
| 09:12:19-20 | `trace_lot`, `scope_shrink` and `list_data_gaps` ran with no approval prompt and returned results. |
| 09:12:27 | `export_fda_sheet {"tlc":"TLC-CSK-4390","format":"xlsx"}` waits for owner approval. `/api/approvals` lists exactly this one item (source `cron`). `export_epcis` is queued behind it. |
| 09:15:27 | `export_fda_sheet` returns "The user rejected this tool call." This is exactly 180 s after the request, so Crew's deny-fast for unattended runs denied it, not a person (`dashboard/state_parts/dashboard_state.py:1056`, `_BACKGROUND_APPROVAL_TIMEOUT_SECS = 180`; applied in `slack/gateway_runtime/turn_approvals.py:599-608`). `export_epcis` now waits, and `resource_status` has been issued. |

A gated call in a cron session does not block forever: if nobody answers in 3 minutes it is denied. The bell must be answered inside that window, or the gated calls need a different arrangement such as a separate owner-run job.

The run had not finished when this note was written (14:48 IST). The cron-history record (`~/.kiro/crew/cron-history/d5ce58be.jsonl`) still held only the two earlier runs.

The numbers below were copied from the run's tool results.

| Item | Value |
|---|---|
| Lot | TLC-CSK-4390 |
| `trace_lot` durationMs | 81.86 |
| Lots | 2: TLC-CSK-4390 (root), TLC-ROM-0412 (back) |
| Locations | 20 |
| truncated | false |
| Mass-balance rows | 4, of which 1 flagged |
| `scope_shrink` lot level | 990 lb, 15 stores |
| `scope_shrink` SKU level | 15111 lb, 40 stores |
| shrinkPct | 93.44848123883264 |
| `list_data_gaps` count | 54: no_upstream_events 49, missing_ship 2, orphan_lot 1, missing_cte 1, mass_balance 1 |

**Still needs the owner.** These calls need approval in the dashboard bell, in this order:
1. `export_fda_sheet`, now waiting.
2. `export_epcis`.
3. `resource_status` and the supplier-worker spawns (`kirocrew-core`).
4. `memory_recall`.
5. `learn_add`.

Only item 1 was seen waiting. Items 2-5 are what the gate rules above predict.

**Gap seen in the run.** The prompt says to output the core report as a message before the gated calls. The agent wrote only "Report so far … Trace, shrink and gaps done" and kept the table for its final message. The numbers exist in the run, but the readable report appears only after the owner answers the bell. A fix is to make the prompt ask for the full table before the first gated call. That change has not been made, because it could not be verified without a second trigger.

## Side effect handled by hand

**What happened.** Resuming the Kiro session made kiro-cli rewrite Crew's two materialized specs to its V3 format (`[agent] Upgraded ~/.kiro/agents/lotzero-crew--*.json to the V3 format; the original is saved as ….bak`). The rewrite added a `kiroUpgrade` stamp and a `permissions` block containing `fs_read ./**`.

**What I did.** I moved the `.bak` files back over both specs before re-applying, so Crew's own writer produced the specs the drill used. No `.bak` remains.

## Decisions

1. **Pre-approval mechanism.** `allowedTools` in the packaged agent JSON, not `autoApprove` in `app.json`. Crew drops the latter for app servers, and the former is the governed path.
2. **Exports stay approval-gated.** They are not pre-approved, despite `readOnlyHint`, because they create files and URLs. `ingest_edi` is never pre-approved.
3. **No `permissions.mcpTools`.** Declaring it is a wider change than needed.
4. **Kiro session.** I resumed session 01 for the call-order fix rather than starting a second session. Kiro had already read the source, and the follow-up cost 8.6 credits.
5. **Rotation by ISO week without memory.** Consecutive weeks never repeat a lot, and the drill does not have to open with a gated `memory_recall`.
6. **One trigger, then stop.** The run was not approved, retried or cancelled by me.
