import test from "node:test";
import assert from "node:assert/strict";
import { EditorState, TextSelection, NodeSelection } from "prosemirror-state";
import { history, undo } from "prosemirror-history";
import { docToNode, nodeToDoc } from "../src/editor/schema.js";
import * as cmd from "../src/editor/commands.js";
import { cleanDoc, newDoc, TEMPLATES } from "../src/lib/doc.js";

const make = (blocks, title = "عنوان") => EditorState.create({ doc: docToNode(cleanDoc({ title, blocks })), plugins: [history()] });
const run = (s, c) => { let n = s; c(s, (tr) => (n = s.apply(tr))); return n; };
const at = (s, text, a = 0, b = a) => {
  let p = -1;
  s.doc.descendants((n, pos) => { if (p < 0 && n.isText && n.text.includes(text)) p = pos + n.text.indexOf(text); });
  return s.apply(s.tr.setSelection(TextSelection.create(s.doc, p + a, p + b)));
};
const blocks = (s) => nodeToDoc(s.doc).blocks;
const P = (t, o) => ({ k: "p", r: t ? [{ t }] : [], ...o });

test("every template survives a trip through the editor", () => {
  for (const t of Object.keys(TEMPLATES)) {
    const d = newDoc(t);
    assert.deepEqual(cleanDoc({ ...d, ...nodeToDoc(docToNode(d)) }), d, t);
  }
});
test("a word takes formatting from the caret alone, and gives it back", () => {
  let s = at(make([P("كلمة أولى ثانية")]), "أولى", 2);
  s = run(s, cmd.toggleMark("b"));
  assert.deepEqual(blocks(s)[0].r, [{ t: "كلمة " }, { t: "أولى", b: 1 }, { t: " ثانية" }]);
  assert.equal(cmd.readMark(s, "b"), true);
  s = run(s, cmd.toggleMark("b"));
  assert.deepEqual(blocks(s)[0].r, [{ t: "كلمة أولى ثانية" }]);
});
test("choosing another colour replaces the first; mixed selections report none", () => {
  let s = at(make([P("واحد اثنان")]), "واحد", 0, 4);
  s = run(run(s, cmd.setMark("c", "red")), cmd.setMark("c", "blue"));
  assert.deepEqual(blocks(s)[0].r[0], { t: "واحد", c: "blue" });
  s = at(s, "واحد", 0, 4);
  s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, s.selection.from, s.selection.to + 3)));
  assert.equal(cmd.readMark(s, "c"), null);
  assert.ok(cmd.applied(s).some((x) => x.label === "لون أزرق"));
});
test("each applied format can be taken off by its name", () => {
  let s = at(make([{ k: "quote", al: "center", tn: "red", r: [{ t: "نص", b: 1, h: "yellow" }] }]), "نص", 0, 2);
  assert.deepEqual(cmd.applied(s).map((x) => x.label), ["اقتباس", "محاذاة: وسط", "خلفية أحمر", "تظليل ذهبي", "غامق"]);
  for (const name of ["اقتباس", "محاذاة: وسط", "خلفية أحمر", "تظليل ذهبي", "غامق"]) s = run(s, cmd.applied(s).find((x) => x.label === name).off);
  assert.deepEqual(blocks(s), [P("نص")]);
});
test("clearing: a part loses text formatting only, a whole paragraph loses its style too", () => {
  const start = make([{ k: "h1", tn: "red", r: [{ t: "كلمة أخرى", b: 1 }] }]);
  const part = run(at(start, "كلمة", 0, 4), cmd.clearFormat);
  assert.deepEqual(blocks(part)[0], { k: "h1", tn: "red", r: [{ t: "كلمة" }, { t: " أخرى", b: 1 }] });
  assert.deepEqual(blocks(run(at(start, "كلمة", 2), cmd.clearFormat)), [P("كلمة أخرى")]);
  let back;
  undo(part, (tr) => (back = part.apply(tr)));
  assert.deepEqual(blocks(back), blocks(start));
});
test("one style over several paragraphs, and off again", () => {
  let s = make([P("أأأ"), P("ببب"), P("ججج")]);
  s = run(s, cmd.selectScope("all"));
  assert.deepEqual(cmd.readScope(s), ["all"]);
  s = run(s, cmd.setKind("step"));
  assert.deepEqual(blocks(s).map((b) => b.k), ["step", "step", "step"]);
  assert.deepEqual(blocks(run(s, cmd.setKind("step"))).map((b) => b.k), ["p", "p", "p"]);
});
test("the title takes text formatting but no paragraph style", () => {
  const s = at(make([P("نص")]), "عنوان", 0, 5);
  assert.equal(cmd.setKind("h1")(s), false);
  assert.deepEqual(nodeToDoc(run(s, cmd.toggleMark("b")).doc).title, [{ t: "عنوان", b: 1 }]);
});
test("scopes select a word, a sentence and a paragraph", () => {
  const s = at(make([P("جملة أولى. جملة ثانية هنا.")]), "ثانية", 1);
  const text = (x) => x.doc.textBetween(x.selection.from, x.selection.to);
  assert.equal(text(run(s, cmd.selectScope("word"))), "ثانية");
  const st = run(s, cmd.selectScope("sentence"));
  assert.equal(text(st), "جملة ثانية هنا.");
  assert.deepEqual(cmd.readScope(st), ["sentence"]);
  assert.deepEqual(cmd.readScope(run(s, cmd.selectScope("para"))), ["para"]);
});
test("Enter: headings return to text, lists go on, an empty item ends the list", () => {
  let s = run(at(make([{ k: "h1", r: ["عنوان فرعي"] }]), "فرعي", 4), cmd.enter);
  assert.deepEqual(blocks(s).map((b) => b.k), ["h1", "p"]);
  s = run(at(make([{ k: "ul", r: ["نقطة"] }]), "نقطة", 4), cmd.enter);
  assert.deepEqual(blocks(s).map((b) => b.k), ["ul", "ul"]);
  assert.deepEqual(blocks(run(s, cmd.enter)).map((b) => b.k), ["ul", "p"]);
  s = run(at(make([P("أول ثاني")]), "أول", 4), cmd.enter);
  assert.deepEqual(blocks(s), [P("أول "), P("ثاني")]);
  s = run(at(make([{ k: "h1", r: ["بداية"] }]), "بداية", 0), cmd.enter);
  assert.deepEqual(blocks(s), [P(""), { k: "h1", r: [{ t: "بداية" }] }]);
});
test("Enter in the title goes to the text, or splits the title into it", () => {
  let s = run(at(make([P("")]), "عنوان", 5), cmd.enter);
  assert.equal(s.selection.$from.parent.type.name, "p");
  assert.equal(blocks(s).length, 1);
  s = run(at(make([P("نص")], "أول ثاني"), "أول", 3), cmd.enter);
  assert.deepEqual(nodeToDoc(s.doc).title, [{ t: "أول" }]);
  assert.deepEqual(blocks(s)[0].r, [{ t: " ثاني" }]);
});
test("Backspace first takes the style off, and never removes the last paragraph", () => {
  let s = run(at(make([{ k: "quote", tn: "red", r: ["نص"] }]), "نص", 0), cmd.backspace);
  assert.deepEqual(blocks(s), [P("نص")]);
  const e = make([P("")]);
  s = run(e.apply(e.tr.setSelection(TextSelection.atEnd(e.doc))), cmd.backspace);
  assert.equal(blocks(s).length, 1);
  assert.equal(s.selection.$from.parent.type.name, "title");
});
test("paragraphs move, repeat and go", () => {
  const s = at(make([P("أول"), P("ثان"), { k: "hr", v: "line" }]), "ثان", 1);
  assert.deepEqual(blocks(run(s, cmd.moveBlock(-1))).map((b) => b.r?.[0].t), ["ثان", "أول", undefined]);
  assert.deepEqual(blocks(run(s, cmd.moveBlock(1))).map((b) => b.k), ["p", "hr", "p"]);
  assert.equal(cmd.moveBlock(1)(run(s, cmd.moveBlock(1))), false);
  assert.equal(blocks(run(s, cmd.duplicateBlock)).length, 4);
  assert.equal(blocks(run(s, cmd.deleteBlock)).length, 2);
  assert.deepEqual(blocks(run(at(make([P("وحيد")]), "وحيد", 1), cmd.deleteBlock)), [P("")]);
});
test("inserting fills an empty paragraph; a divider at the end leaves room to write", () => {
  const e = make([P("")]);
  const s = e.apply(e.tr.setSelection(TextSelection.atEnd(e.doc)));
  assert.deepEqual(blocks(run(s, cmd.insertBlock({ k: "step", r: [] }))).map((b) => b.k), ["step"]);
  const h = run(s, cmd.insertBlock({ k: "hr", v: "star" }));
  assert.deepEqual(blocks(h).map((b) => b.k), ["hr", "p"]);
  assert.equal(h.selection.$from.parent.type.name, "p");
  const sel = h.apply(h.tr.setSelection(NodeSelection.create(h.doc, h.doc.firstChild.nodeSize)));
  assert.equal(cmd.describe(sel).node, "hr");
  assert.deepEqual(blocks(run(sel, cmd.setNode({ v: "dots" })))[0], { k: "hr", v: "dots" });
  assert.deepEqual(blocks(run(sel, cmd.deleteBlock)).map((b) => b.k), ["p"]);
});
