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
  await act("roadHome");
  await act("roadExample");
  assert.equal(await loc(".planPreview div").count(), 5);
  await act("close");
  await act("roadBulk");
  await fill("plan", "DSA Preparation");
  await fill("start", "2026-12-16");
  await fill("bulk", "Arrays - 31 Feb");
  await submit();
  assert.match(await loc(".planPreview").innerText(), /Line 1/);
  await fill(
    "bulk",
    "Arrays - 20 Dec\n- Learn array fundamentals\n- Solve 10 easy problems\n- Solve 10 medium problems\n- Solve 5 hard problems\nTwo Pointers - 24 Dec\nSliding Window - 28 Dec\nBinary Search - 3 Jan\nLinked Lists - 10 Jan",
  );
  await page.check("[name=daily]");
  assert.match(await loc(".planPreview").innerText(), /3 Jan 2027/);
  await submit();
  await page.waitForSelector(".stage.focus");
  assert.equal((await plan()).stages.length, 5);
  assert.equal(await loc(".stage").count(), 5);
  assert.match(await loc(".stage.focus").innerText(), /2 days left/);
  await act("roadStep");
  await loc(".stageStep").nth(1).click();
  await loc(".stageStep").nth(2).click();
  assert.equal(await loc(".routeHero b").innerText(), "15%");
  assert.match(await loc(".stage.focus").innerText(), /75%/);
  await page.reload();
  await act("roadHome");
  assert.equal(await loc(".stageStep[aria-pressed=true]").count(), 3);
  await page.waitForTimeout(950);
  for (const width of [320, 360, 768, 390]) {
    await page.setViewportSize({ width, height: 844 });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    assert(
      await loc(".stage").evaluateAll((elements) =>
        elements.every((e) => e.getBoundingClientRect().right <= innerWidth),
      ),
    );
  }
  await loc("main").screenshot({
    path: "preview-roadmap.png",
    style: "nav{visibility:hidden}",
  });
  await loc(".stageStep").nth(3).click();
  await page.waitForSelector(".roadParty");
  assert.match(await loc(".stage.focus").innerText(), /Two Pointers/);
  assert.equal(await loc(".routeHero b").innerText(), "20%");
  await click(".stageInner [data-act=roadStage]");
  await fill("end", "2026-12-26");
  assert.match(await loc(".moveHint").innerText(), /12 Jan 2027/);
  await page.uncheck("[name=shift]");
  await submit();
  await page.getByText(/Dates overlap/).waitFor();
  await page.check("[name=shift]");
  await submit();
  assert.equal((await plan()).stages[2].start, "2026-12-27");
  assert.equal((await plan()).stages[4].end, "2027-01-12");
  await click(".stageInner [data-act=roadStage]");
  await fill("end", "2026-12-25");
  await page.uncheck("[name=shift]");
  await submit();
  assert.equal((await plan()).stages[2].start, "2026-12-27");
  await page.clock.setFixedTime(new Date("2026-12-26T10:00:00+05:30"));
  await page.reload();
  await act("roadHome");
  assert.match(await loc(".stage.behind").innerText(), /1 day overdue/);
  await act("roadBulk");
  await fill("bulk", "Trees - 16 Jan 2027");
  await submit();
  assert.equal(await loc(".stage").count(), 6);
  await click(".stageInner [data-act=roadStage]");
  await act("roadDrop");
  await submit();
  assert.equal(await loc(".stage").count(), 5);
  await click(".roadActions [data-act=roadStage]");
  await fill("stage", "Finish course");
  await submit();
  assert.equal(await loc(".stage").count(), 6);
  await page.reload();
  await act("roadHome");
  for (let i = 0; i < 5; i++) await act("roadToggle");
  assert.equal(await loc(".routeHero b").innerText(), "100%");
  await page.getByText(/Roadmap complete!/).waitFor();
  await act("roadToggle");
  assert.equal(await loc(".routeHero b").innerText(), "83%");
  await act("roadNew");
  await fill("plan", "Spanish");
  await fill("stage", "Learn greetings");
  await fill("steps", "Hola\nGracias");
  await submit();
  assert.equal(await loc("#roadPicker option").count(), 2);
  await page.selectOption("#roadPicker", { label: "DSA Preparation" });
  assert.equal(await loc(".stage").count(), 6);
  await page.selectOption("#roadPicker", { label: "Spanish" });
  await act("roadManage");
  await fill("plan", "Spanish A1");
  await submit();
  assert.equal((await plan()).name, "Spanish A1");
  await act("roadManage");
  await act("roadRemove");
  await submit();
  assert.equal(await loc("#roadPicker option").count(), 1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await loc(".trackLine").evaluate((e) => getComputedStyle(e).animationName),
    "none",
  );
  await home();
  await act("settings");
  await act("theme");
  await home();
  await act("roadHome");
  await page.waitForSelector("body.dark");
  await loc("main").screenshot({
    path: "preview-roadmap-dark.png",
    style: "nav{visibility:hidden}",
  });
  await home();
  await act("settings");
  await act("backup");
  await fill("password", "test roadmap export");
  const pending = page.waitForEvent("download");
  await submit();
  const blob = readFileSync(await (await pending).path());
  assert(!blob.includes("DSA Preparation"));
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
  assert.equal((await plan()).stages[0].tasks.filter((t) => t.done).length, 4);
  assert.equal((await plan()).daily, false);
  assert.deepEqual(errors, []);
  console.log(
    "PASS timeline, bulk example, date errors, completion, celebrations, shifts, overdue, CRUD, plans, dark mode, motion, sizes and encrypted restore",
  );
} catch (e) {
  await page.screenshot({ path: "preview-road-error.png" }).catch(() => {});
  throw e;
} finally {
  await browser.close();
}
