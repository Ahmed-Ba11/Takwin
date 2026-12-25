import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Glass, SegmentedControl, TabBar } from "glisse";
import { createStore, autoBackend, importOldDraft } from "../lib/store.js";
import { LOOKS } from "../lib/doc.js";
import { coverView, fitCover, hasPhoto, isDark, lookVars, pageAttrs, renderPage, settle } from "../lib/render.js";
import { cook, cooked } from "../lib/photo.js";

export const store = createStore(autoBackend());
export const ready = store.init().then(() => importOldDraft(store)).catch(() => {});
export const useItems = () => useSyncExternalStore(store.subscribe, store.list);

/* ---------- Routes ---------- */
export const go = (path) => void (location.hash = path);
/** Changes screen with a cross-fade; the opened page grows out of its card where the browser can. */
export function move(path, from) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || still) return go(path);
  if (from) from.style.viewTransitionName = "sheet";
  const t = document.startViewTransition(async () => {
    go(path);
    await new Promise((r) => setTimeout(r, 60));
    if (from) from.style.viewTransitionName = "";
  });
  t.finished.catch(() => {});
  t.ready.catch(() => {});
}
export function useRoute() {
  const read = () => location.hash.replace(/^#\/?/, "");
  const [r, set] = useState(read);
  useEffect(() => {
    const f = () => set(read());
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  const i = r.indexOf("/");
  return i < 0 ? [r, ""] : [r.slice(0, i), r.slice(i + 1)];
}

/* ---------- Short messages ---------- */
let show = () => {};
export const toast = (text, action) => show({ text, action, id: Math.random() });
export function Toaster() {
  const [t, set] = useState(null);
  show = set;
  useEffect(() => {
    if (!t) return;
    const id = setTimeout(() => set(null), t.action ? 7000 : 2600);
    return () => clearTimeout(id);
  }, [t]);
  return (
    <div className="toaster" role="status" aria-live="polite">
      {t && (
        <Glass key={t.id} variant="regular" className="toast">
          <span>{t.text}</span>
          {t.action && <button type="button" onClick={() => (t.action.run(), set(null))}>{t.action.label}</button>}
        </Glass>
      )}
    </div>
  );
}

/** Keeps focus, and so the selection and the keyboard, in the text while a control is pressed. */
export const holdFocus = { onMouseDown: (e) => !e.target.closest("input, textarea, select") && e.preventDefault() };

export function useMedia(q) {
  const m = matchMedia(q);
  return useSyncExternalStore((f) => (m.addEventListener("change", f), () => m.removeEventListener("change", f)), () => matchMedia(q).matches);
}

export const pageProps = (design) => ({ ...pageAttrs(design), style: lookVars(design) });

/** The photo is painted off screen; this redraws the page once its new version is ready. */
export function usePhoto(design) {
  const [, redraw] = useState(0);
  const key = hasPhoto(design) ? `${design.px.tone}${design.px.blur}${design.img.length}${design.img.slice(-20)}` : "";
  useEffect(() => {
    if (!key || cooked(design)) return;
    let on = true;
    cook(design).then(() => on && redraw((n) => n + 1), () => {});
    return () => (on = false);
  }, [key]);
}
/** Keeps a page's measured parts right as its text, fonts and width change. */
export function useSettled(ref, on) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const f = () => ref.current && settle(ref.current);
    // The observer reports once by itself before the first paint, when the layout is already known.
    const watch = new ResizeObserver(f);
    watch.observe(el);
    el.querySelector(".t-body") && watch.observe(el.querySelector(".t-body"));
    document.fonts.addEventListener?.("loadingdone", f);
    return () => (watch.disconnect(), document.fonts.removeEventListener?.("loadingdone", f));
  }, on);
}
/** A finished page at any size: it's drawn by the same code as the real one, so a small copy is exact. */
export function PageView({ doc, className = "", children, ...rest }) {
  const ref = useRef(null);
  usePhoto(doc.design);
  const html = renderPage(doc);
  useSettled(ref, [html]);
  return (
    <div className={`page still ${className}`} ref={ref} {...pageProps(doc.design)} {...rest}>
      <div className="flat" dangerouslySetInnerHTML={{ __html: html }} />
      {children}
    </div>
  );
}

