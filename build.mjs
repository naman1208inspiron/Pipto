import { build } from "esbuild";
import { copyFileSync, mkdirSync, readFileSync, appendFileSync } from "node:fs";
mkdirSync("www", { recursive: true });
for (const f of ["index.html", "style.css"])
  copyFileSync("src/" + f, "www/" + f);
appendFileSync("www/style.css", readFileSync("src/planner.css"));
appendFileSync("www/style.css",readFileSync("src/habits.css"));
await build({
  entryPoints: ["src/main.js"],
  bundle: true,
  minify: true,
  target: "chrome100",
  outfile: "www/app.js",
  define: { GOOGLE_ID: JSON.stringify(process.env.PIPTO_GOOGLE_WEB_ID || "") },
});
await build({
  entryPoints: ["src/transfer.js"],
  bundle: true,
  minify: true,
  outfile: "www/transfer.js",
});
copyFileSync("src/transfer.html", "www/transfer.html");
copyFileSync("android/app/src/main/res/drawable/pipto.png", "www/icon.png");
