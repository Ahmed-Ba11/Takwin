import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button, Glass, Toolbar } from "glisse";
import * as I from "./icons.jsx";
import { CoverView, move, pageProps, store, toast, useMedia, usePhoto, useSettled, useSky } from "./bits.jsx";
import ShareSheet from "./Share.jsx";
import { renderPage } from "../lib/render.js";
import { decodeDoc } from "../lib/link.js";
import { coverOf, docWords, flashcards, titleText } from "../lib/doc.js";
import { direction, localDigits, longDate, readingLabel } from "../lib/text.js";

function Study({ cards, onClose }) {
  const [i, setI] = useState(0);
  const [back, setBack] = useState(false);
  const x0 = useRef(null);
  const go = (d) => {
    const n = i + d;
    if (n < 0 || n >= cards.length) return;
    setBack(false);
    setI(n);
  };
  useEffect(() => {
    const k = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") go(1);
      else if (e.key === "ArrowRight") go(-1);
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  });
  const c = cards[i];
  return (
    <div className="study" role="dialog" aria-modal="true" aria-label="المراجعة">
      <div className="study-top"><span>{localDigits(i + 1)} من {localDigits(cards.length)}</span><Button size="lg" icon={<I.Close />} aria-label="إغلاق المراجعة" onClick={onClose} /></div>
      <button type="button" autoFocus key={i} className="flash" data-back={back || undefined} onClick={() => setBack(!back)}
        onPointerDown={(e) => (x0.current = e.clientX)}
        onPointerUp={(e) => { const d = e.clientX - (x0.current ?? e.clientX); x0.current = null; if (Math.abs(d) > 60) { go(d > 0 ? 1 : -1); e.currentTarget.dataset.swiped = "1"; } }}
        onClickCapture={(e) => { if (e.currentTarget.dataset.swiped) { delete e.currentTarget.dataset.swiped; e.stopPropagation(); } }}>
        <span className="face front" aria-hidden={back}><small>السؤال</small><b dir={direction(c.q)}>{c.q}</b></span>
        <span className="face rear" aria-hidden={!back}><small>الجواب</small><b dir={direction(c.a)}>{c.a}</b></span>
      </button>
      <div className="study-foot">
        <Button size="lg" disabled={i === 0} onClick={() => go(-1)}>السابقة</Button>
        <Button size="lg" variant="filled" onClick={() => setBack(!back)}>{back ? "السؤال" : "اقلب البطاقة"}</Button>
        <Button size="lg" disabled={i === cards.length - 1} onClick={() => go(1)}>التالية</Button>
      </div>
    </div>
  );
}

/** What a reader meets first: the cover on its own, which opens into the page. */
function Outside({ doc, onOpen }) {
  useSky(doc.design, useMedia("(min-width: 1080px)"));
  return (
    <div className="outside">
      <button type="button" className="outside-cover" onClick={onOpen} aria-label={`افتح: ${titleText(doc) || "النص"}`}><CoverView doc={doc} aria-hidden="true" /></button>
      <div className="outside-act"><Button variant="filled" size="lg" onClick={onOpen}>اقرأ</Button><span>{readingLabel(docWords(doc))}</span></div>
    </div>
  );
}

function Reading({ doc, mine, id }) {
  const [sharing, setSharing] = useState(() => (mine && sessionStorage.getItem("share") ? (sessionStorage.removeItem("share"), true) : false));
  const [studying, setStudying] = useState(false);
  const [picked, setPicked] = useState("");
  const bar = useRef(null);
  const page = useRef(null);
  useSky(doc.design, useMedia("(min-width: 1080px)"));
  usePhoto(doc.design);
  const cards = useMemo(() => flashcards(doc), [doc]);
  const html = renderPage(doc, { meta: [mine ? longDate(doc.updatedAt) : "", readingLabel(docWords(doc))].filter(Boolean).join(" · ") });
  useSettled(page, [html]);
  useEffect(() => {
    document.title = `${titleText(doc) || "بلا عنوان"} — تكوين`;
    const f = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 40 ? Math.min(1, scrollY / max) : 0})`;
    };
    f();
    addEventListener("scroll", f, { passive: true });
    return () => removeEventListener("scroll", f);
  }, [doc]);
  const keep = async () => {
    const it = await store.create(doc);
    toast("أُضيف إلى كتاباتك");
    move(`/w/${it.id}`);
  };
  const share = () => {
    setPicked(String(getSelection() || ""));
    setSharing(true);
  };
  return (
    <div className="read">
      <i className="progress" ref={bar} aria-hidden="true" />
      <div className="topbar">
        <Toolbar
          aria-label="القراءة"
          items={[
            [{ label: mine ? "رجوع" : "تكوين", icon: <I.Back />, onSelect: () => (mine && history.length > 1 ? history.back() : move("/mine")) }],
            "spacer",
            ...(cards.length ? [[{ label: "راجع البطاقات", icon: <I.Cards />, onSelect: () => setStudying(true) }]] : []),
            [mine ? { label: "تعديل", icon: <I.Pen />, onSelect: () => move(`/w/${id}`) } : { label: "احفظ نسخة عندي", icon: <I.Down />, onSelect: keep }],
            <Button key="s" variant="filled" size="lg" icon={<I.Share />} aria-label="مشاركة" onClick={share} />,
          ]}
        />
      </div>
      <div className="desk" aria-hidden="true" />
      <article className="page sheet" ref={page} {...pageProps(doc.design)}><div className="flat" dangerouslySetInnerHTML={{ __html: html }} /></article>
        {!mine && <footer className="made"><I.Logo size={34} /><span>كُتب في تكوين</span><Button size="lg" icon={<I.Pen />} onClick={() => move("/")}>اكتب نصّك</Button></footer>}
      {studying && <Study cards={cards} onClose={() => setStudying(false)} />}
      <ShareSheet open={sharing} onOpenChange={setSharing} doc={doc} selected={picked} />
    </div>
  );
}

export default function Read({ id, code }) {
  const [doc, setDoc] = useState(() => (id ? store.get(id) : null));
  const [bad, setBad] = useState(false);
  const [inside, setInside] = useState(false);
  useEffect(() => {
    if (code) decodeDoc(code).then(setDoc, () => setBad(true));
    else if (!doc) move("/");
  }, []);
  if (bad)
    return (
      <Glass variant="regular" className="bad"><h1>الرابط غير مكتمل</h1><p>ربما قُصّ جزء منه عند الإرسال. اطلبه مرة أخرى، أو اطلب النص ملف PDF.</p><Button variant="filled" size="lg" onClick={() => move("/")}>الصفحة الرئيسة</Button></Glass>
    );
  const enter = () => {
    const go = () => flushSync(() => setInside(true));
    scrollTo(0, 0);
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return go();
    document.startViewTransition(go).finished.catch(() => {});
  };
  if (doc && code && !inside && coverOf(doc).st !== "page") return <Outside doc={doc} onOpen={enter} />;
  return doc && <Reading doc={doc} mine={!code} id={id} />;
}
