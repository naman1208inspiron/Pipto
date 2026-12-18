import { dayKey, moveDay, atNoon } from "./weekly.mjs";
import { styles, starters, contexts, stats, meets } from "./habits.mjs";
const art = [
  '<path d="M7 33h32v7H7zM16 33v7M36 33v7"/><g class="mist"><path d="M37 28c9-10-13-9-4-21M29 28c4-7-11-7-5-15"/></g>',
  '<path d="M12 37Q4 13 41 7Q42 42 12 37M7 43L31 19M21 29V19M21 29H31"/>',
  '<path d="M38 32A18 18 0 0 1 17 8a18 18 0 1 0 21 24M34 6v14M27 13h14"/>',
  '<path d="M3 24h4m10 0h14m10 0h4M7 16v16h5V16zM12 11v26h5V11zM31 11v26h5V11zM36 16v16h5V16z"/>',
  '<path d="M24 4Q10 21 10 29a14 14 0 0 0 28 0Q38 21 24 4M17 29q0 6 6 7"/>',
  '<path d="M24 4Q26 22 44 24Q26 26 24 44Q22 26 4 24Q22 22 24 4M8 5v8M4 9h8"/>',
];
const badge = (i) =>
  `<span class="hbArt hb${i}"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${art[i]}</svg></span>`;
