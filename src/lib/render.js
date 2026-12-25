// A document as HTML, used for reading, PDF and page images. Same classes as the editor, so all of them look alike.
import { LOOKS, numbering, finished, titleText } from "./doc.js";
import { escapeHTML, direction, localDigits } from "./text.js";
import { artSVG } from "./art.js";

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

/** Page colours as custom properties. */
export const lookVars = (look) => {
  const l = LOOKS[look];
  return { "--bg": l.bg, "--ink": l.ink, "--soft": l.soft, "--accent": l.accent, "--line": l.line, "--fill": l.fill };
};
export const pageAttrs = (d) => ({
  "data-look": d.look, "data-dark": LOOKS[d.look].dark ? "1" : undefined, "data-hd": d.hd, "data-tf": d.tf, "data-bf": d.bf, "data-sz": d.sz,
});
export function headArt(design) {
  if (design.hd !== "cover" && design.hd !== "center") return "";
  return design.img ? `<img src="${design.img}" alt="">` : artSVG(design.art, design.look);
}

export function renderPage(doc, { meta = "" } = {}) {
  const d = finished(doc);
  const nums = numbering(d.blocks);
  const art = headArt(d.design);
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
  return `${art ? `<div class="t-art" aria-hidden="true">${art}</div>` : ""}<div class="t-body">${title ? `<h1 class="t-title" dir="${direction(title)}">${runsHTML(d.title)}</h1>` : ""}${by ? `<p class="t-by">${by}</p>` : ""}${html}</div>`;
}
