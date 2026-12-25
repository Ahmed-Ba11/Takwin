// The document: a flat list of paragraphs, each with a style (k), paragraph options and formatted runs.
// Everything here is pure, so it is also the gate for untrusted input (shared links, backup files).
import { countWords } from "./text.js";

/* ---------- Paragraph styles ---------- */
export const KINDS = {
  p: "نص",
  lead: "مقدّمة",
  h1: "عنوان",
  h2: "عنوان فرعي",
  quote: "اقتباس",
  pull: "جملة بارزة",
  box: "مربّع",
  stat: "رقم بارز",
  ul: "نقاط",
  ol: "أرقام",
  step: "خطوات",
  check: "مهام",
  q: "سؤال",
  a: "جواب",
  note: "ملاحظة صغيرة",
};
export const LISTS = new Set(["ul", "ol", "step", "check"]);
/** What Enter gives after each style: the same one, or back to plain text. */
export const NEXT = { ul: "ul", ol: "ol", step: "step", check: "check", box: "box", quote: "quote", q: "a", a: "a", p: "p" };
export const nextKind = (k) => NEXT[k] || "p";

/* ---------- Options, all by name. Raw CSS never enters a document. ---------- */
export const COLORS = { red: "أحمر", orange: "برتقالي", yellow: "ذهبي", green: "أخضر", blue: "أزرق", violet: "بنفسجي", gray: "رمادي" };
export const SIZES = { xs: "أصغر", s: "صغير", l: "كبير", xl: "أكبر", xxl: "ضخم", max: "عملاق" };
export const FONTS = {
  sans: "ثمانية", serif: "ثمانية العناوين", naskh: "نسخ", amiri: "أميري", kufi: "كوفي", messiri: "مسيري", ruqaa: "رقعة",
  gulzar: "فارسي", rakkas: "رقّاص", lalezar: "لاله زار", marhey: "مرحى", hand: "خط اليد",
};
/** Treatments for words: each works on its own or with a highlight colour. */
export const EFFECTS = {
  pen: "قلم تظليل", brush: "فرشاة", under: "خط يدوي", wave: "متموّج", ring: "دائرة", box: "إطار",
  rays: "لفت نظر", glass: "زجاج", solid: "معكوس", shade: "ظل", glow: "توهّج", hollow: "مفرّغ",
};
export const ALIGNS = { start: "بداية السطر", center: "وسط", end: "نهاية السطر", justify: "ضبط" };
export const SPACING = { tight: "متقارب", loose: "واسع" };
export const RULES = { line: "خط", dots: "نقاط", star: "زخرفة" };
export const WIDTHS = { full: "كامل", half: "متوسط", small: "صغير" };