const date = (d) =>
  atNoon(d).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export function createHabits({
  get,
  save,
  esc,
  btn,
  sheet,
  submit,
  field,
  options,
  confirmAction,
  go,
  render,
  uid,
}) {
  let selected = "",
    active = "",
    span = 28;
  const list = () => get().habits;
  const day = () => selected || dayKey();
  const button = (a, v, t, c = "", label = "") =>
    `<button type="button" class="${c}" data-act="hb${a}" data-val="${esc(v)}" ${label ? 'aria-label="' + esc(label) + '"' : ""}>${t}</button>`;
  const commit = (arr, yes = false) =>
    save({ ...get(), habits: arr }, yes ? "confirm" : "light");
  const replace = (h, yes) =>
    commit(
      list().map((x) => (x.id === h.id ? h : x)),
      yes,
    );
  function editor(h, index) {
    const [name = "", style = 5] = starters[index] || [];
    const build = h?.build ?? style >= 3;
    sheet(
      h ? "Edit habit" : "New habit",
      field(
        "Habit name",
        "name",
        h?.name ?? name,
        "text",
        'required maxlength="45" placeholder="Evening walk"',
      ) +
        `<label>Daily goal<select name="direction">${options(["Build", "Reduce"], build ? "Build" : "Reduce", (v) => (v === "Build" ? "Build · at least" : "Reduce · at most"))}</select></label>` +
        field(
          "Count per day",
          "goal",
          h?.goal ?? (build ? 1 : 0),
          "number",
          'required min="0" max="9999"',
        ) +
        `<p>Use zero to track days without a habit. Goal changes apply to past days too.</p><div class="hbPick">${styles.map((s, i) => `<label><input type="radio" name="style" value="${i}" ${i === (h?.style ?? style) ? "checked" : ""}>${badge(i)}${s}</label>`).join("")}</div>` +
        submit(h ? "Save changes" : "Add habit") +
        (h
          ? btn("hbDelete", "trash-2", "Delete habit", "label danger", h.id)
          : ""),
      (f) => {
        const name = f.name.trim(),
          goal = +f.goal,
          build = f.direction === "Build";
        if (
          !name ||
          list().some(
            (x) =>
              x.id !== h?.id && x.name.toLowerCase() === name.toLowerCase(),
          )
        )
          throw Error("Choose a unique habit name.");
        if (build && !goal)
          throw Error("Choose at least one for a Build habit.");
        const next = {
          id: h?.id || uid(),
          name,
          goal,
          build,
          style: +f.style,
          logs: h?.logs || {},
        };
        return h ? replace(next) : commit([...list(), next]);
      },
    );
  }
  async function log(h, d, e, animate = false) {
    const logs = { ...h.logs };
    if (e) logs[d] = e;
    else delete logs[d];
    await replace({ ...h, logs }, meets(h, e) && !meets(h, h.logs[d]));
    if (animate) document.getElementById("hb" + h.id)?.classList.add("hbFlash");
  }
  function entry(h, d) {
    const e = h.logs[d];
    sheet(
      h.name,
      `<p>${date(d)}</p>` +
        field(
          "Total count",
          "n",
          e?.n ?? 0,
          "number",
          'required min="0" max="9999"',
        ) +
        `<label>Context<select name="cue">${options(contexts, e?.cue || "", (s) => s || "No tag")}</select></label><label>Day note<textarea name="note" maxlength="300" placeholder="What helped or triggered it?">${esc(e?.note)}</textarea></label>` +
        submit("Save day") +
        (e ? button("Clear", h.id + "|" + d, "Clear day", "danger") : ""),
      (f) => log(h, d, { n: +f.n, cue: f.cue, note: f.note.trim() }, true),
    );
  }
  function card(h, d) {
    const e = h.logs[d],
      id = h.id;
    return `<div class="hbCard" id="hb${id}"><div class="hbRow">${button("Details", id, badge(h.style) + `<span><strong>${esc(h.name)}</strong><small>${h.build ? "Build · min" : "Reduce · max"} ${h.goal} / day</small></span>`, "hbName", "Insights for " + h.name)}
 ${button("Day", id, `<b>${e?.n ?? "–"}</b>`, "hbCount", "Edit daily count for " + h.name)}
 ${button("Plus", id, "+", "hbPlus", "Log " + h.name)}</div>
 <div class="hbRow hbFoot">${button("Details", id, meets(h, e) ? "✓ On target" : e ? (h.build ? "In progress" : "Above limit") : "No entry", meets(h, e) ? "hbGood" : "")}
 ${e?.n ? button("Minus", id, "−1", "", "Subtract one from " + h.name) : !e ? button("Zero", id, "Log zero") : ""}
 ${button("Day", id, e?.note || e?.cue ? "View note" : "Note")}
 ${button("Details", id, "Stats ↗")}</div></div>`;
  }
  function insights(h) {
    const s = stats(h, day(), span),
      last = stats(h, moveDay(day(), -span), span);
    const week = s.days.slice(-7),
      peak = Math.max(1, ...week.map((d) => h.logs[d]?.n || 0));
    const avg = (x) => (x.logged ? (x.total / x.logged).toFixed(1) : "—");
    return `<div class="hbRow">${button("Back", "", "‹ Daily log")}${btn("hbEdit", "pencil", "Edit habit", "label", h.id)}</div>
 <div class="hbHero">${badge(h.style)}<h2>${esc(h.name)}</h2><small>${h.build ? "At least" : "At most"} ${h.goal} per day · through ${date(day())}</small>
 <div class="hbMetrics">${[
   [s.total, "Total"],
   [s.met + "/" + s.logged, "On target"],
   [s.best, "Best run"],
 ]
   .map(([n, l]) => `<div><b>${n}</b>${l}</div>`)
   .join("")}</div></div>
 <div class="hbRow">${[7, 28, 90].map((n) => button("Span", n, n + " days", span === n ? "hbOn" : "")).join("")}</div>
 <div class="hbCard"><strong>Last seven days</strong><div class="hbBars">${week
   .map((d) => {
     const e = h.logs[d];
     return button(
       "Day",
       h.id + "|" + d,
       `${e?.n ?? "–"}<i style="height:${e ? 4 + (48 * e.n) / peak : 1}px;background:${!e ? "var(--line)" : meets(h, e) ? "#36ba92" : "#ed985d"}"></i>${atNoon(d).toLocaleDateString("en", { weekday: "short" })}`,
       "",
       date(d) + " · " + (e?.n ?? "unlogged"),
     );
   })
   .join("")}</div></div>
 <div class="hbCard"><strong>Daily history</strong><p>${date(s.days[0])} – ${date(day())}</p>
 <div class="hbGrid">${s.days
   .map((d) => {
     const e = h.logs[d];
     return button(
       "Day",
       h.id + "|" + d,
       atNoon(d).getDate(),
       !e ? "" : meets(h, e) ? "hbHit" : "hbMiss",
       date(d) + " · " + (e?.n ?? "unlogged"),
     );
   })
   .join("")}</div>
 <p>🟢 On target　🟠 Outside goal　○ Unlogged</p><small>Tap a day to see or edit it. Missing days break runs and are excluded from averages.</small></div>
 <div class="hbCard"><strong>Per logged day</strong><p>${avg(s)} now (${s.logged} days) · ${avg(last)} previous period (${last.logged} days)</p>
 <strong>Context on days with activity</strong>${s.cues.map(([c, n]) => `<div class="hbCue">${c}<meter min="0" max="${s.logged}" value="${n}"></meter>${n}</div>`).join("") || "<p>Add a context tag in Note to see patterns.</p>"}
 ${s.days
   .slice()
   .reverse()
   .filter((d) => h.logs[d]?.note)
   .map((d) => `<p>${date(d)} · ${esc(h.logs[d].note)}</p>`)
   .join("")}</div>`;
  }
  function html() {
    const h = list().find((x) => x.id === active);
    if (h) return '<div class="hb">' + insights(h) + "</div>";
    const d = day(),
      count = list().filter((x) => x.logs[d]).length,
      met = list().filter((x) => meets(x, x.logs[d])).length;
    return `<div class="hb"><div class="hbHero"><div class="hbOrbit" style="--pct:${(100 * count) / (list().length || 1)}%"><b>${count}/${list().length}</b></div>
 <small>DAILY CHECK-IN</small><h2>${selected ? date(d) : "Today"}</h2><span>${count} logged · ${met} on target</span>
 <div class="hbWeek">${Array.from({ length: 7 }, (_, i) => {
   const k = moveDay(d, i - 6),
     v = atNoon(k);
   return button(
     "Date",
     k,
     v.toLocaleDateString("en", { weekday: "narrow" }) +
       "<b>" +
       v.getDate() +
       "</b>",
     k === d ? "hbChosen" : "",
     date(k),
   );
 }).join("")}</div></div>
 <div class="hbRow"><input aria-label="Log date" type="date" max="${dayKey()}" value="${d}" id="hbDate">${selected ? button("Date", dayKey(), "Today") : ""}${button("New", "", "+ Habit", "hbOn")}</div>
 ${list()
   .map((x) => card(x, d))
   .join("")}
 <h3>${list().length ? "More habits" : "Pick a starting point"}</h3>
 <div class="hbPresets">${starters.map(([n, i]) => (list().some((x) => x.name.toLowerCase() === n.toLowerCase()) ? "" : button("Preset", i, badge(i) + n))).join("")}</div>
 <p>Tap + to count an activity. Log zero to confirm a day without it. Leave unknown days blank.</p></div>`;
  }
  function handle(a, v) {
    const [id, d] = v.split("|"),
      h = list().find((x) => x.id === id);
    switch (a) {
      case "hbHome":
        selected = active = "";
        return go();
      case "hbNew":
        return editor();
      case "hbPreset":
        return editor(null, +v);
      case "hbEdit":
        return editor(h);
      case "hbDelete":
        return confirmAction(
          "Delete habit?",
          "Remove " + h.name + " and its entire history?",
          () => {
            active = "";
            return commit(list().filter((x) => x !== h));
          },
        );
      case "hbDate":
        if (!v || v > dayKey()) return;
        selected = v === dayKey() ? "" : v;
        break;
      case "hbSpan":
        span = +v;
        break;
      case "hbBack":
        active = "";
        break;
      case "hbDetails":
        active = id;
        break;
      case "hbDay":
        return entry(h, d || day());
      case "hbClear":
        return log(h, d, null);
      default: {
        const e = h.logs[day()] || { n: 0, note: "", cue: "" };
        const n = a === "hbZero" ? 0 : e.n + (a === "hbPlus" ? 1 : -1);
        if (n >= 0 && n <= 9999)
          return log(h, day(), { ...e, n }, a === "hbPlus");
        return;
      }
    }
    render();
    window.scrollTo(0, 0);
  }
  return { html, handle };
}
