import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Glass } from "glisse";
import * as I from "./icons.jsx";
import { holdFocus, toast } from "./bits.jsx";
import * as cmd from "../editor/commands.js";
import { COLORS, EFFECTS, FONTS, KINDS, SIZES, safeHref } from "../lib/doc.js";

const SCOPES = { word: "كلمة", sentence: "جملة", para: "فقرة" };

/** The selection as soft rounded strokes, one for each line, that slide as it grows. */
export function Glow({ view, s, tick }) {
  const box = useRef(null);
  const [rows, setRows] = useState([]);
  useLayoutEffect(() => {
    if (!view || s.empty || s.node) return setRows([]);
    const place = () => {
      const home = box.current?.getBoundingClientRect();
      if (!home) return;
      const out = [];
      const range = document.createRange();
      view.state.doc.nodesBetween(s.key, s.to, (n, pos) => {
        if (!n.isText) return;
        const a = view.domAtPos(Math.max(pos, s.key), 1), b = view.domAtPos(Math.min(pos + n.nodeSize, s.to), -1);
        range.setStart(a.node, a.offset);
        range.setEnd(b.node, b.offset);
        for (const r of range.getClientRects()) {
          if (r.width < 1) continue;
          const last = out.at(-1), mid = (r.top + r.bottom) / 2;
          if (last && mid > last.top && mid < last.bottom) Object.assign(last, { left: Math.min(last.left, r.left), right: Math.max(last.right, r.right), top: Math.min(last.top, r.top), bottom: Math.max(last.bottom, r.bottom) });
          else out.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
        }
      });
      setRows(out.map((r) => ({ left: r.left - home.left - 5, top: r.top - home.top - 2, width: r.right - r.left + 10, height: r.bottom - r.top + 4 })));
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(view.dom);
    return () => watch.disconnect();
  }, [view, s, tick]);
  return (
    <div className="glow" ref={box} aria-hidden="true">
      {rows.map((r, i) => <i key={i} style={r} data-first={i === 0 || undefined} data-last={i === rows.length - 1 || undefined} />)}
    </div>
  );
}

const Item = ({ on, label, children, dot, ...rest }) => (
  <button type="button" className="tool" aria-pressed={!!on} title={label} {...rest}>
    <i>{children}{dot && <u data-sw={dot} />}</i>
    <span>{label}</span>
  </button>
);
const Chip = ({ on, label, children, ...rest }) => <button type="button" className="pick" aria-pressed={!!on} aria-label={label} title={label} {...rest}>{children || label}</button>;

function LinkField({ s, run, done }) {
  const [v, setV] = useState(s.marks.a || "");
  const apply = () => {
    const href = safeHref(v);
    if (!href) return toast("الرابط غير مكتمل");
    run(cmd.setMark("a", href));
    done();
  };
  return (
    <form className="link-field" onSubmit={(e) => (e.preventDefault(), apply())}>
      <input aria-label="عنوان الرابط" placeholder="example.com" inputMode="url" dir="ltr" autoCapitalize="none" autoCorrect="off" enterKeyHint="done" value={v} onChange={(e) => setV(e.target.value)} />
      <button type="submit" className="pick" disabled={!v.trim()}>تطبيق</button>
      {s.marks.a && <button type="button" className="pick" onClick={() => (run(cmd.setMark("a", null)), done())}>إزالة</button>}
    </form>
  );
}

/** Everything words can wear. Each tool opens its choices in the same place, so nothing jumps. */
export function Tools({ s, run, compact }) {
  const [open, setOpen] = useState(null);
  const m = s.marks;
  const flip = (k) => setOpen(open === k ? null : k);
  useEffect(() => void (s.inTitle && open === "kind" && setOpen(null)), [s.inTitle]);
  const swatches = (kind, name) => (
    <>
      <Chip label="بدون" on={!m[name]} onClick={() => run(cmd.setMark(name, null))}><i className="sw off" /></Chip>
      {Object.entries(COLORS).map(([k, n]) => <Chip key={k} label={n} on={m[name] === k} onClick={() => run(cmd.setMark(name, m[name] === k ? null : k))}><i className="sw" data-sw={kind + k} /></Chip>)}
    </>
  );
  const rows = {
    kind: () => ["p", "h1", "h2", "lead", "quote", "pull", "box", "ul", "ol", "step", "check", "stat", "note", "q", "a"].map((k) => <Chip key={k} on={s.kind === k} onClick={() => run(k === "p" ? cmd.setAttrs({ k: "p", ck: 0 }) : cmd.setKind(k))}>{KINDS[k]}</Chip>),
    size: () => [["xs", 11], ["s", 14], [null, 17], ["l", 21], ["xl", 26], ["xxl", 31], ["max", 37]].map(([k, px]) => <Chip key={px} label={k ? SIZES[k] : "الأصلي"} on={(m.z || null) === k} onClick={() => run(cmd.setMark("z", k))}><b style={{ fontSize: px, lineHeight: 1 }}>أ</b></Chip>),
    mark: () => swatches("h-", "h"),
    color: () => swatches("c-", "c"),
    font: () => Object.entries(FONTS).map(([k, n]) => <Chip key={k} on={m.f === k} onClick={() => run(cmd.toggleMark("f", k))}><span data-face={k}>{n}</span></Chip>),
    effect: () => Object.entries(EFFECTS).map(([k, n]) => <Chip key={k} on={m.e === k} onClick={() => run(cmd.toggleMark("e", k))}><span className="fx" data-fx={k}>{n}</span></Chip>),
    kashida: () => [[0, "بدون"], [1, "قصيــرة"], [3, "متوسـطــة"], [6, "طويــــــلة"]].map(([n, t]) => <Chip key={n} on={n ? s.kashida === n : !s.kashida} onClick={() => run(cmd.setKashida(n))}>{t}</Chip>),
    more: () => (
      <>
        {[["i", "مائل", I.Italic], ["u", "تحته خط", I.Underline], ["s", "مشطوب", I.Strike]].map(([k, n, Icon]) => <Chip key={k} label={n} on={m[k]} onClick={() => run(cmd.toggleMark(k))}><Icon /></Chip>)}
        {!s.inTitle && [[null, "بداية السطر", I.AlStart], ["center", "وسط", I.AlCenter], ["end", "نهاية السطر", I.AlEnd], ["justify", "ضبط", I.AlJustify]].map(([k, n, Icon]) => <Chip key={n} label={n} on={(s.al || null) === k} onClick={() => run(cmd.setAttrs({ al: k }))}><Icon /></Chip>)}
      </>
    ),
    link: () => <LinkField s={s} run={run} done={() => setOpen(null)} />,
  };
  return (
    <div className="tools" data-compact={compact || undefined}>
      <div className="tool-row" role="toolbar" aria-label="أدوات التنسيق">
        {!s.inTitle && <Item label="النمط" on={open === "kind"} onClick={() => flip("kind")}><I.Text /></Item>}
        <Item label="الحجم" on={open === "size"} onClick={() => flip("size")}><b>أ<small>أ</small></b></Item>
        <Item label="غامق" on={m.b} onClick={() => run(cmd.toggleMark("b"))}><I.Bold /></Item>
        <Item label="تظليل" on={open === "mark"} dot={m.h && `h-${m.h}`} onClick={() => flip("mark")}><I.Marker /></Item>
        <Item label="اللون" on={open === "color"} dot={m.c && `c-${m.c}`} onClick={() => flip("color")}><I.Drop /></Item>
        <Item label="الخط" on={open === "font"} onClick={() => flip("font")}><b data-face="ruqaa">ض</b></Item>
        <Item label="مؤثر" on={open === "effect"} onClick={() => flip("effect")}><I.Spark /></Item>
        <Item label="كشيدة" on={open === "kashida"} onClick={() => flip("kashida")}><I.Stretch /></Item>
        <Item label="رابط" on={open === "link"} onClick={() => flip("link")}><I.LinkIcon /></Item>
        <Item label="المزيد" on={open === "more"} onClick={() => flip("more")}><I.Dots /></Item>
      </div>
      {open && rows[open] && <div className="pick-row" key={open} data-of={open}>{rows[open]()}</div>}
    </div>
  );
}

/** What the words wear now; a press takes one thing off. */
export function Worn({ s, run }) {
  if (!s.applied.length) return null;
  return (
    <div className="worn">
      <div className="worn-list">
        {s.applied.map((x) => (
          <button type="button" key={x.id} className="chip" aria-label={`إزالة: ${x.label}`} onClick={() => run((st, d) => cmd.applied(st).find((y) => y.id === x.id)?.off(st, d))}>{x.label}<I.Close /></button>
        ))}
      </div>
      <button type="button" className="clear" onClick={() => run(cmd.clearFormat)}><I.Eraser />إزالة الكل</button>
    </div>
  );
}

export function Scopes({ s, run }) {
  const [asked, setAsked] = useState(null); // a one-sentence paragraph is both: show the one asked for
  const cur = s.scope.includes(asked) ? asked : s.scope.find((x) => SCOPES[x]);
  return (
    <div className="scopes" role="group" aria-label="ما الذي تنسّقه؟">
      {Object.entries(SCOPES).map(([k, n]) => <button type="button" key={k} aria-pressed={k === cur} onClick={() => (setAsked(k), run(cmd.selectScope(k)))}>{n}</button>)}
    </div>
  );
}

/** Appears with a selection: beside it on a laptop, over the keyboard on a phone. */
export default function SelectBar({ ed, s, float, undo, canUndo }) {
  const ref = useRef(null);
  const [at, setAt] = useState(null);
  const run = (c) => ed.run(c, { focus: false });
  useLayoutEffect(() => {
    if (!float) return;
    const place = () => {
      const { view } = ed;
      const a = view.coordsAtPos(Math.min(s.key, view.state.doc.content.size), 1), b = view.coordsAtPos(Math.min(s.to, view.state.doc.content.size), -1);
      const w = ref.current.offsetWidth, h = ref.current.offsetHeight;
      const page = view.dom.getBoundingClientRect();
      const top = Math.min(a.top, b.top) - h - 14, under = Math.max(a.bottom, b.bottom) + 14;
      setAt({ left: Math.max(12, Math.min(innerWidth - w - 12, page.left + page.width / 2 - w / 2)), top: top > 74 ? top : Math.min(under, innerHeight - h - 12) });
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(ref.current);
    addEventListener("scroll", place, { passive: true });
    return () => (watch.disconnect(), removeEventListener("scroll", place));
  }, [float, ed, s]);
  const drop = () => {
    run(cmd.deleteSelection);
    toast("حُذف النص المحدّد", { label: "تراجع", run: undo });
  };
  return (
    <Glass ref={ref} variant="regular" className={`selbar ${float ? "is-float" : "is-low"}`} role="region" aria-label="تنسيق المحدّد" style={float ? at || { visibility: "hidden", top: 0, left: 0 } : undefined} {...holdFocus}>
      <div className="sel-top">
        <Scopes s={s} run={run} />
        <button type="button" className="mini" aria-label="تراجع" title="تراجع" disabled={!canUndo} onClick={undo}><I.Undo /></button>
        <button type="button" className="mini danger" aria-label="حذف المحدّد" title="حذف المحدّد" onClick={drop}><I.Trash /></button>
      </div>
      <Tools s={s} run={run} />
      <Worn s={s} run={run} />
    </Glass>
  );
}
