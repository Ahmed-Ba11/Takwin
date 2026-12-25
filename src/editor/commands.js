import { TextSelection, NodeSelection, AllSelection } from "prosemirror-state";
import { Slice, Fragment } from "prosemirror-model";
import { schema, blockToNode } from "./schema.js";
import { KINDS, COLORS, SIZES, FONTS, EFFECTS, ALIGNS, SPACING, nextKind } from "../lib/doc.js";
import { wordAt, sentenceAt, kashida } from "../lib/text.js";

const P = schema.nodes.p;
const LEAF = "\ufffc";
const textOf = (node) => node.textBetween(0, node.content.size, null, (n) => (n.type.name === "br" ? "\n" : LEAF));

/** Every styled paragraph the selection touches. */
export function blocksIn(state) {
  const out = [];
  const { from, to } = state.selection;
  state.doc.nodesBetween(from, to, (n, pos) => {
    if (n.type === P && (pos + n.nodeSize - 1 > from || from === to || pos + 1 === from) && (pos + 1 < to || from === to || pos + 1 === from)) out.push({ node: n, pos });
    return n.type.name === "doc";
  });
  return out;
}
/** Index, position and node of the top-level block holding the selection's head. */
export function blockAt(state) {
  const sel = state.selection;
  const i = Math.min((sel instanceof NodeSelection ? sel.$from : sel.$head).index(0), state.doc.childCount - 1);
  const node = state.doc.child(i);
  let pos = 0;
  for (let j = 0; j < i; j++) pos += state.doc.child(j).nodeSize;
  return { i, pos, node };
}
/** With only a caret, inline formatting applies to the word it's in, as in Word. */
export function markRange(state) {
  const { from, to, empty, $from } = state.selection;
  if (!empty) return { from, to };
  if (!$from.parent.isTextblock) return null;
  const w = wordAt(textOf($from.parent), $from.parentOffset);
  return w && w[0] < $from.parentOffset && $from.parentOffset < w[1] ? { from: $from.start() + w[0], to: $from.start() + w[1] } : null;
}

const keep = (tr) => tr.setMeta("format", true);

export const setAttrs = (patch) => (state, dispatch) => {
  const list = blocksIn(state);
  if (!list.length) return false;
  const tr = state.tr;
  for (const { node, pos } of list) tr.setNodeMarkup(pos, null, { ...node.attrs, ...(typeof patch === "function" ? patch(node.attrs) : patch) });
  dispatch?.(keep(tr));
  return true;
};
/** Choosing the style a paragraph already has takes it off. */
export const setKind = (k) => (state, dispatch) => {
  const list = blocksIn(state);
  const on = list.length && list.every((x) => x.node.attrs.k === k);
  return setAttrs({ k: on ? "p" : k, ck: 0 })(state, dispatch);
};

export const setMark = (name, value) => (state, dispatch) => {
  const type = schema.marks[name];
  const range = markRange(state);
  const attrs = name === "a" ? { href: value } : value === true ? null : { v: value };
  const tr = state.tr;
  if (range) {
    tr.removeMark(range.from, range.to, type);
    if (value) tr.addMark(range.from, range.to, type.create(attrs));
  } else if (value) tr.addStoredMark(type.create(attrs));
  else tr.removeStoredMark(type);
  dispatch?.(keep(tr));
  return true;
};
export const toggleMark = (name, value = true) => (state, dispatch) => {
  const cur = readMark(state, name);
  return setMark(name, cur === value ? null : value)(state, dispatch);
};

