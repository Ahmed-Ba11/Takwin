// A whole text inside a link. Nothing is uploaded: the part after # never reaches a server.
import { cleanDoc, finished } from "./doc.js";

const toB64 = (u8) => {
  let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const MAX_BYTES = 4e6;

async function pipe(u8, stream) {
  const reader = new Blob([u8]).stream().pipeThrough(stream).getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) throw new Error("too big"); // a small link must not unpack into something huge
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) out.set(p, at), (at += p.length);
  return out;
}

export const hasImages = (d) => !!d.design.img || !!d.cover?.img || d.blocks.some((b) => b.k === "img") || !!d.layers?.some((x) => x.t === "img");

export async function encodeDoc(doc) {
  const d = finished(doc);
  const { img, px, lit, ...design } = d.design;
  if (design.bg === "photo") design.bg = "glow"; // photos stay on the device: the page falls back to its own colours
  const { img: _, ...cover } = d.cover || {};
  if (cover.st === "photo") cover.st = "calm";
  const layers = (d.layers || []).filter((x) => x.t !== "img");
  const slim = {
    y: d.type, n: d.title, w: d.by || undefined, d: design, c: d.cover ? cover : undefined, l: layers.length ? layers : undefined,
    b: d.blocks.filter((x) => x.k !== "img").map(({ ph, ...x }) => x),
  };
  const raw = new TextEncoder().encode(JSON.stringify(slim));
  if (typeof CompressionStream === "undefined") return "0" + toB64(raw);
  return "1" + toB64(await pipe(raw, new CompressionStream("deflate-raw")));
}

export async function decodeDoc(code) {
  const raw = fromB64(code.slice(1));
  const bytes = code[0] === "1" ? await pipe(raw, new DecompressionStream("deflate-raw")) : raw;
  const o = JSON.parse(new TextDecoder().decode(bytes));
  if (!o || typeof o !== "object" || !Array.isArray(o.b)) throw new Error("bad link");
  return finished(cleanDoc({ type: o.y, title: o.n, by: o.w, design: o.d, blocks: o.b, cover: o.c, layers: o.l }));
}
