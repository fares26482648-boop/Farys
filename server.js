import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 3000;
const host = "0.0.0.0";
const indexPath = join(__dirname, "index.html");

const htmlBuffer = await readFile(indexPath);
const etag = `"${createHash("sha1").update(htmlBuffer).digest("hex")}"`;

const server = createServer((req, res) => {
  const url = (req.url || "/").split("?")[0];

  if (url === "/favicon.ico") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, { ETag: etag });
    res.end();
    return;
  }

  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": htmlBuffer.length,
    "Cache-Control": "no-cache",
    ETag: etag,
  });

  if (req.method === "HEAD") {
    res.end();
    return;
  }

  res.end(htmlBuffer);
});

server.listen(port, host, () => {
  console.log(`Server listening at http://${host}:${port}`);
});
