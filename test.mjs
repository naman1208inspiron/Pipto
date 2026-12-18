import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  await page.route("**/*", (r) => {
    const path = new URL(r.request().url()).pathname.slice(1);
    if (
      ![
        "index.html",
        "style.css",
        "icon.png",
        "app.js",
        "transfer.html",
        "transfer.js",
      ].includes(path)
    )
      return r.abort();
    return r.fulfill({ path: "www/" + path });
  });
  const click = (s) => page.locator(s).first().click();
  const action = (a) => click('[data-act="' + a + '"]');
  const fill = (k, v) => page.fill('[name="' + k + '"]', v);
  const submit = () => click("dialog .primary");
  const home = () => click("nav [data-val=home]");
  const tile = (t) => click('.tile[data-val="' + t + '"]');
  await page.goto("https://pipto.test/index.html");
  await page.waitForSelector(".hero");
  for (const width of [320, 768, 390]) {
    await page.setViewportSize({ width, height: 844 });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  await page.screenshot({ path: "preview.png" });
  await action("weekly");
  const addGoal = async (title, amount, span) => {
    await click(".addGoal");
    await fill("title", title);
    await fill("amount", String(amount));
    await page.selectOption("[name=span]", span);
    await submit();
    await page.getByText(title, { exact: true }).waitFor();
  };
  await addGoal("Cook a new recipe", 1, "1");
  await action("goalTick");
  await page.waitForSelector(".goal.met");
  await addGoal("Read before bed", 5, "ongoing");
  await action("goalTick");
  await action("goalTick");
  await addGoal("Morning walk", 3, "4");
  await action("goalTick");
  await action("goalTick");
  await action("goalUndo");
  assert.match(await page.locator(".goal").first().innerText(), /1 \/ 3/);
  await action("weekNext");
  assert.equal(await page.locator(".goal").count(), 2);
  assert.equal(await page.locator(".checkIn").count(), 0);
  assert.match(await page.locator(".goal").first().innerText(), /0 \/ 3/);
  await action("weekBack");
  await page.reload();
  await action("weekly");
  await page.waitForSelector(".goal.met");
  assert.match(await page.locator(".goal").first().innerText(), /1 \/ 3/);
  await action("goalEdit");
  await page.selectOption("[name=span]", "custom");
  await fill("end", "2031-12-31");
  await submit();
  await page.fill("#jumpWeek", "2031-12-31");
  assert.equal(await page.locator(".goal").count(), 2);
  await action("weekNext");
  assert.equal(await page.locator(".goal").count(), 1);
  await action("weekly");
  await page.waitForTimeout(3900);
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    if (width === 390)
      await page
        .locator("main")
        .screenshot({
          path: "preview-weekly.png",
          style: "nav {visibility:hidden}",
        });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await addGoal("Test removal", 1, "1");
  await action("goalEdit");
  await action("goalDelete");
  await submit();
  assert.equal(await page.locator(".goal").count(), 3);
  await action("weekBack");
  assert.equal(await page.locator(".checkIn").count(), 0);
  await home();
  console.log(
    "PASS weekly creation, history, quota, undo, custom inclusive end, view sizes, deletion",
  );

  await action("add");
  await click("[data-act=capture][data-val=food]");
  await fill("title", "Ramen");
  await submit();
  await action("detail");
  assert.match(await page.locator("dialog a").getAttribute("href"), /youtube/);
  await action("close");
  await tile("todo");
  await action("add");
  await fill("title", "Buy coffee");
  await submit();
  await action("star");
  await action("done");
  await page.reload();
  await click("nav [data-val=stars]");
  await page.waitForSelector(".done");
  await action("detail");
  await action("edit");
  await fill("title", "Buy beans");
  await submit();
  await home();
  await action("newtab");
  await fill("title", "Books");
  await submit();
  await action("menu");
  await action("bulk");
  await fill("lines", "Dune\nEmma");
  await submit();
  assert.equal(await page.locator("article").count(), 2);
  await action("menu");
  await action("checklist");
  await action("done");
  await page.waitForSelector(".done");
  await action("menu");
  await action("rename");
  await fill("title", "Library");
  await submit();
  await home();
  await action("search");
  await page.fill("#query", "Emma");
  assert.equal(await page.locator("article").count(), 1);
  await home();
  await tile("cards");
  await action("add");
  await fill("title", "Example");
  await fill("number", "0000000000001234");
  await submit();
  assert(!(await page.locator("body").innerText()).includes("00000000"));
  await home();
  await action("settings");
  await action("theme");
  await action("backup");
  await fill("password", "example passphrase");
  const wait = page.waitForEvent("download");
  await submit();
  const blob = readFileSync(await (await wait).path());
  assert(!blob.includes("Emma"));
  await action("restore");
  await page.setInputFiles("input[type=file]", {
    name: "example.pipto",
    mimeType: "application/octet-stream",
    buffer: blob,
  });
  await fill("password", "bad passphrase");
  await submit();
  await page.getByText("Incorrect password or damaged backup.").waitFor();
  await action("close");
  await action("wipe");
  await submit();
  await action("settings");
  async function restore(buffer) {
    await action("restore");
    await page.setInputFiles("input[type=file]", {
      name: "example.pipto",
      mimeType: "application/octet-stream",
      buffer,
    });
    await fill("password", "example passphrase");
    await submit();
    await page.getByText("Replace local records?").waitFor();
    await submit();
  }
  await restore(blob);
  await action("weekly");
  assert.equal(await page.locator(".goal").count(), 3);
  await home();
  await tile("Library");
  assert.equal(await page.locator("article").count(), 2);
  await page.goto("https://pipto.test/transfer.html");
  await page.evaluate(() =>
    localStorage.setItem(
      "bd_data",
      JSON.stringify({
        cards: [{ title: "Fake", number: "0000000000001234", cvv: "987" }],
        voice: [{ note: "Hello" }],
      }),
    ),
  );
  await page.fill("input", "example passphrase");
  const transfer = page.waitForEvent("download");
  await click("button");
  const backup = readFileSync(await (await transfer).path());
  await page.goto("https://pipto.test/index.html");
  await action("settings");
  await restore(backup);
  assert(
    !(await page.evaluate(() =>
      localStorage.getItem("pipto-preview").includes("cvv"),
    )),
  );
  await tile("voice");
  await page.getByText("Hello").waitFor();
  // Long notes, titleless notes, text safety, reading and narrow screens
  await home();
  await click(".shortcuts [data-val=notes]");
  const body =
    "Pick up the prints on Friday.\n\nMaterials\n• Matte paper\n• Two wooden frames\n\n" +
    "Keep the original colours and a generous white border. ".repeat(12) +
    "\n<em>End of note</em>";
  await fill("title", "Gallery weekend");
  await fill("note", body);
  await submit();
  await tile("notes");
  assert.equal(await page.locator(".bodyText").textContent(), body);
  assert.equal(await page.locator(".bodyText em").count(), 0);
  await action("detail");
  assert.equal(await page.locator(".reader .note").textContent(), body);
  await action("size");
  assert(await page.locator("dialog.large").count());
  await action("size");
  await page.waitForTimeout(3500);
  await page.screenshot({ path: "preview-note.png" });
  for (const width of [320, 360, 412, 768, 390]) {
    await page.setViewportSize({ width, height: 844 });
    assert(
      await page.evaluate(
        () =>
          document.querySelector(".readerBody").scrollWidth <=
          document.querySelector(".readerBody").clientWidth + 1,
      ),
    );
    assert(
      await page
        .locator("dialog .actions")
        .evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight + 1),
    );
  }
  await action("close");
  await action("add");
  await fill("note", "No title needed");
  await submit();
  await page.selectOption("#order", "Oldest");
  assert.match(
    await page.locator("article").first().innerText(),
    /Gallery weekend/,
  );
  await page.selectOption("#order", "Newest");
  assert.match(
    await page.locator("article").first().innerText(),
    /No title needed/,
  );
  await page.selectOption("#order", "A–Z");
  assert.match(
    await page.locator("article").first().innerText(),
    /Gallery weekend/,
  );
  await page.fill("#query", "no title needed");
  assert.equal(await page.locator("article").count(), 1);
  await action("detail");
  await click("dialog [data-act=delete]");
  await submit();
  assert.equal(await page.locator("article").count(), 0);
  await home();
  await tile("cards");
  await action("add");
  await fill("title", "Weekend travel");
  await fill("holder", "SAMPLE USER");
  await fill("number", "0000000000004567");
  await fill("expiry", "0520");
  await page.selectOption("[name=finish]", "Forest");
  await submit();
  await page.waitForSelector(".Forest");
  await page.getByText("Expired").waitFor();
  assert.equal(await page.locator(".wallet .bank").count(), 2);
  await page.waitForTimeout(3800);
  await page.screenshot({ path: "preview-wallet.png" });
  await action("detail");
  await action("reveal");
  assert.match(await page.locator("dialog .digits").innerText(), /0000 0000/);
  await action("reveal");
  assert.match(await page.locator("dialog .digits").innerText(), /••••/);
  await action("reveal");
  await page.waitForFunction(
    () => document.querySelector("dialog .digits").textContent.includes("•"),
    null,
    { timeout: 17500 },
  );
  await click("dialog [data-act=star]");
  await action("close");
  await home();
  await action("search");
  await page.fill("#query", "Weekend travel");
  assert.equal(await page.locator("article").count(), 0);
  await home();
  await tile("secure-notes");
  await action("add");
  await fill("note", "Hidden example");
  await submit();
  await home();
  assert(!(await page.getByText("Hidden example").count()));
  await action("search");
  await page.fill("#query", "Hidden example");
  assert.equal(await page.locator("article").count(), 0);
  console.log(
    "PASS complete notes, text safety, sizes, delete, search isolation, expiry and timed card masking",
  );
  // Exercise JS integration independently of Android hardware and Google accounts.
  await page.addInitScript(() => {
    window.androidBridge = {};
    const plugins = {
      PiptoStore: [
        "read",
        "save",
        "lock",
        "authenticate",
        "addListener",
        "confirmTick",
      ],
      App: ["addListener"],
      Haptics: ["impact"],
      LocalNotifications: [
        "addListener",
        "schedule",
        "cancel",
        "requestPermissions",
      ],
      SpeechRecognition: ["requestPermissions", "start"],
    };
    let rows = [],
      locked = !!sessionStorage.getItem("protected"),
      enabled = locked;
    window.events = {};
    window.calls = [];
    window.Capacitor = {
      PluginHeaders: Object.entries(plugins).map(([name, methods]) => ({
        name,
        methods: methods.map((name) => ({
          name,
          rtype: name === "addListener" ? "callback" : "promise",
        })),
      })),
      nativeCallback: (plugin, method, args, fn) => {
        window.events[args.eventName] = fn;
        return "test";
      },
      nativePromise: async (plugin, method, args) => {
        window.calls.push(plugin + "." + method);
        if (method === "read") return { rows, locked, protected: enabled };
        if (method === "save") {
          rows = structuredClone(args.rows);
          window.lastPlan = rows[0].reviewPlan;
        }
        if (method === "lock") locked = true;
        if (method === "authenticate") {
          if (sessionStorage.getItem("cancel")) throw Error("Cancelled");
          locked = false;
          enabled = args.enable ?? enabled;
        }
        if (method === "requestPermissions" && window.denied)
          return { speechRecognition: "denied" };
        if (method === "requestPermissions")
          return { display: "granted", speechRecognition: "granted" };
        if (method === "start") {
          window.popup = args.popup;
          if (window.hold) return new Promise(() => {});
          return { matches: [window.words || "Add milk and coffee to tasks"] };
        }
        return {};
      },
    };
  });
  await page.reload();
  await tile("cards");
  await action("add");
  await page.getByText("Enable app lock").waitFor();
  await submit();
  await home();
  await tile("voice");
  await action("dictate");
  await submit();
  assert.equal(await page.locator("article").count(), 2);
  await action("detail");
  await action("edit");
  await fill("reminder", "2090-12-01T08:00");
  await submit();
  await action("done");
  await home();
  await action("settings");
  await action("lock");
  await action("unlock");
  await tile("todo");
  await page.waitForSelector(".done");
  const calls = await page.evaluate(() => window.calls);
  assert(calls.includes("PiptoStore.confirmTick"));
  await action("review");
  await page.check("dialog [name=enabled]");
  await page.evaluate(() => (window.denied = true));
  await submit();
  await page.getByText(/Allow Pipto notifications/).waitFor();
  await page.evaluate(() => (window.denied = false));
  await fill("time", "19:45");
  await page.selectOption("[name=weekly]", "Daily");
  await submit();
  const plan = () => page.evaluate(() => window.lastPlan);
  assert.equal((await plan()).minutes, 1185);
  assert.equal((await plan()).daily, true);
  assert.equal((await plan()).due.length, 1);
  await action("add");
  await fill("title", "Next year");
  await fill("due", "2035-11-06");
  await submit();
  assert((await plan()).due.includes("2035-11-06"));
  await page.evaluate(() => window.events.eveningTap({ weekly: false }));
  assert.equal(await page.locator(".filters .chosen").innerText(), "Due");
  assert.equal(await page.locator("article").count(), 1);
  assert(!(await page.getByText("Next year", { exact: true }).count()));
  await click("article:not(.done) .tick");
  assert.deepEqual((await plan()).due, ["2035-11-06"]);
  await page.evaluate(() => window.events.eveningTap({ weekly: true }));
  await addGoal("Lunch break", 1, "4");
  await action("goalTick");
  assert.equal(Object.keys((await plan()).ranges[0].met).length, 1);
  await action("goalUndo");
  assert.equal(Object.keys((await plan()).ranges[0].met).length, 0);
  await action("review");
  await page.uncheck("dialog [name=enabled]");
  await submit();
  assert.equal((await plan()).enabled, false);
  await action("roadHome");
  await action("roadNew");
  await fill("plan","Native roadmap");
  await fill("stage","Android milestone");
  await page.check("dialog [name=daily]");
  await page.evaluate(()=>window.denied=true);
  await submit();
  await page.getByText(/Allow notifications or untick/).waitFor();
  await page.evaluate(()=>window.denied=false);
  await submit();
  const rid=(await plan()).roads[0].id;
  assert.equal((await plan()).enabled,true);
  assert.deepEqual((await plan()).due,[]);
  await home();
  await page.evaluate(road=>window.events.eveningTap({road}),rid);
  await page.waitForSelector(".stage.focus");
  await home();
  await page.evaluate(road=>window.events.eveningTap({road,tasks:true,weekly:true}),rid);
  await click("dialog [data-act=roadHome]");
  await action("roadToggle");
  assert.equal((await plan()).enabled,false);
  console.log("PASS roadmap alerts and mixed reminder routing");
  console.log(
    "PASS confirmation haptics, reminder permissions, completion suppression, weekly routing and disabling",
  );

  for (const method of [
    "PiptoStore.save",
    "PiptoStore.authenticate",
    "LocalNotifications.schedule",
    "LocalNotifications.cancel",
    "Haptics.impact",
  ])
    assert(calls.includes(method), method);
  console.log(
    "PASS simulated Capacitor lock, voice tasks, reminder and haptic calls",
  );
  await page.evaluate(() => sessionStorage.setItem("protected", "yes"));
  await page.reload();
  await page.waitForSelector(".hero");
  assert.equal(
    await page.evaluate(
      () => calls.filter((s) => s === "PiptoStore.authenticate").length,
    ),
    1,
  );
  await page.evaluate(() => window.events.appStateChange({ isActive: false }));
  await page.waitForSelector(".gate");
  await page.evaluate(() => window.events.appStateChange({ isActive: true }));
  await page.waitForSelector(".hero");
  assert.equal(
    await page.evaluate(
      () => calls.filter((s) => s === "PiptoStore.authenticate").length,
    ),
    2,
  );
  await page.evaluate(() => sessionStorage.setItem("cancel", "yes"));
  await page.reload();
  await page.waitForSelector(".gate");
  assert.equal(await page.locator(".hero").count(), 0);
  await page.evaluate(() => sessionStorage.removeItem("cancel"));
  await action("unlock");
  await tile("notes");
  await action("add");
  await fill("title", "Existing title");
  await fill("note", "First line");
  await page.evaluate(() => (window.denied = true));
  await action("speak");
  await page.getByText(/Allow microphone access/).waitFor();
  await page.evaluate(() => {
    window.denied = false;
    window.words = "Voice goes here";
  });
  await action("speak");
  assert.equal(await page.evaluate(() => window.popup), false);
  assert.equal(await page.inputValue("[name=title]"), "Existing title");
  assert.equal(
    await page.inputValue("[name=note]"),
    "First line\nVoice goes here",
  );
  await page.evaluate(() => (window.hold = true));
  await action("speak");
  await click(".listening button");
  assert.equal(
    await page.inputValue("[name=note]"),
    "First line\nVoice goes here",
  );
  await submit();
  await page.waitForSelector(".bodyText");
  assert.equal(
    await page.locator(".bodyText").textContent(),
    "First line\nVoice goes here",
  );
  console.log(
    "PASS automatic unlock on startup and resume, cancellation, retry, permission denial, non-popup speech insertion and cancellation",
  );
  // Android Sharesheet, duplicate URLs and recipe workflow on simulated native storage
  await home();
  const send = (text) =>
    page.evaluate((text) => window.events.incoming({ text }), text);
  const reel = "https://www.instagram.com/reel/abc_123/?igsh=one";
  await send("Paneer tikka " + reel);
  await page.waitForSelector("#dest");
  assert.equal(await page.inputValue("[name=link]"), reel);
  assert.equal(await page.inputValue("#dest"), "food");
  await fill("title", "Paneer tikka wraps");
  await fill(
    "note",
    "Ingredients:\n- Paneer\n- Red onion\n- Mint\nMethod:\nChop the onion\nCook the paneer\nAssemble the wraps",
  );
  await click(".recipeForm summary");
  await action("parse");
  assert.equal(
    await page.inputValue("[name=ingredients]"),
    "Paneer\nRed onion\nMint",
  );
  await fill("minutes", "25");
  await fill("note", "Try the mint chutney variation.");
  await submit();
  await page.waitForSelector(".meal");
  await send("https://instagram.com/reel/abc_123/?utm_source=ig&igsh=two");
  await page.waitForSelector("dialog.reader");
  assert.equal(await page.locator(".meal").count(), 1);
  await page.getByText("Open Reel", { exact: true }).waitFor();
  await page.locator(".pantry input").first().check();
  await action("shop");
  await action("close");
  await tileOrFood();
  async function tileOrFood() {
    if (!(await page.locator(".kitchen").count())) {
      await home();
      await tile("food");
    }
  }
  await page.fill("#query", "mint");
  assert.equal(await page.locator(".meal").count(), 1);
  await page.fill("#query", "");
  await click('[data-val="≤ 30 min"]');
  assert.equal(await page.locator(".meal").count(), 1);
  await action("pick");
  await action("cook");
  await action("next");
  await action("previous");
  await action("next");
  await action("next");
  await action("finish");
  await action("close");
  await click('[data-val="Cooked"]');
  assert.equal(await page.locator(".meal").count(), 1);
  await home();
  await tile("todo");
  assert.equal(await page.locator("article").count(), 2);
  assert(!(await page.locator("main").innerText()).includes("Paneer\nFor"));
  await home();
  await tile("food");
  await action("detail");
  await page.locator(".pantry input").first().check();
  await action("shop");
  await page.getByText(/already in Tasks/).waitFor();
  await action("close");
  await action("add");
  await fill("link", reel);
  await submit();
  await page.waitForSelector(".duplicate");
  await action("close");
  await send("Crispy chilli potatoes https://www.instagram.com/reel/potato22/");
  await fill("note", "Air fryer version with garlic and sesame.");
  await submit();
  await page.waitForTimeout(4000);
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    if (width === 390) await page.screenshot({ path: "preview-food.png" });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await page
      .locator(".steam")
      .first()
      .evaluate((e) => getComputedStyle(e).animationName),
    "none",
  );
  await page.evaluate(() => window.events.appStateChange({ isActive: false }));
  await send("Locked test https://example.org/menu");
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await page.evaluate(() => window.events.appStateChange({ isActive: true }));
  await page.waitForSelector("#dest");
  assert.equal(await page.inputValue("[name=title]"), "Locked test");
  await action("close");
  await send("A plain text note");
  assert.equal(await page.inputValue("#dest"), "notes");
  await action("close");
  console.log(
    "PASS Android share simulation, locked queue, caption split, duplicate reels, groceries, cook steps, food filters, reduced motion",
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS layout, tasks, favourites, editing, bulk, rename, search, cards, encrypted restore and PWA transfer",
  );
} finally {
  await browser.close();
}