/** The mark's value across the whole range; null when it's absent or mixed. */
export function readMark(state, name) {
  const type = schema.marks[name];
  const val = (m) => (m ? (name === "a" ? m.attrs.href : m.attrs.v ?? true) : null);
  const range = markRange(state);
  if (!range) return val(type.isInSet(state.storedMarks || state.selection.$from.marks()));
  let first, same = true;
  state.doc.nodesBetween(range.from, range.to, (n) => {
    if (!n.isText) return;
    const v = val(type.isInSet(n.marks));
    if (first === undefined) first = v;
    else if (first !== v) same = false;
  });
  return same ? first ?? null : null;
}
const marksPresent = (state) => {
  const found = new Map();
  const add = (m) => {
    const v = m.type.name === "a" ? true : m.attrs.v ?? true;
    found.set(m.type.name + ":" + v, { mark: m.type.name, v });
  };
  const range = markRange(state);
  if (range) state.doc.nodesBetween(range.from, range.to, (n) => void (n.isText && n.marks.forEach(add)));
  else (state.storedMarks || state.selection.$from.marks()).forEach(add);
  return [...found.values()];
};

const MARK_LABEL = {
  b: () => "غامق", i: () => "مائل", u: () => "تحته خط", s: () => "مشطوب", a: () => "رابط",
  c: (v) => `لون ${COLORS[v]}`, h: (v) => `تظليل ${COLORS[v]}`, z: (v) => `حجم ${SIZES[v]}`, f: (v) => `خط ${FONTS[v]}`, e: (v) => EFFECTS[v],
};
/** Everything applied to the selection, by name, each with the command that takes it off. */
export function applied(state) {
  const list = blocksIn(state);
  const out = [];
  const each = (attr, label, reset = null) => {
    for (const v of new Set(list.map((x) => x.node.attrs[attr])))
      if (v && v !== "p") out.push({ id: attr + v, label: label(v), swatch: attr === "tn" ? v : null, off: setAttrs((a) => (a[attr] === v ? { [attr]: reset } : {})) });
  };
  each("k", (v) => KINDS[v], "p");
  each("al", (v) => `محاذاة: ${ALIGNS[v]}`);
  each("tn", (v) => `خلفية ${COLORS[v]}`);
  each("sp", (v) => `تباعد ${SPACING[v]}`);
  for (const { mark, v } of marksPresent(state))
    out.push({ id: mark + v, label: MARK_LABEL[mark](v), swatch: mark === "c" || mark === "h" ? v : null, off: removeMark(mark, v) });
  if (readKashida(state)) out.push({ id: "kashida", label: "كشيدة", off: setKashida(0) });
  return out;
}
const STEPS = ["xs", "s", null, "l", "xl", "xxl", "max"];
/** One size up or down from whatever the words have now. */
export const stepSize = (d) => (state, dispatch) => {
  const i = STEPS.indexOf(readMark(state, "z")) + d;
  return i >= 0 && i < STEPS.length && setMark("z", STEPS[i])(state, dispatch);
};
export const canStep = (z, d) => STEPS[STEPS.indexOf(z ?? null) + d] !== undefined;

/** Stretches the words (or takes the stretch off) and leaves the rest of their formatting alone. */
export const setKashida = (n) => (state, dispatch) => {
  const range = markRange(state);
  if (!range) return false;
  const parts = [];
  state.doc.nodesBetween(range.from, range.to, (node, pos) => {
    if (node.isText) parts.push({ from: Math.max(pos, range.from), to: Math.min(pos + node.nodeSize, range.to), node, pos });
  });
  const tr = state.tr;
  let grow = 0;
  for (const { from, to, node, pos } of parts.reverse()) {
    const old = node.text.slice(from - pos, to - pos), next = kashida(old, n);
    if (next === old) continue;
    tr.replaceWith(from, to, schema.text(next, node.marks));
    grow += next.length - old.length;
  }
  if (!tr.docChanged) return false;
  if (state.selection.empty) tr.setSelection(TextSelection.create(tr.doc, range.to + grow));
  else tr.setSelection(TextSelection.create(tr.doc, range.from, range.to + grow));
  dispatch?.(keep(tr));
  return true;
};
export function readKashida(state) {
  const range = markRange(state);
  if (!range) return 0;
  const runs = state.doc.textBetween(range.from, range.to, " ").match(/ـ+/g);
  return runs ? Math.max(...runs.map((x) => x.length)) : 0;
}
export const deleteSelection = (state, dispatch) => {
  if (state.selection.empty) return false;
  dispatch?.(state.tr.deleteSelection().scrollIntoView());
  return true;
};
const removeMark = (name, v) => (state, dispatch) => {
  const range = markRange(state);
  const type = schema.marks[name];
  const tr = state.tr;
  if (!range) tr.removeStoredMark(type);
  else
    state.doc.nodesBetween(range.from, range.to, (n, pos) => {
      if (!n.isText) return;
      const m = type.isInSet(n.marks);
      if (m && (name === "a" || (m.attrs.v ?? true) === v)) tr.removeMark(Math.max(pos, range.from), Math.min(pos + n.nodeSize, range.to), m);
    });
  dispatch?.(keep(tr));
  return true;
};

