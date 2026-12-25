import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Glass, Toolbar } from "glisse";
import { undoDepth, redoDepth } from "prosemirror-history";
import * as I from "./icons.jsx";
import { CoverView, Tabs, holdFocus, move, pageProps, store, toast, useMedia, usePhoto, useSettled, useSky } from "./bits.jsx";
import Panel, { SECTIONS } from "./Panel.jsx";
import SelectBar, { Glow, Scopes } from "./SelectBar.jsx";
import Layers, { LayerBar } from "./Layers.jsx";
import ShareSheet from "./Share.jsx";
import { createEditor } from "../editor/view.js";
import * as cmd from "../editor/commands.js";
import { PHOTO, STYLES, coverOf, TEMPLATES, cleanLayer, titleText, isEmptyDoc, docWords } from "../lib/doc.js";
import { backHTML, panelHTML } from "../lib/render.js";
import { isLight } from "../lib/photo.js";
import { wordsLabel } from "../lib/text.js";
import { readPicture } from "../lib/deliver.js";

/** Height of the on-screen keyboard: iOS lays it over the page instead of resizing it. */
function useKeyboard() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    let tall = innerHeight;
    const f = () => {
      tall = Math.max(tall, innerHeight);
      document.documentElement.style.setProperty("--kb", `${Math.max(0, Math.round(innerHeight - v.height - v.offsetTop))}px`);
      setOpen(tall - v.height > 160);
    };
    f();
    v.addEventListener("resize", f);
    v.addEventListener("scroll", f);
    return () => (v.removeEventListener("resize", f), v.removeEventListener("scroll", f), document.documentElement.style.removeProperty("--kb"));
  }, []);
  return open;
}

