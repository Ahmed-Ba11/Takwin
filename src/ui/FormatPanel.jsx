import { useEffect, useRef, useState } from "react";
import { Button, Input } from "glisse";
import * as I from "./icons.jsx";
import { holdFocus, Segments, toast } from "./bits.jsx";
import * as cmd from "../editor/commands.js";
import { ALIGNS, ARTS, COLORS, FONTS, HEADS, KINDS, LOOKS, RULES, SIZES, SPACING, TEXT_SIZES, WIDTHS, safeHref } from "../lib/doc.js";
import { artSVG } from "../lib/art.js";
import { readPicture } from "../lib/deliver.js";

const STYLES = ["p", "h1", "h2", "lead", "quote", "pull", "box", "stat", "note"];
const LISTS = ["ul", "ol", "step", "check", "q", "a"];
const SCOPES = { word: "كلمة", sentence: "جملة", para: "فقرة", all: "الكل" };

function Row({ label, children, className }) {
  return (
    <div className={`f-row ${className || ""}`} role="group" aria-label={label}>
      <h3>{label}</h3>
      <div className="f-items">{children}</div>
    </div>
  );
}
const Opt = ({ on, children, label, ...rest }) => (
  <button type="button" className="opt" aria-pressed={!!on} aria-label={label} title={label} {...rest}>{children}</button>
);
function Swatches({ label, kind, value, onPick }) {
  return (
    <Row label={label} className="swatches">
      <Opt on={!value} label="بدون" onClick={() => onPick(null)}><i className="sw off" /></Opt>
      {Object.entries(COLORS).map(([k, name]) => (
        <Opt key={k} on={value === k} label={name} onClick={() => onPick(value === k ? null : k)}><i className="sw" data-sw={kind + k} /></Opt>
      ))}
    </Row>
  );
}

/** What's on the selection now, by name. Pressing one takes it off; the last button takes everything off. */
function Applied({ s, run }) {
  if (s.inTitle && !s.applied.length) return null;
  return (
    <div className="applied">
      {s.applied.length ? (
        <>
          <div className="chips">
            {s.applied.map((x) => (
              <button type="button" key={x.id} className="chip" aria-label={`إزالة: ${x.label}`} onClick={() => run((st, d) => cmd.applied(st).find((y) => y.id === x.id)?.off(st, d))}>
                {x.label}<I.Close />
              </button>
            ))}
          </div>
          <button type="button" className="clear" onClick={() => run(cmd.clearFormat)}><I.Eraser />إزالة التنسيق</button>
        </>
      ) : <span className="plain-note">نص عادي بلا تنسيق</span>}
    </div>
  );
}

function StyleTab({ s, run }) {
  if (s.inTitle) return <p className="f-hint">شكل العنوان الرئيس وخطّه من تبويب «الصفحة».</p>;
  const tile = (k) => (
    <Opt key={k} on={s.kind === k} onClick={() => run(cmd.setKind(k))}><span className="kind" data-kind={k}>{KINDS[k]}</span></Opt>
  );
  return (
    <>
      <Row label="نمط الفقرة" className="tiles">{STYLES.map(tile)}</Row>
      <Row label="قوائم" className="tiles">{LISTS.map(tile)}</Row>
      <Row label="المحاذاة" className="even">
        {[["start", I.AlStart], ["center", I.AlCenter], ["end", I.AlEnd], ["justify", I.AlJustify]].map(([k, Icon]) => (
          <Opt key={k} label={ALIGNS[k]} on={(s.al || "start") === k} onClick={() => run(cmd.setAttrs({ al: k === "start" ? null : k }))}><Icon /></Opt>
        ))}
      </Row>
      <Row label="تباعد السطور" className="even">
        {[["tight", SPACING.tight], [null, "عادي"], ["loose", SPACING.loose]].map(([k, n]) => <Opt key={n} on={s.sp === k} onClick={() => run(cmd.setAttrs({ sp: k }))}>{n}</Opt>)}
      </Row>
      <Row label="الفقرة نفسها" className="even">
        <Opt label="انقلها لأعلى" onClick={() => run(cmd.moveBlock(-1))}><I.Up /></Opt>
        <Opt label="انقلها لأسفل" onClick={() => run(cmd.moveBlock(1))}><I.Down /></Opt>
        <Opt label="كرّرها" onClick={() => run(cmd.duplicateBlock)}><I.Copy /></Opt>
        <Opt label="احذفها" onClick={() => run(cmd.deleteBlock)}><I.Trash /></Opt>
      </Row>
    </>
  );
}

