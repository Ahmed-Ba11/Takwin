import test from "node:test";
import assert from "node:assert/strict";
import { parsePlain, fromLegacy, toMessage } from "../src/lib/plain.js";
import { cleanDoc, docText, titleText } from "../src/lib/doc.js";
import { encodeDoc, decodeDoc } from "../src/lib/link.js";
import { createStore, importOldDraft, memoryBackend } from "../src/lib/store.js";

const source = `# عنوان\nفقرة أولى\n- نقطة\n١. رقم\n2) رقم\n> اقتباس\n85% من الناس\n?? سؤال\n!! جواب\n12 مشاركًا`;
test("pasted text is read for its structure and no line is lost", () => {
  const b = parsePlain(source);
  assert.deepEqual(b.map((x) => x.k), ["h1", "p", "ul", "ol", "ol", "quote", "stat", "q", "a", "p"]);
  assert.equal(parsePlain("- [x] تم")[0].ck, 1);
  assert.equal(parsePlain("أ\n\n---\nب").length, 3);
});
test("texts from version 5 come through whole", () => {
  const d = fromLegacy({ title: "قديم", form: "summary", theme: "olive", source });
  assert.equal(d.type, "summary");
  assert.equal(d.design.look, "olive");
  for (const w of ["فقرة أولى", "نقطة", "اقتباس", "85% من الناس", "12 مشاركًا"]) assert.ok(docText(d).includes(w), w);
});
test("a link carries the whole text back", async () => {
  const doc = cleanDoc({ type: "story", title: "قصة", by: "سالم", design: { look: "night", img: "data:image/png;base64,AAAA" }, blocks: [{ k: "p", tn: "red", al: "center", r: [{ t: "نص 😀 ", b: 1, h: "yellow" }, { t: "رابط", a: "https://a.co" }] }, { k: "p", r: [], ph: "إرشاد" }, { k: "img", src: "data:image/png;base64,AAAA" }] });
  const code = await encodeDoc(doc);
  assert.match(code, /^[\w-]+$/);
  const back = await decodeDoc(code);
  assert.equal(titleText(back), "قصة");
  assert.deepEqual(back.blocks, [doc.blocks[0]]);
  assert.equal(back.by, "سالم");
  assert.equal(back.design.look, "night");
  assert.equal(back.design.img, undefined);
});
test("a cut or hostile link is refused", async () => {
  const code = await encodeDoc(cleanDoc({ title: "أ", blocks: [{ k: "p", r: ["نص طويل بما يكفي للضغط والقص"] }] }));
  await assert.rejects(decodeDoc(code.slice(0, 30)));
  await assert.rejects(decodeDoc("1!!!"));
  await assert.rejects(decodeDoc("0" + btoa("null")));
  const bomb = new Uint8Array(await new Response(new Blob([new Uint8Array(9e6)]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
  await assert.rejects(decodeDoc("1" + Buffer.from(bomb).toString("base64url")), /too big/);
});
test("WhatsApp text keeps bold, lists and quotes", () => {
  const t = toMessage(cleanDoc({ title: "ع", blocks: [{ k: "p", r: [{ t: "هذا " }, { t: "مهم ", b: 1 }, { t: "جدًا" }] }, { k: "ul", r: ["أ"] }, { k: "ul", r: ["ب"] }, { k: "step", r: ["ج"] }, { k: "quote", r: ["«د»"] }] }));
  assert.equal(t, "*ع*\n\nهذا *مهم* جدًا\n\n• أ\n• ب\n\n١. ج\n\n«د»");
});

test("the library: old items open, newer texts are never overwritten, delete can be undone", async () => {
  const backend = memoryBackend([{ id: "old", title: "قديم", form: "article", theme: "sand", source: "نص", createdAt: 1, updatedAt: 5 }]);
  let now = 100;
  const s = createStore(Promise.resolve(backend), () => now);
  await s.init();
  assert.equal(docText(s.get("old")), "نص");
  const it = await s.create(cleanDoc({ title: "جديد" }));
  now = 200;
  await s.save(it.id, { ...it, title: "معدّل" });
  assert.equal(s.list()[0].id, it.id);
  const backup = s.exportAll();
  now = 300;
  await s.save(it.id, { ...it, title: "أحدث" });
  assert.deepEqual(await s.importAll(backup), { added: 0, updated: 0, skipped: 2 });
  assert.equal(titleText(s.get(it.id)), "أحدث");
  const gone = await s.remove(it.id);
  assert.equal((await backend.all()).length, 1);
  await s.restore(gone);
  assert.equal(s.list().length, 2);
  await assert.rejects(s.importAll("{}"), /نسخة احتياطية/);
  await s.create(cleanDoc({}));
  await s.dropEmpty();
  assert.equal(s.list().length, 2);
});
test("backups from version 5 can be restored", async () => {
  const s = createStore(Promise.resolve(memoryBackend()));
  assert.equal((await s.importAll(JSON.stringify({ app: "takween", version: 1, items: [{ id: "x", title: "ت", form: "cards", source: "?? س\n!! ج", createdAt: 1, updatedAt: 2 }] }))).added, 1);
  assert.deepEqual(s.get("x").blocks.map((b) => b.k), ["q", "a"]);
});
test("the old draft is brought in once", async () => {
  const m = new Map([["takween-v5", JSON.stringify({ title: "مسودة", source: "نص", form: "summary" })], ["takween-v5-prev", JSON.stringify({ example: "article", source: "مثال" })]]);
  const ls = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const s = createStore(Promise.resolve(memoryBackend()));
  await importOldDraft(s, ls);
  await importOldDraft(s, ls);
  assert.deepEqual(s.list().map(titleText), ["مسودة"]);
});
