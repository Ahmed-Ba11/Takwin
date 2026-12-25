// The page as pictures and PDF: laid out by the same HTML and CSS as the screen, cut into pages, then drawn.
import { coverView, fitCover, hasPhoto, layersHTML, lookVars, pageAttrs, renderPage, settle } from "./render.js";
import { titleText } from "./doc.js";
import { cook, cooked } from "./photo.js";
import { fileName } from "./text.js";

/** Sizes in px at which each page is laid out; k: how much larger it is drawn. u: the text's unit where it isn't the page's. */
export const SHAPES = {
  post: { w: 390, h: 487.5, k: 1080 / 390 },
  story: { w: 390, h: 693, k: 1080 / 390 },
  phone: { w: 390, h: 693, k: 2.4 },
  a4: { w: 794, h: 1123, k: 2, u: 1.08 },
};
const loadScript = (src) =>
  (loadScript[src] ??= new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = ok;
    s.onerror = () => ((loadScript[src] = null), s.remove(), fail(new Error("تعذّر تحميل أداة التصدير")));
    document.head.append(s);
  }));
const frame = () => new Promise((r) => (document.hidden ? setTimeout(r, 0) : requestAnimationFrame(() => r())));

function sheet(stage, doc, s, u = s.u || s.w / 390) {
  const el = document.createElement("article");
  el.className = "page print";
  for (const [k, v] of Object.entries(pageAttrs(doc.design))) if (v) el.setAttribute(k, v);
  for (const [k, v] of Object.entries(lookVars(doc.design))) if (v != null) el.style.setProperty(k, v);
  el.style.setProperty("--w", `${s.w / 390}px`);
  el.style.setProperty("--u", `${u}px`);
  el.style.cssText += `;width:${s.w}px;height:${s.h}px;overflow:hidden`;
  el.dir = "rtl";
  stage.append(el);
  return el;
}

/** Cuts a paragraph that crosses the page's end; returns the part for the next page, or null. */
function splitBlock(el, limit) {
  if (!el.matches("[data-k]") || el.matches('[data-k="h1"],[data-k="h2"],[data-k="pull"],[data-k="stat"]')) return null;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const bottomAt = (node, i) => (range.setStart(node, i), range.setEnd(node, Math.min(i + 1, node.length)), range.getBoundingClientRect().bottom);
  let cut = null;
  for (let node; (node = walker.nextNode()); ) {
    if (!node.length || bottomAt(node, node.length - 1) <= limit) continue;
    let a = 0, b = node.length - 1;
    while (a < b) {
      const m = (a + b) >> 1;
      bottomAt(node, m) > limit ? (b = m) : (a = m + 1);
    }
    while (a > 0 && !/\s/.test(node.data[a - 1])) a--;
    cut = { node, at: a };
    break;
  }
  if (!cut) return null;
  range.setStart(el, 0);
  range.setEnd(cut.node, cut.at);
  if (range.toString().trim().length < 40) return null; // a line alone at the bottom reads worse than a gap
  range.setStart(cut.node, cut.at);
  range.setEnd(el, el.childNodes.length);
  const rest = el.cloneNode(false);
  rest.append(range.extractContents());
  rest.dataset.cont = "1";
  return rest;
}