/* ---------- The page ---------- */
/** Colour sets. deep/on: the dark surface and what is written on it. g: the three colours of soft backgrounds. */
const L = (name, bg, ink, soft, accent, line, fill, deep, on, g, dark) => ({ name, bg, ink, soft, accent, line, fill, deep, on, g, ...(dark && { dark }) });
export const LOOKS = {
  paper: L("ورق", "#f6f4ee", "#2b261c", "#605a4e", "#605030", "#ddd9d0", "#ebe7e0", "#473f2d", "#f8f4eb", ["#e9dfca", "#f4f1e9", "#d3cfb5"]),
  white: L("نقي", "#ffffff", "#22272d", "#555c63", "#435467", "#d5dadf", "#e4e8ed", "#37414b", "#f8f4eb", ["#dce8f4", "#edf2f6", "#ccd4e5"]),
  sky: L("سماء", "#eef5fb", "#1b2832", "#4c5d6a", "#265878", "#cfdbe4", "#dfeaf2", "#294355", "#f8f4eb", ["#b6d2e7", "#e9f3fa", "#a7bfdc"]),
  olive: L("زيتون", "#f3f5ed", "#25281a", "#595d4a", "#4f5824", "#d8dbce", "#e7e9de", "#3d4327", "#f8f4eb", ["#d0d7b8", "#f0f3e8", "#b5c8a7"]),
  forest: L("غابة", "#eef7f2", "#1b2a22", "#4d6055", "#275f44", "#d0ddd5", "#dfebe4", "#2a4737", "#f8f4eb", ["#a7c7b5", "#e9f4ee", "#8cb7aa"]),
  sea: L("بحر", "#edf6f7", "#182a2c", "#495f62", "#165d64", "#cedcde", "#ddebec", "#24464a", "#f8f4eb", ["#b4d7db", "#e7f4f5", "#9ec5d2"]),
  rose: L("ورد", "#fbf2f2", "#312223", "#695557", "#734248", "#e4d5d6", "#f1e4e5", "#53373a", "#f8f4eb", ["#eecccf", "#faeeef", "#e0bab5"]),
  wine: L("عنّابي", "#fdf1f1", "#342022", "#6d5355", "#7b3d44", "#e6d4d5", "#f4e3e4", "#583437", "#f8f4eb", ["#d3aaac", "#fdeded", "#c69791"]),
  peach: L("مشمش", "#fbf2ed", "#322319", "#6a5649", "#754522", "#e4d6cd", "#f2e5dd", "#543926", "#f8f4eb", ["#f1d0bb", "#faefe7", "#dec0a0"]),
  sand: L("رمل", "#f8f3ec", "#2d2517", "#645947", "#694d17", "#e0d8cc", "#eee7dc", "#4d3d22", "#f8f4eb", ["#e4d2b4", "#f7f0e6", "#cdc39c"]),
  lavender: L("خزامى", "#f4f3fb", "#272431", "#5c586a", "#554a76", "#dad7e4", "#e8e6f1", "#413b54", "#f8f4eb", ["#d4ceeb", "#f1effa", "#cab9d9"]),
  gray: L("رمادي", "#f5f4f3", "#272624", "#5c5b58", "#56524b", "#dad9d7", "#e8e8e6", "#413f3b", "#f8f4eb", ["#d6d4cf", "#f2f1ef", "#c5c2bd"]),
  ink: L("حبر", "#1b2536", "#f0ece4", "#adb5c1", "#b3c9ec", "#364254", "#293344", "#0f1725", "#f0ece4", ["#314360", "#222d3f", "#41405e"], true),
  night: L("ليل", "#1c1914", "#f0ece4", "#bcb3a7", "#ddc3a0", "#37332e", "#292621", "#0e0c08", "#f0ece4", ["#3a342c", "#24201b", "#32373e"], true),
};
/** What lies behind the text. Simple on purpose: the words are the design. */
export const BACKS = { plain: "سادة", grain: "ورق", mist: "تدرّج", glow: "ضوء", folds: "طيّات", grid: "مربّعات", dots: "نقاط", arch: "قوس", photo: "صورتك" };
/** What holds the text. */
export const FRAMES = { open: "بلا إطار", glass: "زجاج", pane: "لوح زجاج", cards: "بطاقتان", sheet: "ورقة", torn: "ورق ممزّق", line: "إطار رفيع" };
/** Frames whose words sit on paper of the page's own colour. */
export const PAPER = new Set(["sheet", "torn", "cards"]);
/** How the title is shown. */
export const HEADS = { plain: "بسيط", center: "في الوسط", big: "عريض", mark: "مظلّل", rule: "بين خطّين", label: "شريط لاصق", glass: "زجاجي" };
export const TEXT_SIZES = { s: "صغير", m: "متوسط", l: "كبير" };

