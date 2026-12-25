import { Schema, DOMParser as PMDOMParser } from "prosemirror-model";
import { COLORS, SIZES, FONTS, EFFECTS, safeHref, safeImage, cleanRuns } from "../lib/doc.js";

const TAG = { h1: "h2", h2: "h3", quote: "blockquote" };
const pAttrs = { k: { default: "p" }, al: { default: null }, tn: { default: null }, sp: { default: null }, ck: { default: 0 }, ph: { default: null } };
const listKind = (el) => {
  if (el.dataset?.checked != null || el.querySelector?.(":scope > input[type=checkbox], :scope > label input[type=checkbox]")) return "check";
  return el.parentElement?.tagName === "OL" ? "ol" : "ul";
};
const align = (el) => ({ center: "center", justify: "justify" })[el.style?.textAlign] || null;
const as = (k) => (el) => ({ k, al: align(el) });

const token = (name, attr, table) => ({
  attrs: { v: {} },
  excludes: name,
  parseDOM: [{ tag: `span[data-${attr}]`, getAttrs: (el) => (Object.hasOwn(table, el.dataset[attr]) ? { v: el.dataset[attr] } : false) }],
  toDOM: (m) => ["span", { [`data-${attr}`]: m.attrs.v }, 0],
});

export const schema = new Schema({
  nodes: {
    doc: { content: "title block+" },
    title: { content: "text*", defining: true, parseDOM: [{ tag: "h1.t-title" }], toDOM: () => ["h1", { class: "t-title" }, 0] },
    p: {
      group: "block",
      content: "inline*",
      attrs: pAttrs,
      parseDOM: [
        { tag: "[data-k]", priority: 80, getAttrs: (el) => ({ k: el.dataset.k, al: el.dataset.al || null, tn: el.dataset.tn || null, sp: el.dataset.sp || null, ck: el.dataset.ck ? 1 : 0 }) },
        { tag: "h1", getAttrs: as("h1") }, { tag: "h2", getAttrs: as("h1") },
        { tag: "h3", getAttrs: as("h2") }, { tag: "h4", getAttrs: as("h2") }, { tag: "h5", getAttrs: as("h2") }, { tag: "h6", getAttrs: as("h2") },
        { tag: "li", getAttrs: (el) => ({ k: listKind(el) }) },
        { tag: "li p", priority: 60, getAttrs: (el) => ({ k: listKind(el.closest("li")) }) },
        { tag: "blockquote p", priority: 60, getAttrs: as("quote") }, { tag: "blockquote", getAttrs: as("quote") },
        { tag: "p", getAttrs: as("p") }, { tag: "pre", preserveWhitespace: "full" },
      ],
      toDOM: (n) => {
        const { k, al, tn, sp, ck } = n.attrs;
        return [TAG[k] || "p", { "data-k": k, "data-al": al, "data-tn": tn, "data-sp": sp, "data-ck": ck ? 1 : null }, 0];
      },
    },
    hr: {
      group: "block", attrs: { v: { default: "line" } },
      parseDOM: [{ tag: "hr", getAttrs: (el) => ({ v: el.dataset.v || "line" }) }],
      toDOM: (n) => ["div", { class: "t-hr", "data-v": n.attrs.v }, ["hr", { "data-v": n.attrs.v }]],
    },
    img: {
      group: "block", draggable: true, attrs: { src: {}, w: { default: "full" }, alt: { default: "" } },
      parseDOM: [{ tag: "img[src]", getAttrs: (el) => (safeImage(el.getAttribute("src")) ? { src: el.getAttribute("src"), alt: el.alt || "" } : false) }],
      toDOM: (n) => ["figure", { class: "t-img", "data-w": n.attrs.w }, ["img", { src: n.attrs.src, alt: n.attrs.alt }]],
    },
    text: { group: "inline" },
    br: { group: "inline", inline: true, selectable: false, parseDOM: [{ tag: "br" }], toDOM: () => ["br"], leafText: () => "\n" },
  },
  marks: {
    a: {
      attrs: { href: {} }, inclusive: false,
      parseDOM: [{ tag: "a[href]", getAttrs: (el) => { const href = safeHref(el.getAttribute("href")); return href ? { href } : false; } }],
      toDOM: (m) => ["a", { href: m.attrs.href, rel: "noopener noreferrer nofollow", target: "_blank" }, 0],
    },
    e: token("e", "e", EFFECTS),
    h: token("h", "h", COLORS),
    c: token("c", "c", COLORS),
    z: token("z", "z", SIZES),
    f: token("f", "f", FONTS),
    b: { parseDOM: [{ tag: "strong" }, { tag: "b", getAttrs: (el) => el.style.fontWeight !== "normal" && null }, { style: "font-weight", getAttrs: (v) => /^(bold(er)?|[6-9]\d\d)$/.test(v) && null }], toDOM: () => ["strong", 0] },
    i: { parseDOM: [{ tag: "em" }, { tag: "i" }, { style: "font-style=italic" }], toDOM: () => ["em", 0] },
    u: { parseDOM: [{ tag: "u" }, { style: "text-decoration=underline" }], toDOM: () => ["u", 0] },
    s: { parseDOM: [{ tag: "s" }, { tag: "del" }, { tag: "strike" }, { style: "text-decoration=line-through" }], toDOM: () => ["s", 0] },
  },
});