/** Lays the whole document out as pages inside `stage` and returns them. */
export function paginate(stage, doc, shape) {
  const s = SHAPES[shape];
  const whole = (u) => {
    const p = sheet(stage, doc, s, u);
    p.innerHTML = renderPage(doc);
    settle(p);
    return p;
  };
  const fits = (p) => p.querySelector(".p-in").scrollHeight <= s.h + 1 && p.scrollHeight <= s.h + 1;
  // A text that's only a little too long is set slightly smaller rather than spilling over.
  for (const k of [1, 0.95, 0.9, 0.85]) {
    const p = whole((s.u || s.w / 390) * k);
    if (fits(p)) return [p];
    p.remove();
  }

  const source = document.createElement("div");
  source.innerHTML = renderPage(doc);
  const back = source.querySelector(".p-bg").outerHTML;
  const panel = source.querySelector(".p-panel")?.outerHTML || "";
  const queue = [];
  for (const el of source.querySelector(".t-body").children) el.matches(".t-list") ? queue.push(...el.children) : queue.push(el);
  const pages = [];
  let page, body, limit;
  const open = () => {
    page = sheet(stage, doc, s);
    page.classList.add("many");
    page.innerHTML = `${back}<div class="p-in">${panel}<div class="t-body"></div></div>`;
    body = page.querySelector(".t-body");
    limit = page.getBoundingClientRect().top + s.h - parseFloat(getComputedStyle(body.parentNode).paddingBottom);
    pages.push(page);
  };
  open();
  const bottom = (el) => el.getBoundingClientRect().bottom;
  while (queue.length) {
    const el = queue.shift();
    body.append(el);
    if (el.matches(".t-title")) settle(page);
    if (el.matches('[data-k="h1"],[data-k="h2"],[data-k="q"]') && queue[0]) {
      // A heading never ends a page.
      body.append(queue[0]);
      const need = Math.min(bottom(queue[0]), bottom(el) + 60);
      queue[0].remove();
      if (need > limit && body.children.length > 1) {
        el.remove();
        open();
        queue.unshift(el);
        continue;
      }
    }
    if (bottom(el) <= limit) continue;
    const rest = splitBlock(el, limit);
    if (rest) queue.unshift(rest), open();
    else if (body.children.length > 1) el.remove(), open(), queue.unshift(el);
    else {
      // Taller than a page by itself (a long picture): scale it down.
      const img = el.querySelector("img");
      if (img) img.style.cssText += `;max-height:${limit - el.getBoundingClientRect().top - 10}px;width:auto;max-width:100%;margin:0 auto`;
      if (queue.length) open();
    }
  }
  // Free pieces were placed on the long page: each goes to the page its text ended up on.
  const at = (y) => Math.min(pages.length - 1, Math.max(0, Math.floor((y * (s.w / 390)) / s.h)));
  pages.forEach((p, i) => {
    const mine = (doc.layers || []).filter((x) => at(x.y) === i).map((x) => ({ ...x, y: x.y - (i * s.h) / (s.w / 390) }));
    if (mine.length) p.insertAdjacentHTML("beforeend", `<div class="p-ly">${layersHTML(doc.design, mine)}</div>`);
    settle(p);
    p.querySelectorAll('[data-cont][data-k="ul"],[data-cont][data-k="ol"],[data-cont][data-k="step"],[data-cont] > .t-tick').forEach((e) => e.classList.add("no-mark"));
  });
  return pages;
}

export function coverPage(stage, doc, shape) {
  const s = SHAPES[shape], v = coverView(doc);
  const el = document.createElement("div");
  el.className = "cover print";
  for (const [k, x] of Object.entries(v.attrs)) if (x) el.setAttribute(k, x);
  for (const [k, x] of Object.entries(v.style)) el.style.setProperty(k, x);
  el.style.cssText += `;width:${s.w}px;height:${s.h}px;aspect-ratio:auto;border-radius:0`;
  el.innerHTML = v.html;
  stage.append(el);
  fitCover(el);
  return el;
}

