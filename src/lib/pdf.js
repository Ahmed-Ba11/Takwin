// A4 pages drawn from the same HTML and CSS as the screen, then saved as PDF or as pictures.
import { renderPage, pageAttrs, lookVars } from "./render.js";
import { LOOKS, titleText } from "./doc.js";
import { fileName, localDigits, escapeHTML } from "./text.js";

const W = 794, H = 1123, PAD_X = 74, PAD_TOP = 72, PAD_BOTTOM = 84;
const loadScript = (src) =>
  (loadScript[src] ??= new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = ok;
    s.onerror = () => ((loadScript[src] = null), s.remove(), fail(new Error("تعذّر تحميل أداة PDF")));
    document.head.append(s);
  }));
const frame = () => new Promise((r) => (document.hidden ? setTimeout(r, 0) : requestAnimationFrame(() => r())));

function newPage(stage, doc) {
  const el = document.createElement("article");
  el.className = "page print";
  for (const [k, v] of Object.entries(pageAttrs(doc.design))) if (v) el.setAttribute(k, v);
  for (const [k, v] of Object.entries(lookVars(doc.design.look))) el.style.setProperty(k, v);
  el.style.cssText += `;width:${W}px;height:${H}px;padding:${PAD_TOP}px ${PAD_X}px 0;box-sizing:border-box;overflow:hidden`;
  el.dir = "rtl";
  stage.append(el);
  return el;
}

