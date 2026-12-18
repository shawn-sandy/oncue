import { createServer } from "node:http";
import { randomUUID, createHash } from "node:crypto";
import { readFileSync, writeFileSync, renameSync, rmSync, statSync, realpathSync } from "node:fs";
import { dirname, join, basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { isDeepStrictEqual } from "node:util";

const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const asset = name => readFileSync(new URL("../assets/" + name, import.meta.url), "utf8");

// Only existing display copy can change. Unknown fields, paths and timing stay opaque.
export function checkEdit(original, candidate) {
  const expected = structuredClone(original);
  for (const [i, line] of expected.lines.entries()) {
    const scene = line.scene;
    if (scene.kind === "html") continue;
    for (const key of ["headline", "sub", "title", "caption", "follow", "kicker"]) {
      const value = candidate.lines[i]?.scene?.[key];
      if (typeof scene[key] !== "string" || scene[key] === value) continue;
      if (typeof value !== "string" || !value.trim()) throw Error("Enter scene text.");
      scene[key] = value;
    }
  }
  if (!isDeepStrictEqual(expected, candidate)) throw Error("Only scene copy can change.");
}

export function review(source, engine) {
  const file = realpathSync(source);
  if (basename(file) !== "short.json") throw Error("Select a short.json");
  const dir = dirname(file);
  const read = () => readFileSync(file);
  const current = rev => {
    if (hash(read()) !== rev) throw Error("Source changed. Reload before continuing.");
  };
  const token = "/" + randomUUID() + "/";
  const html = asset("editor.html")
    .replace("connect-src 'none'", "connect-src 'self'")
    .replace("img-src blob:", "img-src blob: 'self'")
    .replace("</html>", () => "<script>" + asset("project.js") + "</script></html>");
  let frames = [], rendered, approved;
  function action(op, data) {
    const bytes = read(), revision = hash(bytes), spec = JSON.parse(bytes);
    if (op !== "load") current(data.revision);
    if (op === "save") {
      checkEdit(spec, data.spec);
      const id = randomUUID();
      const temp = join(dir, ".draft-" + id + ".json");
      try {
        writeFileSync(temp, JSON.stringify(data.spec, null, 2) + "\n",
          {flag: "wx", mode: statSync(file).mode & 0o777});
        engine("check", temp);
        current(revision);
        writeFileSync(join(dir, "short." + id + ".bak"), bytes, {flag: "wx", mode: 0o600});
        current(revision);
        renameSync(temp, file);
        rmSync(join(dir, ".oncue-approval.json"), {force:true});
      } finally {
        rmSync(temp, {force: true});
      }
      frames = [];
      rendered = approved = undefined;
      return action("load", {});
    }
    if (op === "refresh") {
      frames = [];
      rendered = approved = undefined;
      const paths = engine("stills", file).split(/\r?\n/)
        .filter(p => /^frame-\d+\.\d+s\.png$/.test(basename(p)));
      if (paths.length !== spec.lines.length) throw Error("Incomplete engine preview.");
      frames = paths.map(p => readFileSync(join(dir, "build", "stills", basename(p))));
      current(revision);
      rendered = revision;
    }
    if (op === "approve") {
      if (rendered !== revision) throw Error("Refresh preview first.");
      const record = {revision, frames: frames.map(hash), approvedAt: new Date().toISOString()};
      const temp = join(dir, ".approval-" + randomUUID());
      writeFileSync(temp, JSON.stringify(record) + "\n", {flag:"wx", mode:0o600});
      renameSync(temp, join(dir, ".oncue-approval.json"));
      approved = revision;
    }
    return {spec, revision, fresh: rendered === revision, approved: approved === revision};
  }

  // Loopback only. A per-session capability URL, Host and Origin checks guard edits.
  return createServer((req, res) => {
    const host = "127.0.0.1:" + req.socket.localPort;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    if (req.headers.host !== host || !req.url.startsWith(token)) return res.writeHead(404).end();
    const op = req.url.slice(token.length);
    if (req.method === "GET") {
      if (!op) return res.writeHead(200, {"Content-Type":"text/html; charset=utf-8"}).end(html);
      if (/^\d+$/.test(op) && frames[op])
        return res.writeHead(200, {"Content-Type":"image/png"}).end(frames[op]);
    }
    if (req.method !== "POST" || req.headers.origin !== "http://" + host ||
        req.headers["content-type"] !== "application/json" ||
        !["load","save","refresh","approve"].includes(op)) return res.writeHead(403).end();
    let body = "";
    req.setEncoding("utf8");
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 16 * 1024 * 1024) req.destroy();
    });
    req.on("end", () => {
      res.setHeader("Content-Type","application/json");
      try { res.end(JSON.stringify(action(op, JSON.parse(body)))); }
      catch (e) { res.writeHead(409).end(JSON.stringify({error:e.message.slice(-900)})); }
    });
  }).on("listening", function () {
    this.url = "http://127.0.0.1:" + this.address().port + token;
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cli = realpathSync(process.argv[3]);
  const server = review(process.argv[2], (cmd, file) =>
    execFileSync(process.execPath, [cli, cmd, file], {encoding:"utf8", timeout:120000}));
  server.listen(0, "127.0.0.1", () => console.log(server.url));
}