/** Everything about the writer's own photo and how the words sit on it. Numbers are 0–100. */
export const TONES = { none: "الأصل", mono: "أبيض وأسود", film: "سينما", warm: "دافئ", cool: "بارد", fade: "باهت" };
export const PHOTO = { tone: "none", dim: 26, blur: 0, op: 100, vg: 20, gr: 0, bars: 0, y: 50, to: 100, sh: 30 };
export const PHOTO_MOODS = {
  clear: { name: "صافية", px: {} },
  cinema: { name: "سينما", px: { tone: "film", dim: 34, vg: 70, gr: 40, bars: 1 } },
  dream: { name: "حالمة", px: { tone: "warm", dim: 16, blur: 34, vg: 0, gr: 30 } },
  mist: { name: "ضبابية", px: { tone: "fade", dim: 18, blur: 70, vg: 0 } },
  noir: { name: "أبيض وأسود", px: { tone: "mono", dim: 34, vg: 50, gr: 60 } },
  evening: { name: "ليلية", px: { tone: "cool", dim: 58, vg: 60 } },
  veil: { name: "خفيفة", px: { op: 32, dim: 0, vg: 0, sh: 0 } },
};
const D = (look, bg, fr, hd, tf, bf = "sans", sz = "m") => ({ look, bg, fr, hd, tf, bf, sz });
/** Ready-made designs: one choice for each of the options above, all of which stay editable. */
export const STYLES = {
  calm: { name: "هادئ", design: D("paper", "grain", "open", "plain", "serif") },
  glass: { name: "زجاج", design: D("peach", "glow", "glass", "big", "serif") },
  breeze: { name: "نسيم", design: D("sky", "mist", "open", "center", "serif") },
  night: { name: "قبل النوم", design: D("ink", "grain", "open", "plain", "serif") },
  morning: { name: "صباح", design: D("sand", "mist", "open", "plain", "serif") },
  twofold: { name: "بطاقتان", design: D("forest", "folds", "cards", "plain", "serif") },
  frosted: { name: "عنوان زجاجي", design: D("lavender", "glow", "open", "glass", "serif") },
  collage: { name: "كولاج", design: D("olive", "folds", "torn", "label", "ruqaa") },
  rose: { name: "وردي", design: D("rose", "mist", "open", "center", "serif") },
  wide: { name: "عريض", design: D("gray", "grain", "open", "big", "serif") },
  pane: { name: "لوح زجاج", design: D("sea", "glow", "pane", "center", "serif") },
  notebook: { name: "كرّاسة", design: D("white", "grid", "open", "mark", "sans") },
  letter: { name: "رسالة", design: D("wine", "folds", "sheet", "rule", "amiri", "naskh") },
  bright: { name: "بداية يوم", design: D("peach", "mist", "open", "big", "serif") },
  steps: { name: "خطوات", design: D("olive", "grain", "open", "mark", "sans") },
  arch: { name: "قوس", design: D("rose", "arch", "open", "center", "amiri", "amiri", "l") },
  dusk: { name: "مساء", design: D("ink", "glow", "glass", "plain", "serif") },
  idea: { name: "فكرة", design: D("white", "plain", "open", "center", "serif") },
  list: { name: "قائمة", design: D("lavender", "mist", "pane", "plain", "sans") },
  frame: { name: "إطار", design: D("sand", "grain", "line", "center", "ruqaa", "naskh") },
  leaf: { name: "أخضر هادئ", design: D("forest", "mist", "open", "plain", "amiri", "naskh") },
  dots: { name: "بطاقة", design: D("sky", "dots", "sheet", "mark", "kufi") },
  photo: { name: "على صورتك", design: D("night", "photo", "glass", "big", "serif") },
};

