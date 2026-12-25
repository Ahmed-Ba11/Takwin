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
export const SIZES = { xs: "أصغر", s: "صغير", l: "كبير", xl: "أكبر", xxl: "ضخم" };
export const FONTS = { sans: "ثمانية", serif: "ثمانية العناوين", naskh: "نسخ", ruqaa: "رقعة", messiri: "مسيري" };
export const ALIGNS = { start: "بداية السطر", center: "وسط", end: "نهاية السطر", justify: "ضبط" };
export const SPACING = { tight: "متقارب", loose: "واسع" };
export const RULES = { line: "خط", dots: "نقاط", star: "زخرفة" };
export const WIDTHS = { full: "كامل", half: "متوسط", small: "صغير" };

/* ---------- The page ---------- */
export const LOOKS = {
  paper: { name: "ورق", bg: "#fbf7ee", ink: "#26231c", soft: "#6d675a", accent: "#8f5a24", line: "#e6dfcf", fill: "#f3ecdc" },
  white: { name: "نقي", bg: "#ffffff", ink: "#1a1c1f", soft: "#62666d", accent: "#1c5fc4", line: "#e4e6ea", fill: "#f3f5f8" },
  olive: { name: "زيتون", bg: "#eef2e6", ink: "#1f2b1c", soft: "#586552", accent: "#466b2c", line: "#d3dcc5", fill: "#e2e9d5" },
  sea: { name: "بحر", bg: "#e7f1f3", ink: "#10303a", soft: "#4a6771", accent: "#136a80", line: "#c8dde2", fill: "#d8e8ec" },
  rose: { name: "ورد", bg: "#fbeeec", ink: "#3b1c22", soft: "#7c5a5f", accent: "#a73a50", line: "#efd6d4", fill: "#f6e2df" },
  lavender: { name: "خزامى", bg: "#f1eef9", ink: "#292241", soft: "#645d7c", accent: "#5f49a8", line: "#dcd6ee", fill: "#e7e1f5" },
  sand: { name: "رمل", bg: "#f2e4cb", ink: "#38290f", soft: "#66542f", accent: "#864a0c", line: "#e0cda9", fill: "#e9d8b8" },
  ink: { name: "حبر", bg: "#17233d", ink: "#f0eee6", soft: "#a9b3c8", accent: "#9cc0ff", line: "#2e3d5e", fill: "#22314f", dark: true },
  night: { name: "ليل", bg: "#141518", ink: "#ece9e2", soft: "#a19e96", accent: "#e6b86a", line: "#303238", fill: "#212328", dark: true },
};
export const HEADS = { plain: "بسيط", center: "في الوسط", cover: "غلاف", band: "شريط لون" };
export const ARTS = { lines: "سطور", moon: "ليل وتلال", stairs: "درج", path: "طريق", window: "نافذة", stack: "أوراق", wave: "موج", sun: "شروق" };
export const TEXT_SIZES = { s: "صغير", m: "متوسط", l: "كبير" };

const D = (look, hd, tf, bf, art, sz = "m") => ({ look, hd, tf, bf, art, sz });
const b = (k, ph, o) => ({ k, r: [], ph, ...o });

