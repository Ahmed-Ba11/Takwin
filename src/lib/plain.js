// Plain text in (paste, files from earlier versions) and plain text out (WhatsApp, copy).
import { cleanDoc, runsText, TEMPLATES, finished, numbering } from "./doc.js";
import { localDigits, direction } from "./text.js";

const DIG = "0-9٠-٩";
const RULES = [
  [/^\s{0,3}#\s*([^#\s].*)$/, "h1"],
  [/^\s{0,3}#{2,3}\s*(.*\S)\s*$/, "h2"],
  [/^\s*\?\?\s+(.*\S)\s*$/, "q"],
  [/^\s*!!\s+(.*\S)\s*$/, "a"],
  [/^\s*[-*]\s+\[( |x|X)\]\s+(.*\S)\s*$/, "check"],
  [/^\s*[-*•–]\s+(.*\S)\s*$/, "ul"],
  [new RegExp(`^\\s*[${DIG}]+\\s*[.)\\-ـ]\\s+(.*\\S)\\s*$`), "ol"],
  [/^\s*>\s?(.*)$/, "quote"],
  [/^\s*([«“].*[»”])\s*$/, "quote"],
  [new RegExp(`^\\s*([+\\-−]?[${DIG}]+(?:[.,٫٬][${DIG}]+)*\\s?[%٪]\\s+\\S.{0,130}?)\\s*$`), "stat"],
];

/** One paragraph per line; blank lines only separate. No line is ever dropped. */
export function parsePlain(source) {
  const out = [];
  for (const line of String(source || "").replace(/\r/g, "").split("\n")) {
    if (!line.trim()) continue;
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      out.push({ k: "hr", v: "line" });
      continue;
    }
    let hit = null;
    for (const [re, k] of RULES) {
      const m = line.match(re);
      if (!m) continue;
      hit = k === "check" ? { k, r: [{ t: m[2] }], ck: m[1] !== " " ? 1 : 0 } : { k, r: [{ t: m[1] }] };
      break;
    }
    out.push(hit || { k: "p", r: [{ t: line.trim() }] });
  }
  return out;
}

const OLD_LOOK = { mist: "white", sand: "sand", olive: "olive" };
/** Documents saved by versions 5 and earlier: { title, form, theme, source }. */
export function fromLegacy(old) {
  const type = { summary: "summary", cards: "cards", article: "article" }[old?.form] || "blank";
  const lines = parsePlain(old?.source);
  // Earlier versions also accepted a bare number ("85 مشاركًا") as a stat; it stays text, nothing is lost.
  return cleanDoc({
    type,
    title: String(old?.title || ""),
    design: { ...TEMPLATES[type].design, look: OLD_LOOK[old?.theme] || TEMPLATES[type].design.look },
    blocks: lines,
  });
}

/** Text that keeps its shape in WhatsApp: *bold*, _italic_, ~strike~, and bullets. */
export function toMessage(doc, { marks = true } = {}) {
  const d = finished(doc);
  const wrap = (s, c) => s.replace(/^(\s*)([\s\S]*?)(\s*)$/, (m, a, t, z) => (t ? a + c + t + c + z : m));
  const inline = (r) =>
    r.map((x) => {
      if (!marks) return x.a && x.a !== x.t ? `${x.t} (${x.a})` : x.t;
      let t = x.t;
      if (x.s) t = wrap(t, "~");
      if (x.i) t = wrap(t, "_");
      if (x.b) t = wrap(t, "*");
      return x.a && !x.a.includes(x.t) ? `${t} (${x.a})` : t;
    }).join("");
  const bold = (r) => (marks ? wrap(runsText(r).replace(/\*/g, ""), "*") : runsText(r));
  const nums = numbering(d.blocks);
  const out = [];
  if (runsText(d.title).trim()) out.push([bold(d.title), "title"]);
  d.blocks.forEach((x, i) => {
    if (x.k === "img") return;
    if (x.k === "hr") return out.push(["ـــــ", "hr"]);
    const dir = direction(runsText(x.r));
    const t = inline(x.r);
    const s = {
      h1: () => bold(x.r), h2: () => bold(x.r), q: () => bold(x.r), stat: () => bold(x.r),
      ul: () => `• ${t}`, ol: () => `${localDigits(nums[i], dir)}. ${t}`, step: () => `${localDigits(nums[i], dir)}. ${t}`,
      check: () => `${x.ck ? "☑" : "☐"} ${t}`, quote: () => `«${runsText(x.r).replace(/^[«“"]|[»”"]$/g, "")}»`,
    }[x.k]?.() ?? t;
    out.push([s, x.k]);
  });
  const LIST = new Set(["ul", "ol", "step", "check"]);
  return out.map(([s, k], i) => (i ? (LIST.has(k) && out[i - 1][1] === k ? "\n" : "\n\n") : "") + s).join("");
}
