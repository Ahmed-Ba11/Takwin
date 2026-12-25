// Pen strokes for words: highlights, underlines and rings, drawn slightly uneven like a hand would.
const uri = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${body}</svg>`).replace(/'/g, "%27")}")`;
const st = (color, w, d, o = 1) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="${o}" vector-effect="non-scaling-stroke"/>`;
export const strokes = (soft, strong) => ({
  "--fx": strong,
  "--fx-soft": soft,
  "--fx-brush": uri(200, 60, `<path d="M4 17C40 9 120 12 196 7c3 6-3 9 1 15-4 5 2 10-2 16 2 5-1 9-3 13C130 55 60 50 7 54 2 49 7 44 3 38c4-6-2-12 1-21Z" fill="${soft}"/>`),
  "--fx-under": uri(200, 14, st(strong, 2.6, "M3 6C50 2 130 3 197 5 150 6 90 8 44 11")),
  "--fx-wave": uri(24, 8, `<path d="M0 4c4-5 8-5 12 0s8 5 12 0" fill="none" stroke="${strong}" stroke-width="2"/>`),
  "--fx-ring": uri(200, 80, st(strong, 2.4, "M58 9C108 0 190 6 195 38c4 30-60 38-108 36C40 72 2 62 5 38 8 14 62 6 128 8c24 1 40 5 52 11")),
  "--fx-rays": uri(26, 30, `<path d="M22 4 15 12M9 9l3 8M3 22l8 1" fill="none" stroke="${strong}" stroke-width="2.6" stroke-linecap="round"/>`),
  "--fx-box": uri(200, 60, st(strong, 2.4, "M5 6C60 3 140 7 196 4c-1 18 2 36 0 52C140 53 60 58 4 55 6 38 3 22 5 6Z")),
});