/* ---------- What the drawing tool can't do by itself ---------- */
/** It paints one box behind words that wrap, so each line gets a box of its own. */
function splitLines(el) {
  const range = document.createRange();
  for (let guard = 0; guard < 40; guard++) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let top = null, cut = null;
    for (let n; !cut && (n = walker.nextNode()); )
      for (const m of n.data.matchAll(/\S+/g)) {
        range.setStart(n, m.index);
        range.setEnd(n, m.index + m[0].length);
        const r = range.getBoundingClientRect(), mid = (r.top + r.bottom) / 2;
        if (top === null) top = mid;
        else if (mid - top > r.height * 0.6) { cut = [n, m.index]; break; }
      }
    if (!cut) return;
    range.setStart(el, 0);
    range.setEnd(...cut);
    const line = el.cloneNode(false);
    line.append(range.extractContents());
    el.before(line);
    const last = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    let t = null;
    for (let n; (n = last.nextNode()); ) t = n;
    if (t && /\s+$/.test(t.data)) (t.data = t.data.trimEnd()), line.after(" ");
  }
}
/** Strokes are drawn as tiles of whole pixels; anything in between would be cut off. */
function evenStrokes(p) {
  p.querySelectorAll('[data-e="under"], [data-e="wave"]').forEach((e) => {
    const em = parseFloat(getComputedStyle(e).fontSize), wave = e.dataset.e === "wave";
    e.style.setProperty("background-size", wave ? `${Math.round(em * 0.84)}px ${Math.round(em * 0.28)}px` : `100% ${Math.round(em * 0.34)}px`, "important");
  });
}
/** A drawing that is itself placed gets drawn askew, so its place is given to a box around it. */
function boxDrawings(p) {
  const all = [...p.querySelectorAll("svg")].filter((x) => getComputedStyle(x).position === "absolute");
  const at = all.map((x) => [x.getBoundingClientRect(), x.parentNode.getBoundingClientRect(), x.parentNode]);
  all.forEach((x, i) => {
    const [r, o, parent] = at[i], box = document.createElement("div"), edge = getComputedStyle(parent);
    box.style.cssText = `position:absolute;left:${r.left - o.left - parseFloat(edge.borderLeftWidth)}px;top:${r.top - o.top - parseFloat(edge.borderTopWidth)}px;width:${r.width}px;height:${r.height}px;z-index:${getComputedStyle(x).zIndex}`;
    x.before(box);
    box.append(x);
    x.removeAttribute("class");
    x.style.cssText = "display:block;position:static;transform:none;width:100%;height:100%";
  });
}
/** Frosted glass over a photo: the same photo, softer, exactly behind the panel. */
function frost(p, d) {
  const panel = p.querySelector(".p-panel"), src = hasPhoto(d) && cooked(d, 34);
  if (!src || !["glass", "pane"].includes(d.fr) || !panel) return;
  const under = panel.cloneNode(false), a = p.getBoundingClientRect(), b = panel.getBoundingClientRect();
  under.classList.add("p-under");
  const back = p.querySelector(".p-bg").cloneNode(true), photo = back.querySelector(".p-photo");
  photo.style.backgroundImage = `url(${src})`;
  back.style.cssText = `position:absolute;inset:auto;left:${a.left - b.left}px;top:${a.top - b.top}px;width:${a.width}px;height:${a.height}px`;
  under.append(back);
  panel.before(under);
}
/** A glass title is a gradient cut to the letters; it's written onto the finished picture. */
function glassTitle(p) {
  const el = p.dataset.hd === "glass" && p.querySelector(".t-in");
  if (!el) return null;
  const st = getComputedStyle(el), page = p.getBoundingClientRect(), box = el.closest(".t-title").getBoundingClientRect();
  const lines = [], range = document.createRange(), walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode()); )
    for (const m of n.data.matchAll(/\S+/g)) {
      range.setStart(n, m.index);
      range.setEnd(n, m.index + m[0].length);
      const r = range.getBoundingClientRect(), last = lines.at(-1);
      if (last && Math.abs(last.mid - (r.top + r.bottom) / 2) < r.height / 2) (last.text += ` ${m[0]}`), (last.right = Math.max(last.right, r.right)), (last.left = Math.min(last.left, r.left));
      else lines.push({ text: m[0], left: r.left, right: r.right, top: r.top, bottom: r.bottom, mid: (r.top + r.bottom) / 2 });
    }
  const css = getComputedStyle(p), rtl = el.closest(".t-title").dir !== "ltr";
  el.style.cssText = "background:none;filter:none;color:transparent";
  return (ctx, k) => {
    for (let i = 0; i < 20; i++) ctx.restore(); // the drawing tool leaves its last clip and scale behind
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.globalAlpha = 1;
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.textAlign = "center";
    ctx.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
    for (const l of lines) {
      const m = ctx.measureText(l.text), h = l.bottom - l.top;
      const y = l.top - page.top + (h - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent, x = (l.left + l.right) / 2 - page.left;
      const g = ctx.createLinearGradient(0, box.top - page.top, 0, box.bottom - page.top);
      for (const [at, c] of [[0.08, "--gt1"], [0.5, "--gt2"], [0.92, "--gt1"]]) g.addColorStop(at, css.getPropertyValue(c));
      ctx.fillStyle = g;
      for (const [dy, blur, c] of [[10, 14, "rgba(40,30,80,.26)"], [1, 0, "rgba(255,255,255,.95)"], [-0.5, 0, "rgba(255,255,255,.7)"]]) {
        ctx.shadowOffsetY = dy * k;
        ctx.shadowBlur = blur * k;
        ctx.shadowColor = c;
        ctx.fillText(l.text, x, y);
      }
    }
    ctx.restore();
  };
}

