// Arabic text helpers: direction, digits, counting, dates.
export const direction = (text) => (/[\u0600-\u06ff]/.test(text) ? "rtl" : /[A-Za-z]/.test(text) ? "ltr" : "rtl");

const AR = "٠١٢٣٤٥٦٧٨٩";
export const localDigits = (v, dir = "rtl") => (dir === "ltr" ? String(v) : String(v).replace(/\d/g, (d) => AR[d]));

export const countWords = (s) => (String(s || "").match(/[\p{L}\p{M}\p{N}ـ]+/gu) || []).length;

/** «كلمة واحدة / كلمتان / ٣ كلمات / ١١ كلمة» */
export function plural(n, one, two, few, many) {
  if (n === 1) return one;
  if (n === 2) return two;
  const m = n % 100;
  return `${localDigits(n)} ${m >= 3 && m <= 10 ? few : many}`;
}
export const wordsLabel = (n) => (n === 0 ? "لا كلمات بعد" : plural(n, "كلمة واحدة", "كلمتان", "كلمات", "كلمة"));
export const readingLabel = (words) => {
  const n = Math.max(1, Math.round(words / 200));
  return "قراءة " + plural(n, "دقيقة", "دقيقتين", "دقائق", "دقيقة");
};

export function relativeTime(ts, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 45) return "الآن";
  const m = Math.round(s / 60);
  if (m < 60) return "قبل " + plural(m, "دقيقة", "دقيقتين", "دقائق", "دقيقة");
  const h = Math.round(m / 60);
  if (h < 24) return "قبل " + plural(h, "ساعة", "ساعتين", "ساعات", "ساعة");
  const d = Math.round(h / 24);
  if (d < 30) return "قبل " + plural(d, "يوم", "يومين", "أيام", "يومًا");
  return longDate(ts);
}
export const longDate = (ts) =>
  new Date(ts).toLocaleDateString("ar-u-nu-arab-ca-gregory", { year: "numeric", month: "long", day: "numeric" });

const isWord = (c) => /[\p{L}\p{M}\p{N}_ـ]/u.test(c);
/** The word around an offset, or null when the caret touches no word. */
export function wordAt(text, pos) {
  let a = pos, b = pos;
  while (a > 0 && isWord(text[a - 1])) a--;
  while (b < text.length && isWord(text[b])) b++;
  return a === b ? null : [a, b];
}
/** The sentence around an offset, without the spaces around it. */
export function sentenceAt(text, pos) {
  let a = 0;
  let b = text.length;
  const re = /[.!?؟…]+["»”)]*(?=\s|$)|\n/g;
  let m;
  while ((m = re.exec(text))) {
    const end = m.index + m[0].length;
    if (end < pos) a = end;
    else {
      b = end;
      break;
    }
  }
  while (a < b && /\s/.test(text[a])) a++;
  while (b > a && /\s/.test(text[b - 1])) b--;
  return a === b ? null : [a, b];
}
export const sentences = (text) =>
  (String(text || "").match(/[^.!?؟…\n]+[.!?؟…]*["»”)]*/g) || []).map((s) => s.trim()).filter((s) => countWords(s) > 2);

export const escapeHTML = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function fileName(title, ext) {
  const clean = String(title || "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  return `${clean || "تكوين"}.${ext}`;
}
