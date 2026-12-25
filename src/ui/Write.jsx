import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button, Glass, Sheet, Toolbar } from "glisse";
import { undoDepth, redoDepth } from "prosemirror-history";
import * as I from "./icons.jsx";
import { holdFocus, move, pageProps, store, toast, useMedia, useSky } from "./bits.jsx";
import FormatPanel, { InsertPanel } from "./FormatPanel.jsx";
import ShareSheet from "./Share.jsx";
import { createEditor } from "../editor/view.js";
import * as cmd from "../editor/commands.js";
import { TEMPLATES, titleText, isEmptyDoc, docWords } from "../lib/doc.js";
import { headArt } from "../lib/render.js";
import { wordsLabel } from "../lib/text.js";
import { readPicture } from "../lib/deliver.js";

/** Height of the on-screen keyboard: iOS lays it over the page instead of resizing it. */
function useKeyboard() {
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const f = () => document.documentElement.style.setProperty("--kb", `${Math.max(0, Math.round(innerHeight - v.height - v.offsetTop))}px`);
    f();
    v.addEventListener("resize", f);
    v.addEventListener("scroll", f);
    return () => (v.removeEventListener("resize", f), v.removeEventListener("scroll", f), document.documentElement.style.removeProperty("--kb"));
  }, []);
}

/** Over a selection on the desktop: the few things used most. The panel has the rest. */
function Bubble({ ed, s, on, onMore, design }) {
  const ref = useRef(null);
  const [at, setAt] = useState(null);
  useLayoutEffect(() => {
    if (!on || s.empty || s.node) return setAt(null);
    const place = () => {
      const { from, to } = ed.view.state.selection;
      const a = ed.view.coordsAtPos(from, 1);
      const b = ed.view.coordsAtPos(to, -1);
      const w = ref.current?.offsetWidth || 300;
      const mid = Math.abs(a.top - b.top) < 4 ? (a.left + b.left) / 2 : ed.view.dom.getBoundingClientRect().left + ed.view.dom.offsetWidth / 2;
      const top = Math.min(a.top, b.top) - 58;
      setAt({ left: Math.max(12, Math.min(innerWidth - w - 12, mid - w / 2)), top: top < 76 ? Math.max(a.bottom, b.bottom) + 12 : top });
    };
    place();
    addEventListener("scroll", place, { passive: true });
    return () => removeEventListener("scroll", place);
  }, [on, ed, s, design]);
  if (!on || s.empty || s.node) return null;
  const B = ({ label, on: pressed, run, children }) => <button type="button" aria-label={label} title={label} aria-pressed={!!pressed} onClick={() => ed.run(run)}>{children}</button>;
  return (
    <Glass ref={ref} variant="regular" className="bubble" role="toolbar" aria-label="تنسيق المحدّد" style={{ ...(at || { visibility: "hidden", top: 0, left: 0 }) }} {...holdFocus}>
      <B label="غامق" on={s.marks.b} run={cmd.toggleMark("b")}><I.Bold /></B>
      <B label="مائل" on={s.marks.i} run={cmd.toggleMark("i")}><I.Italic /></B>
      <B label="تحته خط" on={s.marks.u} run={cmd.toggleMark("u")}><I.Underline /></B>
      <B label="تظليل" on={s.marks.h} run={cmd.toggleMark("h", s.marks.h || "yellow")}><I.Marker /></B>
      {!s.inTitle && <B label="عنوان" on={s.kind === "h1"} run={cmd.setKind("h1")}><b>ع</b></B>}
      {!s.inTitle && <B label="اقتباس" on={s.kind === "quote"} run={cmd.setKind("quote")}><b>«»</b></B>}
      <button type="button" aria-label="رابط" title="رابط" aria-pressed={!!s.marks.a} onClick={() => onMore("text")}><I.LinkIcon /></button>
      <hr />
      <button type="button" className="bubble-clear" disabled={!s.applied.length} onClick={() => ed.run(cmd.clearFormat)}><I.Eraser />إزالة التنسيق</button>
    </Glass>
  );
}