function LinkRow({ s, run }) {
  const [v, setV] = useState("");
  useEffect(() => setV(s.marks.a || ""), [s.marks.a, s.key]);
  const apply = () => {
    const href = safeHref(v);
    if (!href) return toast("الرابط غير مكتمل");
    if (s.empty && !s.inWord) return toast("حدّد الكلمات التي تفتح الرابط أولًا");
    run(cmd.setMark("a", href));
  };
  return (
    <Row label="رابط" className="link-row">
      <Input size="lg" aria-label="عنوان الرابط" placeholder="example.com" inputMode="url" dir="ltr" autoCapitalize="none" autoCorrect="off" enterKeyHint="done" value={v} onValueChange={setV} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), apply())} />
      {s.marks.a ? <Button size="lg" onClick={() => run(cmd.setMark("a", null))}>إزالة</Button> : <Button size="lg" onClick={apply} disabled={!v.trim()}>تطبيق</Button>}
    </Row>
  );
}

function TextTab({ s, run }) {
  return (
    <>
      <Row label="الخط" className="even">
        {[["b", "غامق", I.Bold], ["i", "مائل", I.Italic], ["u", "تحته خط", I.Underline], ["s", "مشطوب", I.Strike]].map(([k, n, Icon]) => (
          <Opt key={k} label={n} on={s.marks[k]} onClick={() => run(cmd.toggleMark(k))}><Icon /></Opt>
        ))}
      </Row>
      <Row label="الحجم" className="even">
        {[["xs", 11], ["s", 13], [null, 16], ["l", 19], ["xl", 23], ["xxl", 28]].map(([k, px]) => (
          <Opt key={px} label={k ? SIZES[k] : "الحجم الأصلي"} on={s.marks.z === k} onClick={() => run(cmd.setMark("z", k))}><span style={{ fontSize: px, lineHeight: 1 }}>أ</span></Opt>
        ))}
      </Row>
      <Row label="نوع الخط" className="tiles">
        {Object.entries(FONTS).map(([k, n]) => <Opt key={k} on={s.marks.f === k} onClick={() => run(cmd.toggleMark("f", k))}><span data-face={k}>{n}</span></Opt>)}
      </Row>
      <LinkRow s={s} run={run} />
    </>
  );
}

const ColorTab = ({ s, run }) => (
  <>
    <Swatches label="لون النص" kind="c-" value={s.marks.c} onPick={(v) => run(cmd.setMark("c", v))} />
    <Swatches label="تظليل" kind="h-" value={s.marks.h} onPick={(v) => run(cmd.setMark("h", v))} />
    {!s.inTitle && <Swatches label="خلفية الفقرة" kind="t-" value={s.tn} onPick={(v) => run(cmd.setAttrs({ tn: v }))} />}
  </>
);

function PageTab({ design, onDesign, by, onBy }) {
  const file = useRef(null);
  const set = (k, v) => onDesign({ ...design, [k]: v });
  const cover = design.hd === "cover" || design.hd === "center";
  return (
    <>
      <Row label="لون الصفحة" className="looks">
        {Object.entries(LOOKS).map(([k, l]) => (
          <Opt key={k} on={design.look === k} onClick={() => set("look", k)}>
            <i style={{ background: l.bg, color: l.ink, "--dot": l.accent }}>أب</i>{l.name}
          </Opt>
        ))}
      </Row>
      <Row label="شكل العنوان" className="even">
        {Object.entries(HEADS).map(([k, n]) => <Opt key={k} on={design.hd === k} onClick={() => set("hd", k)}>{n}</Opt>)}
      </Row>
      {cover && (
        <Row label="رسمة الغلاف" className="arts">
          <Opt label="صورة من جهازك" on={!!design.img} onClick={() => file.current.click()}><i className="own">{design.img ? <img src={design.img} alt="" /> : <I.Picture />}</i></Opt>
          {Object.entries(ARTS).map(([k, n]) => (
            <Opt key={k} label={n} on={!design.img && design.art === k} onClick={() => { const { img, ...rest } = design; onDesign({ ...rest, art: k }); }}>
              <i dangerouslySetInnerHTML={{ __html: artSVG(k, design.look) }} />
            </Opt>
          ))}
          <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => {
            const f = e.target.files[0];
            e.target.value = "";
            if (f) try { set("img", await readPicture(f, 1400)); } catch { toast("تعذّر فتح هذه الصورة"); }
          }} />
        </Row>
      )}
      <Row label="خط العناوين" className="tiles">{Object.entries(FONTS).map(([k, n]) => <Opt key={k} on={design.tf === k} onClick={() => set("tf", k)}><span data-face={k} className="bold">{n}</span></Opt>)}</Row>
      <Row label="خط النص" className="tiles">{Object.entries(FONTS).map(([k, n]) => <Opt key={k} on={design.bf === k} onClick={() => set("bf", k)}><span data-face={k}>{n}</span></Opt>)}</Row>
      <Row label="حجم النص كله" className="even">{Object.entries(TEXT_SIZES).map(([k, n]) => <Opt key={k} on={design.sz === k} onClick={() => set("sz", k)}>{n}</Opt>)}</Row>
      <Row label="اسم الكاتب" className="link-row"><Input size="lg" aria-label="اسم الكاتب" placeholder="يظهر تحت العنوان" value={by} onValueChange={onBy} /></Row>
    </>
  );
}

