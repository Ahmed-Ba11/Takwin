// A document as HTML, used for reading, PDF and page images. Same classes as the editor, so all of them look alike.
import { LOOKS, PAPER, TEMPLATES, coverOf, excerpt, numbering, finished, titleText } from "./doc.js";
import { strokes } from "./ink.js";
import { cooked } from "./photo.js";
import { escapeHTML, direction, localDigits } from "./text.js";

const NUM = /^\s*[+\-−]?[0-9٠-٩]+(?:[.,٫٬/:][0-9٠-٩]+)*\s?[%٪]?/;
/** The leading figure of a «رقم بارز» paragraph. */
export function statSpan(text) {
  const m = text.match(NUM);
  return m && m[0].trim() ? [m[0].length - m[0].trimStart().length, m[0].trimEnd().length] : null;
}

const FLAG_TAG = [["s", "s"], ["u", "u"], ["i", "em"], ["b", "strong"]];
export function runsHTML(runs) {
  return (runs || []).map((r) => {
    let h = escapeHTML(r.t).replace(/\n/g, "<br>");
    for (const [k, tag] of FLAG_TAG) if (r[k]) h = `<${tag}>${h}</${tag}>`;
    for (const k of ["f", "z", "c", "h"]) if (r[k]) h = `<span data-${k}="${r[k]}">${h}</span>`;
    if (r.e) h = `<span data-e="${r.e}">${h}</span>`;
    if (r.a) h = `<a href="${escapeHTML(r.a)}" rel="noopener noreferrer nofollow" target="_blank">${h}</a>`;
    return h;
  }).join("");
}
function statHTML(runs) {
  const s = statSpan(runs.map((r) => r.t).join(""));
  if (!s) return runsHTML(runs);
  const head = [], tail = [];
  let at = 0;
  for (const r of runs) {
    const cut = Math.max(0, Math.min(r.t.length, s[1] - at));
    if (cut) head.push({ ...r, t: r.t.slice(0, cut) });
    if (cut < r.t.length) tail.push({ ...r, t: r.t.slice(cut) });
    at += r.t.length;
  }
  return `<span class="t-num">${runsHTML(head)}</span>${runsHTML(tail)}`;
}

const TAG = { h1: "h2", h2: "h3", quote: "blockquote" };
const LIST = { ul: 1, ol: 1, step: 1, check: 1 };
export function blockHTML(x, n = 0) {
  if (x.k === "hr") return `<div class="t-hr" data-v="${x.v}"><hr data-v="${x.v}"></div>`;
  if (x.k === "img") return `<figure class="t-img" data-w="${x.w}"><img src="${x.src}" alt="${escapeHTML(x.alt)}"></figure>`;
  const dir = direction(x.r.map((r) => r.t).join(""));
  const at = [["data-k", x.k], ["data-al", x.al], ["data-tn", x.tn], ["data-sp", x.sp], ["data-ck", x.ck], ["data-n", n && localDigits(n, dir)], ["dir", dir], ["role", LIST[x.k] && "listitem"]]
    .filter(([, v]) => v).map(([k, v]) => ` ${k}="${v}"`).join("");
  const tick = x.k === "check" ? `<span class="t-tick" role="img" aria-label="${x.ck ? "منجزة" : "غير منجزة"}"></span>` : "";
  const tag = TAG[x.k] || "p";
  return `<${tag}${at}>${tick}${x.k === "stat" ? statHTML(x.r) : runsHTML(x.r)}</${tag}>`;
}

