import {
  dayKey,
  validDay,
  atNoon,
  moveDay,
  monday,
  inWeek,
  quota,
  progress,
  totals,
  upsertGoal,
  logGoal,
  restoreGoals,
  dueDay,
  reviewPlan,
} from "./weekly.mjs";
import { createHabits } from "./habit-screen.js";
import { restoreHabits } from "./habits.mjs";
import { createPlanner } from "./planner.js";
import { restoreRoadmaps } from "./roadmap.mjs";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Share } from "@capacitor/share";
import { Haptics } from "@capacitor/haptics";
import { LocalNotifications as Alerts } from "@capacitor/local-notifications";
import { SpeechRecognition as Speech } from "@capacitor-community/speech-recognition";
import { SocialLogin } from "@capgo/capacitor-social-login";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { pack, unpack, download } from "./backup";
import {
  createIcons,
  House,
  CheckCheck,
  Star,
  Plus,
  Mic,
  Search,
  Settings2,
  Utensils,
  Plane,
  Clapperboard,
  Headphones,
  LockKeyhole,
  CreditCard,
  Folder,
  ArrowLeft,
  Ellipsis,
  Check,
  Copy,
  Share2,
  Trash2,
  Pencil,
  ArrowUpRight,
  ChevronRight,
  AudioLines,
  Layers,
  ShieldCheck,
  X,
  CalendarDays,
  Bell,
  ListPlus,
  Sun,
  Moon,
  CloudDownload,
  Upload,
  LogOut,
  Eye,
  MoveRight,
} from "lucide";
const icons = {
  House,
  CheckCheck,
  Star,
  Plus,
  Mic,
  Search,
  Settings2,
  Utensils,
  Plane,
  Clapperboard,
  Headphones,
  LockKeyhole,
  CreditCard,
  Folder,
  ArrowLeft,
  Ellipsis,
  Check,
  Copy,
  Share2,
  Trash2,
  Pencil,
  ArrowUpRight,
  ChevronRight,
  AudioLines,
  Layers,
  ShieldCheck,
  X,
  CalendarDays,
  Bell,
  ListPlus,
  Sun,
  Moon,
  CloudDownload,
  Upload,
  LogOut,
  Eye,
  MoveRight,
};
const $ = (s) => document.querySelector(s),
  main = $("main"),
  nav = $("nav"),
  modal = $("dialog"),
  native = Capacitor.getPlatform() === "android",
  Store = registerPlugin("PiptoStore");
const builtins = [
  "food",
  "travel",
  "movies",
  "music",
  "todo",
  "voice",
  "secure-notes",
  "cards",
  "notes",
];
const glyphs = [
  "utensils",
  "plane",
  "clapperboard",
  "headphones",
  "check-check",
  "audio-lines",
  "lock-keyhole",
  "credit-card",
  "pencil",
];
const titles = [
  "Food",
  "Travel",
  "Movies",
  "Music",
  "Tasks",
  "Voice notes",
  "Private notes",
  "Cards",
  "Notes",
];
const special = ["home", "stars", "search", "settings"];
const name = (t) => titles[builtins.indexOf(t)] || t.replaceAll("-", " ");
const privateTab = (t) => ["secure-notes", "cards"].includes(t);
const checklist = (t) => t === "todo" || state.checklists?.includes(t);
const glyph = (t) => glyphs[builtins.indexOf(t)] || "folder";
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const icon = (i) => ' <i data-lucide="' + i + '"></i> ';
const btn = (a, i, title = "", cls = "", value = "") =>
  `<button type="button" class="${cls}" data-act="${a}" data-val="${esc(value)}" aria-label="${esc(title || a)}">${icon(i)}${cls.includes("label") ? esc(title) : ""}</button>`;
const uid = () => crypto.randomUUID();
const day = (v) => new Date(v).toDateString();
const local = (v) =>
  new Date(v - new Date(v).getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
const stamp = (v) =>
  new Date(v).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const defaults = () => ({
  tabs: [...builtins],
  items: [],
  targets: [],
  habits: [],
  roadmaps: [],
  evening: false,
  eveningTime: "20:00",
  dailyGoals: false,
  haptic: true,
  theme: "light",
  language: "en-IN",
  music: "youtube_music",
  launch: "home",
});
let state,
  view = "home",
  query = "",
  filter = "All",
  protectedApp = false,
  timer,
  order = "Priority",
  backgroundAt = 0,
  pending = false;
function toast(msg) {
  const el = $("aside");
  (modal.open ? modal : document.body).append(el);
  el.textContent = msg;
  el.className = "visible";
  clearTimeout(timer);
  timer = setTimeout(() => (el.className = ""), 3700);
}
function paint() {
  createIcons({ icons });
}
function close() {
  document.body.append($("aside"));
  clearTimeout(revealTimer);
  modal.className = "";
  modal.close();
  modal.innerHTML = "";
}
function sheet(title, html, submit) {
  close();
  modal.innerHTML = `<form><header><h2>${esc(title)}</h2>${btn("close", "x")}</header>${html}</form>`;
  modal.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    run(() => submit(Object.fromEntries(new FormData(e.target))));
  };
  paint();
  modal.showModal();
}
async function run(fn) {
  if (pending) return;
  pending = true;
  try {
    await fn();
  } catch (e) {
    toast(e.message || "Please try again.");
  } finally {
    pending = false;
    openReview();
    showIncoming();
  }
}
let authInFlight = false,
  resumeLock = false,
  recording = false,
  cancelSpeech,
  revealTimer;
async function authenticate() {
  if (authInFlight) return;
  authInFlight = true;
  try {
    await Store.authenticate({});
    await load(false);
  } finally {
    authInFlight = false;
    openReview();
    showIncoming();
  }
}
async function load(prompt = false) {
  let saved;
  if (native) {
    const result = await Store.read();
    protectedApp = result.protected;
    if (result.locked) {
      lockScreen();
      if (prompt) await authenticate();
      return;
    }
    if (result.rows.length) {
      const [meta, ...items] = result.rows;
      delete meta.reviewPlan;
      saved = { ...meta, items };
    }
  } else saved = JSON.parse(localStorage.getItem("pipto-preview"));
  state = { ...defaults(), ...saved };
  if (!state.tabs.includes("notes")) state.tabs.unshift("notes");
  go(state.tabs.includes(state.launch) ? state.launch : "home");
}
function lockScreen() {
  cancelSpeech?.();
  query = "";
  $("aside").textContent = "";
  state = null;
  close();
  nav.innerHTML = "";
  main.innerHTML = `<div class="empty gate"><img src="icon.png" alt="" width="68"><h1>Pipto</h1><p>Use your face, fingerprint or screen lock to continue.</p><button class="primary" data-act="unlock">${icon("lock-keyhole")} Unlock</button></div>`;
  paint();
}
async function save(next = state, feedback = "light") {
  const { items, ...meta } = next;
  try {
    if (native) {
      const result = await Store.save({
        rows: [{ ...meta, id: "meta", reviewPlan: reviewPlan(next) }, ...items],
      });
      notificationWarning = result?.reviewReady === false;
      if (notificationWarning)
        toast("Saved, but Android could not update evening reminders.");
    } else localStorage.setItem("pipto-preview", JSON.stringify(next));
  } catch (e) {
    await load();
    throw e;
  }
  if (!state) return;
  state = next;
  close();
  render();
  if (feedback === "confirm") tickFeedback();
  else if (native && state.haptic !== false)
    Haptics.impact({ style: "LIGHT" }).catch(() => {});
}
const habitView = Symbol("daily habits");
const habits = createHabits({
  get: () => state,
  save,
  esc,
  btn,
  sheet,
  submit: (t) => submit(t),
  field: (...a) => field(...a),
  options: (...a) => options(...a),
  confirmAction,
  go: () => go(habitView),
  render,
  uid,
});
let roadMode = false;
const planner = createPlanner({
  get: () => state,
  commit: save,
  esc,
  btn,
  icon,
  field: (...args) => field(...args),
  sheet,
  submit: (t) => submit(t),
  confirmAction,
  toast,
  reviewSheet,
  requestAlerts: async () => {
    if (native && (await Alerts.requestPermissions()).display !== "granted")
      throw Error("Allow notifications or untick the daily reminder to save.");
  },
  goRoad: (id, expanded) => {
    if (expanded !== undefined) {
      planner.choose(id, expanded);
      render();
      return;
    }
    planner.reset(id);
    go("todo", null, true);
  },
});
function go(t, week = null, road = false) {
  roadMode = road;
  weeklyMode = t === "todo" && week !== null;
  selectedWeek = weeklyMode && week !== monday() ? week : "";
  daySeen = dayKey();
  close();
  view = t;
  query = "";
  filter = "All";
  order = "Priority";
  window.scrollTo(0, 0);
  render();
}
let selectedWeek = "",
  weeklyMode = false,
  reviewTap = null,
  daySeen = dayKey(),
  notificationWarning = false;
const activeWeek = () => selectedWeek || monday();
const shortDay = (s) =>
  atNoon(s).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const period = (w) =>
  shortDay(w) +
  " – " +
  shortDay(moveDay(w, 6)) +
  " · " +
  moveDay(w, 6).slice(0, 4);
