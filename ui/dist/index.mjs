import { jsxs as i, jsx as e, Fragment as y } from "react/jsx-runtime";
import { useState as I, useEffect as N } from "react";
import { useAppApi as H } from "@kirocrew/app-sdk";
import { Card as h, CardTitle as u } from "@kirocrew/app-sdk/ui";
function $(n) {
  const r = n.trim();
  if (r === "-") return null;
  if (/^\d+(\.\d+)?$/.test(r))
    return Number(r);
}
function D(n, r) {
  const t = new RegExp(`${r}\\|([^\\n\`]+)`, "g");
  let l = null;
  for (const s of n.matchAll(t)) l = s[1];
  return l === null ? null : l.split("|").map((s) => s.trim());
}
function M(n) {
  return n === "ok" ? !0 : n === "failed" ? !1 : void 0;
}
function W(n) {
  const r = D(n ?? "", "LZ-DRILL1");
  if (!r || r.length !== 7 || !r[0]) return null;
  const t = r.slice(1, 6).map($), l = M(r[6]);
  if (t.some((m) => m === void 0) || l === void 0) return null;
  const [s, a, p, o, c] = t;
  return { tlc: r[0], engineMs: s, lots: a, locations: p, shrinkPct: o, gaps: c, ok: l };
}
function B(n) {
  const r = D(n ?? "", "LZ-RADAR1");
  if (!r || r.length !== 3) return null;
  const t = r.slice(0, 2).map($), l = M(r[2]);
  return t.some((s) => s === void 0) || l === void 0 ? null : { newReports: t[0], matches: t[1], ok: l };
}
const T = "/api/crons", Z = "/api/crons/history", v = "lotzero-crew", S = "weekly-mock-recall-drill", x = "daily-radar-watch", C = 50;
function F(n, r) {
  const t = r, l = typeof (t == null ? void 0 : t.status) == "number" ? t.status : null;
  return { path: n, status: l, message: String((t == null ? void 0 : t.message) ?? r) };
}
function g(n) {
  return typeof n == "number" && n > 0 ? new Date(n * 1e3).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "unknown time";
}
function A(n, r) {
  return n.find((t) => (t.app ?? v) === v && (t.name === r || t.name === `${v}/${r}`)) ?? null;
}
const d = (n, r = 0) => n === null ? "n/a" : n.toFixed(r);
function J({ rows: n }) {
  if (n.length < 2) return /* @__PURE__ */ e("p", { style: { opacity: 0.7 }, children: "Need two drills with a measured time for a trend." });
  const r = 320, t = 80, l = Math.max(...n.map((a) => a.engineMs), 1), s = n.map((a, p) => `${p / (n.length - 1) * r},${t - a.engineMs / l * (t - 8) - 4}`).join(" ");
  return /* @__PURE__ */ e("svg", { viewBox: `0 0 ${r} ${t}`, width: "100%", role: "img", "aria-label": `Time to trace in ms over ${n.length} drills, latest ${n[n.length - 1].engineMs}`, children: /* @__PURE__ */ e("polyline", { points: s, fill: "none", stroke: "currentColor", strokeWidth: "2" }) });
}
function R({ fail: n, what: r }) {
  return /* @__PURE__ */ i("p", { role: "alert", children: [
    "Could not read ",
    r,
    ": ",
    /* @__PURE__ */ i("code", { children: [
      "GET ",
      n.path
    ] }),
    " failed",
    n.status !== null ? /* @__PURE__ */ i(y, { children: [
      " with HTTP status ",
      /* @__PURE__ */ e("strong", { children: n.status })
    ] }) : /* @__PURE__ */ e(y, { children: " before an HTTP status was returned" }),
    ". ",
    n.message
  ] });
}
function Q() {
  const n = H(), [r, t] = I(null);
  return N(() => {
    let l = !0;
    const s = async (a) => {
      try {
        return { ok: !0, value: await n.get(a) };
      } catch (p) {
        return { ok: !1, fail: F(a, p) };
      }
    };
    return (async () => {
      var _;
      const a = await s(T);
      if (!a.ok) return l && t({ jobs: a });
      if (!Array.isArray((_ = a.value) == null ? void 0 : _.jobs)) return l && t({ jobs: { ok: !1, fail: { path: T, status: null, message: 'The response has no "jobs" list.' } } });
      const p = A(a.value.jobs, S), o = A(a.value.jobs, x), c = async (f) => {
        var j;
        if (!f) return;
        const b = `${Z}?job_id=${encodeURIComponent(f.id)}&limit=${C}`, w = await s(b);
        return w.ok ? Array.isArray((j = w.value) == null ? void 0 : j.runs) ? { ok: !0, value: w.value.runs } : { ok: !1, fail: { path: b, status: null, message: 'The response has no "runs" list.' } } : w;
      }, [m, k] = await Promise.all([c(p), c(o)]), L = (f, b) => (f.started_at ?? 0) - (b.started_at ?? 0), P = m && (m.ok ? { ok: !0, value: [...m.value].sort(L).map((f) => ({ run: f, rec: W(f.summary) })) } : m), E = k && (k.ok ? { ok: !0, value: [...k.value].sort(L).map((f) => ({ run: f, rec: B(f.summary) })) } : k);
      l && t({ jobs: { ok: !0, value: { drill: p, radar: o } }, drills: P, radar: E });
    })(), () => {
      l = !1;
    };
  }, []), /* @__PURE__ */ i("div", { style: { display: "grid", gap: 16, padding: 16, maxWidth: 960 }, children: [
    /* @__PURE__ */ e("h1", { style: { margin: 0 }, children: "LOT ZERO · Recall Warden" }),
    /* @__PURE__ */ e("p", { style: { margin: 0, opacity: 0.8 }, children: "Drafts only. The Warden never sends or files anything." }),
    !r && /* @__PURE__ */ i(h, { children: [
      /* @__PURE__ */ e(u, { children: "Loading" }),
      /* @__PURE__ */ e("p", { children: "Reading the app's scheduled jobs and their run history..." })
    ] }),
    r && !r.jobs.ok && /* @__PURE__ */ i(h, { children: [
      /* @__PURE__ */ e(u, { children: "Cannot read the scheduled jobs" }),
      /* @__PURE__ */ e(R, { fail: r.jobs.fail, what: "the app's scheduled jobs" })
    ] }),
    r && r.jobs.ok && /* @__PURE__ */ i(y, { children: [
      /* @__PURE__ */ e(z, { job: r.jobs.value.drill, section: r.drills }),
      /* @__PURE__ */ e(G, { job: r.jobs.value.radar, section: r.radar }),
      /* @__PURE__ */ i("p", { style: { margin: 0, opacity: 0.7, fontSize: 12 }, children: [
        "Source: this app's scheduled jobs and their run results (",
        /* @__PURE__ */ e("code", { children: T }),
        "). Crew gives apps no route to read memory, so only what a scheduled run reported appears here. Drills run in chat are not listed."
      ] })
    ] })
  ] });
}
function O({ name: n }) {
  return /* @__PURE__ */ i("p", { children: [
    "The scheduled job ",
    /* @__PURE__ */ i("code", { children: [
      v,
      "/",
      n
    ] }),
    " is not registered. Enabling the app registers it (App Store → LOT ZERO · Recall Warden → Enable). If the app is already enabled, disable and enable it again."
  ] });
}
function z({ job: n, section: r }) {
  if (!n) return /* @__PURE__ */ i(h, { children: [
    /* @__PURE__ */ e(u, { children: "Drill history" }),
    /* @__PURE__ */ e(O, { name: S })
  ] });
  if (!r) return null;
  if (!r.ok) return /* @__PURE__ */ i(h, { children: [
    /* @__PURE__ */ e(u, { children: "Drill history" }),
    /* @__PURE__ */ e(R, { fail: r.fail, what: "the drill history" })
  ] });
  const t = r.value, l = t.flatMap((o) => o.rec ? [{ run: o.run, rec: o.rec }] : []), s = l[l.length - 1], a = t.length - l.length;
  if (l.length === 0)
    return /* @__PURE__ */ i(h, { children: [
      /* @__PURE__ */ e(u, { children: "Drill history" }),
      /* @__PURE__ */ i("p", { children: [
        "No drill history yet. ",
        t.length === 0 ? `The job ${n.name} has not run.` : `The job ${n.name} has ${t.length} recorded run(s), but none ended with a drill record line (runs from before the record was added, or a run that failed early).`
      ] }),
      /* @__PURE__ */ i("p", { children: [
        "To run a drill now, start the job ",
        /* @__PURE__ */ e("code", { children: n.name }),
        " from Crew's Schedule page. The next scheduled run is ",
        g(n.next_run_ts),
        ". A drill run in chat is not recorded here."
      ] }),
      n.last_error ? /* @__PURE__ */ i("p", { children: [
        "Last error reported by the job: ",
        n.last_error
      ] }) : null
    ] });
  const p = l.flatMap((o) => o.rec.engineMs === null ? [] : [{ engineMs: o.rec.engineMs }]);
  return /* @__PURE__ */ i(y, { children: [
    /* @__PURE__ */ i(h, { children: [
      /* @__PURE__ */ e(u, { children: "Last drill" }),
      /* @__PURE__ */ i("p", { children: [
        /* @__PURE__ */ e("code", { children: s.rec.tlc }),
        " on ",
        g(s.run.started_at),
        ": ",
        /* @__PURE__ */ i("strong", { children: [
          d(s.rec.engineMs, 2),
          " ms"
        ] }),
        " to trace, ",
        d(s.rec.lots),
        " lots, ",
        d(s.rec.locations),
        " locations, shrink ",
        d(s.rec.shrinkPct, 1),
        "%, ",
        d(s.rec.gaps),
        " gaps",
        s.rec.ok && s.run.status !== "failure" ? "" : " (some calls failed)",
        "."
      ] })
    ] }),
    /* @__PURE__ */ i(h, { children: [
      /* @__PURE__ */ e(u, { children: "Time-to-trace trend (engine ms)" }),
      /* @__PURE__ */ e(J, { rows: p })
    ] }),
    /* @__PURE__ */ i(h, { children: [
      /* @__PURE__ */ i(u, { children: [
        "Drill history (",
        l.length,
        ")"
      ] }),
      /* @__PURE__ */ i("table", { style: { width: "100%", textAlign: "left" }, children: [
        /* @__PURE__ */ e("thead", { children: /* @__PURE__ */ i("tr", { children: [
          /* @__PURE__ */ e("th", { children: "Run" }),
          /* @__PURE__ */ e("th", { children: "Lot" }),
          /* @__PURE__ */ e("th", { children: "ms" }),
          /* @__PURE__ */ e("th", { children: "Lots" }),
          /* @__PURE__ */ e("th", { children: "Locations" }),
          /* @__PURE__ */ e("th", { children: "Shrink %" }),
          /* @__PURE__ */ e("th", { children: "Gaps" }),
          /* @__PURE__ */ e("th", { children: "Result" })
        ] }) }),
        /* @__PURE__ */ e("tbody", { children: [...l].reverse().map(({ run: o, rec: c }, m) => /* @__PURE__ */ i("tr", { children: [
          /* @__PURE__ */ e("td", { children: g(o.started_at) }),
          /* @__PURE__ */ e("td", { children: /* @__PURE__ */ e("code", { children: c.tlc }) }),
          /* @__PURE__ */ e("td", { children: d(c.engineMs, 2) }),
          /* @__PURE__ */ e("td", { children: d(c.lots) }),
          /* @__PURE__ */ e("td", { children: d(c.locations) }),
          /* @__PURE__ */ e("td", { children: d(c.shrinkPct, 1) }),
          /* @__PURE__ */ e("td", { children: d(c.gaps) }),
          /* @__PURE__ */ e("td", { children: c.ok ? "ok" : "some calls failed" })
        ] }, o.run_id ?? m)) })
      ] }),
      a > 0 && /* @__PURE__ */ i("p", { style: { opacity: 0.7 }, children: [
        a,
        " other run(s) of this job carry no drill record line and are not listed. The newest ",
        C,
        " runs are read."
      ] })
    ] })
  ] });
}
function G({ job: n, section: r }) {
  if (!n) return /* @__PURE__ */ i(h, { children: [
    /* @__PURE__ */ e(u, { children: "Last radar check" }),
    /* @__PURE__ */ e(O, { name: x })
  ] });
  if (!r) return null;
  if (!r.ok) return /* @__PURE__ */ i(h, { children: [
    /* @__PURE__ */ e(u, { children: "Last radar check" }),
    /* @__PURE__ */ e(R, { fail: r.fail, what: "the radar history" })
  ] });
  const t = r.value, l = t[t.length - 1];
  if (!l)
    return /* @__PURE__ */ i(h, { children: [
      /* @__PURE__ */ e(u, { children: "Last radar check" }),
      /* @__PURE__ */ i("p", { children: [
        "No radar check yet. The job ",
        /* @__PURE__ */ e("code", { children: n.name }),
        " has not run. The next scheduled run is ",
        g(n.next_run_ts),
        "."
      ] })
    ] });
  const s = [...t].reverse().find((a) => a.rec);
  return /* @__PURE__ */ i(h, { children: [
    /* @__PURE__ */ e(u, { children: "Last radar check" }),
    /* @__PURE__ */ i("p", { children: [
      "Latest run: ",
      g(l.run.started_at),
      ", status ",
      /* @__PURE__ */ e("strong", { children: l.run.status ?? "unknown" }),
      ".",
      " ",
      l.rec ? /* @__PURE__ */ i(y, { children: [
        d(l.rec.newReports),
        " new report(s), ",
        d(l.rec.matches),
        " possible match(es)",
        l.rec.ok ? "" : " (some calls failed)",
        "."
      ] }) : "That run ended without a radar record line, so the report and match counts are not known."
    ] }),
    !l.rec && (s == null ? void 0 : s.rec) && /* @__PURE__ */ i("p", { children: [
      "Last run with a record (",
      g(s.run.started_at),
      "): ",
      d(s.rec.newReports),
      " new report(s), ",
      d(s.rec.matches),
      " possible match(es)."
    ] }),
    !l.rec && !s && /* @__PURE__ */ e("p", { children: "No run of this job has carried a radar record line yet." })
  ] });
}
export {
  Q as default
};
