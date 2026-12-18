import { dayKey, moveDay, atNoon, validDay } from "./weekly.mjs";
import {
  activeStage,
  complete,
  ratio,
  stats,
  countDown,
  daysBetween,
  parseRoadmap,
  putStage,
  fromFields,
  toggleStage,
} from "./roadmap.mjs";

const fmt = (d, year = false) =>
  atNoon(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(year ? { year: "numeric" } : {}),
  });
const sample =
  "Arrays - 20 Dec\n- Learn array basics\n- Solve 10 problems\nTwo Pointers - 24 Dec\nSliding Window - 28 Dec\nBinary Search - 3 Jan";
const percent = (m) =>
  complete(m) ? 100 : Math.min(99, Math.round(ratio(m) * 100));
const dateInput = 'required min="1900-01-01" max="9998-12-31"';
const landscape = `<svg class="peaks" viewBox="0 0 360 148" preserveAspectRatio="none" aria-hidden="true">
 <path d="M0 103L66 83 99 88 169 56 198 70 261 17 274 33 285 26 318 61 360 47V148H0Z" fill="#89d4da" opacity=".27"/>
 <path d="M0 120L65 98 96 112 171 75 195 87 226 64 255 78 305 45 360 80V148H0Z" fill="#4494aa" opacity=".64"/>
 <path d="M0 132Q107 87 190 109T360 89V148H0Z" fill="#123c58" opacity=".88"/>
 <path class="trackLine" pathLength="100" d="M220 148Q259 136 239 112Q226 98 248 89T284 77Q261 65 305 45" fill="none" stroke="#9ef5d4" stroke-width="2.5" stroke-linecap="round"/>
 <path stroke="#fff" stroke-width="2" d="M305 45V12"/><path d="M306 12L333 20 306 28Z" fill="#ffd57d"/>
 </svg>`;

