import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button, Sheet } from "glisse";
import * as I from "./icons.jsx";
import { Segments, pageProps, toast } from "./bits.jsx";
import { encodeDoc, hasImages } from "../lib/link.js";
import { cardFile, drawCard, lines } from "../lib/card.js";
import { canShare, copy, sendFiles, sendLink } from "../lib/deliver.js";
import { toMessage } from "../lib/plain.js";
import { titleText } from "../lib/doc.js";
import { renderPage } from "../lib/render.js";
import { localDigits } from "../lib/text.js";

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

/** The top of the page as the other person gets it: on a phone, or on paper. */
function Preview({ doc, paper }) {
  const box = useRef(null);
  const html = useMemo(() => renderPage(doc), [doc]);
  const width = paper ? 794 : 390;
  useLayoutEffect(() => {
    const el = box.current;
    const fit = () => el.style.setProperty("--k", el.clientWidth / width);
    const watch = new ResizeObserver(fit);
    fit();
    watch.observe(el);
    return () => watch.disconnect();
  }, [width]);
  return (
    <div className="s-view" data-paper={paper || undefined} aria-hidden="true" inert>
      <div ref={box}><div className="page" {...pageProps(doc.design)} style={{ ...pageProps(doc.design).style, width }} dangerouslySetInnerHTML={{ __html: html }} /></div>
    </div>
  );
}

function LinkTab({ doc }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let on = true;
    encodeDoc(doc).then((c) => on && setUrl(`${location.origin}${location.pathname}#/r/${c}`));
    return () => (on = false);
  }, [doc]);
  const say = (r) => r === "copied" && toast("نُسخ الرابط");
  return (
    <>
      <p className="s-lead">يفتح صفحة قراءة جميلة على أي جهاز، بلا حساب ولا تطبيق.</p>
      <ul className="s-notes">
        <li>النص محفوظ داخل الرابط نفسه، ولا يُرفع إلى أي موقع.</li>
        <li>إذا عدّلت النص بعد الإرسال، فأرسل رابطًا جديدًا.</li>
        {hasImages(doc) && <li className="warn">الصور لا تنتقل مع الرابط. لإرسالها استخدم PDF.</li>}
        {url.length > 4000 && <li className="warn">النص طويل، وبعض التطبيقات تقصّ الروابط الطويلة. PDF أضمن.</li>}
      </ul>
      <Preview doc={doc} />
      <div className="s-act">
        {canShare() && <Button variant="filled" size="lg" icon={<I.Share />} disabled={!url} onClick={async () => say(await sendLink(url, titleText(doc)))}>إرسال الرابط</Button>}
        <Button variant={canShare() ? "glass" : "filled"} size="lg" icon={<I.Copy />} disabled={!url} onClick={async () => toast((await copy(url)) ? "نُسخ الرابط" : "تعذّر النسخ")}>نسخ الرابط</Button>
      </div>
    </>
  );
}

function CardTab({ doc, selected }) {
  const all = useMemo(() => lines(doc, selected), [doc, selected]);
  const [i, setI] = useState(0);
  const [shape, setShape] = useState("post");
  const canvas = useRef(null);
  const { busy, held, send } = useSend(`${i}${shape}`);
  const text = all[i % all.length] || "تكوين";
  useEffect(() => void drawCard(canvas.current, doc, text, shape).catch(() => {}), [doc, text, shape]);
  return (
    <>
      <canvas ref={canvas} className="card-view" data-shape={shape} role="img" aria-label={text} />
      <div className="s-tools">
        <Segments aria-label="مقاس الصورة" size="lg" items={[{ value: "post", label: "منشور" }, { value: "story", label: "ستوري" }]} value={shape} onValueChange={setShape} />
        {all.length > 1 && <Button size="lg" icon={<I.Shuffle />} onClick={() => setI((i + 1) % all.length)}>جملة أخرى</Button>}
      </div>
      <div className="s-act"><Button variant="filled" size="lg" icon={canShare() ? <I.Share /> : <I.Down />} loading={!!busy} onClick={() => send("card", () => cardFile(canvas.current, doc))}>{held ? "جاهزة، اضغط للإرسال" : canShare() ? "إرسال الصورة" : "حفظ الصورة"}</Button></div>
    </>
  );
}

function FileTab({ doc }) {
  const { busy, held, send } = useSend(doc.updatedAt);
  const [step, setStep] = useState("");
  const make = (fn) => async () => {
    const m = await import("../lib/pdf.js");
    try {
      return await m[fn](doc, (a, b) => setStep(b > 1 ? `${localDigits(a)} من ${localDigits(b)}` : ""));
    } finally {
      setStep("");
    }
  };
  const label = (name, text) => (busy === name ? `يُجهَّز ${step}` : held === name ? "جاهز، اضغط للإرسال" : text);
  return (
    <>
      <p className="s-lead">بالألوان والخطوط والتنسيق نفسها التي تراها على الشاشة.</p>
      <Preview doc={doc} paper />
      <div className="s-act">
        <Button variant="filled" size="lg" icon={<I.File />} loading={busy === "pdf"} disabled={!!busy} onClick={() => send("pdf", make("buildPdf"))}>{label("pdf", canShare() ? "إرسال PDF" : "حفظ PDF")}</Button>
        <Button size="lg" icon={<I.Picture />} loading={busy === "pics"} disabled={!!busy} onClick={() => send("pics", make("buildPictures"))}>{label("pics", "صور للصفحات")}</Button>
      </div>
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
          {tab === "link" ? <LinkTab doc={doc} /> : tab === "card" ? <CardTab doc={doc} selected={selected} /> : tab === "file" ? <FileTab doc={doc} /> : <TextTab doc={doc} />}
        </div>
      )}
    </Sheet>
  );
}