const b = (k, ph, o) => ({ k, r: [], ph, ...o });
/** Starting points: empty paragraphs that say what belongs where. Prompts are never exported. */
export const TEMPLATES = {
  blank: { name: "صفحة فارغة", kind: "نص", design: STYLES.calm.design, title: "العنوان", blocks: [b("p", "اكتب هنا…")] },
  story: {
    name: "قصة", kind: "قصة", design: STYLES.night.design, title: "عنوان القصة",
    blocks: [b("lead", "جملة تفتح القصة"), b("p", "أين ومتى بدأ كل شيء؟"), { k: "hr", v: "dots" }, b("p", "ما الذي تغيّر؟"), b("pull", "أهم جملة في القصة"), b("p", "كيف انتهت؟")],
  },
  article: {
    name: "مقال", kind: "مقال", design: STYLES.wide.design, title: "عنوان المقال",
    blocks: [b("lead", "الفكرة كلها في سطرين"), b("h1", "النقطة الأولى"), b("p", "اشرحها بمثال"), b("quote", "اقتباس يدعم الفكرة"), b("h1", "الخلاصة"), b("p", "ما الذي تريد أن يبقى مع القارئ؟")],
  },
  experience: {
    name: "تجربة", kind: "تجربة", design: STYLES.breeze.design, title: "تجربتي مع…",
    blocks: [b("lead", "ماذا جرّبت؟ ولماذا؟"), b("h1", "ما أعجبني"), b("ul", "نقطة أعجبتك"), b("h1", "ما لم يعجبني"), b("ul", "نقطة لم تعجبك"), b("h1", "هل أنصح بها؟"), b("p", "رأيك في جملة أو جملتين")],
  },
  steps: {
    name: "شرح بخطوات", kind: "شرح", design: STYLES.steps.design, title: "كيف…",
    blocks: [b("lead", "ماذا سيتعلّم القارئ؟"), b("h1", "ما تحتاجه"), b("check", "أداة أو معلومة"), b("h1", "الخطوات"), b("step", "الخطوة الأولى"), b("step", "الخطوة التالية"), b("step", "الخطوة الأخيرة"), b("box", "نصيحة أو تنبيه", { tn: "yellow" })],
  },
  moment: {
    name: "خاطرة", kind: "خاطرة", design: STYLES.morning.design, title: "عنوان الخاطرة",
    blocks: [b("p", "اكتب ما في بالك", { al: "center" })],
  },
  summary: {
    name: "ملخّص", kind: "ملخّص", design: STYLES.list.design, title: "ملخّص…",
    blocks: [b("lead", "عمّ يتحدث؟"), b("h1", "أهم النقاط"), b("ul", "النقطة الأولى"), b("ul", "النقطة الثانية"), b("stat", "٧٠٪ رقم يستحق الذكر"), b("h1", "ما سأفعله"), b("check", "إجراء واحد")],
  },
  cards: {
    name: "بطاقات مراجعة", kind: "بطاقات", design: STYLES.pane.design, title: "موضوع المراجعة",
    blocks: [b("q", "السؤال الأول"), b("a", "جوابه"), b("q", "السؤال الثاني"), b("a", "جوابه")],
  },
};

/* ---------- Free pieces laid over the first page ---------- */
export const SHAPES = { tape: "شريط لاصق", line: "خط", glass: "زجاج" };
export const CUTS = { plain: "عادية", round: "مدوّرة", arch: "قوس", polaroid: "بولارويد", torn: "ممزّقة" };
export const PAGE_W = 390;
const MAX_LAYERS = 24;

export const DEFAULT_DESIGN = TEMPLATES.blank.design;

/* ---------- Cleaning ---------- */
const has = (o, k) => typeof k === "string" && Object.hasOwn(o, k);
const pick = (o, v) => (has(o, v) ? v : undefined);
const MAX_TEXT = 100000;

export function safeHref(v) {
  const s = String(v || "").trim();
  if (!s || s.length > 2000) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(s)) return s;
  if (/^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(s)) return "https://" + s;
  return null;
}
export const safeImage = (v) =>
  typeof v === "string" && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null;

const FLAGS = ["b", "i", "u", "s"];
export function cleanRuns(runs) {
  const out = [];
  for (const raw of Array.isArray(runs) ? runs : []) {
    const src = typeof raw === "string" ? { t: raw } : raw;
    if (!src || typeof src !== "object") continue;
    const t = String(src.t ?? "").replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").slice(0, MAX_TEXT);
    if (!t) continue;
    const r = { t };
    for (const f of FLAGS) if (src[f]) r[f] = 1;
    if (has(COLORS, src.c)) r.c = src.c;
    if (has(COLORS, src.h)) r.h = src.h;
    if (has(SIZES, src.z)) r.z = src.z;
    if (has(FONTS, src.f)) r.f = src.f;
    if (has(EFFECTS, src.e)) r.e = src.e;
    const a = src.a && safeHref(src.a);
    if (a) r.a = a;
    const last = out.at(-1);
    if (last && sameMarks(last, r)) last.t += t;
    else out.push(r);
  }
  return out;
}
const sameMarks = (x, y) => ["b", "i", "u", "s", "c", "h", "z", "f", "e", "a"].every((k) => x[k] === y[k]);

