// Bundles the app into dist/. `--dev` also serves it on http://127.0.0.1:4318 and rebuilds on change.
import * as esbuild from "esbuild";
import { mkdir, rm, readFile, writeFile, cp, readdir } from "node:fs/promises";
import { createServer } from "node:http";
import { basename, extname, join, normalize, resolve } from "node:path";

const dev = process.argv.includes("--dev");
const out = resolve(dev ? ".test-artifacts/dev" : "dist");
await mkdir(out, { recursive: true });
for (const f of await readdir(out)) await rm(join(out, f), { recursive: true, force: true }).catch(() => {});

/** index.html gets the hashed file names, so a new deploy is never mixed with cached files. */
const page = {
  name: "page",
  setup(b) {
    b.onEnd(async (r) => {
      if (r.errors.length) return;
      const files = Object.entries(r.metafile.outputs);
      const js = files.find(([, o]) => o.entryPoint === "src/main.jsx");
      const css = basename(js[1].cssBundle);
      const html = await readFile("src/index.html", "utf8");
      await writeFile(join(out, "index.html"), html.replace("%JS%", basename(js[0])).replace("%CSS%", css));
      await cp("public", out, { recursive: true });
      const kb = (o) => `${(o.bytes / 1024).toFixed(0)}KB`;
      console.log(files.filter(([f]) => /\.(js|css)$/.test(f)).map(([f, o]) => `${basename(f)} ${kb(o)}`).join("  "));
    });
  },
};
/** glisse 1.0.2 measures a menu's button on a delay, and throws when the page has changed in between. */
const glisse = {
  name: "glisse-unmounted-trigger",
  setup(b) {
    b.onLoad({ filter: /[\\/]glisse[\\/]dist[\\/]index\.js$/ }, async ({ path }) => {
      const code = await readFile(path, "utf8");
      const at = "const of = kind();";
      if (code.split(at).length !== 2) throw new Error("glisse changed: check whether the fix in tools/build.mjs is still needed");
      return { contents: code.replace(at, "let of; try { of = kind(); } catch { return pass(go); }"), loader: "js" };
    });
  },
};
const options = {
  entryPoints: ["src/main.jsx"],
  outdir: out,
  bundle: true, splitting: true, format: "esm", metafile: true,
  minify: !dev, sourcemap: dev,
  target: ["es2022", "safari16.4", "chrome111"],
  jsx: "automatic",
  entryNames: "[name]-[hash]", chunkNames: "[name]-[hash]", assetNames: "[name]-[hash]",
  loader: { ".woff2": "file", ".woff": "empty" },
  define: { "process.env.NODE_ENV": JSON.stringify(dev ? "development" : "production") },
  plugins: [glisse, page],
  logLevel: "warning",
};

if (!dev) await esbuild.build(options);
else {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".map": "application/json" };
  createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = normalize(join(out, path.endsWith("/") ? path + "index.html" : path));
    try {
      if (!file.startsWith(out)) throw 0;
      const body = await readFile(file);
      res.writeHead(200, { "Content-Type": `${types[extname(file)] || "application/octet-stream"}; charset=utf-8`, "Cache-Control": "no-store" }).end(body);
    } catch {
      res.writeHead(404).end("Not found");
    }
  }).listen(Number(process.env.PORT || 4318), "127.0.0.1", () => console.log("http://127.0.0.1:4318"));
}
