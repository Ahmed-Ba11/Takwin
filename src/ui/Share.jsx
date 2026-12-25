import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Sheet } from "glisse";
import * as I from "./icons.jsx";
import { CoverView, Segments, toast } from "./bits.jsx";
import { encodeDoc, hasImages } from "../lib/link.js";
import { SHAPES, buildPdf, buildPictures, compose } from "../lib/pages.js";
import { canShare, copy, sendFiles, sendLink } from "../lib/deliver.js";
import { toMessage } from "../lib/plain.js";
import { cleanDoc, coverOf, titleText } from "../lib/doc.js";
import { localDigits, plural } from "../lib/text.js";

const TABS = [["link", "رابط"], ["card", "صورة"], ["file", "PDF"], ["text", "نص"]];

/** One flow for anything that takes a moment to prepare: build, then hand over. */
function useSend(key) {
  const [busy, setBusy] = useState("");
  const [held, setHeld] = useState(null);
  useEffect(() => setHeld(null), [key]);
  const send = async (name, make) => {
    if (busy) return;
    try {
      setBusy(name);
      const files = held?.name === name ? held.files : await make();
      const r = await sendFiles(files);
      setHeld(r === "tap" ? { name, files } : null);
      if (r === "saved") toast("حُفظ في التنزيلات");
    } catch (e) {
      toast(e.message || "تعذّر التجهيز");
    } finally {
      setBusy("");
    }
  };
  return { busy, held: held?.name, send };
}

/** The real pages, laid out exactly as they'll be drawn. */
function Pages({ doc, shape, opt, onCount }) {
  const box = useRef(null);
  useEffect(() => {
    let on = true, made, watch;
    compose(doc, shape, opt).then(({ stage, list }) => {
      made = stage;
      if (!on) return stage.remove();
      const { w, h } = SHAPES[shape];
      box.current.replaceChildren(...list.map((p) => {
        const slot = document.createElement("div");
        slot.append(p);
        return slot;
      }));
      stage.remove();
      // The sheet is still settling when the pages arrive, so they follow its height.
      const fit = () => {
        const k = box.current ? (box.current.clientHeight - 18) / h : 0;
        if (k > 0) [...box.current.children].forEach((slot) => ((slot.style.cssText = `width:${w * k}px;height:${h * k}px`), (slot.firstChild.style.transform = `scale(${k})`)));
      };
      fit();
      watch = new ResizeObserver(fit);
      watch.observe(box.current);
      onCount?.(list.length);
    }, () => {});
    return () => ((on = false), made?.remove(), watch?.disconnect());
  }, [doc, shape, opt.cover, opt.pages]);
  return <div className="s-pages" ref={box} aria-hidden="true" inert />;
}

function LinkTab({ doc }) {
  const [url, setUrl] = useState("");
  const link = useMemo(() => (hasImages(doc) ? { ...doc, design: { ...doc.design, img: null }, cover: { ...coverOf(doc), img: undefined, ...(coverOf(doc).st === "photo" && { st: "calm" }) } } : doc), [doc]);
  useEffect(() => {
    let on = true;
    encodeDoc(doc).then((c) => on && setUrl(`${location.origin}${location.pathname}#/r/${c}`));
    return () => (on = false);
  }, [doc]);
  const say = (r) => r === "copied" && toast("نُسخ الرابط");
  return (
    <>
      <p className="s-lead">يظهر غلافك أولًا، ثم يفتح النص كاملًا على أي جهاز.</p>
      <ul className="s-notes">
        <li>النص محفوظ داخل الرابط نفسه، ولا يُرفع إلى أي موقع.</li>
        <li>إذا عدّلت النص بعد الإرسال، فأرسل رابطًا جديدًا.</li>
        {hasImages(doc) && <li className="warn">الصور لا تنتقل مع الرابط. لإرسالها استخدم PDF.</li>}
        {url.length > 4000 && <li className="warn">النص طويل، وبعض التطبيقات تقصّ الروابط الطويلة. PDF أضمن.</li>}
      </ul>
      <div className="s-cover"><CoverView doc={link} aria-hidden="true" /></div>
      <div className="s-act">
        {canShare() && <Button variant="filled" size="lg" icon={<I.Share />} disabled={!url} onClick={async () => say(await sendLink(url, titleText(doc)))}>إرسال الرابط</Button>}
        <Button variant={canShare() ? "glass" : "filled"} size="lg" icon={<I.Copy />} disabled={!url} onClick={async () => toast((await copy(url)) ? "نُسخ الرابط" : "تعذّر النسخ")}>نسخ الرابط</Button>
      </div>
    </>
  );
}

