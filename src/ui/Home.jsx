import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Button, Glass, Menu, SearchField, Sheet } from "glisse";
import Lines from "./Lines.jsx";
import * as I from "./icons.jsx";
import { Cover, move, store, toast, useItems } from "./bits.jsx";
import { TEMPLATES, newDoc, titleText, docText, excerpt } from "../lib/doc.js";
import { relativeTime, plural } from "../lib/text.js";

const open = (id, el) => move(`/w/${id}`, el);
/** iPhones open the keyboard only during a tap, and the editor comes later: a hidden field holds it open until then. */
function holdKeyboard() {
  const f = document.createElement("input");
  f.id = "hold-keyboard";
  f.setAttribute("aria-hidden", "true");
  f.style.cssText = "position:fixed;top:0;right:0;width:1px;height:1px;opacity:0;border:0;padding:0;font-size:16px";
  document.body.append(f);
  f.focus({ preventScroll: true });
  setTimeout(() => f.remove(), 4000);
}
async function start(type, el) {
  if (type === "blank") holdKeyboard();
  navigator.storage?.persist?.().catch(() => {});
  const it = await store.create(newDoc(type));
  open(it.id, el);
}

function Templates({ className }) {
  return (
    <ul className={`templates ${className || ""}`}>
      {Object.entries(TEMPLATES).map(([k, t], i) => (
        <li key={k} style={{ "--i": i }}>
          <button type="button" className="template" onClick={(e) => start(k, e.currentTarget.querySelector(".cover"))}>
            <Cover design={t.design} title={t.name} />
            <span>{t.hint}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Item({ it }) {
  const ref = useRef(null);
  const title = titleText(it);
  const remove = async () => {
    const gone = await store.remove(it.id);
    toast("حُذف النص", { label: "تراجع", run: () => store.restore(gone) });
  };
  return (
    <li className="item">
      <button type="button" ref={ref} onClick={() => open(it.id, ref.current.querySelector(".cover"))} aria-label={`فتح: ${title || "بلا عنوان"}`}>
        <Cover design={it.design} title={title} prompt="بلا عنوان"><span className="cover-more">{excerpt(it, 90)}</span></Cover>
      </button>
      <div className="item-foot">
        <span>{TEMPLATES[it.type].kind} · {relativeTime(it.updatedAt)}</span>
        <Menu
          aria-label="خيارات النص"
          items={[
            { label: "قراءة", icon: <I.Eye />, onSelect: () => move(`/p/${it.id}`) },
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
  const query = useDeferredValue(q.trim());
  const types = useMemo(() => [...new Set(items.map((x) => x.type))], [items]);
  const shown = useMemo(
    () => items.filter((x) => (type === "all" || !types.includes(type) || x.type === type) && (!query || `${titleText(x)}\n${docText(x)}`.includes(query))),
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
    <div className={`home${items.length ? " has-items" : ""}`}>
      <Lines />
      <header className="home-bar">
        <span className="brand"><I.Logo size={38} />تكوين</span>
        {more}
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={restore} />
      </header>
      {items.length === 0 ? (
        <main className="landing">
          <section className="hero">
            <h1><span>مكان واحد</span> <span>لكل ما تكتبه</span></h1>
            <p>قصة أو مقال أو تجربة أو شرح بخطوات. اكتبها ونسّقها كما تريد، ثم شاركها برابط أو صورة أو PDF.</p>
            <Button variant="filled" size="lg" icon={<I.Pen />} className="cta" onClick={() => start("blank")}>ابدأ الكتابة</Button>
          </section>
          <section className="pick" aria-labelledby="pick-h">
            <h2 id="pick-h">أو ابدأ من قالب</h2>
            <Templates className="strip" />
          </section>
          <p className="local">كتاباتك محفوظة على جهازك، ولا يراها أحد حتى تشاركها.</p>
        </main>
      ) : (
        <main className="blog">
          <div className="blog-head">
            <h1>كتاباتي</h1>
            {items.length > 3 && <SearchField aria-label="ابحث في كتاباتك" placeholder="ابحث" size="lg" value={q} onValueChange={setQ} />}
          </div>
          {types.length > 1 && (
            <div className="filters" role="group" aria-label="نوع النص">
              {["all", ...types].map((k) => (
                <button key={k} type="button" aria-pressed={type === k} onClick={() => setType(k)}>{k === "all" ? "الكل" : TEMPLATES[k].kind}</button>
              ))}
            </div>
          )}
          {shown.length ? <ul className="items">{shown.map((it) => <Item key={it.id} it={it} />)}</ul> : <p className="none">لا نتائج لبحثك.</p>}
          <div className="compose"><Button variant="filled" size="lg" icon={<I.Pen />} onClick={() => setPicking(true)}>كتابة جديدة</Button></div>
          <Sheet open={picking} onOpenChange={setPicking} title="ماذا ستكتب؟" closeButton className="wide-sheet">
            <Templates className="grid" />
          </Sheet>
        </main>
      )}
    </div>
  );
}