export const domParser = PMDOMParser.fromSchema(schema);
const FLAGS = ["b", "i", "u", "s"];
const VALUES = ["c", "h", "z", "f", "e"];

const runMarks = (r) => [
  ...FLAGS.filter((k) => r[k]).map((k) => schema.marks[k].create()),
  ...VALUES.filter((k) => r[k]).map((k) => schema.marks[k].create({ v: r[k] })),
  ...(r.a ? [schema.marks.a.create({ href: r.a })] : []),
];
function runsToNodes(runs, breaks = true) {
  const out = [];
  for (const r of runs || []) {
    if (!breaks) {
      const t = r.t.replace(/\n/g, " ");
      if (t) out.push(schema.text(t, runMarks(r)));
      continue;
    }
    r.t.split("\n").forEach((t, i) => {
      if (i) out.push(schema.nodes.br.create(null, null, runMarks(r)));
      if (t) out.push(schema.text(t, runMarks(r)));
    });
  }
  return out;
}
export const blockToNode = (x) =>
  x.k === "hr" ? schema.nodes.hr.create({ v: x.v })
  : x.k === "img" ? schema.nodes.img.create({ src: x.src, w: x.w, alt: x.alt })
  : schema.nodes.p.create({ k: x.k, al: x.al || null, tn: x.tn || null, sp: x.sp || null, ck: x.ck ? 1 : 0, ph: x.ph || null }, runsToNodes(x.r));
export const docToNode = (d) => schema.node("doc", null, [schema.nodes.title.create(null, runsToNodes(d.title, false)), ...d.blocks.map(blockToNode)]);

export function nodeRuns(node) {
  const out = [];
  node.forEach((n) => {
    const r = { t: n.isText ? n.text : "\n" };
    for (const m of n.marks) {
      if (FLAGS.includes(m.type.name)) r[m.type.name] = 1;
      else if (m.type.name === "a") r.a = m.attrs.href;
      else r[m.type.name] = m.attrs.v;
    }
    out.push(r);
  });
  return cleanRuns(out);
}
export function nodeToBlock(n) {
  if (n.type.name === "hr") return { k: "hr", v: n.attrs.v };
  if (n.type.name === "img") return { k: "img", ...n.attrs };
  const o = { k: n.attrs.k, r: nodeRuns(n) };
  for (const a of ["al", "tn", "sp", "ck", "ph"]) if (n.attrs[a]) o[a] = n.attrs[a];
  return o;
}
export function nodeToDoc(node) {
  const blocks = [];
  node.forEach((n, _, i) => i && blocks.push(nodeToBlock(n)));
  return { title: nodeRuns(node.firstChild), blocks };
}