/** The outside of a text: a poster that fills whatever height it's given. "page" shows the page itself instead. */
export function CoverView({ doc, className = "", children, ...rest }) {
  const ref = useRef(null);
  const v = coverView(doc);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || v.page) return;
    const f = () => ref.current && fitCover(ref.current);
    // The observer reports once by itself before the first paint, when the layout is already known.
    const watch = new ResizeObserver(f);
    watch.observe(el);
    document.fonts.addEventListener?.("loadingdone", f);
    return () => (watch.disconnect(), document.fonts.removeEventListener?.("loadingdone", f));
  }, [v.html, v.page]);
  if (v.page) return <PageView doc={doc} className={`as-cover ${className}`} {...rest} />;
  return <div className={`cover ${className}`} ref={ref} {...v.attrs} style={v.style} {...rest}><div className="flat" dangerouslySetInnerHTML={{ __html: v.html }} />{children}</div>;
}

const light = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return 0.3 * r + 0.59 * g + 0.11 * b > 120; };
/** Carries a page's colours to the window around it: the browser's bar, the glass and the desk it lies on. */
export function useSky(design, desk) {
  // On a laptop, and behind a cover, the page lies on a desk of its own colours.
  const wide = desk;
  const vars = lookVars(design);
  const dark = wide ? !!LOOKS[design.look].dark : hasPhoto(design) ? isDark(design) || !design.lit : !light(vars["--base"]);
  useLayoutEffect(() => {
    const l = LOOKS[design.look];
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    const old = meta.content;
    root.dataset.theme = dark ? "dark" : "light";
    const desk = { "--desk": l.dark ? l.deep : l.bg, "--desk-a": l.g[0], "--desk-b": l.g[2] };
    for (const [k, v] of Object.entries(desk)) root.style.setProperty(k, v);
    root.style.background = wide ? desk["--desk"] : vars["--base"];
    meta.content = wide ? desk["--desk"] : vars["--base"];
    return () => {
      root.dataset.theme = "light";
      root.style.background = "";
      for (const k of Object.keys(desk)) root.style.removeProperty(k);
      meta.content = old;
    };
  }, [design.look, dark, wide, vars["--base"]]);
}

/** Glisse's thumb is placed from the left, so in Arabic the segments are laid out left to right in reverse. */
export function Segments({ items, className, ...rest }) {
  // glisse gives every segment a fixed 84px, which is too much for four of them on a narrow phone.
  const box = useRef(null);
  const [room, setRoom] = useState(0);
  useLayoutEffect(() => {
    if (!className) return;
    const fit = () => setRoom(box.current.clientWidth);
    const watch = new ResizeObserver(fit);
    fit();
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [className]);
  const each = Math.min(84, Math.floor((room - 6) / items.length));
  return (
    <div dir="ltr" className={className} ref={box}>
      <SegmentedControl key={each} {...rest} items={[...items].reverse()} style={room ? { "--lg-tab-width": `${each}px` } : undefined} />
    </div>
  );
}

/** The app's sections on glass. A second press closes the open one, which the control itself doesn't report. */
export function Tabs({ items, value, onChange, ...rest }) {
  const at = useRef(null);
  return (
    <div dir="ltr" className="tabbar" onPointerDownCapture={() => (at.current = value)} onClickCapture={(e) => { const t = e.target.closest("[role=tab],button"); if (t && value && t.textContent === items.find(([k]) => k === value)?.[1] && at.current === value) onChange(value); }}>
      <TabBar {...rest} value={value} onValueChange={onChange} items={[...items].reverse().map(([k, label, Icon]) => ({ value: k, label, icon: <Icon /> }))} />
    </div>
  );
}