export function cleanBlock(x) {
  if (!x || typeof x !== "object") return null;
  if (x.k === "hr") return { k: "hr", v: pick(RULES, x.v) || "line" };
  if (x.k === "img") {
    const src = safeImage(x.src);
    return src ? { k: "img", src, w: pick(WIDTHS, x.w) || "full", alt: String(x.alt || "").slice(0, 300) } : null;
  }
  const o = { k: pick(KINDS, x.k) || "p", r: cleanRuns(x.r) };
  if (has(ALIGNS, x.al) && x.al !== "start") o.al = x.al;
  if (has(COLORS, x.tn)) o.tn = x.tn;
  if (has(SPACING, x.sp)) o.sp = x.sp;
  if (o.k === "check" && x.ck) o.ck = 1;
  if (typeof x.ph === "string" && x.ph) o.ph = x.ph.slice(0, 80);
  return o;
}

const OLD_HEAD = { cover: "center", band: "mark" }; // version 6 names
export function cleanDesign(d, base = DEFAULT_DESIGN) {
  const o = d && typeof d === "object" ? d : {};
  const old = !!o.look && !o.bg;
  const from = old ? { ...base, bg: "grain", fr: "open" } : base;
  const img = safeImage(o.img);
  const out = {
    look: pick(LOOKS, o.look) || from.look,
    bg: pick(BACKS, o.bg) || (old && img ? "photo" : from.bg),
    fr: pick(FRAMES, o.fr) || (old && img ? "glass" : from.fr),
    hd: pick(HEADS, OLD_HEAD[o.hd] || o.hd) || from.hd,
    tf: pick(FONTS, o.tf) || from.tf,
    bf: pick(FONTS, o.bf) || from.bf,
    sz: pick(TEXT_SIZES, o.sz) || from.sz,
  };
  if (o.gl != null) out.gl = Math.round(num(o.gl, 0, 100, 50)); // how frosted the glass is
  if (img) Object.assign(out, { img, lit: o.lit ? 1 : 0, px: cleanPhoto(o.px) });
  return out;
}

function cleanPhoto(v) {
  const o = v && typeof v === "object" ? v : {};
  const out = { ...PHOTO };
  for (const k of Object.keys(PHOTO)) out[k] = k === "tone" ? pick(TONES, o.tone) || "none" : Math.round(num(o[k], k === "to" ? 30 : k === "op" ? 10 : 0, k === "bars" ? 1 : 100, PHOTO[k]));
  return out;
}
const num = (v, min, max, or) => (Number.isFinite(+v) && v !== null ? Math.round(Math.min(max, Math.max(min, +v)) * 10) / 10 : or);
/** x, y: the centre, w: the width, on a page 390 wide; r: degrees. */
export function cleanLayer(x) {
  if (!x || typeof x !== "object") return null;
  const o = { t: x.t, x: num(x.x, -60, 450, 195), y: num(x.y, -40, 20000, 200), w: num(x.w, 16, 460, 140), r: num(x.r, -180, 180, 0) };
  if (x.t === "text") {
    const s = String(x.s ?? "").replace(/\r/g, "").slice(0, 600);
    if (!s.trim()) return null;
    return { ...o, s, z: num(x.z, 9, 160, 26), f: pick(FONTS, x.f) || "serif", c: pick(LAYER_COLORS, x.c) || "ink", ...(has(LAYER_FILLS, x.p) && x.p !== "none" && { p: x.p }) };
  }
  if (x.t === "img") {
    const src = safeImage(x.src);
    return src && { ...o, src, a: num(x.a, 0.1, 10, 1), v: pick(CUTS, x.v) || "plain" };
  }
  return x.t === "shape" && has(SHAPES, x.v) ? { ...o, v: x.v, c: pick(LAYER_COLORS, x.c) || "accent" } : null;
}
export const LAYER_COLORS = { ink: "أساسي", accent: "مميّز", deep: "غامق", white: "أبيض", ...COLORS };
export const LAYER_FILLS = { none: "بلا خلفية", glass: "زجاج", tape: "شريط", solid: "لون" };

