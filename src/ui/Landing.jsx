import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Glass, Sheet } from "glisse";
import * as I from "./icons.jsx";
import { CoverView, PageView, move, useItems } from "./bits.jsx";
import { Gallery, SAMPLES, openDoc, start } from "./start.jsx";
import { EFFECTS, LOOKS, STYLES, cleanDoc, titleText } from "../lib/doc.js";
import { dressed } from "../lib/samples.js";
import { kashida } from "../lib/text.js";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Sections rise into place once, as they come into view. */
function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const seen = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add("in"), seen.unobserve(e.target))), { rootMargin: "0px 0px -10% 0px" });
    ref.current.querySelectorAll("[data-rise]").forEach((e) => seen.observe(e));
    return () => seen.disconnect();
  }, []);
  return ref;
}

/* ---------- The example: one text written, formatted, then dressed ---------- */
const TITLE = "ابــدأ اليوم";
const SHOW = ["glass", "calm", "collage", "night", "twofold", "breeze", "frosted", "letter"];
const STAGES = [["write", "اكتب"], ["format", "نسّق"], ["design", "اختر القالب"]];
const example = (title, body, marked) =>
  cleanDoc({
    title, design: STYLES.calm.design,
    blocks: body ? [{ k: "p", r: [{ t: "لا تنتظر الوقت المناسب. " }, { t: "خطوة صغيرة", ...(marked && { e: "brush", b: 1 }) }, { t: " تكفي لتبدأ." }] }, { k: "p", r: [{ t: "اكتب فكرتك الآن، ثم " }, { t: "رتّبها لاحقًا", ...(marked && { e: "under" }) }, { t: "." }] }] : [{ k: "p", r: [{ t: " " }] }],
  });
function Example({ play }) {
  const [at, setAt] = useState(() => (still() ? { stage: "design", n: 0 } : { stage: "write", n: 1 }));
  const [held, setHeld] = useState(false);
  const [near, setNear] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { threshold: 0.35 });
    o.observe(box.current);
    return () => o.disconnect();
  }, []);
  useEffect(() => void (play && (setHeld(false), setAt({ stage: "write", n: 1 }))), [play]);
  useEffect(() => {
    if (!near || held || still()) return;
    const next = {
      write: () => (at.n < TITLE.length + 6 ? [{ stage: "write", n: at.n + 1 }, 105] : [{ stage: "format", n: 0 }, 700]),
      format: () => (at.n === 0 ? [{ stage: "format", n: 1 }, 900] : [{ stage: "design", n: 0 }, 1900]),
      design: () => [{ stage: "design", n: (at.n + 1) % SHOW.length }, 2600],
    }[at.stage]();
    const t = setTimeout(() => setAt(next[0]), next[1]);
    return () => clearTimeout(t);
  }, [near, held, at]);
  const [plain, done] = useMemo(() => [example(TITLE, true, false), example(TITLE, true, true)], []);
  const style = at.stage === "design" ? SHOW[at.n] : "calm";
  const doc = at.stage === "write" ? example(TITLE.slice(0, at.n) || " ", at.n > TITLE.length + 1, false) : at.stage === "format" ? (at.n ? done : plain) : dressed(done, style);
  const jump = (stage) => (setHeld(false), setAt({ stage, n: stage === "write" ? 1 : 0 }));
  return (
    <section className="example" id="example" ref={box} aria-labelledby="ex-h">
      <h2 id="ex-h" data-rise>من كلام عــادي إلى تصميم</h2>
      <div className="stages" role="group" aria-label="مراحل المثال">{STAGES.map(([k, n]) => <button type="button" key={k} aria-pressed={at.stage === k} onClick={() => jump(k)}>{n}</button>)}</div>
      <div className="example-page" key={style}><PageView doc={doc} aria-label={`مثال بقالب ${STYLES[style].name}`} role="img" /></div>
      <Glass variant="regular" className="example-dock">
        <div>{SHOW.map((k, n) => { const l = LOOKS[STYLES[k].design.look]; return <button type="button" key={k} aria-pressed={style === k && at.stage === "design"} onClick={() => (setHeld(true), setAt({ stage: "design", n }))}><i style={{ background: `linear-gradient(135deg, ${l.g[0]} 50%, ${l.deep} 50%)` }} />{STYLES[k].name}</button>; })}</div>
      </Glass>
    </section>
  );
}