/**
 * Back to plain text. A part of a paragraph loses its text formatting only;
 * whole paragraphs (or just a caret) lose their paragraph style as well.
 */
export const clearFormat = (state, dispatch) => {
  const { from, to, empty, $from } = state.selection;
  const list = blocksIn(state);
  const partial = !empty && list.length === 1 && !(from <= list[0].pos + 1 && to >= list[0].pos + list[0].node.nodeSize - 1);
  const tr = state.tr;
  const a = empty ? $from.start() : from;
  const b = empty ? $from.end() : to;
  tr.removeMark(a, b);
  if (!partial) for (const { pos, node } of list) tr.setNodeMarkup(pos, null, { ...P.defaultAttrs, k: "p", ph: node.attrs.ph });
  tr.setStoredMarks([]);
  dispatch?.(keep(tr));
  return true;
};

/** Selects the word, sentence, paragraph or whole text around the caret. */
export const selectScope = (scope) => (state, dispatch) => {
  const { $head } = state.selection;
  const tr = state.tr;
  if (scope === "all") {
    const start = state.doc.firstChild.nodeSize;
    tr.setSelection(TextSelection.between(tr.doc.resolve(start), tr.doc.resolve(tr.doc.content.size), 1));
  } else {
    if (!$head.parent.isTextblock) return false;
    const text = textOf($head.parent);
    const span = scope === "word" ? wordAt(text, $head.parentOffset) : scope === "sentence" ? sentenceAt(text, $head.parentOffset) : [0, text.length];
    if (!span) return false;
    tr.setSelection(TextSelection.create(tr.doc, $head.start() + span[0], $head.start() + span[1]));
  }
  dispatch?.(tr.scrollIntoView());
  return true;
};
/** Which scopes the selection is exactly, widest first. */
export function readScope(state) {
  const { from, to, empty, $from } = state.selection;
  if (empty || state.selection instanceof NodeSelection) return [];
  if (state.selection instanceof AllSelection || (from <= state.doc.firstChild.nodeSize + 1 && to >= state.doc.content.size - 1 && state.doc.childCount > 2)) return ["all"];
  if (!$from.sameParent(state.selection.$to)) return [];
  const text = textOf($from.parent);
  const a = $from.parentOffset;
  const b = state.selection.$to.parentOffset;
  const eq = (s) => s && s[0] === a && s[1] === b;
  return [a === 0 && b === text.length && "para", eq(sentenceAt(text, a + 1)) && "sentence", eq(wordAt(text, a)) && "word"].filter(Boolean);
}