export function InsertPanel({ run, onPicture, done }) {
  const add = (b) => () => (run(cmd.insertBlock(b)), done?.());
  const items = [
    ["صورة", <I.Picture />, onPicture],
    ["عنوان", <b>ع</b>, add({ k: "h1", r: [] })], ["نقاط", <I.List />, add({ k: "ul", r: [] })], ["خطوات", <b>١٢</b>, add({ k: "step", r: [] })],
    ["مهام", <I.Check />, add({ k: "check", r: [] })], ["مربّع", <I.Page />, add({ k: "box", r: [] })], ["اقتباس", <b>«»</b>, add({ k: "quote", r: [] })],
    ["جملة بارزة", <I.Text />, add({ k: "pull", r: [] })], ["رقم بارز", <b>٪</b>, add({ k: "stat", r: [] })], ["سؤال وجواب", <b>؟</b>, () => (run(cmd.insertBlocksAfter([{ k: "q", r: [] }, { k: "a", r: [] }])), done?.())],
  ];
  return (
    <div className="insert">
      <div className="insert-grid">{items.map(([n, icon, f]) => <button type="button" key={n} onClick={f}><i>{icon}</i>{n}</button>)}</div>
      <Row label="فاصل" className="even">{Object.entries(RULES).map(([k, n]) => <Opt key={k} onClick={add({ k: "hr", v: k })}>{n}</Opt>)}</Row>
    </div>
  );
}

function NodeTab({ s, run }) {
  return (
    <>
      {s.node === "img" ? (
        <Row label="حجم الصورة" className="even">{Object.entries(WIDTHS).map(([k, n]) => <Opt key={k} on={s.nodeAttrs.w === k} onClick={() => run(cmd.setNode({ w: k }))}>{n}</Opt>)}</Row>
      ) : (
        <Row label="شكل الفاصل" className="even">{Object.entries(RULES).map(([k, n]) => <Opt key={k} on={s.nodeAttrs.v === k} onClick={() => run(cmd.setNode({ v: k }))}>{n}</Opt>)}</Row>
      )}
      <Row label="المكان" className="even">
        <Opt label="انقل لأعلى" onClick={() => run(cmd.moveBlock(-1))}><I.Up /></Opt>
        <Opt label="انقل لأسفل" onClick={() => run(cmd.moveBlock(1))}><I.Down /></Opt>
        <Opt label="احذف" onClick={() => run(cmd.deleteBlock)}><I.Trash /></Opt>
      </Row>
    </>
  );
}

const TABS = [["style", "الفقرة"], ["text", "النص"], ["color", "الألوان"], ["page", "الصفحة"]];
export default function FormatPanel({ s, run, tab, onTab, ...page }) {
  // A one-sentence paragraph is both a sentence and a paragraph: show the one that was asked for.
  const [asked, setAsked] = useState(null);
  const scope = s.scope.includes(asked) ? asked : s.scope[0];
  return (
    <div className="format" {...holdFocus}>
      {s.node && tab !== "page" ? null : tab !== "page" && (
        <div className="scope">
          <span>حدّد</span>
          {Object.entries(SCOPES).map(([k, n]) => <button type="button" key={k} aria-pressed={k === scope} onClick={() => (setAsked(k), run(cmd.selectScope(k)))}>{n}</button>)}
        </div>
      )}
      <Segments aria-label="أقسام التنسيق" size="lg" className="tabs" items={TABS.map(([value, label]) => ({ value, label }))} value={tab} onValueChange={onTab} />
      <div className="f-body" key={tab}>
        {tab === "page" ? <PageTab {...page} /> : s.node ? <NodeTab s={s} run={run} /> : (
          <>
            <Applied s={s} run={run} />
            {tab === "style" ? <StyleTab s={s} run={run} /> : tab === "text" ? <TextTab s={s} run={run} /> : <ColorTab s={s} run={run} />}
          </>
        )}
      </div>
    </div>
  );
}
