// A single picture to post: one sentence on the page's own colours.
import { LOOKS, titleText, docText, runsText } from "./doc.js";
import { direction, sentences, fileName } from "./text.js";
import { artSVG, mix } from "./art.js";

const FAMILY = { sans: "Thmanyah Sans", serif: "Thmanyah Serif Display", naskh: "Noto Naskh Arabic", ruqaa: "Aref Ruqaa", messiri: "El Messiri" };
export const SHAPES = { post: [1080, 1350], story: [1080, 1920] };

/** What the picture can say, best first: chosen text, highlighted lines, the title, then each sentence. */
export function lines(doc, selected = "") {
  const strong = doc.blocks.filter((b) => b.k === "pull" || b.k === "quote").map((b) => runsText(b.r).trim());
  return [...new Set([selected.trim(), ...strong, titleText(doc), ...sentences(docText(doc))].filter(Boolean))].map((s) => (s.length > 320 ? s.slice(0, s.lastIndexOf(" ", 320)) + "…" : s));
}

const image = (src) =>
  new Promise((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = src;
  });
function wrap(ctx, text, max) {
  const out = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const next = line ? line + " " + w : w;
      if (line && ctx.measureText(next).width > max) out.push(line), (line = w);
      else line = next;
    }
    if (line) out.push(line);
  }
  return out;
}

export async function drawCard(canvas, doc, text, shape = "post") {
  const [w, h] = SHAPES[shape];
  const d = doc.design;
  const l = LOOKS[d.look];
  const title = titleText(doc);
  const face = `"${FAMILY[d.tf]}"`;
  await Promise.all([document.fonts.load(`700 60px ${face}`, "عربي"), document.fonts.load('400 30px "Thmanyah Sans"', "عربي")]).catch(() => {});
  const pic = await image(d.img || "data:image/svg+xml;charset=utf-8," + encodeURIComponent(artSVG(d.art, d.look)));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = l.bg;
  ctx.fillRect(0, 0, w, h);

  const artH = Math.round(h * (shape === "story" ? 0.36 : 0.34));
  const k = Math.max(w / pic.width, artH / pic.height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, artH);
  ctx.clip();
  ctx.drawImage(pic, (w - pic.width * k) / 2, (artH - pic.height * k) / 2, pic.width * k, pic.height * k);
  ctx.restore();

  const rtl = direction(text) === "rtl";
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.textAlign = rtl ? "right" : "left";
  ctx.textBaseline = "alphabetic";
  const pad = 92;
  const x = rtl ? w - pad : pad;
  const foot = 176;
  const room = h - artH - foot - 130;
  let size = shape === "story" ? 92 : 84;
  let rows, lead;
  for (; size > 34; size -= 4) {
    ctx.font = `700 ${size}px ${face}`;
    rows = wrap(ctx, text, w - pad * 2);
    lead = size * 1.6;
    if (rows.length * lead <= room) break;
  }
  ctx.fillStyle = l.ink;
  const top = artH + 80 + (room - rows.length * lead) / 2;
  rows.forEach((r, i) => ctx.fillText(r, x, top + lead * i + size * 1.12));

  ctx.fillStyle = mix(l.bg, l.accent, 0.3);
  ctx.fillRect(pad, h - foot, w - pad * 2, 3);
  ctx.direction = "rtl";
  ctx.font = '400 33px "Thmanyah Sans"';
  ctx.fillStyle = l.soft;
  ctx.textAlign = "right";
  const left = [text === title ? "" : title, doc.by].filter(Boolean).join("، ");
  let label = left;
  while (label && ctx.measureText(label).width > w - pad * 2 - 180) label = label.slice(0, -2);
  ctx.fillText(label === left ? left : label.trim() + "…", w - pad, h - foot + 74);
  ctx.textAlign = "left";
  ctx.fillStyle = l.accent;
  ctx.font = '700 33px "Thmanyah Sans"';
  ctx.fillText("تكوين", pad, h - foot + 74);
}
export const cardFile = (canvas, doc) =>
  new Promise((ok) => canvas.toBlob((b) => ok([new File([b], fileName(titleText(doc), "png"), { type: "image/png" })]), "image/png"));
