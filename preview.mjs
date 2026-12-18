import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { once } from "node:events";

const url = "http://127.0.0.1:41739/";
const files = new Map([
  ["/", ["index.html", "text/html"]],
  ["/index.html", ["index.html", "text/html"]],
  ["/app.js", ["app.js", "text/javascript"]],
  ["/style.css", ["style.css", "text/css"]],
  ["/icon.png", ["icon.png", "image/png"]],
]);
const server = createServer(async (req, res) => {
  const file = files.get(req.url);
  if (!file || req.headers.host !== "127.0.0.1:41739") {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(new URL("./www/" + file[0], import.meta.url));
    res.writeHead(200, {"Content-Type": file[1], "Cache-Control": "no-store"}).end(data);
  } catch {
    res.writeHead(500).end("Run npm run build and refresh.");
  }
});
server.listen(41739, "127.0.0.1");
await once(server, "listening");
console.log("Pipto preview at " + url + "  Press Ctrl+C to stop.");
console.log("Browser preview stores data without encryption. Use sample data.");
if (process.argv.includes("--open")) execFile("explorer.exe", [url]);

