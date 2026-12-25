import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "glisse";
import * as I from "./icons.jsx";
import { CoverView, PageView, holdFocus } from "./bits.jsx";
import { Scopes, Tools, Worn } from "./SelectBar.jsx";
import * as cmd from "../editor/commands.js";
import { ALIGNS, BACKS, COLORS, COVERS, coverOf, FONTS, FRAMES, HEADS, KINDS, LOOKS, PHOTO, PHOTO_MOODS, RULES, SHAPES, SPACING, STYLES, TEXT_SIZES, TONES, WIDTHS } from "../lib/doc.js";
import { backHTML, hasPhoto, layerInner, lookVars, pageAttrs } from "../lib/render.js";
import { localDigits } from "../lib/text.js";

export const SECTIONS = [["tpl", "القالب", I.Layout], ["look", "الألوان", I.Palette], ["photo", "صورتك", I.Picture], ["text", "النص", I.Format], ["add", "إضافة", I.Plus], ["cover", "الغلاف", I.Book]];

function Row({ label, value, children, className = "" }) {
  return (
    <div className={`f-row ${className}`} role="group" aria-label={label}>
      <h3>{label}{value != null && <output>{value}</output>}</h3>
      <div className="f-items">{children}</div>
    </div>
  );
}
const Opt = ({ on, children, label, className = "", ...rest }) => <button type="button" className={`opt ${className}`} aria-pressed={!!on} aria-label={label} title={label} {...rest}>{children}</button>;

function Range({ label, value, min = 0, max = 100, onChange }) {
  return (
    <label className="range" style={{ "--v": `${((value - min) / (max - min)) * 100}%` }}>
      <span>{label}</span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(+e.target.value)} />
      <output>{localDigits(value)}٪</output>
    </label>
  );
}

