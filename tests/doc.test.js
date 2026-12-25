import test from "node:test";
import assert from "node:assert/strict";
import { cleanDoc, cleanRuns, finished, flashcards, isEmptyDoc, newDoc, numbering, safeHref, TEMPLATES, titleText } from "../src/lib/doc.js";
import { renderPage } from "../src/lib/render.js";
import { COVERS, LOOKS, STYLES, coverOf } from "../src/lib/doc.js";
import { coverView } from "../src/lib/render.js";
import { sample } from "../src/lib/samples.js";
import { plural, sentenceAt, sentences, wordAt, wordsLabel, relativeTime } from "../src/lib/text.js";

test("unknown options, colours and styles never survive cleaning", () => {
  const d = cleanDoc({ type: "nope", design: { look: "x", hd: "__proto__", img: "https://evil/x.png" }, blocks: [
    { k: "zzz", al: "url(x)", tn: "red;", r: [{ t: "أ", c: "red;background:url(x)", h: "yellow", z: "constructor", b: 1 }] },
    { k: "img", src: "javascript:alert(1)" }, { k: "img", src: "https://x/y.png" }, null, 5,
  ] });
  assert.equal(d.type, "blank");
  assert.equal(d.design.look, "paper");
  assert.equal(d.design.img, undefined);
  assert.deepEqual(d.blocks, [{ k: "p", r: [{ t: "أ", b: 1, h: "yellow" }] }]);
});
test("links: only web, mail and phone addresses", () => {
  assert.equal(safeHref("javascript:alert(1)"), null);
  assert.equal(safeHref(" data:text/html,x"), null);
  assert.equal(safeHref("example.com/a"), "https://example.com/a");
  assert.equal(safeHref("mailto:a@b.co"), "mailto:a@b.co");
});
test("rendering escapes everything written", () => {
  const html = renderPage(cleanDoc({ title: "<img src=x onerror=1>", by: "<b>", blocks: [{ k: "p", r: [{ t: "<script>", a: 'https://x.co/"onmouseover=1' }] }] }));
  assert.ok(!/<script|<img|<b>|"onmouse/.test(html));
});
test("neighbouring runs with the same formatting join", () => {
  assert.deepEqual(cleanRuns([{ t: "أ", b: 1 }, { t: "ب", b: true }, { t: "ج" }]), [{ t: "أب", b: 1 }, { t: "ج" }]);
});
test("numbers restart after another style", () => {
  assert.deepEqual(numbering(["step", "step", "p", "step", "ol", "ol"].map((k) => ({ k }))), [1, 2, 0, 1, 1, 2]);
});
test("unanswered prompts and stray dividers are not published", () => {
  for (const type of Object.keys(TEMPLATES)) {
    const d = newDoc(type);
    assert.ok(isEmptyDoc(d), type);
    assert.equal(finished(d).blocks.length, 0, type);
    assert.ok(!renderPage(d).includes("data-k"), type);
  }
  const d = cleanDoc({ blocks: [{ k: "hr" }, { k: "p", r: ["أ"] }, { k: "hr" }, { k: "hr" }, { k: "p", r: ["ب"] }, { k: "hr" }] });
  assert.deepEqual(finished(d).blocks.map((b) => b.k), ["p", "hr", "p"]);
});
test("step numbers are Arabic digits, or Latin in Latin text", () => {
  const html = renderPage(cleanDoc({ blocks: [{ k: "step", r: ["أولًا"] }, { k: "step", r: ["Second"] }] }));
  assert.match(html, /data-n="١" dir="rtl"/);
  assert.match(html, /data-n="2" dir="ltr"/);
});
test("a leading figure is set large, keeping its formatting", () => {
  assert.match(renderPage(cleanDoc({ blocks: [{ k: "stat", r: [{ t: "٧٠٪ من", b: 1 }, { t: " الطلاب" }] }] })), /<span class="t-num"><strong>٧٠٪<\/strong><\/span><strong> من<\/strong> الطلاب/);
});
test("flashcards pair a question with its answers", () => {
  const d = cleanDoc({ blocks: [{ k: "q", r: ["س١"] }, { k: "a", r: ["ج١"] }, { k: "a", r: ["تابع"] }, { k: "q", r: ["بلا جواب"] }, { k: "p", r: ["نص"] }] });
  assert.deepEqual(flashcards(d), [{ q: "س١", a: "ج١\nتابع" }]);
});
test("every look has readable text", () => {
  const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [k, l] of Object.entries(LOOKS)) for (const c of ["ink", "soft", "accent"]) for (const bg of ["bg", "fill"]) assert.ok(ratio(l[c], l[bg]) >= 4.5, `${k} ${c}/${bg} ${ratio(l[c], l[bg]).toFixed(2)}`);
});
test("words and sentences around the caret", () => {
  const s = "كان جدي ينتظرنا. ابتسم ولم يقل شيئًا! ثم فتح الباب";
  assert.equal(s.slice(...wordAt(s, 5)), "جدي");
  assert.equal(s.slice(...sentenceAt(s, 20)), "ابتسم ولم يقل شيئًا!");
  assert.equal(s.slice(...sentenceAt(s, 2)), "كان جدي ينتظرنا.");
  assert.equal(s.slice(...sentenceAt(s, s.length)), "ثم فتح الباب");
  assert.equal(sentenceAt("", 0), null);
  assert.equal(sentences("واحد اثنان ثلاثة. قصير. أربعة خمسة ستة").length, 2);
});
test("Arabic counting", () => {
  assert.equal(wordsLabel(2), "كلمتان");
  assert.equal(wordsLabel(5), "٥ كلمات");
  assert.equal(wordsLabel(100), "١٠٠ كلمة");
  assert.equal(plural(103, "", "", "كلمات", "كلمة"), "١٠٣ كلمات");
  assert.equal(relativeTime(0, 2 * 3600e3), "قبل ساعتين");
  assert.equal(titleText(cleanDoc({ title: " أ  ب " })), "أ ب");
});

test("every template has a cover and a page without broken values", () => {
  for (const key of Object.keys(STYLES)) {
    const d = cleanDoc(sample(key));
    assert.ok(!/NaN|undefined|\[object/.test(renderPage(d)), key);
    for (const st of Object.keys(COVERS)) {
      const v = coverView({ ...d, cover: { st } });
      assert.ok(!/NaN|undefined|\[object/.test(v.html + JSON.stringify(v.style || {})), `${key} ${st}`);
    }
  }
});

test("a cover keeps only known values and never runs markup", () => {
  const d = cleanDoc({ type: "article", title: [{ t: "<img src=x onerror=alert(1)>" }], blocks: [], cover: { st: "nope", look: "x", art: "__proto__", sub: "<b>x</b>", img: "https://evil/x.png" } });
  assert.ok(COVERS[coverOf(d).st]);
  const { html } = coverView(d);
  assert.ok(!/<img|<b>x|evil/.test(html));
});