/* ---------- The cover: how a text looks from outside, before it is opened ---------- */
export const COVERS = { calm: "هادئ", bold: "عنوان كبير", glass: "زجاج", half: "نصفان", quote: "مقتطف", frame: "بين خطّين", photo: "صورتك", page: "الصفحة نفسها" };
function cleanCover(v) {
  if (!v || typeof v !== "object" || !has(COVERS, v.st)) return undefined;
  const img = safeImage(v.img);
  return { st: v.st, ...(has(LOOKS, v.look) && { look: v.look }), ...(v.sub && { sub: String(v.sub).slice(0, 160) }), ...(img && { img }) };
}
/** The writer's cover, or one made for the text from its design. */
export function coverOf(d) {
  const { design } = d;
  const photo = design.bg === "photo" && design.img;
  const c = d.cover || { st: photo ? "photo" : design.fr === "glass" || design.fr === "pane" || design.hd === "glass" ? "glass" : design.hd === "big" ? "bold" : design.fr === "cards" ? "half" : design.hd === "rule" || design.fr === "line" ? "frame" : "calm" };
  return { ...c, look: c.look || design.look, img: c.img || design.img || null };
}

export function cleanDoc(d) {
  const o = d && typeof d === "object" ? d : {};
  const type = pick(TEMPLATES, o.type) || "blank";
  const blocks = (Array.isArray(o.blocks) ? o.blocks : []).slice(0, 5000).map(cleanBlock).filter(Boolean);
  return {
    type,
    title: cleanRuns(typeof o.title === "string" ? [o.title] : o.title),
    by: String(o.by || "").slice(0, 80),
    design: cleanDesign(o.design, TEMPLATES[type].design),
    blocks: blocks.length ? blocks : [{ k: "p", r: [] }],
    layers: (Array.isArray(o.layers) ? o.layers : []).slice(0, MAX_LAYERS).map(cleanLayer).filter(Boolean),
    ...(cleanCover(o.cover) && { cover: cleanCover(o.cover) }),
  };
}

export const newDoc = (type = "blank", style) => cleanDoc({ type, design: (STYLES[style] || TEMPLATES[type]).design, blocks: TEMPLATES[type].blocks });

/* ---------- Reading ---------- */
export const runsText = (r) => (r || []).map((x) => x.t).join("");
export const titleText = (d) => runsText(d.title).replace(/\s+/g, " ").trim();
export const docText = (d) => d.blocks.filter((x) => x.r).map((x) => runsText(x.r)).join("\n");
export const docWords = (d) => countWords(titleText(d)) + countWords(docText(d));
export const isEmptyDoc = (d) => !titleText(d) && !d.layers?.length && !d.blocks.some((x) => x.k === "img" || runsText(x.r).trim());
export const excerpt = (d, n = 120) => {
  const s = d.blocks.filter((x) => x.r && !["h1", "h2"].includes(x.k)).map((x) => runsText(x.r)).join(" ").replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, s.lastIndexOf(" ", n)).trim() + "…" : s;
};
/** Without what the writer left empty: unanswered prompts, and dividers with nothing on one side. */
export function finished(d) {
  const kept = d.blocks.filter((x) => !x.r || runsText(x.r).trim());
  const out = [];
  for (const x of kept) if (x.k !== "hr" || (out.length && out.at(-1).k !== "hr")) out.push(x);
  while (out.at(-1)?.k === "hr") out.pop();
  return { ...d, blocks: out };
}
/** Numbers for ol and step paragraphs: a run of the same style counts up; anything else restarts it. */
export function numbering(blocks) {
  let n = 0, last = null;
  return blocks.map((x) => {
    if (x.k !== "ol" && x.k !== "step") return (last = x.k), (n = 0), 0;
    n = x.k === last ? n + 1 : 1;
    last = x.k;
    return n;
  });
}
export function flashcards(d) {
  const out = [];
  let cur = null;
  for (const x of d.blocks) {
    const t = runsText(x.r).trim();
    if (x.k === "q") t && out.push((cur = { q: t, a: "" }));
    else if (x.k === "a" && cur && t) cur.a += (cur.a ? "\n" : "") + t;
    else if (x.k !== "a") cur = null;
  }
  return out.filter((c) => c.a);
}
