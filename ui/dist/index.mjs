import { jsxs as i, jsx as e, Fragment as p } from "react/jsx-runtime";
import { useState as h, useEffect as m } from "react";
import { useAppApi as g } from "@kirocrew/app-sdk";
import { Card as s, CardTitle as o } from "@kirocrew/app-sdk/ui";
const y = "/api/apps/lotzero-crew/state";
function f(l) {
  const r = l;
  return !!r && Array.isArray(r.drills) && Array.isArray(r.partners);
}
function u({ drills: l }) {
  if (l.length < 2) return /* @__PURE__ */ e("p", { style: { opacity: 0.7 }, children: "Need two drills for a trend." });
  const r = 320, a = 80, d = Math.max(...l.map((n) => n.engineMs), 1), c = l.map((n, t) => `${t / (l.length - 1) * r},${a - n.engineMs / d * (a - 8) - 4}`).join(" ");
  return /* @__PURE__ */ e("svg", { viewBox: `0 0 ${r} ${a}`, width: "100%", role: "img", "aria-label": `Time to trace in ms over ${l.length} drills, latest ${l[l.length - 1].engineMs}`, children: /* @__PURE__ */ e("polyline", { points: c, fill: "none", stroke: "currentColor", strokeWidth: "2" }) });
}
function T() {
  const l = g(), [r, a] = h(null), [d, c] = h(null);
  m(() => {
    l.get(y).then((t) => f(t) ? a(t) : c("State endpoint returned an unexpected shape.")).catch((t) => c(String((t == null ? void 0 : t.message) ?? t)));
  }, []);
  const n = r == null ? void 0 : r.drills[r.drills.length - 1];
  return /* @__PURE__ */ i("div", { style: { display: "grid", gap: 16, padding: 16, maxWidth: 960 }, children: [
    /* @__PURE__ */ e("h1", { style: { margin: 0 }, children: "LOT ZERO · Recall Warden" }),
    /* @__PURE__ */ e("p", { style: { margin: 0, opacity: 0.8 }, children: "Drafts only. The Warden never sends or files anything." }),
    !r && /* @__PURE__ */ i(s, { children: [
      /* @__PURE__ */ e(o, { children: d ? "No history source available" : "Loading" }),
      /* @__PURE__ */ e("p", { children: d ?? "Reading drill history..." }),
      d && /* @__PURE__ */ e("p", { children: 'Ask the Recall Warden in chat: "show the drill history from memory". Drill history lives in app-scoped memory; this page shows it when a state endpoint is provided.' })
    ] }),
    r && /* @__PURE__ */ i(p, { children: [
      /* @__PURE__ */ i(s, { children: [
        /* @__PURE__ */ e(o, { children: "Last drill" }),
        n ? /* @__PURE__ */ i("p", { children: [
          /* @__PURE__ */ e("code", { children: n.tlc }),
          " on ",
          n.date,
          ": ",
          /* @__PURE__ */ i("strong", { children: [
            n.engineMs,
            " ms"
          ] }),
          " to trace, ",
          n.lots,
          " lots, ",
          n.locations,
          " locations, shrink ",
          n.shrinkPct.toFixed(1),
          "%, ",
          n.gaps,
          " gaps",
          n.ok ? "" : " (some calls failed)",
          "."
        ] }) : /* @__PURE__ */ e("p", { children: "No drill recorded yet." })
      ] }),
      /* @__PURE__ */ i(s, { children: [
        /* @__PURE__ */ e(o, { children: "Time-to-trace trend (engine ms)" }),
        /* @__PURE__ */ e(u, { drills: r.drills })
      ] }),
      /* @__PURE__ */ i(s, { children: [
        /* @__PURE__ */ e(o, { children: "Open data gaps by partner" }),
        r.partners.length === 0 ? /* @__PURE__ */ e("p", { children: "None open." }) : /* @__PURE__ */ i("table", { style: { width: "100%", textAlign: "left" }, children: [
          /* @__PURE__ */ e("thead", { children: /* @__PURE__ */ i("tr", { children: [
            /* @__PURE__ */ e("th", { children: "Partner" }),
            /* @__PURE__ */ e("th", { children: "Gaps" }),
            /* @__PURE__ */ e("th", { children: "Kinds" })
          ] }) }),
          /* @__PURE__ */ e("tbody", { children: r.partners.map((t) => /* @__PURE__ */ i("tr", { children: [
            /* @__PURE__ */ e("td", { children: t.partnerId }),
            /* @__PURE__ */ e("td", { children: t.count }),
            /* @__PURE__ */ e("td", { children: t.kinds.join(", ") })
          ] }, t.partnerId)) })
        ] })
      ] }),
      /* @__PURE__ */ i(s, { children: [
        /* @__PURE__ */ e(o, { children: "Last radar check" }),
        r.radar ? /* @__PURE__ */ i("p", { children: [
          r.radar.checkedAt,
          ": ",
          r.radar.newReports,
          " new report(s), ",
          r.radar.matches,
          " possible match(es)."
        ] }) : /* @__PURE__ */ e("p", { children: "No radar check recorded yet." })
      ] })
    ] })
  ] });
}
export {
  T as default
};