/** A highlight colour chosen together with a treatment becomes that treatment's colour. */
const HUE = [
  { red: ["#fbc7c4", "#a25a58"], orange: ["#f7ccb2", "#9d613a"], yellow: ["#ead3a2", "#8e6c0c"], green: ["#bce1c0", "#488151"], blue: ["#b7dafc", "#4176a6"], violet: ["#d8cffa", "#7666a3"], gray: ["#d3d6db", "#6e7278"] },
  { red: ["#734846", "#eeb3b0"], orange: ["#704c36", "#eab89b"], yellow: ["#665224", "#dbc187"], green: ["#3e5f42", "#a6d1ab"], blue: ["#3a5875", "#a1c9f0"], violet: ["#574f73", "#c7bced"], gray: ["#535559", "#c1c4ca"] },
];
if (typeof document !== "undefined") {
  const el = document.createElement("style");
  el.textContent = HUE.map((set, dark) => Object.entries(set).map(([k, v]) => `.page${dark ? "[data-dark]" : ""} [data-e]:has([data-h="${k}"]){${Object.entries(strokes(...v)).map((x) => x.join(":")).join(";")}}`).join("")).join("");
  document.head.append(el);
}

/* ---------- The page around the text ---------- */
const ART_DIR = "art/";
export const hasPhoto = (d) => d.bg === "photo" && !!d.img;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const blend = (a, b, k) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(",")})`; };
/** Behind a sheet of paper the page takes a deeper colour, so the sheet stands out. */
const baseOf = (d) => {
  const l = LOOKS[d.look];
  if (d.fr === "cards" || (d.bg === "folds" && ["sheet", "torn"].includes(d.fr))) return l.deep;
  return PAPER.has(d.fr) ? l.g[0] : l.bg;
};
/** Page colours as custom properties. Text straight on a photo is white or dark, whichever the photo carries. */
export function lookVars(d) {
  let l = LOOKS[d.look];
  if (hasPhoto(d) && !PAPER.has(d.fr)) {
    l = d.lit
      ? { ...l, ink: "#14161a", soft: "#33373d", accent: "#14161a", line: "rgba(20,22,26,.28)", fill: "rgba(255,255,255,.4)", bg: "#ffffff" }
      : { ...l, ink: "#ffffff", soft: "#f0eee9", accent: "#ffffff", line: "rgba(255,255,255,.42)", fill: "rgba(255,255,255,.18)", bg: "#1b1c1f" };
  }
  return { "--bg": l.bg, "--ink": l.ink, "--soft": l.soft, "--accent": l.accent, "--line": l.line, "--fill": l.fill, "--deep": l.deep, "--on": l.on, "--g0": l.g[0], "--g1": l.g[1], "--g2": l.g[2], "--base": baseOf(d),
    "--pen": hasPhoto(d) && l.bg === "#1b1c1f" ? "rgba(255,255,255,.34)" : blend(l.bg, l.accent, l.dark ? 0.4 : 0.26),
    ...strokes(hasPhoto(d) && l.bg === "#1b1c1f" ? "rgba(255,255,255,.34)" : blend(l.bg, l.accent, l.dark ? 0.42 : 0.3), l.accent),
    "--gt1": isDark(d) ? "rgba(255,255,255,.96)" : blend("#ffffff", l.accent, 0.55), "--gt2": isDark(d) ? "rgba(255,255,255,.46)" : blend("#ffffff", l.accent, 0.92),
    "--gl": ((d.gl ?? 50) / 100).toFixed(2), ...(hasPhoto(d) && { "--to": d.px.to / 100, "--shade": `0 1px ${3 + d.px.sh / 8}px rgba(${d.lit ? "255,255,255" : "0,0,0"},${(d.px.sh / 110).toFixed(2)})` }) };
}
export const isDark = (d) => (hasPhoto(d) && !PAPER.has(d.fr) ? !d.lit : !!LOOKS[d.look].dark);
export const pageAttrs = (d) => ({
  "data-dark": isDark(d) ? "1" : undefined, "data-bg": hasPhoto(d) || d.bg !== "photo" ? d.bg : "glow", "data-fr": d.fr, "data-hd": d.hd, "data-tf": d.tf, "data-bf": d.bf, "data-sz": d.sz,
});

const esc = (s) => encodeURIComponent(s).replace(/'/g, "%27");
const svgURI = (w, h, body) => `url("data:image/svg+xml,${esc(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${body}</svg>`)}")`;
const GRAIN = `url("${ART_DIR}grain.webp") 0 0/128px 128px`;
export function backHTML(d) {
  const l = LOOKS[d.look];
  const base = baseOf(d);
  const bg = hasPhoto(d) || d.bg !== "photo" ? d.bg : "glow";
  const [a, b, c] = l.g;
  let css = base, inner = "";
  if (bg === "grain") css = `${GRAIN},url("${ART_DIR}specks.png") 0 0/320px 320px,${base}`;
  if (bg === "mist") css = `${GRAIN},linear-gradient(180deg,${a} 0%,${b} 58%,${l.dark ? c : l.bg} 100%)`;
  if (bg === "glow") css = `${GRAIN},radial-gradient(circle at 88% 8%,${a} 0%,${a}00 52%),radial-gradient(circle at 4% 62%,${c} 0%,${c}00 50%),radial-gradient(circle at 96% 98%,${a} 0%,${a}00 42%),${b}`;
  if (bg === "folds") css = `url("${ART_DIR}folds.webp") center/cover,${GRAIN},${base}`;
  if (bg === "grid") css = `linear-gradient(${l.line} 1px,transparent 1px) 0 0/100% 26px,linear-gradient(90deg,${l.line} 1px,transparent 1px) 0 0/26px 100%,${base}`;
  if (bg === "dots") css = `${svgURI(18, 18, `<circle cx="9" cy="9" r="1.3" fill="${l.dark ? l.soft : base === l.bg ? l.soft : "#fff"}" fill-opacity=".55"/>`)} 0 0/18px 18px,${base}`;
  if (bg === "arch") (css = `${GRAIN},${base}`), (inner = `<i class="p-arch" style="background:linear-gradient(180deg,${a},${b})"></i>`);
  if (bg === "photo") {
    const x = d.px, on = !PAPER.has(d.fr), veil = d.lit && x.op < 60 ? "255,255,255" : d.lit ? "255,255,255" : "8,10,14";
    css = x.op < 100 ? (d.lit ? "#ffffff" : "#15161a") : base;
    inner = `<i class="p-photo" style="background-image:url(${cooked(d) || d.img});background-position:50% ${x.y}%;opacity:${x.op / 100}"></i>`;
    if (x.vg) inner += `<i class="p-veil" style="background:radial-gradient(ellipse at 50% 46%,rgba(0,0,0,0) 38%,rgba(${d.lit ? "255,255,255" : "0,0,0"},${(x.vg / 118).toFixed(2)}) 118%)"></i>`;
    if (x.dim) inner += `<i class="p-veil" style="background:rgba(${veil},${(x.dim / 100 * (on ? 1 : 0.6)).toFixed(2)})"></i>`;
    if (x.gr) inner += `<i class="p-veil" style='background:${GRAIN};opacity:${x.gr / 100}'></i>`;
    if (x.bars) inner += `<i class="p-bar"></i><i class="p-bar end"></i>`;
  }
  return `<div class="p-bg" aria-hidden="true"><div class="p-bg-in"${["mist", "glow", "folds", "photo", "arch"].includes(bg) ? " data-stick" : ""} style='background:${css}'>${inner}</div></div>`;
}

/** A torn edge: the same every time, so the page never shifts between screen and file. */
function tear(seed, n, w, amp) {
  let s = seed, out = [];
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let drift = 0;
  for (let i = 0; i <= n; i++) {
    drift = drift * 0.82 + (rnd() - 0.5) * 0.7;
    out.push([(i / n) * w, amp * (0.5 + drift * 0.55 + (rnd() - 0.5) * 0.34)]);
  }
  return out.map(([x, y]) => [x.toFixed(1), Math.max(0.5, Math.min(amp - 0.5, y)).toFixed(1)]);
}
/** A drawing that belongs to one edge of the page. */
const line = (p) => p.map((q) => q.join(" ")).join("L");
const edge = (color, seed, flip) => {
  const p = tear(seed, 120, 390, 14), q = p.map(([x, y], i) => [x, (+y + 2 + ((i * 7) % 5) * 0.5).toFixed(1)]);
  const g = `<path d="M0 20L${line(p)}L390 20Z" fill="#fff" fill-opacity=".85"/><path d="M0 20L${line(q)}L390 20Z" fill="${color}"/>`;
  return svgURI(390, 20, flip ? `<g transform="matrix(1 0 0 -1 0 20)">${g}</g>` : g);
};
export function tornSheet(w, h, color, seed = 7) {
  const t = tear(seed, 60, w, 7), r = tear(seed + 3, 60, h, 7), b = tear(seed + 5, 60, w, 7), l = tear(seed + 9, 60, h, 7);
  const pts = [...t, ...r.map(([y, x]) => [w - x, y]), ...b.map(([x, y]) => [w - x, h - y]), ...l.map(([y, x]) => [x, h - y])];
  return svgURI(w, h, `<path d="M${line(pts)}Z" fill="${color}"/>`);
}
export function panelHTML(d) {
  const l = LOOKS[d.look];
  if (d.fr === "open") return "";
  const inner = {
    sheet: `<i class="p-tape"></i>`,
    torn: `<i class="p-edge" style='background-image:${edge(l.bg, 11)}'></i><i class="p-edge end" style='background-image:${edge(l.bg, 29, true)}'></i>`,
    line: `<i class="p-inline"></i>`,
  }[d.fr] || "";
  return `<div class="p-panel" aria-hidden="true">${inner}</div>`;
}

/* ---------- Free pieces ---------- */
const TINT = [
  { red: "#8b4645", orange: "#874c26", yellow: "#795800", green: "#336c3e", blue: "#2c6190", violet: "#62528d", gray: "#5a5e64" },
  { red: "#eeb3b0", orange: "#eab89b", yellow: "#dbc187", green: "#a6d1ab", blue: "#a1c9f0", violet: "#c7bced", gray: "#c1c4ca" },
];
export function layerColor(d, c) {
  const v = lookVars(d);
  return { ink: v["--ink"], accent: v["--accent"], deep: v["--deep"], white: "#ffffff" }[c] || TINT[isDark(d) ? 1 : 0][c] || v["--ink"];
}
export function layerInner(d, x) {
  const c = layerColor(d, x.c);
  if (x.t === "text") {
    const light = ["#ffffff", "#f0eee6", "#ece9e2"].includes(c);
    return `<span class="ly-text" data-f="${x.f}" data-p="${x.p || "none"}" dir="${direction(x.s)}" style="font-size:calc(var(--w)*${x.z});color:${x.p === "solid" ? (light ? "#1a1c1f" : "#fff") : c}${x.p === "solid" ? `;background:${c}` : ""}">${escapeHTML(x.s).replace(/\n/g, "<br>")}</span>`;
  }
  if (x.t === "img") {
    const h = x.w * x.a;
    return `<span class="ly-pic" data-v="${x.v}" style="height:calc(var(--w)*${h.toFixed(1)})${x.v === "torn" ? `;background-image:${tornSheet(200, Math.round(200 * x.a), "#fdfaf2").replace(/"/g, "'")}` : ""}"><i style="background-image:url('${x.src}')"></i></span>`;
  }
  return {
    tape: `<span class="ly-tape"></span>`,
    glass: `<span class="ly-glass"></span>`,
    line: `<span class="ly-line" style="background:${c}"></span>`,
  }[x.v];
}
export const layerStyle = (x) => `left:calc(var(--w)*${x.x});top:calc(var(--w)*${x.y});width:calc(var(--w)*${x.w});transform:translate(-50%,-50%) rotate(${x.r}deg)`;
export const layersHTML = (d, layers) => (layers || []).map((x) => `<div class="ly" data-t="${x.t}" style="${layerStyle(x)}">${layerInner(d, x)}</div>`).join("");

/** Measures that CSS can't take: the size of a wide title, and where the text under the title starts. */
const pen = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
export function settle(page) {
  const title = page.querySelector(".t-title"), box = page.querySelector(".p-in"), body = page.querySelector(".t-body");
  if (!box || !body) return;
  const unit = page.clientWidth / 390;
  const set = (k, v) => page.style.getPropertyValue(k) !== v && page.style.setProperty(k, v);
  if (title && ["big", "glass"].includes(page.dataset.hd)) {
    const room = title.clientWidth * 0.985;
    const words = (title.textContent.trim() || title.dataset.ph || "").split(/\s+/);
    pen.font = `700 100px ${getComputedStyle(title).fontFamily}`;
    const width = words.map((w) => pen.measureText(w).width / 100), gap = pen.measureText(" ").width / 100;
    let size = page.dataset.hd === "glass" ? 118 : 96;
    for (; size > 26; size -= 2) {
      let rows = 1, x = 0, wide = 0;
      for (const w of width) {
        if (x && (x + gap + w) * size * unit > room) (rows += 1), (x = 0);
        x += (x ? gap : 0) + w;
        wide = Math.max(wide, x);
      }
      if (wide * size * unit <= room && rows * size * 1.3 <= (page.dataset.hd === "glass" ? 260 : 210)) break;
    }
    set("--ts", String(size));
  }
  const kids = [...body.children].filter((e) => !e.matches(".t-title,.t-by,.ProseMirror-widget"));
  const top = kids[0] ? kids[0].getBoundingClientRect().top - box.getBoundingClientRect().top : 0;
  const k = box.getBoundingClientRect().width / box.offsetWidth || 1;
  set("--pt", `${(title || page.matches(".print") ? top / k : 0).toFixed(1)}px`);
}

export function bodyHTML(doc, { meta = "" } = {}) {
  const d = finished(doc);
  const nums = numbering(d.blocks);
  let html = "";
  let list = false;
  d.blocks.forEach((x, i) => {
    const isList = !!LIST[x.k];
    if (isList && !list) html += `<div class="t-list" role="list">`;
    if (!isList && list) html += "</div>";
    list = isList;
    html += blockHTML(x, nums[i]);
  });
  if (list) html += "</div>";
  const title = titleText(d);
  const by = [d.by, meta].filter(Boolean).map((s) => `<span>${escapeHTML(s)}</span>`).join("");
  return `${title ? `<h1 class="t-title" dir="${direction(title)}"><span class="t-in">${runsHTML(d.title)}</span></h1>` : ""}${by ? `<p class="t-by">${by}</p>` : ""}${html}`;
}
export function renderPage(doc, opt) {
  const d = doc.design;
  return `${backHTML(d)}<div class="p-in">${panelHTML(d)}<div class="t-body">${bodyHTML(doc, opt)}</div></div><div class="p-ly" aria-hidden="true">${layersHTML(d, doc.layers)}</div>`;
}

/* ---------- The cover ---------- */
const KIND = (d) => (d.type === "blank" ? "" : TEMPLATES[d.type].kind);
/** A poster 390 wide whose height is free: a card in the library, a phone's whole screen, a post or a story. Type, colour and glass only. */
export function coverView(doc) {
  const c = coverOf(doc), l = LOOKS[c.look], d = doc.design;
  const st = c.st === "photo" && !c.img ? "calm" : c.st;
  const ground = st === "bold" ? l.deep : st === "quote" ? l.bg : l.dark ? l.bg : l.g[0];
  const ink = st === "photo" || st === "bold" ? "#ffffff" : l.ink;
  const title = titleText(doc);
  const line = (cls, text, tag = "span") => (text ? `<${tag} class="${cls}" dir="${direction(text)}">${escapeHTML(text)}</${tag}>` : "");
  const kind = line("c-kind", KIND(doc)), name = line("c-title", title || "بلا عنوان", "strong"), by = line("c-by", doc.by);
  const from = c.sub || excerpt(doc, 110).trim();
  const paper = (o) => `<i class="c-grain" style='background:${GRAIN},${o}'></i>`;
  const back = {
    calm: paper(l.dark ? `linear-gradient(168deg,${l.g[0]} 20%,${l.g[2]})` : `linear-gradient(172deg,${l.g[2]} -30%,${l.g[0]} 38%,${l.g[1]} 125%)`),
    bold: `<i class="c-grain" style='background:url("${ART_DIR}folds.webp") center/cover,${GRAIN};opacity:.9'></i>`,
    half: `${paper(l.dark ? l.g[2] : l.g[0])}<i class="c-low" style="background:${l.bg}"></i>`,
    glass: paper(`radial-gradient(circle at 86% 10%,${l.g[2]} 0%,${l.g[2]}00 56%),radial-gradient(circle at 8% 70%,${l.dark ? l.g[2] : l.g[1]} 0%,${l.g[1]}00 60%),${l.g[0]}`),
    quote: paper(l.bg),
    frame: paper(l.dark ? l.bg : l.g[1]),
    photo: c.img ? `<i class="c-photo" style="background-image:url(${c.img})"></i><i class="c-grain" style="background:linear-gradient(180deg,rgba(0,0,0,.05) 30%,rgba(0,0,0,.66))"></i>` : "",
  }[st] || "";
  const sub = line("c-sub", c.sub);
  const words =
    st === "half" ? `<span class="c-box">${kind}${name}</span><span class="c-box c-foot">${line("c-sub", from)}${by}</span>`
    : st === "quote" && from ? `<span class="c-box">${line("c-quote", from)}</span><span class="c-box c-foot">${name}${by}</span>`
    : st === "calm" ? `<span class="c-box">${kind}</span><span class="c-box">${name}${sub}${by}</span>`
    : `<span class="c-box">${kind}${name}${sub}${by}</span>`;
  return {
    page: st === "page",
    attrs: { "data-st": st, "data-tf": d.tf },
    style: { "--ground": ground, "--ci": ink, "--cb": l.bg, "--ck": l.ink, "--ca": l.accent, "--gl": 0.4, "--cq": from.length < 40 ? 42 : from.length < 70 ? 35 : 29 },
    html: `${back}<div class="c-words">${words}</div>`,
  };
}
/** Sizes a cover's title to its room; Arabic with kashida needs measuring, not guessing. */
export function fitCover(el) {
  const t = el.querySelector(".c-title");
  if (!t) return;
  // A wide card is shorter than a poster of its width, so the title is also held to the height.
  const unit = Math.min(el.clientWidth / 390, el.clientHeight / 440), big = el.dataset.st === "bold", tall = el.clientHeight / unit;
  const room = el.clientWidth - (el.dataset.st === "glass" ? 100 : 66) * unit;
  const words = t.textContent.trim().split(/\s+/);
  pen.font = `700 100px ${getComputedStyle(t).fontFamily}`;
  const width = words.map((w) => pen.measureText(w).width / 100), gap = pen.measureText(" ").width / 100;
  const most = Math.min(big ? 290 : { calm: 250, half: 190, frame: 200 }[el.dataset.st] || 150, tall * (el.dataset.st === "half" ? 0.3 : 0.46));
  let size = big ? 112 : { calm: 82, half: 66, frame: 62 }[el.dataset.st] || 56;
  for (; size > 20; size -= 2) {
    let rows = 1, x = 0, wide = 0;
    for (const w of width) {
      if (x && (x + gap + w) * size * unit > room) (rows += 1), (x = 0);
      x += (x ? gap : 0) + w;
      wide = Math.max(wide, x);
    }
    if (wide * size * unit <= room && rows * size * 1.4 <= most) break;
  }
  if (el.style.getPropertyValue("--ct") !== String(size)) el.style.setProperty("--ct", String(size));
}