/* ---------- Whole paragraphs ---------- */
export const moveBlock = (d) => (state, dispatch) => {
  const { i, pos, node } = blockAt(state);
  const j = i + d;
  if (i < 1 || j < 1 || j >= state.doc.childCount) return false;
  if (dispatch) {
    const other = state.doc.child(j);
    const tr = state.tr;
    const at = d < 0 ? pos - other.nodeSize : pos + other.nodeSize;
    const inside = state.selection.head - pos;
    tr.delete(pos, pos + node.nodeSize).insert(at, node);
    tr.setSelection(node.isTextblock ? TextSelection.create(tr.doc, at + inside) : NodeSelection.create(tr.doc, at));
    dispatch(keep(tr).scrollIntoView());
  }
  return true;
};
export const duplicateBlock = (state, dispatch) => {
  const { i, pos, node } = blockAt(state);
  if (i < 1) return false;
  dispatch?.(keep(state.tr.insert(pos + node.nodeSize, node)).scrollIntoView());
  return true;
};
export const deleteBlock = (state, dispatch) => {
  const { i, pos, node } = blockAt(state);
  if (i < 1) return false;
  if (dispatch) {
    const tr = state.tr;
    if (state.doc.childCount === 2) tr.replaceWith(pos, pos + node.nodeSize, P.create());
    else tr.delete(pos, pos + node.nodeSize);
    tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(pos, tr.doc.content.size)), pos >= tr.doc.content.size ? -1 : 1));
    dispatch(keep(tr).scrollIntoView());
  }
  return true;
};
/** Adds a block after the current one, or in place of it when it's an empty paragraph. */
export const insertBlock = (block) => (state, dispatch) => {
  const { i, pos, node } = blockAt(state);
  const fresh = blockToNode(block);
  const tr = state.tr;
  const empty = i > 0 && node.type === P && !node.content.size;
  const at = empty ? pos : pos + node.nodeSize;
  const nodes = [fresh];
  const after = at + (empty ? node.nodeSize : 0);
  if (!fresh.isTextblock && after >= state.doc.content.size) nodes.push(P.create());
  tr.replaceWith(at, after, nodes);
  tr.setSelection(TextSelection.near(tr.doc.resolve(fresh.isTextblock ? at + 1 : at + fresh.nodeSize)));
  dispatch?.(keep(tr).scrollIntoView());
  return true;
};
export const insertBlocks = (blocks) => (state, dispatch) => {
  const nodes = blocks.map(blockToNode);
  if (!nodes.length) return false;
  const { i, node, pos } = blockAt(state);
  const tr = state.tr;
  if (i > 0 && node.type === P && !node.content.size && state.selection.empty) {
    tr.replaceWith(pos, pos + node.nodeSize, nodes);
    tr.setSelection(TextSelection.near(tr.doc.resolve(pos + nodes.reduce((n, x) => n + x.nodeSize, 0)), -1));
  } else tr.replaceSelection(new Slice(Fragment.from(nodes), nodes[0].isTextblock ? 1 : 0, nodes.at(-1).isTextblock ? 1 : 0));
  dispatch?.(tr.scrollIntoView());
  return true;
};

