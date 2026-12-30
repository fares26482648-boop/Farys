import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 3000;
const host = "0.0.0.0";
const indexPath = join(__dirname, "index.html");
const cityPath = join(__dirname, "modern_city_block.glb");
const egyptPath = join(__dirname, "egypt.js");

const htmlBuffer = await readFile(indexPath);
const htmlEtag = `"${createHash("sha1").update(htmlBuffer).digest("hex")}"`;

let egyptBuffer = null;
let egyptEtag = null;
try {
  egyptBuffer = await readFile(egyptPath);
  egyptEtag = `"egypt-${createHash("sha1").update(egyptBuffer).digest("hex")}"`;
} catch {
  console.warn("egypt.js not found");
}

let cityMeta = null;
try {
  const st = await stat(cityPath);
  cityMeta = {
    size: st.size,
    etag: `"city-${st.size}-${Math.floor(st.mtimeMs)}"`,
  };
} catch {
  console.warn("modern_city_block.glb not found");
}

const server = createServer((req, res) => {
  const url = (req.url || "/").split("?")[0];

  if (url === "/favicon.ico") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (url === "/egypt.js") {
    if (!egyptBuffer) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    if (req.headers["if-none-match"] === egyptEtag) {
      res.writeHead(304, { ETag: egyptEtag });
      res.end();
      return;
    }
    res.writeHead(200, {
      "Content-Type": "text/javascript; charset=utf-8",
      "Content-Length": egyptBuffer.length,
      "Cache-Control": "no-cache",
      ETag: egyptEtag,
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    res.end(egyptBuffer);
    return;
  }

  if (url === "/modern_city_block.glb" || url === "/Modern_city_block.glb") {
    if (!cityMeta) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    if (req.headers["if-none-match"] === cityMeta.etag) {
      res.writeHead(304, { ETag: cityMeta.etag });
      res.end();
      return;
    }
    res.writeHead(200, {
      "Content-Type": "model/gltf-binary",
      "Content-Length": cityMeta.size,
      "Cache-Control": "public, max-age=3600",
      ETag: cityMeta.etag,
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(cityPath).pipe(res);
    return;
  }

  if (req.headers["if-none-match"] === htmlEtag) {
    res.writeHead(304, { ETag: htmlEtag });
    res.end();
    return;
  }

  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": htmlBuffer.length,
    "Cache-Control": "no-cache",
    ETag: htmlEtag,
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