function PictureTab({ doc, selected }) {
  const quote = selected.trim();
  const [what, setWhat] = useState(quote ? "quote" : coverOf(doc).st === "page" ? "text" : "cover");
  const [shape, setShape] = useState("post");
  const [count, setCount] = useState(1);
  const [step, setStep] = useState("");
  const { busy, held, send } = useSend(`${what}${shape}`);
  const source = useMemo(() => (what === "quote" ? cleanDoc({ ...doc, title: "", by: doc.by, layers: [], blocks: [{ k: "pull", r: [{ t: quote }] }] }) : doc), [doc, what, quote]);
  const opt = { cover: what === "cover", pages: what !== "cover" };
  return (
    <>
      <div className="s-tools">
        <Segments aria-label="ماذا تشارك؟" size="lg" items={[...(quote ? [{ value: "quote", label: "الجملة" }] : []), { value: "cover", label: "الغلاف" }, { value: "text", label: "النص" }]} value={what} onValueChange={setWhat} />
        <Segments aria-label="مقاس الصورة" size="lg" items={[{ value: "post", label: "منشور" }, { value: "story", label: "ستوري" }]} value={shape} onValueChange={setShape} />
      </div>
      <Pages doc={source} shape={shape} opt={opt} onCount={setCount} />
      <p className="s-count">{count > 1 ? plural(count, "صورة واحدة", "صورتان", "صور", "صورة") : ""}</p>
      <div className="s-act"><Button variant="filled" size="lg" icon={canShare() ? <I.Share /> : <I.Down />} loading={!!busy} onClick={() => send("card", () => buildPictures(source, shape, opt, (a, b) => setStep(b > 1 ? `${localDigits(a)} من ${localDigits(b)}` : "")))}>{busy ? `يُجهَّز ${step}` : held ? "جاهزة، اضغط للإرسال" : canShare() ? "إرسال" : "حفظ"}</Button></div>
    </>
  );
}

function FileTab({ doc }) {
  const [shape, setShape] = useState("phone");
  const [cover, setCover] = useState(!!doc.cover && doc.cover.st !== "page");
  const [step, setStep] = useState("");
  const [count, setCount] = useState(1);
  const { busy, held, send } = useSend(`${doc.updatedAt}${shape}${cover}`);
  const opt = { cover };
  return (
    <>
      <div className="s-tools">
        <Segments aria-label="مقاس الصفحة" size="lg" items={[{ value: "phone", label: "للجوال" }, { value: "a4", label: "للطباعة A4" }]} value={shape} onValueChange={setShape} />
        <button type="button" className="s-add" aria-pressed={cover} onClick={() => setCover(!cover)}>مع الغلاف</button>
      </div>
      <Pages doc={doc} shape={shape} opt={opt} onCount={setCount} />
      <p className="s-count">{plural(count, "صفحة واحدة", "صفحتان", "صفحات", "صفحة")}</p>
      <div className="s-act"><Button variant="filled" size="lg" icon={<I.File />} loading={!!busy} onClick={() => send("pdf", () => buildPdf(doc, shape, opt, (a, b) => setStep(b > 1 ? `${localDigits(a)} من ${localDigits(b)}` : "")))}>{busy ? `يُجهَّز ${step}` : held ? "جاهز، اضغط للإرسال" : canShare() ? "إرسال PDF" : "حفظ PDF"}</Button></div>
    </>
  );
}

function TextTab({ doc }) {
  const msg = useMemo(() => toMessage(doc), [doc]);
  return (
    <>
      <p className="s-lead">بصيغة واتساب: الغامق والمائل والقوائم تبقى كما هي.</p>
      <pre className="msg" dir="auto" tabIndex={0}>{msg}</pre>
      <div className="s-act">
        <Button variant="filled" size="lg" icon={<I.Copy />} onClick={async () => toast((await copy(msg)) ? "نُسخ النص" : "تعذّر النسخ")}>نسخ لواتساب</Button>
        <Button size="lg" icon={<I.Text />} onClick={async () => toast((await copy(toMessage(doc, { marks: false }))) ? "نُسخ النص" : "تعذّر النسخ")}>نسخ نصًا عاديًا</Button>
      </div>
    </>
  );
}

export default function ShareSheet({ open, onOpenChange, doc, selected = "" }) {
  const [tab, setTab] = useState("link");
  useEffect(() => void (open && selected.trim() && setTab("card")), [open]);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="مشاركة" closeButton className="share">
      {doc && (
        <div className="s-body">
          <Segments aria-label="طريقة المشاركة" size="lg" className="tabs" items={TABS.map(([value, label]) => ({ value, label }))} value={tab} onValueChange={setTab} />
          {tab === "link" ? <LinkTab doc={doc} /> : tab === "card" ? <PictureTab doc={doc} selected={selected} /> : tab === "file" ? <FileTab doc={doc} /> : <TextTab doc={doc} />}
        </div>
      )}
    </Sheet>
  );
}