const BLANK = { marks: {}, applied: [], scope: [], kind: "p", empty: true };
const LOW_TRAY = 344;
export default function Write({ id }) {
  const [item] = useState(() => store.get(id));
  const [face, setFace] = useState(() => ({ design: item?.design, layers: item?.layers || [], cover: item?.cover })); // everything around the text
  const [by, setBy] = useState(item?.by || "");
  const [s, setS] = useState(BLANK);
  const [tick, setTick] = useState(0);
  const [hist, setHist] = useState({ undo: false, redo: false });
  const [status, setStatus] = useState("saved");
  const [words, setWords] = useState(() => (item ? docWords(item) : 0));
  const wide = useMedia("(min-width: 1080px)");
  const mouse = useMedia("(hover: hover) and (pointer: fine)");
  const [tab, setTab] = useState(() => (matchMedia("(min-width: 1080px)").matches ? "tpl" : null));
  const [pick, setPick] = useState(null);
  const [focused, setFocused] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const mount = useRef(null), page = useRef(null), ed = useRef(null), file = useRef(null), wants = useRef("back");
  const live = useRef({ ...item });
  const timer = useRef(0);
  const past = useRef({ back: [], forth: [], clock: 0, text: 0 });
  const typing = useKeyboard();
  const { design, layers, cover } = face;
  useSky(design || STYLES.calm.design, wide || tab === "cover");
  usePhoto(design || STYLES.calm.design);
  useSettled(page, [design, by, tick]);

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

  /* The design has its own steps back, interleaved with the text's in the order they were made. */
  const history = useCallback(() => {
    const v = ed.current?.view.state;
    if (v) setHist({ undo: undoDepth(v) > 0 || past.current.back.length > 0, redo: redoDepth(v) > 0 || past.current.forth.length > 0 });
  }, []);
  const show = useCallback((next) => {
    Object.assign(live.current, next);
    setFace(next);
    touch();
  }, [touch]);
  const snap = () => ({ design: live.current.design, layers: live.current.layers || [], cover: live.current.cover });
  const reface = useCallback((patch, key) => {
    const h = past.current, now = snap();
    const last = h.back.at(-1);
    if (!(key && last?.key === key && Date.now() - last.at < 900)) h.back.push({ ...now, n: ++h.clock });
    Object.assign(h.back.at(-1), { key, at: Date.now() });
    if (h.back.length > 60) h.back.shift();
    h.forth = [];
    show({ ...now, ...patch });
    history();
  }, [show, history]);
  const step = (from, to, text) => {
    const h = past.current, top = h[from].at(-1);
    const depth = (from === "back" ? undoDepth : redoDepth)(ed.current.view.state);
    if (top && (!depth || (from === "back" ? top.n > h.text : top.n >= h.text))) {
      h[from].pop();
      h[to].push({ ...snap(), n: top.n });
      setPick(null);
      show({ design: top.design, layers: top.layers, cover: top.cover });
    } else text();
    history();
  };
  const undo = () => step("back", "forth", () => ed.current.undo());
  const redo = () => step("forth", "back", () => ed.current.redo());

  const setDesign = (patch, key) => reface({ design: { ...live.current.design, ...patch } }, key);
  const setLayer = (i, patch) => reface({ layers: layers.map((x, n) => (n === i ? cleanLayer({ ...x, ...patch }) || { ...x, ...patch } : x)) }, `ly${i}`);
  const addLayer = (x) => {
    const top = page.current.getBoundingClientRect(), u = top.width / 390;
    const y = Math.max(60, (Math.min(innerHeight * 0.42, 380) - top.top) / u);
    reface({ layers: [...layers, cleanLayer({ x: 195, y, ...x })] });
    setPick(layers.length);
    if (!wide) setTab(null);
  };
  const dropLayer = (i) => (setPick(null), reface({ layers: layers.filter((_, n) => n !== i) }), toast("حُذفت القطعة", { label: "تراجع", run: undo }));

  const addPicture = useCallback(async (f, where = "block") => {
    try {
      const src = await readPicture(f, where === "back" ? 1400 : 1100);
      if (where === "block") return void ed.current.run(cmd.insertBlock({ k: "img", src, w: "full", alt: "" }), { focus: false });
      const img = new Image();
      img.src = src;
      await img.decode();
      if (where === "layer") return addLayerRef.current({ t: "img", src, a: img.naturalHeight / img.naturalWidth, w: 170, v: "polaroid", r: -3 });
      if (where === "cover") return reface({ cover: { ...live.current.cover, st: "photo", img: src } });
      const d = live.current.design;
      reface({ design: { ...d, bg: "photo", img: src, lit: (await isLight(src)) ? 1 : 0, px: d.px || { ...PHOTO }, ...(["cards", "sheet", "torn"].includes(d.fr) || d.bg === "photo" ? {} : { fr: "glass" }) } });
      setTab("photo");
    } catch {
      toast("تعذّر فتح هذه الصورة");
    }
  }, [reface]);
  const addLayerRef = useRef(addLayer);
  addLayerRef.current = addLayer;
  const choosePicture = (where) => ((wants.current = where), file.current.click());

  useEffect(() => {
    if (!item) return void move("/mine");
    let last = "", seen = null;
    const sync = (state, tr) => {
      if (tr?.docChanged && !tr.getMeta("history$")) (past.current.text = ++past.current.clock), (past.current.forth = []);
      if (seen !== state.doc) (seen = state.doc), setTick((n) => n + 1);
      const next = cmd.describe(state);
      const key = JSON.stringify(next);
      history();
      if (key === last) return;
      last = key;
      setS(next);
      setPick(null);
    };
    const e = (ed.current = createEditor(mount.current, { doc: item, titlePrompt: TEMPLATES[item.type].title, onChange: touch, onState: sync, onImage: addPicture }));
    if (process.env.NODE_ENV === "development") window.__ed = e;
    sync(e.view.state);
    document.title = `${titleText(item) || "بلا عنوان"} — تكوين`;
    const held = document.getElementById("hold-keyboard");
    if (isEmptyDoc(item) && (held || matchMedia("(pointer: fine)").matches)) e.view.focus();
    held?.remove();
    const down = () => setDragging(true), up = () => setDragging(false);
    const on = () => setFocused(true), off = () => setFocused(false);
    if (e.view.hasFocus()) on();
    e.view.dom.addEventListener("pointerdown", down);
    e.view.dom.addEventListener("focus", on);
    e.view.dom.addEventListener("blur", off);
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
  }, [item, touch, flush, addPicture, history]);

  // The caret stays clear of the bar above and whatever sits below: the tray, the keyboard or the format bar.
  useEffect(() => {
    const room = { top: 90, left: 0, right: 0, bottom: !wide && tab ? LOW_TRAY + 90 : typing ? 190 : 120 };
    ed.current?.view.setProps({ scrollMargin: room, scrollThreshold: room });
  }, [tab, wide, typing]);

  const onBy = (v) => (setBy(v), (live.current.by = v), ed.current.setBy(v), touch());
  const run = useCallback((c) => ed.current.run(c, { focus: false }), []);
  const openTab = (t) => {
    setPick(null);
    if (!wide) ed.current.view.dom.blur();
    setTab(t === tab && !wide ? null : t);
  };
  const read = async () => (await flush(), move(`/p/${id}`));
  const share = async () => (await flush(), setSharing(true));
  if (!item) return null;

  const view = ed.current?.view;
  const picking = !s.empty && !s.node;
  const keys = !wide && typing && focused;
  const bar = picking && !dragging && !sharing && pick === null && (focused || wide) && tab !== "text" ? (mouse || wide ? "float" : "low") : null;
  const state = status === "saved" ? "محفوظ" : status === "saving" ? "يُحفظ…" : "تعذّر الحفظ";
  const shown = tab && { ...live.current, ...(ed.current && ed.current.getDoc()), design, layers, cover, by };
  const panel = { cover, setCover: (patch, key) => reface({ cover: { ...coverOf(shown), ...cover, ...patch } }, key), doc: shown, set: setDesign, onStyle: (k) => setDesign({ ...STYLES[k].design, sz: design.sz }), by, onBy, s, run, onPhoto: () => choosePicture("back"), onPicture: choosePicture, onLayer: addLayer, done: () => !wide && (setTab(null), setTimeout(() => ed.current?.view.focus(), 30)) };
  const title = SECTIONS.find(([k]) => k === tab)?.[1];

  return (
    <div className="write" data-tray={(!wide && tab) || undefined} data-wide={wide || undefined}>
      <div className="desk" aria-hidden="true" />
      <div className="topbar" {...holdFocus}>
        <Toolbar
          aria-label="الصفحة"
          items={[
            [{ label: "كتاباتي", icon: <I.Back />, onSelect: async () => (await flush(), move("/mine")) }],
            <span key="st" className="status" role="status">{state}{words > 0 && <small> · {wordsLabel(words)}</small>}</span>,
            "spacer",
            [
              { label: "تراجع", icon: <I.Undo />, disabled: !hist.undo, onSelect: undo },
              { label: "إعادة", icon: <I.Redo />, disabled: !hist.redo, onSelect: redo },
            ],
            [{ label: "معاينة", icon: <I.Eye />, onSelect: read }],
            <Button key="sh" variant="filled" size="lg" icon={<I.Share />} aria-label="مشاركة" onClick={share}>{wide ? "مشاركة" : null}</Button>,
          ]}
        />
      </div>

      {tab === "cover" && <div className="cover-stage"><CoverView doc={shown} /><p>هكذا تظهر كتابتك قبل فتحها</p></div>}
      <article className="page sheet" hidden={tab === "cover"} ref={page} {...pageProps(design)} onPointerDown={(e) => !e.target.closest(".ly") && setPick(null)} onClick={(e) => e.target.closest(".p-bg, .p-panel") || e.target.matches(".p-in, .page") ? view?.focus() : null}>
        <div className="flat" dangerouslySetInnerHTML={{ __html: backHTML(design) }} />
        <div className="p-in">
          <div className="flat" dangerouslySetInnerHTML={{ __html: panelHTML(design) }} />
          <Glow view={view} s={s} tick={`${tick}${JSON.stringify([design.look, design.fr, design.hd, design.tf, design.bf, design.sz])}`} />
          <div className="flat" ref={mount} />
        </div>
        <Layers design={design} layers={layers} pick={pick} onPick={setPick} onChange={setLayer} onRemove={dropLayer} />
      </article>

      {!wide && tab && (
        <Glass variant="regular" className="tray" role="region" aria-label={title}>
          <div className="tray-bar" {...holdFocus}><strong>{title}</strong><button type="button" className="done" onClick={() => setTab(null)}>تم</button></div>
          <Panel tab={tab} {...panel} />
        </Glass>
      )}
      {wide && <Glass variant="regular" className="dock"><Tabs aria-label="أدوات التصميم" items={SECTIONS} value={tab} onChange={openTab} /><Panel tab={tab} {...panel} /></Glass>}
      {!wide && !keys && pick === null && !bar && <div className="lowbar"><Tabs aria-label="أدوات التصميم" items={SECTIONS} value={tab} onChange={openTab} /></div>}
      {keys && !bar && pick === null && (
        <Glass variant="regular" className="selbar is-low hint" {...holdFocus}>
          <div className="sel-top"><span>حدّد ونسّق</span><Scopes s={s} run={run} /><button type="button" className="mini" aria-label="أنواع الفقرات والتنسيق" onClick={() => openTab("text")}><I.Format /></button><button type="button" className="mini done" onClick={() => view.dom.blur()}>تم</button></div>
        </Glass>
      )}
      {bar && <SelectBar ed={ed.current} s={s} float={bar === "float"} undo={undo} canUndo={hist.undo} />}
      {pick !== null && layers[pick] && (
        <LayerBar design={design} x={layers[pick]} onChange={(p) => setLayer(pick, p)} onDone={() => setPick(null)} onRemove={() => dropLayer(pick)}
          onFront={() => (reface({ layers: [...layers.filter((_, n) => n !== pick), layers[pick]] }), setPick(layers.length - 1))}
          onCopy={() => (reface({ layers: [...layers, { ...layers[pick], x: layers[pick].x + 14, y: layers[pick].y + 14 }] }), setPick(layers.length))} />
      )}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; if (f) addPicture(f, wants.current); }} />
      <ShareSheet open={sharing} onOpenChange={setSharing} doc={sharing ? store.get(id) : null} />
    </div>
  );
}