/* ---------- Keys ---------- */
export const enter = (state, dispatch) => {
  const { $from, $to, empty } = state.selection;
  if (state.selection instanceof NodeSelection) {
    const tr = state.tr.insert($to.pos, P.create());
    dispatch?.(tr.setSelection(TextSelection.create(tr.doc, $to.pos + 1)).scrollIntoView());
    return true;
  }
  if (!$from.parent.isTextblock) return false;
  if ($from.parent.type.name === "title") {
    if (!empty && !$from.sameParent($to)) return false;
    const rest = $from.parent.slice($to.parentOffset).content;
    const tr = state.tr;
    const next = state.doc.childCount > 1 ? state.doc.child(1) : null;
    const at = $from.after();
    if (!rest.size && next?.type === P && !next.content.size) tr.setSelection(TextSelection.create(tr.doc, at + 1));
    else {
      tr.delete($from.pos, $from.end());
      const p = tr.mapping.map(at);
      tr.insert(p, P.create(null, rest)).setSelection(TextSelection.create(tr.doc, p + 1));
    }
    dispatch?.(tr.scrollIntoView());
    return true;
  }
  const { attrs, content } = $from.parent;
  if (empty && !content.size && attrs.k !== "p") {
    dispatch?.(state.tr.setNodeMarkup($from.before(), null, { ...P.defaultAttrs }));
    return true;
  }
  if (dispatch) {
    const tr = state.tr.deleteSelection();
    const $p = tr.selection.$from;
    if ($p.parent.type !== P) return false;
    const atStart = $p.parentOffset === 0 && $p.parent.content.size;
    const a = $p.parent.attrs;
    // Enter at the very start pushes the paragraph down, style and all.
    const after = atStart ? a : { ...P.defaultAttrs, k: nextKind(a.k), al: a.al, sp: a.sp, tn: nextKind(a.k) === a.k ? a.tn : null };
    if (atStart) tr.insert($p.before(), P.create({ ...P.defaultAttrs, k: nextKind(a.k) === a.k ? a.k : "p" }));
    else tr.split($p.pos, 1, [{ type: P, attrs: after }]);
    dispatch(tr.scrollIntoView());
  }
  return true;
};
/** At the start of a styled paragraph, Backspace first takes the style off. */
export const backspace = (state, dispatch) => {
  const { empty, $from } = state.selection;
  if (!empty || $from.parentOffset || $from.parent.type !== P) return false;
  const a = $from.parent.attrs;
  if (a.k !== "p" || a.tn) {
    dispatch?.(state.tr.setNodeMarkup($from.before(), null, { ...a, k: "p", tn: null, ck: 0 }));
    return true;
  }
  if ($from.index(0) !== 1) return false;
  // First paragraph: an empty one stays, so the page never loses its body.
  if (!$from.parent.content.size && dispatch) {
    const tr = state.tr;
    if (state.doc.childCount > 2) tr.delete($from.before(), $from.after());
    dispatch(tr.setSelection(TextSelection.create(tr.doc, tr.doc.firstChild.nodeSize - 1)));
  }
  return true;
};
export const lineBreak = (state, dispatch) => {
  if (state.selection.$from.parent.type !== P) return false;
  dispatch?.(state.tr.replaceSelectionWith(schema.nodes.br.create()).scrollIntoView());
  return true;
};

/** Options of a selected picture or divider. */
export const setNode = (patch) => (state, dispatch) => {
  const { selection: sel } = state;
  if (!(sel instanceof NodeSelection)) return false;
  const tr = state.tr.setNodeMarkup(sel.from, null, { ...sel.node.attrs, ...patch });
  dispatch?.(keep(tr.setSelection(NodeSelection.create(tr.doc, sel.from))));
  return true;
};
/** Adds several paragraphs after the current one, with the caret in the first. */
export const insertBlocksAfter = (blocks) => (state, dispatch) => {
  const { i, pos, node } = blockAt(state);
  const empty = i > 0 && node.type === P && !node.content.size;
  const at = empty ? pos : pos + node.nodeSize;
  const tr = state.tr.replaceWith(at, empty ? at + node.nodeSize : at, blocks.map(blockToNode));
  dispatch?.(keep(tr.setSelection(TextSelection.create(tr.doc, at + 1))).scrollIntoView());
  return true;
};

/** What the controls need to know about the selection, as plain data. */
export function describe(state) {
  const sel = state.selection;
  const node = sel instanceof NodeSelection ? sel.node : null;
  const list = blocksIn(state);
  const same = (k) => (list.length && list.every((x) => x.node.attrs[k] === list[0].node.attrs[k]) ? list[0].node.attrs[k] : null);
  const marks = {};
  for (const k of ["b", "i", "u", "s", "c", "h", "z", "f", "e", "a"]) marks[k] = readMark(state, k);
  return {
    kind: same("k"), al: same("al"), tn: same("tn"), sp: same("sp"), marks,
    applied: applied(state).map(({ id, label }) => ({ id, label })),
    kashida: readKashida(state), scope: readScope(state), empty: sel.empty, inWord: !!markRange(state), key: sel.from, to: sel.to,
    inTitle: sel.$from.parent.type.name === "title", node: node?.type.name || null, nodeAttrs: node ? { w: node.attrs.w, v: node.attrs.v } : null,
  };
}
