---
name: draft-recall-notice
description: Draft a recall or customer notice from verified trace results, for human review only. Never send.
triggers: [draft notice, recall notice, radar match, customer notice]
always: false
---

# Draft a recall notice (draft only)

Use after a radar match or a drill. Prerequisite: a real `trace_lot { tlc, direction: "both" }` for the implicated lot in this run (not remembered numbers).

1. State the radar report: recall number, recalling firm, product description, reason, classification, report date, exactly as `openfda_search` returned them.
2. Run the trace; if it returns an error or the lot is unknown, say so and stop. No draft without a trace.
3. Allowed facts only: lot TLC, product name, affected lot TLCs and count, affected location names and count, ship/receive date range present in the trace, the radar report fields above. Nothing else.
4. Write the notice: what is affected (lots, locations), what the reader should do (check inventory, hold the listed lots, contact QA at a placeholder `[QA contact]`), no health, illness or injury claims, no cause statements, no blame.
5. The notice ends with the line: `Draft - review before sending.`
6. Output it in a fenced block labelled DRAFT. Do not send, post, file or email it, and do not offer to; hand it to the QA manager.