/** A place off screen to lay pages out in, with everything they need already loaded. */
export async function compose(doc, shape, { cover = false, pages = true, stage } = {}) {
  const d = doc.design;
  if (hasPhoto(d)) await Promise.all([cook(d), cook(d, 34)]);
  const home = stage || document.createElement("div");
  if (!stage) {
    home.className = "stage";
    home.style.cssText = `position:absolute;left:-10000px;top:0;width:${SHAPES[shape].w}px;direction:rtl`;
    home.setAttribute("aria-hidden", "true");
    document.body.append(home);
  }
  const build = () => (home.replaceChildren(), [...(cover ? [coverPage(home, doc, shape)] : []), ...(pages ? paginate(home, doc, shape) : [])]);
  build(); // asks for the fonts; the second pass is measured with them
  // The drawing tool measures every font in its regular weight, even where the page only uses the bold.
  const faces = new Set([...home.querySelectorAll("*")].map((e) => getComputedStyle(e).fontFamily.split(",")[0].trim()));
  await Promise.all([...faces].map((f) => document.fonts.load(`400 16px ${f}`, "أبج").catch(() => {})));
  await document.fonts.ready;
  await frame();
  await document.fonts.ready;
  await Promise.all([...home.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  return { stage: home, list: build() };
}

/** Draws every page and hands it over as a picture at once, so a long text never fills the memory. */
async function draw(doc, shape, type, opt, onProgress = () => {}) {
  await loadScript("vendor/html2canvas.min.js");
  const s = SHAPES[shape];
  const { stage, list } = await compose(doc, shape, opt);
  try {
    const out = [];
    for (const [i, p] of list.entries()) {
      onProgress(i + 1, list.length);
      await frame();
      stage.replaceChildren(p);
      let after = null;
      boxDrawings(p);
      if (p.matches(".page")) {
        settle(p);
        p.querySelectorAll('[data-h], [data-e]').forEach(splitLines);
        if (p.dataset.hd === "mark") p.querySelectorAll(".t-in").forEach(splitLines);
        evenStrokes(p);
        frost(p, doc.design);
        after = glassTitle(p);
      }
      const canvas = await window.html2canvas(p, { scale: s.k, width: s.w, height: s.h, backgroundColor: null, logging: false, ignoreElements: (el) => el.id === "root" || el.tagName === "DIALOG" });
      after?.(canvas.getContext("2d"), s.k);
      const blob = await new Promise((ok) => canvas.toBlob(ok, type, 0.94));
      canvas.width = canvas.height = 0;
      if (!blob) throw new Error("تعذّر رسم الصفحات");
      out.push(blob);
    }
    return out;
  } finally {
    stage.remove();
  }
}

export async function buildPdf(doc, shape = "phone", opt, onProgress) {
  const { w, h } = SHAPES[shape];
  const [pages] = await Promise.all([draw(doc, shape, "image/jpeg", opt, onProgress), loadScript("vendor/jspdf.umd.min.js")]);
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: "px", format: [w, h], orientation: "portrait", compress: false, hotfixes: ["px_scaling"] });
  pdf.setProperties({ title: titleText(doc) || "تكوين", creator: "تكوين" });
  for (const [i, page] of pages.entries()) {
    if (i) pdf.addPage([w, h], "portrait");
    pdf.addImage(new Uint8Array(await page.arrayBuffer()), "JPEG", 0, 0, w, h, `p${i}`);
  }
  return [new File([pdf.output("blob")], fileName(titleText(doc), "pdf"), { type: "application/pdf" })];
}
export async function buildPictures(doc, shape, opt, onProgress) {
  const pages = await draw(doc, shape, "image/png", opt, onProgress);
  const name = titleText(doc);
  return pages.map((b, i) => new File([b], fileName(pages.length > 1 ? `${name || "تكوين"} ${i + 1}` : name, "png"), { type: "image/png" }));
}
