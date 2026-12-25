import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Button, Menu, SearchField } from "glisse";
import * as I from "./icons.jsx";
import { CoverView, move, store, toast, useItems } from "./bits.jsx";
import { NewSheet, openDoc, start } from "./start.jsx";
import { LOOKS, TEMPLATES, titleText, docText } from "../lib/doc.js";
import { relativeTime, plural, plainWord } from "../lib/text.js";

function Item({ it }) {
  const ref = useRef(null);
  const title = titleText(it);
  const remove = async () => {
    const gone = await store.remove(it.id);
    toast("حُذف النص", { label: "تراجع", run: () => store.restore(gone) });
  };
  return (
    <li className="item">
      <button type="button" ref={ref} onClick={() => move(`/p/${it.id}`, ref.current.firstChild)} aria-label={`اقرأ: ${title || "بلا عنوان"}`}>
        <CoverView doc={it} aria-hidden="true" />
      </button>
      <div className="item-foot">
        <span>{TEMPLATES[it.type].kind} · {relativeTime(it.updatedAt)}</span>
        <Menu
          aria-label="خيارات النص"
          items={[
            { label: "تعديل", icon: <I.Pen />, onSelect: () => openDoc(it.id) },
            { label: "مشاركة", icon: <I.Share />, onSelect: () => (sessionStorage.setItem("share", "1"), move(`/p/${it.id}`)) },
            { label: "نسخة أخرى", icon: <I.Copy />, onSelect: () => store.duplicate(it.id) },
            "separator",
            { label: "حذف", icon: <I.Trash />, destructive: true, onSelect: remove },
          ]}
        />
      </div>
    </li>
  );
}

function backup() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([store.exportAll()], { type: "application/json" }));
  a.download = `تكوين ${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast("حُفظت النسخة الاحتياطية");
}

export default function Home() {
  const items = useItems();
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [picking, setPicking] = useState(false);
  const file = useRef(null);
  const query = useDeferredValue(plainWord(q.trim()));
  const types = useMemo(() => [...new Set(items.map((x) => x.type))], [items]);
  const shown = useMemo(
    () => items.filter((x) => (type === "all" || !types.includes(type) || x.type === type) && (!query || plainWord(`${titleText(x)}\n${docText(x)}`).includes(query))),
    [items, type, types, query],
  );
  const restore = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      const r = await store.importAll(await f.text());
      const n = r.added + r.updated;
      toast(n ? `استُعيد ${plural(n, "نص واحد", "نصان", "نصوص", "نصًا")}` : "كل ما في النسخة موجود عندك");
    } catch (err) {
      toast(err.message);
    }
  };
  const more = (
    <Menu
      aria-label="النسخ الاحتياطي"
      items={[
        ...(items.length ? [{ label: "حفظ نسخة احتياطية", icon: <I.Down />, onSelect: backup }] : []),
        { label: "استعادة نسخة", icon: <I.Up />, onSelect: () => file.current.click() },
      ]}
    />
  );
  return (
    <div className="home">
      <header className="site-bar">
        <button type="button" className="brand" onClick={() => move("/")}><I.Logo size={36} />تكوين</button>
        {more}
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={restore} />
      </header>
      <main className="blog">
        <div className="blog-head">
          <h1>كتاباتــي</h1>
          {items.length > 3 && <SearchField aria-label="ابحث في كتاباتك" placeholder="ابحث" size="lg" value={q} onValueChange={setQ} />}
        </div>
        {types.length > 1 && (
          <div className="kinds" role="group" aria-label="نوع النص">
            {["all", ...types].map((k) => <button key={k} type="button" aria-pressed={type === k} onClick={() => setType(k)}>{k === "all" ? "الكل" : TEMPLATES[k].kind}</button>)}
          </div>
        )}
        {!items.length ? (
          <div className="none"><h2>أول غلاف بانتظارك</h2><p>كل ما تكتبه يظهر هنا بغلافه، ومحفوظ على جهازك فقط.</p><Button variant="filled" size="lg" icon={<I.Pen />} onClick={() => start()}>ابدأ الكتابة</Button></div>
        ) : shown.length ? <ul className="items">{shown.map((it) => <Item key={it.id} it={it} />)}</ul> : <p className="none">لا نتائج لبحثك.</p>}
        {items.length > 0 && <div className="compose"><Button variant="filled" size="lg" icon={<I.Pen />} onClick={() => setPicking(true)}>كتابة جديدة</Button></div>}
        <NewSheet open={picking} onOpenChange={setPicking} />
      </main>
    </div>
  );
}