/** The writer's own words in each design, so the choice shows the real result. */
/** A template is drawn only when it's about to come into view, so the panel opens at once. */
const Thumb = memo(function Thumb({ doc, first }) {
  const box = useRef(null);
  const [near, setNear] = useState(first);
  useEffect(() => {
    if (near) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "240px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, [near]);
  return near ? <PageView doc={doc} aria-hidden="true" /> : <div className="page still" ref={box} style={{ background: "var(--press)" }} />;
});
function Styles({ doc, onStyle }) {
  const words = useMemo(() => ({ title: doc.title?.length ? doc.title : [{ t: "عنــوانك هنا" }], by: doc.by, blocks: doc.blocks.filter((b) => b.r?.length).slice(0, 4), layers: [] }), []);
  if (!words.blocks.length) words.blocks = [{ k: "p", r: [{ t: "ويظهر نصّك هنا بهذا الشكل." }] }];
  const d = doc.design;
  const docs = useMemo(() => Object.fromEntries(Object.entries(STYLES).map(([k, st]) => [k, { ...words, design: { ...st.design, sz: d.sz, ...(st.design.bg === "photo" && d.img && { img: d.img, lit: d.lit, px: d.px }) } }])), [d.sz, d.img, d.lit, d.px]);
  return (
    <div className="styles">
      {Object.entries(STYLES).map(([k, st], i) => {
        const on = ["look", "bg", "fr", "hd", "tf"].every((x) => d[x] === st.design[x]);
        return (
          <button type="button" key={k} className="style" aria-pressed={on} onClick={() => onStyle(k)}>
            <Thumb doc={docs[k]} first={i < 4} />
            <span>{st.name}</span>
          </button>
        );
      })}
    </div>
  );
}

const Looks = ({ value, onPick }) => Object.entries(LOOKS).map(([k, l]) => <Opt key={k} label={l.name} on={value === k} onClick={() => onPick(k)}><i style={{ background: `linear-gradient(135deg, ${l.g[0]} 0 34%, ${l.bg} 34% 67%, ${l.deep} 67%)` }} />{l.name}</Opt>);
const Faces = ({ value, onPick }) => Object.entries(FONTS).map(([k, n]) => <Opt key={k} on={value === k} onClick={() => onPick(k)}><span data-face={k}>{n}</span></Opt>);

function TemplateTab({ doc, set, onStyle, by, onBy }) {
  const d = doc.design;
  return (
    <>
      <Styles doc={doc} onStyle={onStyle} />
      <Row label="إطار الكلام" className="scroll">{Object.entries(FRAMES).map(([k, n]) => <Opt key={k} className="shape" on={d.fr === k} onClick={() => set({ fr: k })}><i data-fr={k} />{n}</Opt>)}</Row>
      {["glass", "pane"].includes(d.fr) && <Range label="كثافة الزجاج" value={d.gl ?? 50} onChange={(v) => set({ gl: v }, "gl")} />}
      <Row label="شكل العنوان" className="scroll">{Object.entries(HEADS).map(([k, n]) => <Opt key={k} on={d.hd === k} onClick={() => set({ hd: k })}>{n}</Opt>)}</Row>
      <Row label="خط العنوان" className="scroll"><Faces value={d.tf} onPick={(k) => set({ tf: k })} /></Row>
      <Row label="خط النص" className="scroll"><Faces value={d.bf} onPick={(k) => set({ bf: k })} /></Row>
      <Row label="حجم النص كله" className="even">{Object.entries(TEXT_SIZES).map(([k, n]) => <Opt key={k} on={d.sz === k} onClick={() => set({ sz: k })}>{n}</Opt>)}</Row>
      <label className="f-row field"><h3>اسم الكاتب</h3><input value={by} placeholder="يظهر تحت العنوان" onChange={(e) => onBy(e.target.value)} /></label>
    </>
  );
}

function LookTab({ doc, set, onPhoto }) {
  const d = doc.design;
  return (
    <>
      <Row label="الألوان" className="looks">
        <Looks value={d.look} onPick={(k) => set({ look: k })} />
      </Row>
      <Row label="الخلفية" className="backs">
        {Object.entries(BACKS).map(([k, n]) => {
          const x = { ...d, bg: k, fr: "open" };
          return (
            <Opt key={k} on={d.bg === k} onClick={() => (k === "photo" && !d.img ? onPhoto() : set({ bg: k }))}>
              {k === "photo" && !d.img ? <i className="empty"><I.Plus /></i> : <i className="page still" {...pageAttrs(x)} style={lookVars(x)} dangerouslySetInnerHTML={{ __html: backHTML(x) }} />}{n}
            </Opt>
          );
        })}
      </Row>
    </>
  );
}

function PhotoTab({ doc, set, onPhoto }) {
  const d = doc.design;
  const x = d.px;
  if (!d.img)
    return (
      <div className="photo-empty">
        <button type="button" className="drop" onClick={onPhoto}><I.Picture /><b>اختر صورة من جهازك</b><span>تصبح خلفية لكلامك، وتبقى محفوظة على جهازك.</span></button>
      </div>
    );
  const px = (patch, key) => set({ px: { ...x, ...patch } }, key);
  const mood = Object.entries(PHOTO_MOODS).find(([, m]) => Object.entries({ ...PHOTO, ...m.px }).every(([k, v]) => ["y", "to"].includes(k) || x[k] === v))?.[0];
  return (
    <>
      <div className="photo-top">
        <Button size="lg" icon={<I.Shuffle />} onClick={onPhoto}>تبديل الصورة</Button>
        {hasPhoto(d) ? <Button size="lg" className="danger" icon={<I.Trash />} onClick={() => set({ bg: "glow", img: undefined, px: undefined, lit: undefined })}>إزالتها</Button> : <Button size="lg" variant="filled" onClick={() => set({ bg: "photo" })}>اعرضها خلفية</Button>}
      </div>
      <Row label="تأثير الصورة" className="moods">
        {Object.entries(PHOTO_MOODS).map(([k, m]) => (
          <Opt key={k} on={mood === k} onClick={() => set({ bg: "photo", px: { ...PHOTO, ...m.px, y: x.y, to: x.to } })}>
            <i data-tone={m.px.tone} style={{ backgroundImage: `url(${d.img})`, "--dim": (m.px.dim ?? PHOTO.dim) / 100, "--blur": `${(m.px.blur || 0) / 22}px`, "--op": (m.px.op ?? 100) / 100 }} />{m.name}
          </Opt>
        ))}
      </Row>
      <Row label="كيف يظهر الكلام فوقها" className="scroll">{["open", "glass", "pane", "cards", "sheet", "torn", "line"].map((k) => <Opt key={k} className="shape" on={d.fr === k} onClick={() => set({ fr: k })}><i data-fr={k} />{k === "open" ? "مباشرة" : FRAMES[k]}</Opt>)}</Row>
      <div className="ranges">
        <Range label="التعتيم" value={x.dim} onChange={(v) => px({ dim: v }, "dim")} />
        <Range label="التمويه" value={x.blur} onChange={(v) => px({ blur: v }, "blur")} />
        <Range label="ظهور الصورة" value={x.op} min={10} onChange={(v) => px({ op: v }, "op")} />
        <Range label="ظهور الكلام" value={x.to} min={30} onChange={(v) => px({ to: v }, "to")} />
        <Range label="ظلّ الكلام" value={x.sh} onChange={(v) => px({ sh: v }, "sh")} />
        {["glass", "pane"].includes(d.fr) && <Range label="كثافة الزجاج" value={d.gl ?? 50} onChange={(v) => set({ gl: v }, "gl")} />}
      </div>
      <Row label="لون الصورة" className="scroll">{Object.entries(TONES).map(([k, n]) => <Opt key={k} on={x.tone === k} onClick={() => px({ tone: k })}>{n}</Opt>)}</Row>
      <Row label="لون الكلام" className="even"><Opt on={!d.lit} onClick={() => set({ lit: 0 })}>فاتح</Opt><Opt on={!!d.lit} onClick={() => set({ lit: 1 })}>غامق</Opt></Row>
      <div className="ranges">
        <Range label="تعتيم الأطراف" value={x.vg} onChange={(v) => px({ vg: v }, "vg")} />
        <Range label="حبيبات الفيلم" value={x.gr} onChange={(v) => px({ gr: v }, "gr")} />
        <Range label="موضع الصورة" value={x.y} onChange={(v) => px({ y: v }, "y")} />
      </div>
      <Row label="شريطا السينما" className="even"><Opt on={!x.bars} onClick={() => px({ bars: 0 })}>بدون</Opt><Opt on={!!x.bars} onClick={() => px({ bars: 1 })}>إظهار</Opt></Row>
    </>
  );
}

function TextTab({ s, run }) {
  const move = (
    <Row label="مكانها وترتيبها" className="even">
      <Opt label="انقل لأعلى" onClick={() => run(cmd.moveBlock(-1))}><I.Up /></Opt>
      <Opt label="انقل لأسفل" onClick={() => run(cmd.moveBlock(1))}><I.Down /></Opt>
      {!s.node && <Opt label="كرّر" onClick={() => run(cmd.duplicateBlock)}><I.Copy /></Opt>}
      <Opt label="احذف" onClick={() => run(cmd.deleteBlock)}><I.Trash /></Opt>
    </Row>
  );
  if (s.node)
    return (
      <>
        {s.node === "img"
          ? <Row label="حجم الصورة" className="even">{Object.entries(WIDTHS).map(([k, n]) => <Opt key={k} on={s.nodeAttrs.w === k} onClick={() => run(cmd.setNode({ w: k }))}>{n}</Opt>)}</Row>
          : <Row label="شكل الفاصل" className="even">{Object.entries(RULES).filter(([k]) => k !== "star").map(([k, n]) => <Opt key={k} on={s.nodeAttrs.v === k} onClick={() => run(cmd.setNode({ v: k }))}>{n}</Opt>)}</Row>}
        {move}
      </>
    );
  return (
    <>
      <div className="aim"><span>حدّد</span><Scopes s={s} run={run} /></div>
      <Tools s={s} run={run} />
      <Worn s={s} run={run} />
      {!s.inTitle && (
        <>
          <Row label="نمط الفقرة" className="tiles">{Object.entries(KINDS).map(([k, n]) => <Opt key={k} on={s.kind === k} onClick={() => run(k === "p" ? cmd.setAttrs({ k: "p", ck: 0 }) : cmd.setKind(k))}><span className="kind" data-kind={k}>{n}</span></Opt>)}</Row>
          <Row label="المحاذاة" className="even">
            {[["start", I.AlStart], ["center", I.AlCenter], ["end", I.AlEnd], ["justify", I.AlJustify]].map(([k, Icon]) => <Opt key={k} label={ALIGNS[k]} on={(s.al || "start") === k} onClick={() => run(cmd.setAttrs({ al: k === "start" ? null : k }))}><Icon /></Opt>)}
          </Row>
          <Row label="تباعد السطور" className="even">{[["tight", SPACING.tight], [null, "عادي"], ["loose", SPACING.loose]].map(([k, n]) => <Opt key={n} on={s.sp === k} onClick={() => run(cmd.setAttrs({ sp: k }))}>{n}</Opt>)}</Row>
          <Row label="خلفية الفقرة" className="swatches">
            <Opt on={!s.tn} label="بدون" onClick={() => run(cmd.setAttrs({ tn: null }))}><i className="sw off" /></Opt>
            {Object.entries(COLORS).map(([k, n]) => <Opt key={k} label={n} on={s.tn === k} onClick={() => run(cmd.setAttrs({ tn: s.tn === k ? null : k }))}><i className="sw" data-sw={"t-" + k} /></Opt>)}
          </Row>
          {move}
        </>
      )}
    </>
  );
}

function AddTab({ doc, run, onLayer, onPicture, done }) {
  const add = (b) => () => (run(cmd.insertBlock({ r: [], ...b })), done());
  const d = doc.design;
  const parts = [
    ["عنوان", <b>ع</b>, add({ k: "h1" })], ["نقاط", <I.List />, add({ k: "ul" })], ["خطوات", <b>١٢</b>, add({ k: "step" })], ["مهام", <I.Check />, add({ k: "check" })],
    ["مربّع", <I.Page />, add({ k: "box" })], ["اقتباس", <b>«»</b>, add({ k: "quote" })], ["جملة بارزة", <I.Text />, add({ k: "pull" })], ["رقم بارز", <b>٪</b>, add({ k: "stat" })],
    ["سؤال وجواب", <b>؟</b>, () => (run(cmd.insertBlocksAfter([{ k: "q", r: [] }, { k: "a", r: [] }])), done())], ["صورة بين السطور", <I.Picture />, () => onPicture("block")],
    ["خط فاصل", <b>—</b>, add({ k: "hr", v: "line" })], ["نقاط فاصلة", <b>···</b>, add({ k: "hr", v: "dots" })],
  ];
  return (
    <>
      <Row label="قطع حرّة: حرّكها وكبّرها ودوّرها كما تريد" className="pieces">
        <Opt onClick={() => onLayer({ t: "text", s: "اكتب هنا", w: 200, z: 30, f: "ruqaa" })}><i><b data-face="ruqaa">نص</b></i>كلام</Opt>
        <Opt onClick={() => onLayer({ t: "text", s: "كلمة", w: 150, z: 26, f: "serif", p: "glass" })}><i><b className="fx" data-fx="glass">نص</b></i>كلام زجاجي</Opt>
        <Opt onClick={() => onPicture("layer")}><i><I.Picture /></i>صورة</Opt>
        {Object.entries(SHAPES).map(([k, n]) => (
          <Opt key={k} onClick={() => onLayer({ t: "shape", v: k, w: { star: 44, dot: 70, line: 130, glass: 190, tape: 110 }[k] || 120, r: k === "tape" ? -6 : 0 })}>
            <i className="page still" {...pageAttrs(d)} style={lookVars(d)}><em dangerouslySetInnerHTML={{ __html: layerInner(d, { t: "shape", v: k, c: "accent", w: 100 }) }} data-v={k} /></i>{n}
          </Opt>
        ))}
      </Row>
      <Row label="أجزاء النص" className="insert-grid">{parts.map(([n, icon, f]) => <button type="button" key={n} onClick={f}><i>{icon}</i>{n}</button>)}</Row>
    </>
  );
}

function CoverTab({ doc, cover, setCover, onPicture }) {
  const c = coverOf(doc);
  return (
    <>
      <Row label="شكل الغلاف" className="covers scroll">
        {Object.entries(COVERS).map(([k, n]) => <Opt key={k} on={c.st === k} onClick={() => (k === "photo" && !c.img ? onPicture("cover") : setCover({ st: k }))}>{k === "photo" && !c.img ? <i className="empty"><I.Plus /></i> : <CoverView doc={{ ...doc, cover: { ...c, st: k } }} aria-hidden="true" />}{n}</Opt>)}
      </Row>
      {c.st === "photo" && <div className="photo-top"><Button size="lg" icon={<I.Shuffle />} onClick={() => onPicture("cover")}>تبديل الصورة</Button></div>}
      <label className="f-row field"><h3>سطر تحت العنوان</h3><input value={cover?.sub || ""} maxLength={160} placeholder="اختياري: جملة تشوّق القارئ" onChange={(e) => setCover({ sub: e.target.value }, "sub")} /></label>
      {!["photo", "page"].includes(c.st) && <Row label="لون الغلاف" className="looks"><Looks value={c.look} onPick={(k) => setCover({ look: k })} /></Row>}
    </>
  );
}

export default function Panel({ tab, ...p }) {
  const body = useRef(null);
  return (
    <div className="panel-body" key={tab} ref={body} {...holdFocus}>
      {tab === "tpl" ? <TemplateTab {...p} /> : tab === "look" ? <LookTab {...p} /> : tab === "photo" ? <PhotoTab {...p} /> : tab === "text" ? <TextTab {...p} /> : tab === "add" ? <AddTab {...p} /> : <CoverTab {...p} />}
    </div>
  );
}