function openWeek(w = "") {
  go("todo", w);
}
function tickFeedback() {
  if (native && state?.haptic !== false)
    Store.confirmTick().catch(() =>
      Haptics.impact({ style: "MEDIUM" }).catch(() => {}),
    );
}
function refreshDay() {
  if (
    !state ||
    document.hidden ||
    modal.open ||
    pending ||
    daySeen === dayKey()
  )
    return;
  daySeen = dayKey();
  if (view === "home" || view === "todo" || view === habitView) render();
}
setInterval(refreshDay, 30000);
document.addEventListener("visibilitychange", refreshDay);
function summaryLink() {
  const { completed, total, percent } = totals(state.targets, monday());
  const upcoming = state.targets
    .map((t) => t.start)
    .filter((s) => s > monday())
    .sort()[0];
  return `<button class="summaryWeek" data-act="weekly"><span class="badge">${icon("calendar-days")}</span>
 <span>Weekly targets<small>${total ? completed + " of " + total + " met · " + percent + "% of check-ins" : upcoming ? "Next up · " + shortDay(upcoming) : "Plan this week or set a repeat schedule"}</small></span>${icon("chevron-right")}</button>`;
}
function taskTabs() {
  return `<div class="taskTabs">
 <button type="button" data-act="regular" aria-pressed="${!weeklyMode && !roadMode}">Tasks</button>
 <button type="button" data-act="weekly" aria-pressed="${weeklyMode}">Weekly targets</button>
 <button type="button" data-act="roadHome" data-val="" aria-pressed="${roadMode}">Roadmaps</button>
 ${weeklyMode || roadMode ? "" : btn("review", "bell", "Evening reminder", state.evening ? "on" : "")}
 </div>`;
}
function weeklyView() {
  const w = activeWeek(),
    now = monday(),
    past = w < now,
    future = w > now;
  const stats = totals(state.targets, w);
  const entries = state.targets.filter((g) => inWeek(g, w));
  const upcoming = state.targets
    .map((g) => g.start)
    .filter((d) => d > w)
    .sort()[0];
  const prev = state.targets
    .map((g) => g.end)
    .filter((d) => d && d < w)
    .sort()
    .pop();
  const relation = past ? "Past week" : future ? "Upcoming week" : "This week";
  const status = stats.total
    ? stats.completed === stats.total
      ? "Week complete"
      : stats.completed + " of " + stats.total + " targets met"
    : "A fresh week";
  const label = stats.total
    ? stats.logged + " of " + stats.needed + " check-ins"
    : past
      ? "No targets scheduled"
      : "Set a goal and track each check-in";
  return `<section class="weekHero">
 <div class="weekNav">${btn("weekBack", "arrow-left", "Previous week")}
 <label class="jump">${period(w)}${icon("calendar-days")}<input type="date" aria-label="Jump to week" id="jumpWeek" value="${w}" min="1900-01-01" max="9998-12-31"></label>
 ${btn("weekNext", "move-right", "Next week")}</div>
 <div class="weekStats"><div><small>${relation}</small><h2>${status}</h2><p>${label}</p></div>
 <div class="dial"><svg viewBox="0 0 90 90" aria-hidden="true"><circle cx="45" cy="45" r="38"/><circle cx="45" cy="45" r="38" pathLength="100" stroke-dasharray="${stats.percent} 100"/></svg>${stats.percent}%</div></div>
 </section>
 <div class="weekActions">${w !== now ? btn("weekly", "calendar-days", "This week", "label text") : `<small>${atNoon(dayKey()).getDay() === 0 ? "Ends today" : 7 - atNoon(dayKey()).getDay() + " days to Sunday"}</small>`}
 ${!past ? btn("goalNew", "plus", "Add target", "label addGoal") : ""}</div>
 ${entries.map((g) => goalRow(g, w, now)).join("") || `<div class="weekEmpty">${icon("calendar-days")}<h2>${past ? "No targets this week" : "What would you like to do?"}</h2><p>${past ? "Choose another week to see its results." : "Try three walks, two reading sessions or one recipe. Each Monday starts a new count."}</p></div>`}
 ${upcoming ? btn("jump", "move-right", "Next plan · " + period(upcoming), "label line", upcoming) : ""}
 ${prev ? btn("jump", "arrow-left", "Previous plan · " + period(prev), "label line", prev) : ""}
 <section class="history"><h2>Last six weeks</h2><small>Targets met each week · tap a week to view</small>
 <div>${Array.from({ length: 6 }, (_, i) => {
   const key = moveDay(now, 7 * (i - 5)),
     s = totals(state.targets, key);
   return `<button data-act="jump" data-val="${key}" class="${w === key ? "current" : ""}"><b>${s.total ? s.completed + "/" + s.total : "–"}</b><span style="--fill:${s.total ? (s.completed / s.total) * 100 : 0}%"></span><small>${shortDay(key)}</small></button>`;
 }).join("")}</div></section>`;
}
function goalRow(g, w, now) {
  const { amount, count, met } = progress(g, w);
  const status = met
    ? "Met"
    : w < now
      ? "Ended"
      : w > now
        ? "Planned"
        : amount - count + " left";
  return `<section class="goal ${met ? "met" : ""}">
 <div class="goalHead"><h2>${esc(g.title)}</h2>${btn("goalEdit", "ellipsis", "Manage " + g.title, "", g.id)}</div>
 <small>${g.start === g.end ? "One week" : g.end ? "Through " + shortDay(moveDay(g.end, 6)) + " " + moveDay(g.end, 6).slice(0, 4) : "Every week"}</small>
 <div class="goalFoot"><div><b>${count} / ${amount}</b> · ${status}<div class="meter"><span style="width:${Math.min((count / amount) * 100, 100)}%"></span></div></div>
 ${w === now ? `<div class="goalBtns">${count ? `<button data-act="goalUndo" data-val="${esc(g.id)}" aria-label="Undo check-in">−</button>` : ""}${met ? `<span aria-label="Target met">${icon("check")}</span>` : btn("goalTick", "check", "Log one for " + g.title, "checkIn", g.id)}</div>` : ""}</div>
 </section>`;
}
function targetForm(g) {
  const current = monday(),
    first = g?.start || activeWeek();
  const past = g?.end && g.end < current;
  const stop = g ? g.end : first;
  const rate = g ? quota(g, first > current ? first : current) : 1;
  sheet(
    g ? "Manage target" : "New weekly target",
    `
 ${field("Target", "title", g?.title, "text", 'required maxlength="120" placeholder="e.g. Morning walk"')}
 ${field("Check-ins per week", "amount", rate, "number", 'min="1" max="9999" required inputmode="numeric"')}
 <small>Use 1 for a single task, or a higher number for repeat activities.</small>
 ${field("First week · pick any day", "start", first, "date", g && first <= current ? "disabled" : 'required min="' + current + '" max="9998-12-31"')}
 <label>Repeat<select name="span">${options(["1", "4", "8", "12", "custom", "ongoing"], !stop ? "ongoing" : first === stop ? "1" : "custom", (k) => ({ 1: "One week", custom: "Through a date…", ongoing: "Every week until stopped" })[k] || k + " weeks")}</select></label>
 ${field("Last week · pick any day", "end", stop ? moveDay(stop, 6) : "", "date", 'max="9998-12-31"')}
 <p class="rangeHint"></p>${g ? "<small>Earlier weeks keep their original counts and quotas.</small>" : ""}
 ${submit(g ? "Save changes" : "Create target")}
 ${g ? btn("goalDelete", "trash-2", "Delete target and history", "label line danger", g.id) : ""}`,
    async (f) => {
      const start = f.start || first;
      const end = lastDay();
      if (!end && f.span !== "ongoing") throw Error("Choose the final week.");
      if (past && end && monday(end) < current && Number(f.amount) !== rate)
        throw Error("Extend this target to change its quota.");
      const goal = upsertGoal(g, {
        title: f.title,
        start,
        end,
        amount: Number(f.amount),
      });
      const targets = g
        ? state.targets.map((t) => (t.id === g.id ? goal : t))
        : [goal, ...state.targets];
      selectedWeek =
        goal.start > current
          ? goal.start
          : goal.end && goal.end < current
            ? goal.end
            : "";
      await save({ ...state, targets });
      toast(g ? "Target updated" : "Target created");
    },
  );
  const { start, end, span } = modal.querySelector("form").elements;
  function lastDay() {
    if (!start.value) return "";
    return span.value === "ongoing"
      ? ""
      : span.value === "custom"
        ? end.value
        : moveDay(monday(start.value), 7 * Number(span.value) - 1);
  }
  function preview() {
    end.closest("label").hidden = span.value !== "custom";
    end.required = !end.closest("label").hidden;
    end.disabled = !end.required;
    if (!start.value) return;
    const w = monday(start.value),
      last = lastDay();
    end.min = w;
    modal.querySelector(".rangeHint").textContent =
      "Monday " +
      shortDay(w) +
      " " +
      w.slice(0, 4) +
      (last
        ? " through Sunday " +
          shortDay(moveDay(monday(last), 6)) +
          " " +
          moveDay(monday(last), 6).slice(0, 4)
        : span.value === "ongoing"
          ? " · no end date"
          : " · choose a final week");
  }
  start.onchange = end.onchange = span.onchange = preview;
  preview();
}
async function changeGoal(g, delta) {
  const week = activeWeek(),
    changed = logGoal(g, week, delta);
  const targets = state.targets.map((t) => (t.id === g.id ? changed : t));
  await save({ ...state, targets }, delta > 0 ? "confirm" : "light");
  if (delta > 0 && progress(changed, week).met) toast("Weekly target met!");
}
function reviewSheet() {
  sheet(
    "Evening review",
    `<label class="toggle"><input type="checkbox" name="enabled" ${state.evening ? "checked" : ""}>Remind me about tasks and weekly targets</label>
 ${field("Local reminder time", "time", state.eveningTime, "time", "required")}
 <label>Include unfinished weekly targets<select name="weekly">${options(["Sunday", "Daily"], state.dailyGoals ? "Daily" : "Sunday")}</select></label>
 <p>Roadmaps use this time. Switch each roadmap’s reminder on or off in its settings.</p><p>One notification around this time for open Tasks due today or earlier, plus tasks without a date. A future reminder date keeps an undated task out until that day.</p>
 <p>Completed work is skipped. Notifications show counts only. Android may delay delivery.</p>
 ${native ? "" : "<p>Browser preview only. Install the Android app to receive reminders.</p>"}
 ${submit("Save review settings")}`,
    async (f) => {
      if (
        native &&
        f.enabled &&
        (await Alerts.requestPermissions()).display !== "granted"
      )
        throw Error(
          "Allow Pipto notifications in Android settings to enable reviews.",
        );
      await save({
        ...state,
        evening: !!f.enabled,
        eveningTime: f.time,
        dailyGoals: f.weekly === "Daily",
      });
      if (!notificationWarning)
        toast(
          f.enabled ? "Evening review set for " + f.time : "Evening review off",
        );
    },
  );
}
function openReview() {
  if (!state || pending || authInFlight || modal.open || !reviewTap) return;
  const { weekly, individual, road, tasks } = reviewTap;
  reviewTap = null;
  if (road && state.roadmaps.some((p) => p.id === road)) {
    if (tasks || weekly)
      return sheet(
        "Evening check-in",
        btn("roadHome", "layers", "Active milestone", "label line", road) +
          (tasks
            ? btn("reviewDue", "check-check", "Due tasks", "label line")
            : "") +
          (weekly
            ? btn("weekly", "calendar-days", "Weekly targets", "label line")
            : ""),
      );
    return planner.handle("roadHome", road);
  }
  if (weekly && !tasks) openWeek();
  else {
    go("todo");
    filter = individual ? "Open" : "Due";
    render();
  }
}

