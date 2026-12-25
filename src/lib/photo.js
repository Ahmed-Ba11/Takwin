// The writer's photo: colour and blur are painted into the picture itself, so screen, image and PDF agree.
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const loaded = new Map();
const picture = (src) => {
  if (!loaded.has(src)) {
    if (loaded.size > 6) loaded.delete(loaded.keys().next().value);
    loaded.set(src, load(src));
  }
  return loaded.get(src);
};
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

/** Soft and even everywhere, including browsers without canvas filters: shrink, then grow back in steps. */
function soften(src, amount) {
  if (!amount) return src;
  const to = Math.max(9, 420 * Math.pow(0.035, amount / 100));
  const steps = [];
  let cur = src;
  while (cur.width / 2 > to) steps.push((cur = shrink(cur, cur.width / 2)));
  cur = shrink(cur, to);
  for (let w = to * 2; w < 900; w *= 2) cur = shrink(cur, w, src.height / src.width);
  return cur;
}
function shrink(src, w, ratio = src.height / src.width) {
  const c = canvas(w, w * ratio), x = c.getContext("2d");
  x.imageSmoothingQuality = "high";
  x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
const curve = (v) => { const t = v / 255; return 255 * (t * t * (3 - 2 * t)); };
const mix = (a, b, k) => a + (b - a) * k;
const TONE = {
  mono: (r, g, b) => { const y = mix(0.3 * r + 0.59 * g + 0.11 * b, curve(0.3 * r + 0.59 * g + 0.11 * b), 0.55); return [y * 1.01, y, y * 0.97]; },
  // Teal shadows, warm lights: the grade films use.
  film: (r, g, b) => { const y = 0.3 * r + 0.59 * g + 0.11 * b, t = y / 255; return [mix(curve(r), y, 0.14) + (t - 0.42) * 44, mix(curve(g), y, 0.14) + 5 * (1 - t), mix(curve(b), y, 0.14) - (t - 0.5) * 50]; },
  warm: (r, g, b) => [r * 1.05 + 12, g * 1.01 + 5, b * 0.86],
  cool: (r, g, b) => [r * 0.84, g * 0.95 + 2, b * 1.07 + 10],
  fade: (r, g, b) => { const y = 0.3 * r + 0.59 * g + 0.11 * b; return [mix(r, y, 0.4) * 0.76 + 54, mix(g, y, 0.4) * 0.76 + 52, mix(b, y, 0.4) * 0.76 + 48]; },
};
function grade(src, tone) {
  const f = TONE[tone];
  if (!f) return src;
  const c = canvas(src.width, src.height), x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(src, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) [a[i], a[i + 1], a[i + 2]] = f(a[i], a[i + 1], a[i + 2]);
  x.putImageData(d, 0, 0);
  return c;
}

const done = new Map();
const key = (d, extra = 0) => `${d.img.length}:${d.img.slice(-40)}:${d.px.tone}:${Math.min(100, d.px.blur + extra)}`;
export const cooked = (d, extra) => done.get(key(d, extra)) || null;
/** Paints the photo once per setting and keeps the last few results. */
export async function cook(d, extra = 0) {
  const k = key(d, extra);
  if (done.has(k)) return done.get(k);
  const blur = Math.min(100, d.px.blur + extra);
  let out = d.img;
  if (blur || d.px.tone !== "none") {
    const i = await picture(d.img);
    const c = grade(soften(shrink(i, Math.min(1080, i.naturalWidth), i.naturalHeight / i.naturalWidth), blur), d.px.tone);
    out = c.toDataURL("image/jpeg", 0.88);
  }
  if (done.size > 24) done.delete(done.keys().next().value);
  done.set(k, out);
  return out;
}
/** Whether a photo is light enough for dark words. */
export async function isLight(src) {
  const c = shrink(await picture(src), 24), a = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  let s = 0;
  for (let i = 0; i < a.length; i += 4) s += 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2];
  return s / (a.length / 4) > 178;
}
/** The way a cover background is cropped, in page units, for the pieces drawn by hand. */
export { picture };