export function createPlanner({
  get,
  commit,
  goRoad,
  esc,
  btn,
  icon,
  field,
  sheet,
  submit,
  confirmAction,
  toast,
  requestAlerts,
  reviewSheet,
}) {
  let selected = "",
    opened,
    partyTimer;
  const plans = () => get().roadmaps;
  const current = () => plans().find((p) => p.id === selected) || plans()[0];
  const dailySwitch = (value) =>
    `<label class="toggle"><input type="checkbox" name="daily" ${value ? "checked" : ""}>Daily reminder · ${esc(get().eveningTime)}</label><small>One check-in for the first unfinished milestone after it starts. Change the time with the bell.</small>`;
  function reset(id = "") {
    selected = id;
    opened = undefined;
  }
  function home() {
    const chosen = plans().find((p) => activeStage(p)) || plans()[0];
    const now = chosen && activeStage(chosen);
    return `<button class="summaryWeek roadLink" data-act="roadHome" data-val="${esc(chosen?.id)}"><span class="badge">${icon("layers")}</span><span>Roadmaps<small>${now ? esc(now.name) + " · " + (now.start > dayKey() ? "Starts " + fmt(now.start) : countDown(now.end)) : chosen ? "All milestones complete" : "Plan milestones and deadlines"}</small></span>${icon("chevron-right")}</button>`;
  }
  function stageCard(m, i, p, active, today) {
    const done = complete(m),
      focus = m === active,
      late = !done && m.end < today,
      future = m.start > today;
    const expanded = opened === undefined ? focus : opened === m.id;
    const state = done
      ? "Completed"
      : late
        ? "Overdue"
        : future
          ? "Upcoming"
          : focus
            ? "In progress"
            : "Up next";
    const timing = done
      ? ""
      : future
        ? "Starts " + fmt(m.start)
        : countDown(m.end, today);
    const completed = m.tasks.filter((t) => t.done).length;
    return `<section class="stage ${done ? "finished" : late ? "behind" : focus ? "focus" : ""} ${expanded ? "expanded" : ""}" data-stage="${m.id}">
  <span class="knot">${done ? icon("check") : String(i + 1).padStart(2, "0")}</span>
  <div class="stageBox"><button data-act="roadExpand" data-val="${m.id}" aria-expanded="${expanded}" class="stageTop">
  <span class="stateText">${state}${timing ? `<span>${timing}</span>` : ""}</span>
  <strong>${esc(m.name)}</strong>
  <small>${fmt(m.start, m.start.slice(0, 4) !== m.end.slice(0, 4))} – ${fmt(m.end, true)}</small>
  ${m.tasks.length ? `<span class="stepProgress"><span><i style="width:${percent(m)}%"></i></span>${percent(m)}%</span>` : ""}
  ${icon("chevron-right")}</button>
  ${
    expanded
      ? `<div class="stageInner">
   ${m.tasks.length ? `<small class="stepCount">${completed} of ${m.tasks.length} subtasks</small>` : ""}
   ${m.tasks.map((s, k) => `<button class="stageStep" data-act="roadStep" data-val="${m.id}:${k}" aria-pressed="${s.done}"><i>${icon("check")}</i><span>${esc(s.name)}</span></button>`).join("")}
   <div class="stageTools">${btn("roadToggle", done ? "arrow-left" : "check", done ? "Reopen" : m.tasks.length ? "Finish all" : "Complete", "label", m.id)}
   ${btn("roadStage", "pencil", "Edit dates and subtasks", "", m.id)}</div>
  </div>`
      : ""
  }
  </div></section>`;
  }
  function html() {
    const p = current();
    if (!p)
      return `<section class="routeHero emptyRoute"><small>ROADMAP PLANNER</small><h2>Plan your next goal</h2><p>Break it into milestones with deadlines and check off each step.</p>${landscape}</section>
   <div class="roadActions">${btn("roadNew", "plus", "New roadmap", "label actionSolid")}${btn("roadBulk", "list-plus", "Bulk create", "label")}</div>
   <section class="routeExample"><h2>Have a schedule already?</h2><p>Paste one milestone per line. Add subtasks with a dash.</p><pre>${esc(sample)}</pre>${btn("roadExample", "layers", "Use DSA example", "label text")}</section>`;
    const active = activeStage(p),
      summary = stats(p),
      today = dayKey();
    return `<div class="planPicker"><select aria-label="Choose roadmap" id="roadPicker">${plans()
      .map(
        (q) =>
          `<option value="${q.id}" ${p.id === q.id ? "selected" : ""}>${esc(q.name)}</option>`,
      )
      .join(
        "",
      )}</select>${btn("roadManage", "ellipsis", "Manage roadmap")}</div>
   <section class="routeHero"><small>${active ? "OVERALL PROGRESS" : "ROADMAP COMPLETE"}</small>
   <b>${summary.percent}%</b><p>${summary.finished} of ${summary.total} milestones complete</p>
   ${landscape}
   <div class="routeBase">${icon("calendar-days")}${fmt(p.stages[0].start)} – ${fmt(p.stages.at(-1).end, true)}
   <button data-act="roadManage">${icon("bell")}${p.daily ? esc(get().eveningTime) : "Off"}</button></div></section>
   <div class="roadActions">${btn("roadStage", "plus", "Milestone", "label actionSolid") + btn("roadBulk", "list-plus", "Bulk add", "label")}</div>
   <div class="timeline">${p.stages.map((m, i) => stageCard(m, i, p, active, today)).join("")}</div>
   ${btn("roadNew", "plus", "New roadmap", "label line")}`;
  }
  function mount() {
    const picker = document.querySelector("#roadPicker");
    if (picker) picker.onchange = () => goRoad(picker.value);
  }
  async function persist(plan, success = false, others = plans()) {
    const next = others.some((p) => p.id === plan.id)
      ? others.map((p) => (p.id === plan.id ? plan : p))
      : [plan, ...others];
    selected = plan.id;
    await commit({ ...get(), roadmaps: next }, success ? "confirm" : "light");
  }
  function celebrate(finished) {
    const root = document.querySelector(".routeHero");
    if (!root) return;
    const banner = document.createElement("div");
    banner.className = "roadParty";
    banner.setAttribute("role", "status");
    banner.innerHTML = `<span>✓ ${finished ? "Roadmap complete!" : "Milestone complete!"}</span>${Array.from({ length: 16 }, (_, i) => `<i style="--x:${(i * 37) % 98}%;--delay:${(i % 6) * 42}ms;--turn:${(i % 2 ? 1 : -1) * (160 + i * 18)}deg"></i>`).join("")}`;
    document.querySelector(".roadParty")?.remove();
    root.after(banner);
    clearTimeout(partyTimer);
    partyTimer = setTimeout(() => banner.remove(), 2200);
  }
  function planFields(p) {
    return (
      field(
        "Roadmap name",
        "plan",
        p?.name,
        "text",
        'required maxlength="240" placeholder="DSA preparation"',
      ) + dailySwitch(p?.daily ?? get().evening)
    );
  }
  async function permissions(f, p) {
    if (f.daily && !p?.daily) await requestAlerts();
  }
  function manage(p) {
    sheet(
      "Roadmap settings",
      planFields(p) +
        submit("Save changes") +
        btn("roadNew", "plus", "New roadmap", "label line") +
        btn("roadRemove", "trash-2", "Delete roadmap", "label line danger"),
      async (f) => {
        if (!f.plan.trim()) throw Error("Name your roadmap.");
        await permissions(f, p);
        await persist({ ...p, name: f.plan.trim(), daily: !!f.daily });
      },
    );
  }
  function milestone(p, m) {
    const start = m?.start || (p ? moveDay(p.stages.at(-1).end, 1) : dayKey());
    const idx = p && m ? p.stages.indexOf(m) : -1;
    const later = idx >= 0 && idx < p.stages.length - 1;
    sheet(
      m ? "Edit milestone" : p ? "New milestone" : "New roadmap",
      `${p ? "" : planFields()}
  ${field(p ? "Milestone" : "First milestone", "stage", m?.name, "text", 'required maxlength="240" placeholder="Arrays"')}
  ${field("Start date", "start", start, "date", dateInput)}
  ${field("Deadline", "end", m?.end || moveDay(start, 6), "date", dateInput)}
  ${later ? `<label class="toggle"><input name="shift" type="checkbox" checked>Shift later milestones by the same number of days</label><small class="moveHint"></small>` : ""}
  <label>Subtasks · one per line<textarea name="steps" rows="4" placeholder="Learn the basics&#10;Solve 10 problems">${esc(m?.tasks.map((t) => t.name).join("\n"))}</textarea></label>
  ${m?.tasks.length ? "<small>Unchanged lines keep their ticks. New or renamed lines start unchecked.</small>" : ""}
  ${submit(m ? "Save changes" : p ? "Add milestone" : "Create roadmap")}
  ${p ? "" : btn("roadBulk", "list-plus", "Paste multiple milestones", "label line")}
  ${m && p.stages.length > 1 ? btn("roadDrop", "trash-2", "Delete milestone", "label line danger", m.id) : ""}`,
      async (f) => {
        const stages = putStage(p?.stages || [], fromFields(m, f), !!f.shift);
        if (!p && !f.plan.trim()) throw Error("Name your roadmap.");
        await permissions(f, p);
        opened = m?.id || stages.at(-1).id;
        await persist(
          p
            ? { ...p, stages }
            : {
                id: crypto.randomUUID(),
                name: f.plan.trim(),
                daily: !!f.daily,
                stages,
              },
        );
        document
          .querySelector('[data-stage="' + opened + '"]')
          ?.scrollIntoView({ block: "nearest" });
      },
    );
    const form = document.querySelector("dialog form");
    if (later) {
      const show = () => {
        const due = form.elements.end.value;
        const last = p.stages.at(-1).end;
        form.querySelector(".moveHint").textContent =
          validDay(due) && form.elements.shift.checked
            ? "Final deadline · " +
              fmt(moveDay(last, daysBetween(m.end, due)), true)
            : "Later dates stay fixed. Overlapping milestones cannot be saved.";
      };
      form.oninput = show;
      show();
    }
  }
  function bulk(p, example = false) {
    const first = p ? moveDay(p.stages.at(-1).end, 1) : dayKey();
    const prior = document.querySelector("dialog [name=plan]")?.value;
    const preset = example
      ? [
          "Arrays",
          "Two Pointers",
          "Sliding Window",
          "Binary Search",
          "Linked Lists",
        ]
          .map(
            (name, i) =>
              name +
              " - " +
              fmt(moveDay(first, 4 + i * 4), true) +
              (i === 0
                ? "\n- Learn array fundamentals\n- Solve 10 easy problems\n- Solve 10 medium problems\n- Solve 5 hard problems"
                : ""),
          )
          .join("\n")
      : "";
    sheet(
      p ? "Bulk add milestones" : "Bulk create",
      `${p ? "" : planFields({ name: prior || (example ? "DSA preparation" : ""), daily: p?.daily ?? get().evening })}
    ${field("First start date", "start", first, "date", dateInput)}
    <label>Milestones and deadlines<textarea name="bulk" rows="7" required placeholder="${esc(sample)}">${esc(preset)}</textarea></label>
    <small>Use Topic - 20 Dec or Topic - 2027-12-20. Start each subtask with a dash. Check the inferred years below.</small>
    <div class="planPreview" aria-live="polite"></div>${submit(p ? "Add milestones" : "Create roadmap")}`,
      async (f) => {
        const added = parseRoadmap(f.bulk, f.start);
        if (!p && !f.plan.trim()) throw Error("Name your roadmap.");
        if (p && added[0].start <= p.stages.at(-1).end)
          throw Error("Start after the last milestone.");
        await permissions(f, p);
        opened = added[0].id;
        await persist(
          p
            ? { ...p, stages: p.stages.concat(added) }
            : {
                id: crypto.randomUUID(),
                name: f.plan.trim(),
                daily: !!f.daily,
                stages: added,
              },
        );
        document
          .querySelector('[data-stage="' + opened + '"]')
          ?.scrollIntoView({ block: "nearest" });
      },
    );
    const form = document.querySelector("dialog form"),
      preview = form.querySelector(".planPreview");
    form.oninput = () => {
      const { start, bulk } = form.elements;
      if (!bulk.value.trim()) {
        preview.textContent = "";
        return;
      }
      try {
        const stages = parseRoadmap(bulk.value, start.value);
        if (p && stages[0].start <= p.stages.at(-1).end)
          throw Error("Start after the last milestone.");
        preview.innerHTML = `<strong>Review dates · ${stages.length}</strong>${stages.map((m) => `<div>${esc(m.name)}<small>${fmt(m.start, true)} – ${fmt(m.end, true)}</small></div>`).join("")}`;
      } catch (e) {
        preview.innerHTML = `<p class="danger">${esc(e.message)}</p>`;
      }
    };
    form.oninput();
  }
  async function handle(a, v) {
    const p = current(),
      [mid, key] = v.split(":"),
      m = p?.stages.find((s) => s.id === mid);
    switch (a) {
      case "roadHome":
        return goRoad(v);
      case "roadReview":
        return reviewSheet();
      case "roadNew":
        return milestone();
      case "roadExample":
        return bulk(null, true);
      case "roadBulk":
        return bulk(document.querySelector("dialog [name=plan]") ? null : p);
      case "roadManage":
        return manage(p);
      case "roadStage":
        return milestone(p, m);
      case "roadExpand": {
        const node = document.querySelector('[data-stage="' + mid + '"]');
        const wasOpen = node.classList.contains("expanded");
        opened = wasOpen ? "" : mid;
        const offset = node.getBoundingClientRect().top;
        goRoad(p.id, opened);
        const replacement = document.querySelector(
          '[data-stage="' + mid + '"]',
        );
        window.scrollBy(0, replacement.getBoundingClientRect().top - offset);
        return;
      }
      case "roadRemove":
        return confirmAction(
          "Delete this roadmap?",
          p.name + " and all of its milestones will be removed.",
          async () => {
            reset();
            await commit({
              ...get(),
              roadmaps: plans().filter((q) => q.id !== p.id),
            });
          },
        );
      case "roadDrop":
        return confirmAction(
          "Delete milestone?",
          m.name +
            " and its subtasks will be removed. Later dates will stay fixed.",
          async () => {
            opened = undefined;
            await persist({
              ...p,
              stages: p.stages.filter((s) => s.id !== mid),
            });
          },
        );
      case "roadToggle":
      case "roadStep": {
        const changed = toggleStage(
          m,
          key === undefined ? undefined : Number(key),
        );
        const done = complete(changed);
        const positive =
          key === undefined ? done : changed.tasks[Number(key)].done;
        const next = {
          ...p,
          stages: p.stages.map((t) => (t.id === mid ? changed : t)),
        };
        const finished = !activeStage(next);
        opened = done && !finished ? activeStage(next).id : mid;
        await persist(next, positive);
        if (done && !complete(m)) {
          celebrate(finished);
          document
            .querySelector('[data-stage="' + opened + '"]')
            ?.scrollIntoView({ block: "nearest" });
        }
        return;
      }
    }
  }
  return {
    home,
    html,
    mount,
    handle,
    reset,
    choose: (id, expanded) => {
      selected = id;
      opened = expanded;
    },
    add: () => milestone(current()),
  };
}