function tile(t) {
  const n = state.items.filter(
    (x) => x.tab === t && !(checklist(t) && x.done),
  ).length;
  return `<button class="tile" data-act="go" data-val="${esc(t)}"><span class="badge c${builtins.indexOf(t)}">${icon(glyph(t))}</span><strong>${esc(name(t))}</strong><small>${n}${checklist(t) ? " open" : ""}</small></button>`;
}
function dashboard() {
  const tasks = state.items.filter((x) => x.tab === "todo"),
    done = tasks.filter((x) => x.done).length;
  const open = tasks.length - done;
  const recent = state.items.filter((x) => !privateTab(x.tab)).slice(0, 3);
  return `<header><b class="word"><span>${icon("layers")}</span>Pipto</b><div>${btn("search", "search") + btn("settings", "settings-2")}</div></header>
 <p class="eyebrow">${new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
 <h1>${state.profile ? "Hi, " + esc(state.profile.split(" ")[0]) : "Your space"}<em>.</em></h1>
 <button class="hero" data-act="go" data-val="todo"><span class="kicker">${icon("check-check")} YOUR TASKS</span><b>${tasks.length ? (open ? open + " task" + (open === 1 ? "" : "s") + " left" : "All caught up") : "Plan your day"}</b>
 <span class="track"><span style="width:${(100 * done) / (tasks.length || 1)}%"></span></span><small>${tasks.length ? done + " of " + tasks.length + " completed" : "Add your first task →"}</small>
 <span class="art"><span></span><span></span><span>${icon("check")}<u></u><u></u><u></u></span></span></button>
 <div class="shortcuts">${btn("quick", "pencil", "Note", "label", "notes")}${btn("quick", "check-check", "Task", "label", "todo")}${btn("dictate", "mic", "Speak", "label")}</div>
 <div class="planningLinks">${summaryLink()}${planner.home()}</div><button class="hbLaunch" data-act="hbHome">${icon("calendar-days")}<span>Habits<small>Daily log &amp; insights</small></span>${icon("chevron-right")}</button><header><h2>Collections</h2>${btn("newtab", "plus", "New", "label text")}</header><section class="grid">${state.tabs.map(tile).join("")}</section>
 <header><h2>Recently added</h2>${recent.length ? btn("search", "move-right", "See all", "label text reverse") : ""}</header>
 ${recent.length ? recent.map(row).join("") : `<button class="hint" data-act="add">${icon("list-plus")}<span><strong>Save your first idea</strong><small>Capture a link, note or task</small></span>${icon("chevron-right")}</button>`}`;
}
function wordCount(value = "") {
  const n = value.trim() ? value.trim().split(/\s+/).length : 0;
  return n + " word" + (n === 1 ? "" : "s");
}
const finishes = ["Indigo", "Forest", "Copper", "Graphite"];
function cardFace(x, detail = false) {
  const expiry = String(x.expiry || "").replace(/^(\d\d)(\d\d)$/, "$1/$2");
  const [mm, yy] = expiry.split("/").map(Number);
  const days = (new Date(2000 + yy, mm, 1) - Date.now()) / 86400000;
  const warning = days < 0 ? "Expired" : days < 60 ? "Expires soon" : "";
  const tint = finishes.includes(x.finish)
    ? x.finish
    : finishes[
        Array.from(x.title || "").reduce((a, b) => a + b.charCodeAt(0), 0) % 4
      ];
  return `<button type="button" class="bank ${tint}" data-act="${detail ? "reveal" : "detail"}" data-val="${esc(x.id)}">
 <span class="bankTop"><b>${esc(x.title || "Card")}</b>${icon(detail ? "eye" : x.star ? "star" : "credit-card")}</span>
 <span class="chip"></span>
 <strong class="digits">•••• •••• •••• ${esc(x.number.slice(-4))}</strong>
 <span class="bankFoot"><span><small>Cardholder</small>${esc(x.holder || "—")}</span><span><small>${warning || "Valid thru"}</small>${esc(expiry || "—")}</span></span>
 </button>`;
}

const lines = (s = "") =>
  String(s)
    .split(/\r?\n/)
    .map((t) => t.trim().replace(/^[•*-]\s+/, ""))
    .filter(Boolean);