const BLANK = { marks: {}, applied: [], scope: [], kind: "p", empty: true };
export default function Write({ id }) {
  const [item] = useState(() => store.get(id));
  const [design, setDesign] = useState(item?.design);
  const [by, setBy] = useState(item?.by || "");
  const [s, setS] = useState(BLANK);
  const [hist, setHist] = useState({ undo: false, redo: false });
  const [status, setStatus] = useState("saved");
  const [words, setWords] = useState(() => (item ? docWords(item) : 0));
  const wide = useMedia("(min-width: 1080px)");
  const mouse = useMedia("(hover: hover) and (pointer: fine)");
  const [panel, setPanel] = useState(null); // null | "format" | "insert"
  const [docked, setDocked] = useState(true);
  const [tab, setTab] = useState("style");
  const [sharing, setSharing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const mount = useRef(null);
  const ed = useRef(null);
  const file = useRef(null);
  const live = useRef({ ...item });
  const timer = useRef(0);
  useKeyboard();
  useSky(design?.look || "white");

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (!live.current.dirty) return;
    live.current.dirty = false;
    const { title, blocks } = ed.current ? ed.current.getDoc() : live.current;
    Object.assign(live.current, { title, blocks });
    const doc = { ...live.current };
    setWords(docWords(doc));
    document.title = `${titleText(doc) || "بلا عنوان"} — تكوين`;
    try {
      await store.save(id, doc);
      setStatus("saved");
    } catch {
      setStatus("failed");
    }
  }, [id]);
  const touch = useCallback(() => {
    live.current.dirty = true;
    setStatus("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 500);
  }, [flush]);

  const addPicture = useCallback(async (f) => {
    try {
      ed.current.run(cmd.insertBlock({ k: "img", src: await readPicture(f), w: "full", alt: "" }), { focus: false });
    } catch {
      toast("تعذّر فتح هذه الصورة");
    }
  }, []);

  useEffect(() => {
    if (!item) return void move("/");
    let last = "";
    const sync = (state) => {
      const next = cmd.describe(state);
      const h = { undo: undoDepth(state) > 0, redo: redoDepth(state) > 0 };
      const key = JSON.stringify([next, h]);
      if (key === last) return;
      last = key;
      setS(next);
      setHist(h);
    };
    const e = (ed.current = createEditor(mount.current, { doc: item, titlePrompt: TEMPLATES[item.type].title, onChange: touch, onState: sync, onImage: addPicture }));
    if (process.env.NODE_ENV === "development") window.__ed = e;
    sync(e.view.state);
    document.title = `${titleText(item) || "بلا عنوان"} — تكوين`;
    const held = document.getElementById("hold-keyboard");
    if (isEmptyDoc(item) && (held || matchMedia("(pointer: fine)").matches)) e.view.focus();
    held?.remove();
    const down = () => setDragging(true);
    const up = () => setDragging(false);
    e.view.dom.addEventListener("pointerdown", down);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    const hide = () => document.hidden && flush();
    document.addEventListener("visibilitychange", hide);
    addEventListener("pagehide", flush);
    return () => {
      flush();
      document.removeEventListener("visibilitychange", hide);
      removeEventListener("pagehide", flush);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      e.destroy();
      ed.current = null;
    };
  }, [item, touch, flush, addPicture]);

  // The caret stays clear of the bar above and whatever sits below: the tray, the keyboard or the quick bar.
  useEffect(() => {
    const room = { top: 96, left: 0, right: 0, bottom: !wide && panel ? Math.min(innerHeight * 0.54, 452) + 40 : 110 };
    ed.current?.view.setProps({ scrollMargin: room, scrollThreshold: room });
  }, [panel, wide]);

  const onDesign = (d) => (setDesign(d), (live.current.design = d), touch());
  const onBy = (v) => (setBy(v), (live.current.by = v), ed.current.setBy(v), touch());
  const run = useCallback((c) => ed.current.run(c, { focus: false }), []);

  // While a panel is open on a phone, the text keeps its selection but asks for no keyboard.
  const openPanel = (p) => {
    const dom = ed.current.view.dom;
    dom.setAttribute("inputmode", "none");
    dom.blur();
    setPanel(p);
    requestAnimationFrame(() => {
      const sel = ed.current?.view;
      sel?.focus();
      setTimeout(() => sel?.dispatch(sel.state.tr.scrollIntoView()), 120);
    });
  };
  const closePanel = (keyboard) => {
    const v = ed.current.view;
    setPanel(null);
    v.dom.removeAttribute("inputmode");
    v.dom.blur();
    if (keyboard) v.focus();
  };
  const read = async () => {
    await flush();
    move(`/p/${id}`);
  };
  const share = async () => {
    await flush();
    setSharing(true);
  };
  if (!item) return null;
  const art = headArt(design);
  const panelProps = { s, run, tab, onTab: setTab, design, onDesign, by, onBy };
  const state = status === "saved" ? "محفوظ" : status === "saving" ? "يُحفظ…" : "تعذّر الحفظ";

  return (
    <div className={`write${wide && docked ? " with-panel" : ""}`} data-panel={!wide && panel ? "1" : undefined}>
      <div className="topbar" {...holdFocus}>
        <Toolbar
          aria-label="الصفحة"
          items={[
            [{ label: "كتاباتي", icon: <I.Back />, onSelect: async () => (await flush(), move("/")) }],
            <span key="st" className="status" role="status">{state}{words > 0 && <small> · {wordsLabel(words)}</small>}</span>,
            "spacer",
            [
              { label: "تراجع", icon: <I.Undo />, disabled: !hist.undo, onSelect: () => ed.current.undo() },
              { label: "إعادة", icon: <I.Redo />, disabled: !hist.redo, onSelect: () => ed.current.redo() },
            ],
            ...(wide ? [[{ label: "إضافة", icon: <I.Plus />, onSelect: () => setPanel("insert") }, { label: "التنسيق", icon: <I.Format />, pressed: docked, onSelect: () => setDocked(!docked) }]] : []),
            [{ label: "معاينة", icon: <I.Eye />, onSelect: read }],
            <Button key="sh" variant="filled" size="lg" icon={<I.Share />} aria-label="مشاركة" onClick={share}>{wide ? "مشاركة" : null}</Button>,
          ]}
        />
      </div>

      <article className="page sheet" {...pageProps(design)} onClick={(e) => e.target === e.currentTarget && ed.current.view.focus()}>
        <div className="sheet-in">
          {art && <div className="t-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: art }} />}
          <div ref={mount} />
        </div>
      </article>

      {wide && docked && <Glass variant="regular" className="dock"><FormatPanel {...panelProps} /></Glass>}
      {wide && (
        <Sheet open={panel === "insert"} onOpenChange={(o) => setPanel(o ? "insert" : null)} title="إضافة" closeButton>
          <InsertPanel run={run} done={() => (setPanel(null), setTimeout(() => ed.current.view.focus(), 50))} onPicture={() => (setPanel(null), file.current.click())} />
        </Sheet>
      )}
      {mouse && ed.current && <Bubble ed={ed.current} s={s} design={design} on={!dragging && !sharing && !panel} onMore={(t) => (setTab(t), wide ? setDocked(true) : openPanel("format"))} />}

      {!wide && !panel && (
        <div className="keybar" {...holdFocus}>
          <Toolbar
            aria-label="التنسيق السريع"
            items={[
              [{ label: "التنسيق", icon: <I.Format />, onSelect: () => openPanel("format") }],
              [
                { label: "غامق", icon: <I.Bold />, pressed: !!s.marks.b, onSelect: () => ed.current.run(cmd.toggleMark("b")) },
                { label: "تظليل", icon: <I.Marker />, pressed: !!s.marks.h, onSelect: () => ed.current.run(cmd.toggleMark("h", s.marks.h || "yellow")) },
                { label: "نقاط", icon: <I.List />, pressed: s.kind === "ul", onSelect: () => ed.current.run(cmd.setKind("ul")) },
              ],
              "spacer",
              [{ label: "إضافة", icon: <I.Plus />, onSelect: () => openPanel("insert") }],
            ]}
          />
        </div>
      )}
      {!wide && panel && (
        <Glass variant="regular" className={`tray${panel === "insert" ? " is-insert" : ""}`} role="region" aria-label={panel === "insert" ? "إضافة" : "التنسيق"}>
          <div className="tray-bar" {...holdFocus}>
            <strong>{panel === "insert" ? "إضافة" : "التنسيق"}</strong>
            <button type="button" aria-label="لوحة المفاتيح" title="لوحة المفاتيح" onClick={() => closePanel(true)}><I.Keyboard /></button>
            <button type="button" className="done" onClick={() => closePanel(false)}>تم</button>
          </div>
          {panel === "insert" ? <InsertPanel run={run} done={() => closePanel(true)} onPicture={() => (closePanel(false), file.current.click())} /> : <FormatPanel {...panelProps} />}
        </Glass>
      )}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; if (f) addPicture(f); }} />
      <ShareSheet open={sharing} onOpenChange={setSharing} doc={sharing ? store.get(id) : null} selected={sharing && ed.current ? ed.current.view.state.doc.textBetween(ed.current.view.state.selection.from, ed.current.view.state.selection.to, "\n") : ""} />
    </div>
  );
}