/* ---------- Small things to try right on the page ---------- */
function TryWords() {
  const all = ["brush", "ring", "under", "glass", "rays", "solid", "wave"];
  const [e, setE] = useState("brush");
  const doc = useMemo(() => cleanDoc({ title: "", design: { ...STYLES.calm.design, look: "white", bg: "plain" }, blocks: [{ k: "p", al: "center", r: [{ t: "كلمة واحدة " }, { t: "تغيّر", e, b: 1 }, { t: " كل شيء" }] }] }), [e]);
  return (
    <div className="try try-words">
      <PageView doc={doc} aria-hidden="true" />
      <div className="try-chips" role="group" aria-label="جرّب مؤثرًا">{all.map((k) => <button type="button" key={k} aria-pressed={e === k} onClick={() => setE(k)}>{EFFECTS[k]}</button>)}</div>
    </div>
  );
}
function TryKashida() {
  const [n, setN] = useState(5);
  return (
    <div className="try try-kashida">
      <p className="word" aria-hidden="true">{kashida("جميل", n)}</p>
      <label className="range" style={{ "--v": `${(n / 14) * 100}%` }}><span>مُدّ الكلمة</span><input type="range" min="0" max="14" value={n} onChange={(e) => setN(+e.target.value)} /></label>
    </div>
  );
}
function TryGlass() {
  const [v, setV] = useState(46);
  const doc = useMemo(() => cleanDoc({ ...SAMPLES.glass, title: "زجــاج", blocks: [{ k: "p", r: [{ t: "كلامك واضح دائمًا، مهما كانت الخلفية." }] }], design: { ...STYLES.dusk.design, hd: "glass", gl: v } }), [v]);
  return (
    <div className="try try-glass">
      <PageView doc={doc} aria-hidden="true" />
      <label className="range" style={{ "--v": `${v}%` }}><span>كثافة الزجاج</span><input type="range" min="0" max="100" value={v} onChange={(e) => setV(+e.target.value)} /></label>
    </div>
  );
}
function TryCover() {
  const [open, setOpen] = useState(false);
  const doc = useMemo(() => ({ ...SAMPLES.morning, type: "article", cover: { st: "calm", look: "peach", sub: "عن أول خمس دقائق في اليوم" } }), []);
  return (
    <button type="button" className="try try-cover" data-open={open || undefined} aria-pressed={open} onClick={() => setOpen(!open)}>
      <span className="turn" aria-hidden="true"><PageView doc={doc} /><CoverView doc={doc} /></span>
      <span className="hint">{open ? "أغلقها" : "افتحها"}</span>
    </button>
  );
}
const Sizes = () => (
  <div className="try try-sizes" aria-hidden="true">
    {[["ستوري", "night"], ["منشور", "glass"], ["PDF", "letter"]].map(([n, k], i) => <figure key={n} data-ratio={i}><PageView doc={SAMPLES[k]} /><figcaption>{n}</figcaption></figure>)}
  </div>
);

const FAN = [
  ["quote", "sky", "ليلة مع كتــاب", "serif", "لا تسأل كم كتابًا قرأت هذا العام."],
  ["bold", "wine", "ما يبقى", "serif"],
  ["calm", "peach", "قهــوة الصباح", "serif"],
  ["glass", "ink", "قبل النــوم", "serif"],
  ["half", "olive", "شكــرًا لك", "amiri", "زرعت فيّ أشياء لم تظهر إلا بعد سنوات."],
];