function sourceUrl(value) {
  try {
    const u = new URL(value);
    if (!["https:", "http:"].includes(u.protocol) || u.username || u.password)
      return null;
    return u;
  } catch {
    return null;
  }
}
function sourceName(link) {
  const u = sourceUrl(link);
  if (!u) return "My recipe";
  const host = u.hostname.replace(/^www\./, "");
  if (/(^|\.)instagram\.com$/.test(host))
    return /^\/reels?\//.test(u.pathname) ? "Instagram Reel" : "Instagram";
  if (/(^|\.)youtube\.com$|^youtu\.be$/.test(host)) return "YouTube";
  return host;
}
function linkKey(link) {
  const u = sourceUrl(link);
  if (!u) return "";
  if (/(^|\.)instagram\.com$/.test(u.hostname)) {
    const match = u.pathname.match(/^\/(?:reels?|p|tv)\/([\w-]+)/);
    if (match) return "ig:" + match[1];
  }
  for (const key of [...u.searchParams.keys()])
    if (/^(utm_.+|igsh|igshid|fbclid|gclid)$/i.test(key))
      u.searchParams.delete(key);
  u.searchParams.sort();
  return u.href;
}
function existingLink(link, id) {
  const key = linkKey(link);
  return (
    key &&
    state.items.find(
      (i) => i.id !== id && !privateTab(i.tab) && linkKey(i.link) === key,
    )
  );
}
function splitCaption(text) {
  const parts = { ingredients: [], steps: [] };
  let section = "";
  for (const raw of lines(text)) {
    const heading = raw.match(
      /^(?:[^\p{L}\d]*)?(ingredients?(?: needed)?|method|preparation|instructions?|directions?|steps?|procedure|सामग्री|विधि)\s*(?:[:：-]\s*(.*)|$)/iu,
    );
    if (heading)
      section = /^ingredient|सामग्री/i.test(heading[1])
        ? "ingredients"
        : "steps";
    const s = heading ? heading[2] : raw;
    if (s && section && !/^#/.test(s)) parts[section].push(s.trim());
  }
  return {
    ingredients: parts.ingredients.join("\n"),
    steps: parts.steps.join("\n"),
  };
}
const inbox = [];
function showIncoming() {
  if (
    !state ||
    !inbox.length ||
    modal.open ||
    pending ||
    authInFlight ||
    document.hidden
  )
    return;
  const text = inbox.shift();
  const raw = text
    .match(/https?:\/\/[^\s<>"']+/i)?.[0]
    ?.replace(/[),.;!?]+$/, "");
  const link = sourceUrl(raw) ? raw : "";
  const duplicate = existingLink(link);
  if (duplicate) {
    go(duplicate.tab);
    details(duplicate);
    toast("Already saved in " + name(duplicate.tab));
    return;
  }
  const note = link ? text.replace(link, "").trim() : text;
  const parsed = splitCaption(note);
  const food = !!link || parsed.ingredients || parsed.steps;
  const title = lines(note)[0]?.slice(0, 90) || sourceName(link);
  go(food ? "food" : "notes");
  edit(
    { title: food ? title : "", link, note, ...parsed },
    food ? "food" : "notes",
  );
}
function queueIncoming(payload) {
  const text = typeof payload?.text === "string" ? payload.text.trim() : "";
  if (text && text.length <= 64000 && inbox.length < 10) {
    inbox.push(text);
    showIncoming();
  }
}
function recipeFields(x) {
  return `<details class="recipeForm" ${x.ingredients || x.steps || x.minutes ? "open" : ""}>
 <summary>${icon("utensils")} Recipe details <small>Optional</small></summary>
 <p>Paste the caption into Notes above. Use headings like “Ingredients” and “Method” to fill these fields.</p>
 ${btn("parse", "list-plus", "Fill from notes", "label text")}
 ${field("Time in minutes", "minutes", x.minutes || "", "number", 'min="1" max="10080" step="1"')}
 <label>Ingredients · one per line<textarea name="ingredients" rows="4" placeholder="200 g paneer&#10;1 red onion">${esc(x.ingredients)}</textarea></label>
 <label>Steps · one per line<textarea name="steps" rows="4" placeholder="Chop the onion&#10;Brown the paneer">${esc(x.steps)}</textarea></label>
 </details>`;
}
function formatRecipe(x) {
  return [
    x.title,
    x.note,
    x.ingredients && "Ingredients\n" + x.ingredients,
    x.steps && "Steps\n" + x.steps,
    x.link,
  ]
    .filter(Boolean)
    .join("\n\n");
}
function kitchen() {
  const recipes = state.items.filter((x) => x.tab === "food"),
    todo = recipes.filter((x) => !x.cooked).length;
  return `<section class="kitchen"><small>MY COOKBOOK</small><h2>${todo ? todo + " to try" : "What’s cooking?"}</h2>
 ${recipes.length ? btn("pick", "move-right", "Pick for me", "label") : btn("add", "plus", "Save a recipe", "label")}
 <svg class="pan" viewBox="0 0 170 140" aria-hidden="true">
 <ellipse cx="89" cy="116" rx="56" ry="10" fill="#5c150e" opacity=".22"/>
 <g class="skillet" transform="rotate(-24 87 78)"><path d="M118 80H165" stroke="#242039" stroke-width="16" stroke-linecap="round"/>
 <circle cx="75" cy="76" r="50" fill="#29273c" stroke="#ffb673" stroke-width="3"/>
 <circle cx="75" cy="76" r="43" fill="#45425a" stroke="#19182c" stroke-width="2"/>
 <path d="M44 75C39 58 55 44 74 48S108 47 107 69S98 95 85 96S68 111 52 97Z" fill="#fff4db"/>
 <circle cx="74" cy="73" r="16" fill="#f49c19"/><circle cx="74" cy="71" r="14" fill="#ffbf25"/><ellipse cx="70" cy="65" rx="5" ry="3" fill="#ffe79f"/>
 <path d="M54 67l4 -4m35 15l4 3M68 92l5 -2M87 55l4 -1" stroke="#4f8c4e" stroke-linecap="round" stroke-width="3"/>
 </g><g fill="none" stroke="#fff2cd" stroke-width="3.5" stroke-linecap="round"><path class="steam" d="M59 40q8-8 0-15t0-15"/><path class="steam" d="M78 34q8-8 0-15t0-15"/><path class="steam" d="M97 39q8-8 0-15t0-15"/></g></svg></section>
 <div class="mealFilters">${["All", "To try", "≤ 30 min", "Cooked"].map((t) => `<button data-act="filter" data-val="${t}" class="${filter === t ? "chosen" : ""}">${t}</button>`).join("")}</div>`;
}
function mealRow(x) {
  return `<article class="entry meal">
 <button class="summary" data-act="detail" data-val="${esc(x.id)}">
 <small>${icon(x.link ? "arrow-up-right" : "utensils")} ${esc(sourceName(x.link))}</small>
 <strong>${esc(x.title || "Recipe")}</strong>
 <span class="mealChips"><b>${x.cooked ? "Cooked" : "To try"}</b>${x.minutes ? esc(x.minutes) + " min" : ""} ${x.ingredients ? "· " + lines(x.ingredients).length + " ingredients" : ""}</span>
 ${x.note ? `<span class="bodyText">${esc(x.note)}</span>` : ""}</button>
 ${btn("star", "star", "Favourite", x.star ? "gold" : "", x.id)}</article>`;
}
function recipeBody(x) {
  const ingredients = lines(x.ingredients),
    steps = lines(x.steps);
  return `<section class="recipeBody">
 <div class="recipeBar">${btn("cooked", "check-check", x.cooked ? "Cooked ✓" : "Mark cooked", "label", x.id)} ${x.minutes ? `<span>${esc(x.minutes)} min</span>` : ""}</div>
 ${!steps.length && !ingredients.length ? btn("edit", "pencil", "Add recipe details", "label line", x.id) : ""}
 ${steps.length ? btn("cook", "utensils", "Start cooking", "label primary", x.id) : ""}
 ${
   ingredients.length
     ? `<h2>Ingredients</h2><p>Tick what you already have.</p>
 ${ingredients.map((v, i) => `<label class="pantry"><input type="checkbox" value="${i}"><span>${esc(v)}</span></label>`).join("")}
 ${btn("shop", "list-plus", "Add missing items to Tasks", "label line", x.id)}`
     : ""
 }
 ${steps.length ? `<h2>Method</h2><ol>${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}
 </section>`;
}
function cooking(x, index = 0) {
  const steps = lines(x.steps);
  const n = Math.min(steps.length - 1, Math.max(0, index));
  sheet(
    "Cooking mode",
    `<div class="cookStep">
 <small>${esc(x.title)}</small>
 <progress max="${steps.length}" value="${n + 1}"></progress><b>STEP ${n + 1} OF ${steps.length}</b>
 <h2>${esc(steps[n])}</h2>
 ${x.ingredients ? `<details><summary>Ingredients</summary><p class="note">${esc(x.ingredients)}</p></details>` : ""}
 <div class="recipeBar">${btn("previous", "arrow-left", n ? "Back" : "Recipe", "label", x.id)}
 ${n + 1 === steps.length ? btn("finish", "check", "Finish", "label primary", x.id) : btn("next", "move-right", "Next", "label primary", x.id)}</div></div>`,
  );
  modal.dataset.step = String(n);
}
async function shopping(x) {
  const pantry = Array.from(modal.querySelectorAll(".pantry input"));
  const key = (s) => s.trim().toLowerCase().replace(/\s+/g, " ");
  const saved = new Set(
    state.items
      .filter((i) => i.tab === "todo" && !i.done)
      .map((i) => key(i.title)),
  );
  const items = [];
  lines(x.ingredients).forEach((title, i) => {
    if (pantry[i]?.checked || saved.has(key(title))) return;
    saved.add(key(title));
    items.push({
      id: uid(),
      date: Date.now(),
      tab: "todo",
      title,
      note: "For " + x.title,
      star: false,
      done: false,
    });
  });
  if (!items.length) return toast("Everything is checked or already in Tasks.");
  await save({ ...state, items: [...items, ...state.items] });
  if (state) {
    details(x);
    toast(items.length + " added to Tasks");
  }
}

function row(x) {
  if (view === "food" && x.tab === "food") return mealRow(x);
  if (x.tab === "cards") return cardFace(x);
  const task = checklist(x.tab);
  const badge = task
    ? btn("done", "check", x.done ? "Reopen" : "Complete", "tick", x.id)
    : `<span class="badge c${builtins.indexOf(x.tab)}">${icon(glyph(x.tab))}</span>`;
  const reminder =
    x.remind && !x.done
      ? `<span class="reminder">${icon("bell")}${esc(new Date(x.remind).toLocaleString())}</span>`
      : "";
  return `<article class="entry ${x.done ? "done" : ""}">
 ${badge}<button class="summary" data-act="detail" data-val="${esc(x.id)}">
 <small>${esc(name(x.tab))} · ${stamp(x.date)}</small>
 ${x.title ? `<strong>${esc(x.title)}</strong>` : ""}
 ${x.note ? `<span class="bodyText">${esc(x.note)}</span>` : ""}
 ${x.tab === "todo" && x.due && !x.done ? `<span class="due ${x.due < dayKey() ? "late" : ""}">${x.due < dayKey() ? "Overdue · " : x.due === dayKey() ? "Due today · " : "Due "}${shortDay(x.due)}</span>` : ""}${reminder}</button>${btn("star", "star", "Favourite", x.star ? "gold" : "", x.id)}</article>`;
}
function listing() {
  let list = state.items.filter((x) =>
    view === "stars"
      ? x.star && !privateTab(x.tab)
      : view === "search"
        ? !privateTab(x.tab)
        : x.tab === view,
  );
  if (query)
    list = list.filter((x) =>
      [x.title, x.note, x.link, x.ingredients, x.steps, x.number?.slice(-4)]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
  if (filter === "To try") list = list.filter((x) => !x.cooked);
  if (filter === "Cooked") list = list.filter((x) => x.cooked);
  if (filter === "≤ 30 min")
    list = list.filter((x) => x.minutes > 0 && x.minutes <= 30);
  if (filter === "Due")
    list = list.filter((x) => !x.done && dueDay(x) <= dayKey());
  if (filter === "Open") list = list.filter((x) => !x.done);
  if (filter === "Done") list = list.filter((x) => x.done);
  if (filter === "Today")
    list = list.filter((x) =>
      dueDay(x) ? dueDay(x) === dayKey() : day(x.date) === day(Date.now()),
    );
  if (order === "A–Z")
    list.sort((a, b) =>
      (a.title || a.note || "").localeCompare(b.title || b.note || ""),
    );
  else if (order === "Newest") list.sort((a, b) => b.date - a.date);
  else if (order === "Oldest") list.sort((a, b) => a.date - b.date);
  else
    list.sort(
      (a, b) =>
        Number(a.done) - Number(b.done) || Number(b.star) - Number(a.star),
    );
  $("#matchCount").textContent =
    list.length + (list.length === 1 ? " item" : " items");
  $("section.list").innerHTML =
    list.map(row).join("") ||
    (view === "food" && !state.items.some((i) => i.tab === "food")
      ? `<div class="firstMeal">${icon("share-2")}<h2>Save your favourite Reels</h2><p>In Instagram, choose Share → More → Pipto. Or tap + and paste a link here.</p></div>`
      : `<div class="empty">${icon(glyph(view))}<h2>${query ? "No matches" : view === "stars" ? "No favourites yet" : "Nothing here yet"}</h2><p>${query ? "Try a different search." : view === "stars" ? "Tap a star to keep an item here." : "Use the + button to add something."}</p></div>`);
  paint();
}
function render() {
  if (!state) return;
  document.body.className = state.theme === "dark" ? "dark" : "";
  nav.innerHTML = [
    ["home", "house", "Home"],
    ["todo", "check-check", "Tasks"],
    ["add", "plus", "Add"],
    ["voice", "mic", "Voice"],
    ["stars", "star", "Saved"],
  ]
    .map(([t, i, n]) =>
      btn(
        t === "add" ? "add" : "go",
        i,
        n,
        t === "add" ? "fab" : "label " + (view === t ? "active" : ""),
        t,
      ),
    )
    .join("");
  if (view === habitView) {
    main.innerHTML =
      `<header>${btn("home", "arrow-left", "Home")}<h2>Habits</h2><div></div></header>` +
      habits.html();
    paint();
    return;
  }
  if (view === "home") main.innerHTML = dashboard();
  else {
    const title = special.includes(view)
      ? { search: "Search", stars: "Favourites", settings: "Settings" }[view]
      : name(view);
    main.innerHTML = `<header>${btn("home", "arrow-left", "Home")}<h2>${esc(title)}</h2><div>${!special.includes(view) ? btn("menu", "ellipsis", "Collection options") : ""}</div></header>`;
    if (view === "todo") {
      main.innerHTML += taskTabs();
      if (roadMode) {
        main.querySelector("header>div").innerHTML = btn(
          "roadReview",
          "bell",
          "Review time",
        );
        main.innerHTML += planner.html();
        planner.mount();
        paint();
        return;
      }
      if (weeklyMode) {
        main.querySelector("header>div").innerHTML = btn(
          "review",
          "bell",
          "Evening reminder",
          state.evening ? "on" : "",
        );
        main.innerHTML += weeklyView();
        $("#jumpWeek").onchange = (e) => {
          if (validDay(e.target.value)) openWeek(monday(e.target.value));
        };
        paint();
        return;
      }
    }
    if (view === "settings") main.innerHTML += settings();
    else {
      main.innerHTML += `${view === "food" ? kitchen() : ""}<label class="search">${icon("search")}<input id="query" type="search" placeholder="Search ${view === "search" ? "collections" : esc(title)}" value="${esc(query)}"></label>
 ${["stars", "search"].includes(view) ? "<p>Private notes and cards stay in their collections.</p>" : ""}
 ${view === "voice" ? btn("dictate", "mic", "Record a thought", "primary label") : ""}
 ${checklist(view) ? '<div class="filters">' + (view === "todo" ? ["All", "Today", "Due", "Open", "Done"] : ["All", "Today", "Open", "Done"]).map((f) => `<button class="${filter === f ? "chosen" : ""}" data-act="filter" data-val="${f}">${f}</button>`).join("") + "</div>" : ""}<div class="sortBar"><small id="matchCount"></small><select aria-label="Sort items" id="order">${options(["Priority", "Newest", "Oldest", "A–Z"], order, (s) => (s === "Priority" ? "Starred first" : s))}</select></div><section class="list ${view === "cards" ? "wallet" : ""}"></section>`;
      $("#order").onchange = (e) => {
        order = e.target.value;
        listing();
      };
      $("#query").oninput = (e) => {
        query = e.target.value;
        listing();
      };
      listing();
    }
  }
  paint();
}
const field = (title, key, value = "", type = "text", attr = "") =>
  `<label>${title}<input name="${key}" type="${type}" value="${esc(value)}" ${attr}></label>`;
const options = (values, v, format = (x) => x) =>
  values
    .map(
      (t) =>
        `<option value="${esc(t)}" ${t === v ? "selected" : ""}>${esc(format(t))}</option>`,
    )
    .join("");
const submit = (t) => `<button class="primary">${t}</button>`;
function confirmAction(title, body, fn) {
  sheet(title, `<p>${esc(body)}</p>${submit("Confirm")}`, fn);
}
function linkFor(x) {
  if (x.link) return x.link;
  if (x.tab === "notes") return "";
  const q = encodeURIComponent(x.title);
  if (x.tab === "music")
    return (
      ({
        spotify: "https://open.spotify.com/search/",
        apple_music: "https://music.apple.com/us/search?term=",
        youtube_music: "https://music.youtube.com/search?q=",
      }[state.music] || "https://music.youtube.com/search?q=") + q
    );
  if (x.tab === "food")
    return "https://www.youtube.com/results?search_query=" + q;
  if (!["todo", "voice", "cards", "secure-notes"].includes(x.tab))
    return "https://www.google.com/search?q=" + q;
  return "";
}
function details(x) {
  const card = x.tab === "cards",
    link =
      privateTab(x.tab) || (x.tab === "notes" && !x.link) ? "" : linkFor(x);
  const readTools = x.note
    ? `<button type="button" class="size" data-act="size" aria-label="Change text size">Aa</button>`
    : "";
  const meta = `<div class="readMeta">${icon(glyph(x.tab))} ${stamp(x.date)} ${x.note ? " · " + wordCount(x.note) : ""}${readTools}</div>`;
  const actions =
    btn("edit", "pencil", "Edit", "label", x.id) +
    btn("copy", "copy", card ? "Number" : "Copy", "label", x.id) +
    (!privateTab(x.tab)
      ? btn("share", "share-2", "Share", "label", x.id)
      : "") +
    btn(
      "star",
      "star",
      x.star ? "Unsave" : "Save",
      "label " + (x.star ? "gold" : ""),
      x.id,
    ) +
    btn("delete", "trash-2", "Delete", "label danger", x.id);
  const target = /^https?:\/\//i.test(link)
    ? `<a target="_blank" rel="noopener noreferrer" href="${esc(link)}">${icon("arrow-up-right")} ${x.link ? (sourceName(x.link) === "Instagram Reel" ? "Open Reel" : "Open link") : "Search " + esc(name(x.tab))}</a>`
    : "";
  sheet(
    name(x.tab),
    `<div class="readerBody">
 ${card ? cardFace(x, true) + `<p class="revealHint">Tap the card to show its number for 15 seconds</p>` : meta}
 ${!card && x.title ? `<h1>${esc(x.title)}</h1>` : ""}
 ${x.tab === "food" ? target + recipeBody(x) : ""}
 ${x.note ? `<div class="note">${esc(x.note)}</div>` : ""}
 ${x.due ? `<p>Due ${esc(x.due)}</p>` : ""}
 ${x.remind ? `<p>${icon("bell")} ${esc(new Date(x.remind).toLocaleString())}</p>` : ""}
 ${x.tab === "food" ? "" : target}
 ${x.tab === "todo" && (dueDay(x) ? dueDay(x) !== dayKey() : day(x.date) !== day(Date.now())) ? btn("today", "calendar-days", "Move to today", "label", x.id) : ""}
 </div><div class="actions">${actions}</div>`,
  );
  modal.className = "reader";
  modal.scrollTop = 0;
}
async function schedule(x, old) {
  if (!native || x.tab !== "todo") return;
  if (
    old &&
    old.remind === x.remind &&
    old.done === x.done &&
    old.title === x.title
  )
    return;
  if (x.remind && !x.done && x.remind > Date.now()) {
    if ((await Alerts.requestPermissions()).display !== "granted")
      throw Error("Allow notifications to set a reminder.");
    x.alertId =
      x.alertId ||
      (crypto.getRandomValues(new Uint32Array(1))[0] % 2147483646) + 1;
    await Alerts.schedule({
      notifications: [
        {
          id: x.alertId,
          title: "Pipto reminder",
          body: x.title,
          schedule: { at: new Date(x.remind) },
          extra: { id: x.id },
        },
      ],
    });
  } else if (old?.alertId)
    await Alerts.cancel({ notifications: [{ id: old.alertId }] });
}
async function update(x, feedback = "light") {
  const old = state.items.find((y) => y.id === x.id);
  await schedule(x, old);
  await save(
    {
      ...state,
      items: old
        ? state.items.map((y) => (y.id === x.id ? x : y))
        : [x, ...state.items],
    },
    feedback,
  );
}
function edit(
  x = {},
  tab = x.tab || (state.tabs.includes(view) ? view : "food"),
) {
  const card = tab === "cards",
    task = tab === "todo",
    voice = tab === "voice",
    secure = privateTab(tab);
  if (secure && native && !protectedApp) return requireLock();
  sheet(
    x.id ? "Edit item" : tab === "food" ? "Save to Food" : "New item",
    `${
      x.id || secure
        ? ""
        : `<label>Collection<select id="dest">${options(
            state.tabs.filter((t) => !privateTab(t)),
            tab,
            name,
          )}</select></label>`
    }
 ${field(card ? "Card name" : "Title", "title", x.title, "text", voice || tab === "notes" || tab === "secure-notes" ? "" : "required")}
 ${
   card
     ? field(
         "Card number",
         "number",
         x.number,
         "text",
         'required inputmode="numeric" pattern="[0-9 ]{12,23}" autocomplete="off"',
       ) +
       field("Name on card", "holder", x.holder) +
       field(
         "Expiry (MM/YY)",
         "expiry",
         x.expiry?.replace(/^(\d\d)(\d\d)$/, "$1/$2"),
         "text",
         'pattern="(0[1-9]|1[0-2])/[0-9]{2}"',
       )
     : ""
 }${card ? `<label>Card colour<select name="finish">${options(finishes, x.finish)}</select></label>` : ""}${!task && !voice && !secure ? field("Link (optional)", "link", x.link, "url", 'placeholder="https://"') : ""}
 <label>Notes<textarea name="note" rows="5" placeholder="Write a note…">${esc(x.note)}</textarea></label>
 ${task ? field("Due date (optional)", "due", x.due, "date") + field("Reminder", "reminder", x.remind ? local(x.remind) : "", "datetime-local") : ""}
 ${!secure ? btn("speak", "mic", "Dictate into notes", "label text") : ""}${tab === "food" ? recipeFields(x) : ""}${submit("Save")}`,
    async (f) => {
      const item = {
        ...x,
        ...f,
        title: f.title.trim(),
        note: f.note.trim(),
        id: x.id || uid(),
        tab,
        date: x.date || Date.now(),
        star: !!x.star,
        done: !!x.done,
      };
      if (tab !== "food") {
        delete item.ingredients;
        delete item.steps;
        delete item.minutes;
        delete item.cooked;
      }
      if (item.link) {
        if (!sourceUrl(item.link))
          throw Error("Use a valid http or https link.");
        const existing = existingLink(item.link, item.id);
        if (
          existing &&
          item.link !== state.items.find((i) => i.id === item.id)?.link
        ) {
          const warning =
            modal.querySelector(".duplicate") || document.createElement("div");
          warning.className = "duplicate";
          warning.innerHTML = `Already in ${esc(name(existing.tab))} ${btn("detail", "arrow-up-right", "View saved item", "label", existing.id)}`;
          modal.querySelector("[name=link]").after(warning);
          warning.scrollIntoView({ block: "center" });
          return;
        }
      }
      if (item.link && privateTab(tab)) delete item.link;
      if (!item.title && !voice && tab !== "notes" && tab !== "secure-notes")
        throw Error("Enter a title.");
      if (!item.title && !item.note) throw Error("Enter a title or note.");
      if (item.link && !/^https?:\/\//i.test(item.link))
        throw Error("Use an http or https link.");
      if (card) {
        item.number = item.number.replaceAll(" ", "");
        if (!/^\d{12,19}$/.test(item.number))
          throw Error("Check the card number.");
      }
      if (task) {
        item.remind = f.reminder ? Date.parse(f.reminder) : null;
        delete item.reminder;
        if (
          item.remind &&
          item.remind <= Date.now() &&
          item.remind !== x.remind
        )
          throw Error("Choose a future time.");
      }
      await update(item);
      toast("Saved to " + name(tab));
    },
  );

  const note = $("[name=note]");
  const count = document.createElement("small");
  count.className = "wordCount";
  note.after(count);
  note.oninput = () => {
    count.textContent = wordCount(note.value);
  };
  note.oninput();
  const linkInput = modal.querySelector("[name=link]");
  if (linkInput)
    linkInput.oninput = () => {
      modal.querySelector(".duplicate")?.remove();
      const title = modal.querySelector("[name=title]");
      if (!title.value.trim() && sourceUrl(linkInput.value))
        title.value = sourceName(linkInput.value);
    };
  const expiry = $("[name=expiry]");
  if (expiry)
    expiry.oninput = () => {
      expiry.value = expiry.value
        .replace(/\D/g, "")
        .slice(0, 4)
        .replace(/^(\d{2})(\d)/, "$1/$2");
    };
  if ($("#dest"))
    $("#dest").onchange = (e) =>
      edit(
        { ...x, ...Object.fromEntries(new FormData($("form"))) },
        e.target.value,
      );
}
function batch(text = "", tab = view) {
  sheet(
    "Quick capture",
    `<label>Collection<select name="tab">${options(
      state.tabs.filter((t) => !privateTab(t)),
      tab,
      name,
    )}</select></label><label>One item per line<textarea name="lines" rows="6" required>${esc(text)}</textarea></label>${btn("speak", "mic", "Dictate items", "label text") + submit("Add items")}`,
    async (f) => {
      const items = f.lines
        .split(/\n/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((title) => ({
          title,
          tab: f.tab,
          id: uid(),
          date: Date.now(),
          done: false,
          star: false,
        }));
      if (!items.length) throw Error("Enter at least one item.");
      await save({ ...state, items: [...items, ...state.items] });
      go(f.tab);
    },
  );
}
async function speak() {
  if (
    native &&
    (await Speech.requestPermissions()).speechRecognition !== "granted"
  )
    throw Error("Allow microphone access in Android settings to dictate.");
  if (!state) return "";
  const status = document.createElement("div");
  status.className = "listening";
  status.innerHTML = `${icon("audio-lines")}<span role="status">Listening…</span><button type="button">Cancel</button>`;
  (modal.open ? modal : document.body).append(status);
  paint();
  let timer, rec;
  recording = true;
  try {
    const cancelled = new Promise((resolve) => {
      cancelSpeech = () => {
        if (native) Speech.stop().catch(() => {});
        else rec?.abort();
        resolve("");
      };
      status.querySelector("button").onclick = cancelSpeech;
      timer = setTimeout(cancelSpeech, 45000);
    });
    const result = native
      ? Speech.start({
          language: state.language,
          maxResults: 1,
          popup: false,
          partialResults: false,
        }).then((r) => r.matches?.[0] || "")
      : new Promise((resolve, reject) => {
          const API =
            window.SpeechRecognition || window.webkitSpeechRecognition;
          if (!API) return reject(Error("Speech unavailable in this browser."));
          rec = new API();
          rec.lang = state.language;
          rec.onresult = (e) => resolve(e.results[0][0].transcript);
          rec.onerror = () => reject(Error("Could not hear you. Try again."));
          rec.onend = () => resolve("");
          rec.start();
        });
    const words = (await Promise.race([result, cancelled])).trim();
    if (!words && state) toast("No speech added.");
    return words;
  } finally {
    clearTimeout(timer);
    recording = false;
    cancelSpeech = null;
    status.remove();
  }
}
function split(text) {
  return text
    .split(/\s+(?:and|then|next)\s+|[,;\n]/i)
    .map((s) => s.trim())
    .filter(Boolean)
    .join("\n");
}
async function dictate() {
  const text = await speak();
  if (!text) return;
  const m = text.match(/^add (.+) (?:to|in) (.+)$/i);
  if (m) {
    const dest = m[2].trim().toLowerCase().replace(/[.]$/, "");
    const t = state.tabs.find(
      (t) => t.toLowerCase() === dest || name(t).toLowerCase() === dest,
    );
    if (t && !privateTab(t)) return batch(split(m[1]), t);
    if (!t && validTab(dest)) {
      await save({ ...state, tabs: [...state.tabs, dest] });
      return batch(split(m[1]), dest);
    }
  }
  if (checklist(view)) return batch(split(text), view);
  if (state.auto)
    return update({
      note: text,
      tab: "voice",
      id: uid(),
      date: Date.now(),
      star: false,
      done: false,
    });
  edit({ note: text }, "voice");
}
function validTab(t) {
  return (
    t &&
    t.length <= 42 &&
    ![
      ...state.tabs,
      ...special,
      ...titles,
      "constructor",
      "__proto__",
      "toString",
    ].some((a) => a.toLowerCase() === t.toLowerCase())
  );
}
function collection(rename) {
  const old = view;
  sheet(
    rename ? "Rename collection" : "New collection",
    field(
      "Name",
      "title",
      rename ? old : "",
      "text",
      'required maxlength="42"',
    ) + submit("Save"),
    async (f) => {
      const t = f.title.trim();
      if (!validTab(t)) throw Error("Choose a different name.");
      const tabs = rename
        ? state.tabs.map((a) => (a === old ? t : a))
        : [...state.tabs, t];
      await save({
        ...state,
        tabs,
        checklists: (state.checklists || []).map((a) =>
          rename && a === old ? t : a,
        ),
        launch: rename && state.launch === old ? t : state.launch,
        items: rename
          ? state.items.map((x) => (x.tab === old ? { ...x, tab: t } : x))
          : state.items,
      });
      go(t);
    },
  );
}
function menu() {
  const custom = !builtins.includes(view);
  sheet(
    name(view),
    btn("add", "plus", "New item", "label line") +
      (!privateTab(view)
        ? btn("bulk", "list-plus", "Add multiple items", "label line") +
          btn("dictate", "mic", "Voice capture", "label line")
        : "") +
      (custom
        ? btn(
            "checklist",
            "check-check",
            checklist(view) ? "Use as notes" : "Use as checklist",
            "label line",
          ) +
          btn("rename", "pencil", "Rename", "label line") +
          btn("drop", "trash-2", "Delete collection", "label line danger")
        : ""),
  );
}
function settings() {
  const pref = (title, key, list, format) =>
    `<label>${title}<select data-pref="${key}">${options(list, state[key], format)}</select></label>`;
  return `<section class="panel"><h2>${esc(state.profile || "On this device")}</h2><p>Your data stays on this device. Signing in adds a profile. It doesn’t sync your collections.</p>
 ${state.profile ? btn("logout", "log-out", "Sign out", "line label") : GOOGLE_ID && native ? '<button class="primary" data-act="login">Sign in with Google</button>' : "<small>Google sign-in needs OAuth setup.</small>"}</section>
 <section class="panel">${btn("theme", state.theme === "dark" ? "sun" : "moon", state.theme === "dark" ? "Use light mode" : "Use dark mode", "line label")}
 ${pref("Start screen", "launch", ["home", ...state.tabs], (t) => (t === "home" ? "Home" : name(t)))}
 ${pref("Music links", "music", ["youtube_music", "apple_music", "spotify"], (t) => ({ youtube_music: "YouTube Music", apple_music: "Apple Music", spotify: "Spotify" })[t])}
 ${pref("Speech language", "language", ["en-IN", "hi-IN", "en-US", "en-GB", "es-ES", "fr-FR", "de-DE"], (x) => new Intl.DisplayNames(["en"], { type: "language" }).of(x))}
 <label class="toggle"><input type="checkbox" data-pref="auto" ${state.auto ? "checked" : ""}>Save voice notes automatically</label></section>
 <section class="panel"><h2>Reminders & touch</h2>${btn("review", "bell", state.evening ? "Evening review · " + state.eveningTime : "Set evening review", "line label")}
 <label class="toggle"><input type="checkbox" data-pref="haptic" ${state.haptic !== false ? "checked" : ""}>Haptic feedback</label></section>
 <section class="panel"><h2>Privacy & backup</h2>
 ${native ? btn("protect", "shield-check", protectedApp ? "Disable app lock" : "Enable app lock", "line label") + (protectedApp ? btn("lock", "lock-keyhole", "Lock now", "line label") : "") : "<p>Browser preview uses unencrypted test storage. Use fictional data only.</p>"}
 ${btn("backup", "cloud-download", "Encrypted backup", "line label") + btn("restore", "upload", "Restore backup", "line label") + btn("wipe", "trash-2", "Clear local records", "line label danger")}</section>`;
}
async function protect(enable) {
  await Store.authenticate({ enable });
  protectedApp = enable;
  close();
  render();
}
function requireLock() {
  confirmAction(
    "Enable app lock",
    "Use your fingerprint, face or device screen lock to protect Pipto before saving private data.",
    () => protect(true),
  );
}
async function google(login) {
  await SocialLogin.initialize({
    google: {
      webClientId: GOOGLE_ID,
      mode: "online",
      skipAuthOnlyAuthorizationAfterSignIn: true,
    },
  });
  if (login) {
    const { result } = await SocialLogin.login({
      provider: "google",
      options: { scopes: ["email", "profile"] },
    });
    if (!result.idToken) throw Error("Google could not verify this sign-in.");
    state.profile =
      result.profile.name || result.profile.email || "Google user";
  } else {
    await SocialLogin.logout({ provider: "google" });
    delete state.profile;
  }
  await save();
}
function backup(restore) {
  sheet(
    restore ? "Restore backup" : "Encrypted backup",
    `<p>${restore ? "Restoring replaces local records. Future reminders will be rescheduled." : "Keep your password safe. It cannot be recovered."}</p>${restore ? '<input type="file" name="file" required>' : ""}${field("Backup password (12+ characters)", "password", "", "password", 'minlength="12" required')}${submit(restore ? "Review backup" : "Create file")}`,
    async (f) => {
      if (restore) {
        const data = await unpack(f.file, f.password);
        if (
          !Array.isArray(data.items) ||
          !Array.isArray(data.tabs) ||
          !data.tabs.every((t) => typeof t === "string" && !special.includes(t))
        )
          throw Error("Invalid collections.");
        const targets = restoreGoals(data.targets);
        const habitsData = restoreHabits(data.habits);
        const roadmaps = restoreRoadmaps(data.roadmaps, false);
        const tabs = [...new Set([...builtins, ...data.tabs])];
        const items = data.items.map(
          ({
            tab,
            title,
            note,
            link,
            number,
            holder,
            expiry,
            finish,
            ingredients,
            steps,
            minutes,
            cooked,
            star,
            done,
            date,
            remind,
            due,
          }) => {
            if (!tabs.includes(tab)) throw Error("Invalid collection.");
            return {
              id: uid(),
              tab,
              title: String(title || ""),
              note: String(note || ""),
              link: String(link || ""),
              number:
                tab === "cards"
                  ? String(number || "").replace(/\D/g, "")
                  : undefined,
              holder,
              expiry,
              ...(tab === "food"
                ? {
                    ingredients: String(ingredients || ""),
                    steps: String(steps || ""),
                    minutes: Number(minutes) || "",
                    cooked: !!cooked,
                  }
                : {}),
              finish: finishes.includes(finish) ? finish : undefined,
              star: !!star,
              done: !!done,
              date: Number(date) || Date.now(),
              remind: Number(remind) || null,
              due: validDay(due) ? due : "",
            };
          },
        );
        if (native && !protectedApp && items.some((x) => privateTab(x.tab)))
          return requireLock();
        return confirmAction(
          "Replace local records?",
          items.length +
            " items and " +
            targets.length +
            " weekly targets and " +
            roadmaps.length +
            " roadmaps and " +
            habitsData.length +
            " habits will replace your current collection. Turn reminders back on for restored roadmaps.",
          async () => {
            const next = {
              ...defaults(),
              tabs,
              items,
              targets,
              habits: habitsData,
              roadmaps,
              haptic: data.haptic !== false,
              evening: state.evening,
              eveningTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(data.eveningTime)
                ? data.eveningTime
                : "20:00",
              dailyGoals: !!data.dailyGoals,
              checklists: Array.isArray(data.checklists)
                ? data.checklists.filter(
                    (t) => tabs.includes(t) && !builtins.includes(t),
                  )
                : [],
              profile: state.profile,
              theme: data.theme === "dark" ? "dark" : "light",
              auto: !!data.auto,
              music: data.music || "youtube_music",
              language: data.language || "en-IN",
              launch: tabs.includes(data.launch) ? data.launch : "home",
            };
            if (native) {
              await clearAlerts();
              for (const item of items)
                try {
                  await schedule(item);
                } catch {
                  item.remind = null;
                  toast("Some reminders could not be scheduled.");
                }
            }
            await save(next);
            go("home");
          },
        );
      }
      const { profile, ...data } = state;
      const blob = await pack(data, f.password);
      if (!native) download(blob);
      else {
        const base64 = await new Promise((ok, no) => {
          const r = new FileReader();
          r.onload = () => ok(r.result.split(",")[1]);
          r.onerror = no;
          r.readAsDataURL(blob);
        });
        const { uri } = await Filesystem.writeFile({
          directory: Directory.Cache,
          path: "Pipto-" + Date.now() + ".pipto",
          data: base64,
        });
        await Share.share({ title: "Pipto backup", files: [uri] });
      }
      close();
    },
  );
}
async function clearAlerts() {
  const { notifications } = await Alerts.getPending();
  if (notifications.length) await Alerts.cancel({ notifications });
}
async function handle(a, v) {
  if (a === "unlock") return authenticate();
  if (!state) return;
  const x = state.items.find((i) => i.id === v);
  if (a.startsWith("hb")) return habits.handle(a, v || "");
  if (a.startsWith("road")) return planner.handle(a, v || "");
  const goal = state.targets.find((t) => t.id === v);
  switch (a) {
    case "reviewDue":
      go("todo");
      filter = "Due";
      return render();
    case "weekly":
      return openWeek();
    case "regular":
      return go("todo");
    case "jump":
      return openWeek(v);
    case "weekBack":
      return openWeek(moveDay(activeWeek(), -7));
    case "weekNext":
      return openWeek(moveDay(activeWeek(), 7));
    case "goalNew":
      if (activeWeek() < monday()) openWeek();
      return targetForm();
    case "goalEdit":
      return targetForm(goal);
    case "goalTick":
      return changeGoal(goal, 1);
    case "goalUndo":
      return changeGoal(goal, -1);
    case "goalDelete":
      return confirmAction(
        "Delete weekly target?",
        goal.title + " and all of its check-ins will be removed.",
        () =>
          save({ ...state, targets: state.targets.filter((g) => g.id !== v) }),
      );
    case "review":
      return reviewSheet();
    case "close":
      return close();
    case "go":
      return go(v);
    case "home":
    case "settings":
    case "search":
      go(a);
      if (a === "search") $("#query").focus();
      return;
    case "parse": {
      const parsed = splitCaption($("[name=note]").value);
      let changed = 0;
      for (const key of ["ingredients", "steps"]) {
        const input = modal.querySelector('[name="' + key + '"]');
        if (parsed[key] && !input.value.trim()) {
          input.value = parsed[key];
          changed++;
        }
      }
      return toast(
        changed
          ? "Review the filled fields before saving."
          : "Use Ingredients and Method headings. Only empty fields are filled.",
      );
    }
    case "pick": {
      const choices = Array.from(document.querySelectorAll(".meal .summary"));
      if (!choices.length) return toast("Try another filter.");
      const untried = choices.filter(
        (c) => !state.items.find((i) => i.id === c.dataset.val).cooked,
      );
      const pool = untried.length ? untried : choices;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      picked.scrollIntoView({ block: "center" });
      return details(state.items.find((i) => i.id === picked.dataset.val));
    }
    case "shop":
      return shopping(x);
    case "cook":
      return cooking(x);
    case "previous":
      return Number(modal.dataset.step) === 0
        ? details(x)
        : cooking(x, Number(modal.dataset.step) - 1);
    case "next":
      return cooking(x, Number(modal.dataset.step) + 1);
    case "finish":
    case "cooked": {
      const updated = { ...x, cooked: a === "finish" || !x.cooked };
      await update(updated);
      if (state) {
        details(updated);
        toast(
          updated.cooked
            ? "Cooked! Saved to your cookbook."
            : "Moved back to To try",
        );
      }
      return;
    }
    case "filter":
      filter = v;
      return render();
    case "menu":
      return menu();
    case "add":
      if (view === habitView) return habits.handle("hbNew", "");
      if (roadMode) return planner.add();
      if (weeklyMode) {
        if (activeWeek() < monday()) openWeek();
        return targetForm();
      }
      if (!state.tabs.includes(view))
        return sheet(
          "Save to",
          `<section class="grid">${state.tabs.map((t) => tile(t).replace('data-act="go"', 'data-act="capture"')).join("")}</section>`,
        );
      return edit();
    case "quick":
      return edit({}, v);
    case "capture":
      return edit({}, v);
    case "bulk":
      return batch();
    case "edit":
      return edit(x);
    case "detail":
      return details(x);
    case "dictate":
      return dictate();
    case "speak": {
      const input = $("[name=lines]") || $("[name=note]");
      const words = await speak();
      if (!words || !input?.isConnected || !state) return;
      const line = input.name === "lines" ? split(words) : words;
      input.value += (input.value ? "\n" : "") + line;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
      input.scrollTop = input.scrollHeight;
      return;
    }
    case "today":
      return update({ ...x, date: Date.now(), due: dayKey() });
    case "done":
    case "star": {
      const reading = modal.classList.contains("reader");
      const updated = { ...x, [a]: !x[a] };
      await update(updated, a === "done" && updated.done ? "confirm" : "light");
      if (reading && state) details(updated);
      return;
    }
    case "delete":
      return confirmAction(
        "Delete item?",
        x.title || "This cannot be undone.",
        async () => {
          if (native && x.alertId)
            await Alerts.cancel({ notifications: [{ id: x.alertId }] });
          await save({
            ...state,
            items: state.items.filter((i) => i.id !== v),
          });
        },
      );
    case "share":
      return Share.share({
        title: x.title,
        text:
          x.tab === "food"
            ? formatRecipe(x)
            : [x.title, x.note, linkFor(x)].filter(Boolean).join("\n"),
      });
    case "size":
      modal.classList.toggle("large");
      return;
    case "reveal": {
      const digits = $("dialog .digits"),
        hint = $(".revealHint");
      const mask = () => {
        digits.textContent = "•••• •••• •••• " + x.number.slice(-4);
        hint.textContent = "Tap the card to show its number for 15 seconds";
      };
      clearTimeout(revealTimer);
      if (!digits.textContent.includes("•")) return mask();
      digits.textContent = x.number.replace(/(.{4})/g, "$1 ").trim();
      hint.textContent = "Tap again to hide the number";
      revealTimer = setTimeout(mask, 15000);
      return;
    }
    case "copy":
      await navigator.clipboard.writeText(
        x.tab === "food"
          ? formatRecipe(x)
          : x.number || [x.title, x.note, x.link].filter(Boolean).join("\n"),
      );
      return toast("Copied");
    case "newtab":
    case "rename":
      return collection(a === "rename");
    case "checklist":
      return save({
        ...state,
        checklists: checklist(view)
          ? state.checklists.filter((t) => t !== view)
          : [...(state.checklists || []), view],
      });
    case "drop":
      return confirmAction(
        "Delete collection?",
        name(view) + " and its contents will be removed.",
        async () => {
          await save({
            ...state,
            checklists: state.checklists?.filter((t) => t !== view),
            tabs: state.tabs.filter((t) => t !== view),
            items: state.items.filter((i) => i.tab !== view),
            launch: state.launch === view ? "home" : state.launch,
          });
          go("home");
        },
      );
    case "theme":
      return save({
        ...state,
        theme: state.theme === "dark" ? "light" : "dark",
      });
    case "login":
    case "logout":
      return google(a === "login");
    case "protect":
      if (protectedApp && state.items.some((i) => privateTab(i.tab)))
        throw Error("Remove private notes and cards before disabling lock.");
      return protect(!protectedApp);
    case "lock":
      await Store.lock();
      return lockScreen();
    case "restore":
    case "backup":
      return backup(a === "restore");
    case "wipe":
      return confirmAction(
        "Clear local records?",
        "All collections, preferences and reminders will be removed.",
        async () => {
          if (native) await clearAlerts();
          await save({ ...defaults(), profile: state.profile });
          go("home");
        },
      );
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (b) run(() => handle(b.dataset.act, b.dataset.val));
});
document.addEventListener("change", (e) => {
  if (e.target.id === "hbDate" && e.target.validity.valid)
    return run(() => habits.handle("hbDate", e.target.value));
  if (e.target.matches(".pantry input:checked")) tickFeedback();
  const key = e.target.dataset.pref;
  if (key)
    run(() =>
      save({
        ...state,
        [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
      }),
    );
});
let start, hold;
main.addEventListener(
  "touchstart",
  (e) => {
    start = e.touches[0];
    const tile = e.target.closest(".tile");
    if (tile)
      hold = setTimeout(() => {
        go(tile.dataset.val);
        menu();
        start = null;
      }, 650);
  },
  { passive: true },
);
main.addEventListener("touchmove", () => clearTimeout(hold), { passive: true });
main.addEventListener(
  "touchend",
  (e) => {
    clearTimeout(hold);
    if (
      !start ||
      !state ||
      roadMode ||
      modal.open ||
      !state.tabs.includes(view)
    )
      return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    if (
      Math.abs(dx) > 85 &&
      Math.abs(e.changedTouches[0].clientY - start.clientY) < 55
    )
      go(state.tabs[state.tabs.indexOf(view) + (dx < 0 ? 1 : -1)] || "home");
  },
  { passive: true },
);
if (native) {
  Store.addListener("eveningTap", (data) => {
    reviewTap = data;
    openReview();
  });
  modal.addEventListener("close", openReview);
  Store.addListener("incoming", queueIncoming);
  document.addEventListener("visibilitychange", showIncoming);
  modal.addEventListener("close", showIncoming);
  App.addListener("backButton", () => {
    if (recording) cancelSpeech?.();
    else if (modal.open) close();
    else if (state && (weeklyMode || roadMode)) go("todo");
    else if (state && view !== "home") go("home");
    else App.minimizeApp();
  });
  App.addListener("appStateChange", ({ isActive }) => {
    if (!protectedApp || authInFlight) return;
    if (!isActive) {
      backgroundAt = Date.now();
      if (!state) {
        resumeLock = true;
        return;
      }
      if (recording || (!pending && !$("input[type=file]"))) {
        resumeLock = true;
        lockScreen();
        Store.lock().catch(() =>
          toast("Could not lock. Close Pipto and try again."),
        );
      }
    } else {
      if (backgroundAt && Date.now() - backgroundAt >= 60000) {
        resumeLock = true;
        lockScreen();
        Store.lock();
      }
      backgroundAt = 0;
      if (resumeLock) {
        resumeLock = false;
        authenticate().catch((e) => toast(e.message || "Tap Unlock to retry."));
      }
    }
  });
  Alerts.addListener("localNotificationActionPerformed", () => {
    reviewTap = { weekly: false, individual: true };
    openReview();
  });
}
run(() => load(true));