/** Starting points: a look plus empty paragraphs that say what belongs where. Prompts are never exported. */
export const TEMPLATES = {
  blank: { name: "صفحة فارغة", hint: "ابدأ كما تريد", kind: "نص", design: D("white", "plain", "sans", "sans", "lines"), title: "العنوان", blocks: [b("p", "اكتب هنا…")] },
  story: {
    name: "قصة", hint: "بداية ومشهد ونهاية", kind: "قصة", design: D("ink", "cover", "serif", "naskh", "moon", "l"), title: "عنوان القصة",
    blocks: [b("lead", "جملة تفتح القصة وتشدّ القارئ"), b("p", "أين ومتى بدأ كل شيء؟"), { k: "hr", v: "star" }, b("p", "ما الذي تغيّر؟"), b("pull", "أهم جملة في القصة"), b("p", "كيف انتهت؟")],
  },
  article: {
    name: "مقال", hint: "فكرة تشرحها وتدعمها", kind: "مقال", design: D("paper", "plain", "serif", "sans", "lines"), title: "عنوان المقال",
    blocks: [b("lead", "الفكرة كلها في سطرين"), b("h1", "النقطة الأولى"), b("p", "اشرحها بمثال"), b("quote", "اقتباس يدعم الفكرة"), b("h1", "النقطة الثانية"), b("p", "اشرحها"), b("h1", "الخلاصة"), b("p", "ما الذي تريد أن يبقى مع القارئ؟")],
  },
  experience: {
    name: "تجربة", hint: "ما جرّبته وما خرجت به", kind: "تجربة", design: D("sea", "band", "sans", "sans", "window"), title: "تجربتي مع…",
    blocks: [b("lead", "ماذا جرّبت؟ ولماذا؟"), b("h1", "ما أعجبني"), b("box", "نقطة أعجبتك", { tn: "green" }), b("h1", "ما لم يعجبني"), b("box", "نقطة لم تعجبك", { tn: "red" }), b("h1", "هل أنصح بها؟"), b("p", "رأيك في جملة أو جملتين")],
  },
  steps: {
    name: "شرح بخطوات", hint: "طريقة عمل من البداية للنهاية", kind: "شرح", design: D("olive", "plain", "sans", "sans", "stairs"), title: "كيف…",
    blocks: [b("lead", "ماذا سيتعلّم القارئ؟"), b("h1", "ما تحتاجه"), b("check", "أداة أو معلومة"), b("h1", "الخطوات"), b("step", "الخطوة الأولى"), b("step", "الخطوة التالية"), b("step", "الخطوة الأخيرة"), b("box", "نصيحة أو تنبيه", { tn: "yellow" })],
  },
  moment: {
    name: "موقف", hint: "حدث قصير ترك أثرًا", kind: "موقف", design: D("rose", "center", "ruqaa", "naskh", "sun", "l"), title: "عنوان الموقف",
    blocks: [b("p", "ماذا حدث؟", { al: "center" }), b("pull", "الجملة التي بقيت في بالك"), b("p", "ماذا تعلّمت منه؟", { al: "center" })],
  },
  summary: {
    name: "ملخّص", hint: "كتاب أو درس أو اجتماع", kind: "ملخّص", design: D("lavender", "band", "sans", "sans", "stack"), title: "ملخّص…",
    blocks: [b("lead", "عمّ يتحدث؟"), b("h1", "أهم النقاط"), b("ul", "النقطة الأولى"), b("ul", "النقطة الثانية"), b("stat", "٧٠٪ رقم يستحق الذكر"), b("h1", "ما سأفعله"), b("check", "إجراء واحد")],
  },
  cards: {
    name: "بطاقات مراجعة", hint: "سؤال وجواب تقلبها وتحفظ", kind: "بطاقات", design: D("sand", "center", "messiri", "sans", "path"), title: "موضوع المراجعة",
    blocks: [b("q", "السؤال الأول"), b("a", "جوابه"), b("q", "السؤال الثاني"), b("a", "جوابه")],
  },
};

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
    const a = src.a && safeHref(src.a);
    if (a) r.a = a;
    const last = out.at(-1);
    if (last && sameMarks(last, r)) last.t += t;
    else out.push(r);
  }
  return out;
}
const sameMarks = (x, y) => ["b", "i", "u", "s", "c", "h", "z", "f", "a"].every((k) => x[k] === y[k]);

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

export function cleanDesign(d, base = DEFAULT_DESIGN) {
  const o = d && typeof d === "object" ? d : {};
  const out = {
    look: pick(LOOKS, o.look) || base.look,
    hd: pick(HEADS, o.hd) || base.hd,
    tf: pick(FONTS, o.tf) || base.tf,
    bf: pick(FONTS, o.bf) || base.bf,
    art: pick(ARTS, o.art) || base.art,
    sz: pick(TEXT_SIZES, o.sz) || base.sz,
  };
  const img = safeImage(o.img);
  if (img) out.img = img;
  return out;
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
  };
}

export const newDoc = (type = "blank") => cleanDoc({ type, design: TEMPLATES[type].design, blocks: TEMPLATES[type].blocks });

/* ---------- Reading ---------- */
export const runsText = (r) => (r || []).map((x) => x.t).join("");
export const titleText = (d) => runsText(d.title).replace(/\s+/g, " ").trim();
export const docText = (d) => d.blocks.filter((x) => x.r).map((x) => runsText(x.r)).join("\n");
export const docWords = (d) => countWords(titleText(d)) + countWords(docText(d));
export const isEmptyDoc = (d) => !titleText(d) && !d.blocks.some((x) => x.k === "img" || runsText(x.r).trim());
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
