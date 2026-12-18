import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  timezoneId: "Asia/Kolkata",
});
try {
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  await page.clock.setFixedTime(new Date("2026-12-18T10:00:00+05:30"));
  await page.route("**/*", (r) =>
    r.fulfill({ path: "www" + new URL(r.request().url()).pathname }),
  );
  const loc = (s) => page.locator(s);
  const click = (s) => loc(s).first().click();
  const act = (a) => click('[data-act="' + a + '"]');
  const fill = (n, v) => page.fill('[name="' + n + '"]', v);
  const submit = () => click("dialog .primary");
  const home = () => click("nav [data-val=home]");
  const plan = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem("pipto-preview")).roadmaps[0],
    );
  const url = "https://pipto.test/index.html";
  await page.goto(url);
  const data = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem("pipto-preview")).habits,
    );
  await act("hbHome");
  for (let i = 0; i < 4; i++) {
    await click('[data-act=hbPreset][data-val="' + i + '"]');
    await submit();
  }
  await act("hbPlus");
  assert.equal(
    await loc(".hbFlash .mist").evaluate(
      (e) => getComputedStyle(e).animationName,
    ),
    "hbSmoke",
  );
  await act("hbPlus");
  await act("hbMinus");
  assert.equal((await data())[0].logs["2026-12-18"].n, 1);
  await act("hbDay");
  await fill("note", "Lunch break");
  await page.selectOption("select[name=cue]", "Social");
  await submit();
  await act("hbZero");
  await loc("[data-act=hbPlus]").last().click();
  await act("hbNew");
  await fill("name", "Stretch");
  await submit();
  await loc("[data-act=hbDetails]").last().click();
  await act("hbEdit");
  await fill("name", "Yoga");
  await submit();
  await act("hbEdit");
  await act("hbDelete");
  await submit();
  assert.equal((await data()).length, 4);
  await page.fill("#hbDate", "2026-12-17");
  await act("hbZero");
  await click('[data-act=hbDate][data-val="2026-12-18"]');
  await loc("main").screenshot({
    path: "preview-habits.png",
    style: "nav{visibility:hidden}",
  });
  await act("hbDetails");
  assert.match(await loc(".hbMetrics").innerText(), /1\/2/);
  await loc("[data-act=hbSpan]").last().click();
  assert.equal(await loc(".hbGrid button").count(), 90);
  await loc(".hbGrid button").first().click();
  await fill("n", "4");
  await submit();
  await loc(".hbGrid button").first().click();
  await act("hbClear");
  assert.equal(Object.keys((await data())[0].logs).length, 2);
  await act("hbBack");
  for (const width of [320, 360, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    assert(
      await loc(".hbName strong")
        .first()
        .evaluate((e) => e.getBoundingClientRect().height < 30),
      "wrapped label " + width,
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + width,
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await act("hbPlus");
  assert.equal(
    await loc(".hbFlash .mist").evaluate(
      (e) => getComputedStyle(e).animationName,
    ),
    "none",
  );
  await home();
  assert(
    !(await loc("main")
      .innerText()
      .then((s) => s.includes("Smoking"))),
  );
  await act("settings");
  await act("theme");
  await home();
  await act("hbHome");
  await act("hbDetails");
  await loc("main").screenshot({
    path: "preview-habit-stats.png",
    style: "nav{visibility:hidden}",
  });
  const before = await data();

  await home();
  await act("settings");
  await act("backup");
  await fill("password", "test roadmap export");
  const pending = page.waitForEvent("download");
  await submit();
  const blob = readFileSync(await (await pending).path());
  assert(!blob.includes("Lunch break"));
  await act("wipe");
  await submit();
  await act("settings");
  await act("restore");
  await page.setInputFiles("input[type=file]", {
    name: "export.pipto",
    mimeType: "application/octet-stream",
    buffer: blob,
  });
  await fill("password", "test roadmap export");
  await submit();
  await page.getByText("Replace local records?").waitFor();
  await submit();
  assert.deepEqual(await data(), before);
  assert.deepEqual(errors, []);
  console.log(
    "PASS habit history, context, goals, animation, deletion, layouts, encrypted restore",
  );
} catch (e) {
  await page.screenshot({ path: "preview-habit-error.png" }).catch(() => {});
  throw e;
} finally {
  await browser.close();
}