/** Cuts a paragraph that crosses the page's end; returns the part for the next page, or null. */
function splitBlock(el, limit) {
  if (!el.matches("[data-k]") || el.matches('[data-k="h1"],[data-k="h2"],[data-k="pull"],[data-k="stat"]')) return null;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const bottomAt = (node, i) => {
    range.setStart(node, i);
    range.setEnd(node, Math.min(i + 1, node.length));
    return range.getBoundingClientRect().bottom;
  };
  let cut = null;
  for (let node; (node = walker.nextNode()); ) {
    if (!node.length) continue;
    if (bottomAt(node, node.length - 1) <= limit) continue;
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

/** html2canvas paints one box for a highlight that wraps, so each word gets its own. */
function splitHighlights(root) {
  for (const h of root.querySelectorAll("[data-h]")) {
    const walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
    const nodes = [];
    for (let n; (n = walker.nextNode()); ) nodes.push(n);
    for (const n of nodes) {
      const parts = n.data.match(/\S+\s*|\s+/g) || [];
      n.replaceWith(...parts.map((p) => {
        const s = document.createElement("span");
        s.dataset.h = h.dataset.h;
        s.style.cssText = "border-radius:0;padding:.1em 0;margin:0";
        s.textContent = p;
        return s;
      }));
    }
    h.style.cssText = "background:none;padding:0;margin:0";
  }
}

export function paginate(stage, doc) {
  const source = document.createElement("div");
  source.innerHTML = renderPage(doc);
  const queue = [];
  const art = source.querySelector(".t-art");
  if (art) queue.push(art);
  for (const el of source.querySelector(".t-body").children) el.matches(".t-list") ? queue.push(...el.children) : queue.push(el);

  const pages = [];
  let page, body, limit;
  const open = () => {
    page = newPage(stage, doc);
    body = document.createElement("div");
    body.className = "t-body";
    page.append(body);
    limit = page.getBoundingClientRect().top + H - PAD_BOTTOM;
    pages.push(page);
  };
  open();
  const bottom = (el) => el.getBoundingClientRect().bottom;
  while (queue.length) {
    const el = queue.shift();
    if (el.matches(".t-art")) {
      page.insertBefore(el, body);
      continue;
    }
    body.append(el);
    const heading = el.matches('[data-k="h1"],[data-k="h2"],[data-k="q"]');
    if (heading && queue[0]) {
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
    if (rest) {
      queue.unshift(rest);
      open();
    } else if (body.children.length > 1) {
      el.remove();
      open();
      queue.unshift(el);
    } else {
      // Taller than a page by itself (a long picture): scale it down.
      const box = el.getBoundingClientRect();
      const img = el.querySelector("img");
      if (img) img.style.cssText += `;max-height:${limit - box.top - 10}px;width:auto;max-width:100%;margin:0 auto`;
      if (queue.length) open();
    }
  }
  const look = LOOKS[doc.design.look];
  pages.forEach((p, i) => {
    splitHighlights(p);
    p.querySelectorAll('[data-cont][data-k="ul"],[data-cont][data-k="ol"],[data-cont][data-k="step"],[data-cont] > .t-tick').forEach((e) => e.classList.add("no-mark"));
    const f = document.createElement("div");
    f.style.cssText = `position:absolute;left:${PAD_X}px;right:${PAD_X}px;bottom:30px;display:flex;justify-content:space-between;font:400 13px/1.6 "Thmanyah Sans",sans-serif;color:${look.soft}`;
    f.innerHTML = `<span>${i ? escapeHTML(titleText(doc)).slice(0, 80) : ""}</span><span>${pages.length > 1 ? `${localDigits(i + 1)} من ${localDigits(pages.length)}` : ""}</span>`;
    p.append(f);
  });
  return pages;
}

// Pages drawn together: copying the document is the slow part, and four pages stay under Safari's canvas limit.
const GROUP = 4, SCALE = 2;

/** Draws every page and hands it over as a picture file at once, so a long text never fills the memory. */
async function drawPages(doc, type, onProgress = () => {}) {
  await loadScript("vendor/html2canvas.min.js");
  const stage = document.createElement("div");
  stage.style.cssText = `position:absolute;left:-10000px;top:0;width:${W}px;direction:rtl`;
  stage.setAttribute("aria-hidden", "true");
  document.body.append(stage);
  const sheet = document.createElement("canvas");
  sheet.width = W * SCALE;
  sheet.height = H * SCALE;
  try {
    // The first pass asks for the fonts; the second is measured with them.
    paginate(stage, doc);
    await document.fonts.ready;
    await frame();
    await document.fonts.ready;
    stage.replaceChildren();
    const pages = paginate(stage, doc);
    await Promise.all([...stage.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
    const out = [];
    for (let i = 0; i < pages.length; i += GROUP) {
      onProgress(i + 1, pages.length);
      await frame();
      const part = pages.slice(i, i + GROUP);
      const group = document.createElement("div");
      group.style.cssText = `width:${W}px;height:${H * part.length}px`;
      group.append(...part);
      stage.replaceChildren(group);
      const drawn = await window.html2canvas(group, { scale: SCALE, width: W, height: H * part.length, backgroundColor: LOOKS[doc.design.look].bg, logging: false, ignoreElements: (el) => el.id === "root" });
      for (let n = 0; n < part.length; n++) {
        sheet.getContext("2d").drawImage(drawn, 0, -n * H * SCALE);
        const blob = await new Promise((ok) => sheet.toBlob(ok, type, 0.94));
        if (!blob) throw new Error("تعذّر رسم الصفحات");
        out.push(blob);
      }
      drawn.width = drawn.height = 0;
    }
    return out;
  } finally {
    stage.remove();
    sheet.width = sheet.height = 0;
  }
}

export async function buildPdf(doc, onProgress) {
  const [pages] = await Promise.all([drawPages(doc, "image/jpeg", onProgress), loadScript("vendor/jspdf.umd.min.js")]);
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: "px", format: [W, H], orientation: "portrait", compress: false, hotfixes: ["px_scaling"] });
  pdf.setProperties({ title: titleText(doc) || "تكوين", creator: "تكوين" });
  for (const [i, page] of pages.entries()) {
    if (i) pdf.addPage([W, H], "portrait");
    pdf.addImage(new Uint8Array(await page.arrayBuffer()), "JPEG", 0, 0, W, H, `p${i}`);
  }
  return [new File([pdf.output("blob")], fileName(titleText(doc), "pdf"), { type: "application/pdf" })];
}

export async function buildPictures(doc, onProgress) {
  const pages = await drawPages(doc, "image/png", onProgress);
  const name = titleText(doc);
  return pages.map((b, i) => new File([b], fileName(pages.length > 1 ? `${name || "تكوين"} ${i + 1}` : name, "png"), { type: "image/png" }));
}