export default function Landing() {
  const items = useItems();
  const [look, setLook] = useState(null);
  const [play, setPlay] = useState(0);
  const root = useReveal();
  const last = items[0];
  const fan = useMemo(() => FAN.map(([st, look, title, tf, sub]) => cleanDoc({ title, blocks: [], design: { ...STYLES.calm.design, tf }, cover: { st, look, sub } })), []);
  const watch = () => {
    setPlay((n) => n + 1);
    document.getElementById("example").scrollIntoView({ behavior: still() ? "auto" : "smooth", block: "start" });
  };
  return (
    <div className="landing" ref={root}>
      <header className="site-bar">
        <span className="brand"><I.Logo size={36} />تكوين</span>
        {items.length > 0 && <Button size="lg" onClick={() => move("/mine")}>كتاباتي</Button>}
      </header>
      <main>
        <section className="hero">
          <h1><span>كلامــــك،</span> <span>بشكل يليق به</span></h1>
          <p>اكتب مقالًا أو خاطرة أو قصة، نسّق كل كلمة كما تحب، وصمّم لها غلافًا، ثم شاركها.</p>
          <div className="cta">
            <Button variant="filled" size="lg" icon={<I.Pen />} onClick={() => start()}>ابدأ الكتابة</Button>
            <Button size="lg" icon={<I.Play />} onClick={watch}>شاهد مثالًا</Button>
          </div>
          {last && <button type="button" className="resume" onClick={() => openDoc(last.id)}><span>أكمل</span> <b>{titleText(last) || "بلا عنوان"}</b><I.Next /></button>}
          <div className="fan" aria-hidden="true">{fan.map((d, i) => <div key={i} style={{ "--n": i - 2 }}><CoverView doc={d} /></div>)}</div>
        </section>

        <Example play={play} />

        <section className="bento" aria-label="ما الذي تستطيع فعله">
          <article data-rise className="wide"><div><h2>نسّق أي كلمــة</h2><p>حدّدها، فيظهر لك الحجم واللون والخط والمؤثرات. وتزيل أي تنسيق بضغطة.</p></div><TryWords /></article>
          <article data-rise><div><h2>غلاف لكل مقالــة</h2><p>تظهر من الخارج كملصق، ومن يفتحها يقرأها كاملة.</p></div><TryCover /></article>
          <article data-rise className="night"><div><h2>اكتب فوق صورتــك</h2><p>ارفعها من جهازك، ثم تحكّم في التعتيم والتمويه والزجاج.</p></div><TryGlass /></article>
          <article data-rise><div><h2>مُدّ حروفــك</h2><p>كشيدة مضبوطة في مواضعها الصحيحة.</p></div><TryKashida /></article>
          <article data-rise><div><h2>شاركها كما تراهــا</h2><p>ستوري أو منشور أو PDF أو رابط، بالشكل نفسه.</p></div><Sizes /></article>
        </section>

        <section className="all" aria-labelledby="all-h">
          <h2 id="all-h" data-rise>قوالب هادئــة</h2>
          <p data-rise>اختر ما يشبه كلامك، ثم غيّر ألوانه وخلفيته وخطوطه.</p>
          <Gallery className="shelf" onPick={(k) => setLook(k)} />
        </section>

        <section className="end" data-rise>
          <h2>ابدأ بسطــر واحد</h2>
          <Button variant="filled" size="lg" icon={<I.Pen />} onClick={() => start()}>ابدأ الكتابة</Button>
          <p>بلا حساب. كتاباتك محفوظة على جهازك، ولا يراها أحد حتى تشاركها.</p>
        </section>
      </main>
      <Sheet open={!!look} onOpenChange={(o) => !o && setLook(null)} title={look ? STYLES[look].name : ""} closeButton className="look-sheet">
        {look && <div className="look"><PageView doc={SAMPLES[look]} /><Button variant="filled" size="lg" icon={<I.Pen />} onClick={() => start("blank", look)}>اكتب بهذا القالب</Button></div>}
      </Sheet>
    </div>
  );
}
