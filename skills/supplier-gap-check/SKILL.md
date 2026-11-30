---
name: supplier-gap-check
description: Check every trading partner's traceability data gaps in parallel, one worker subagent per partner, and consolidate.
triggers: [supplier check, supplier gaps, data gaps, partner gaps]
always: false
---

# Parallel supplier gap check

Run this after the drill report is output. `resource_status`, the spawns, `memory_recall` and `learn_add` need owner approval and block the turn until answered, so nothing from the drill may depend on them. For each of those calls that does not return, state "waiting for owner approval".

1. Use the `list_data_gaps {}` result the drill already has, or call it once (pre-approved). Collect the distinct `partnerId` values (plus any partner ids the user gave). Gaps with no `partnerId` go in an "unattributed" bucket reported as-is.
2. Call `resource_status`. If posture is `tight` or `critical`, lower parallelism (batches of 2) instead of spawning everything at once.
3. For each partner, spawn one worker: agent `supplier-worker`, message `partnerId=<id>`, run in parallel (async) and wait for all. There is one worker per partner, so each spawn names a different agent than yours and needs no extra reason; if the host asks for one, use `parent_parallel`.
4. Each worker returns `{ partnerId, gapCount, gaps, error }`. A worker that errors or returns unparseable text is listed as failed with its text; do not retry silently and do not fill in its result yourself.
5. Consolidate into a table: partner, gap count, kinds, oldest message. List partners with zero gaps. Last, compare with the gaps already in memory (memory_recall): mark each gap new or previously reported.
6. Save the consolidated summary to memory with the kirocrew-core learn_add tool. Draft any follow-up request to a partner only as text for the QA manager; never send it.
