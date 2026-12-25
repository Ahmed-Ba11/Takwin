import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Glass, SegmentedControl } from "glisse";
import { createStore, autoBackend, importOldDraft } from "../lib/store.js";
import { LOOKS } from "../lib/doc.js";
import { artSVG } from "../lib/art.js";
import { lookVars, pageAttrs } from "../lib/render.js";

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

export const pageProps = (design) => ({ ...pageAttrs(design), style: lookVars(design.look) });

/** A small cover: the page's own drawing, colours and title face. */
export function Cover({ design, title, prompt, children }) {
  return (
    <div className="cover page" {...pageProps(design)}>
      <div className="cover-art" dangerouslySetInnerHTML={{ __html: design.img ? `<img src="${design.img}" alt="">` : artSVG(design.art, design.look) }} />
      <div className="cover-text">
        <strong className={`cover-title${title ? "" : " is-prompt"}`} data-f={design.tf}>{title || prompt}</strong>
        {children}
      </div>
    </div>
  );
}

/** Carries a page's colours to the window around it: the browser's bar, the glass and its accent. */
export function useSky(look) {
  useLayoutEffect(() => {
    const l = LOOKS[look];
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    const old = meta.content;
    root.dataset.theme = l.dark ? "dark" : "light";
    root.style.background = l.bg;
    root.style.setProperty("--page", l.bg);
    root.style.setProperty("--lg-fill", l.dark ? l.accent : "#1f4a3d");
    meta.content = l.bg;
    return () => {
      root.dataset.theme = "light";
      root.style.background = "";
      root.style.removeProperty("--lg-fill");
      meta.content = old;
    };
  }, [look]);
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
