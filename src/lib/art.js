// Cover drawings, generated from a page's own colours. Literal colours only, so the same drawing works in PDF and images.
import { LOOKS } from "./doc.js";

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => {
  const [x, y] = [rgb(a), rgb(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
};
const W = 800, H = 320;
const wavePath = (y, amp, len, ph, close) => {
  let d = `M0 ${y + amp * Math.sin(ph)}`;
  for (let x = 20; x <= W; x += 20) d += `L${x} ${(y + amp * Math.sin(ph + (x / len) * Math.PI * 2)).toFixed(1)}`;
  return close ? d + `L${W} ${H}L0 ${H}Z` : d;
};

const draw = {
  // Straight ruled lines that turn into waves as the writing goes on.
  lines: ({ bg, accent }) =>
    Array.from({ length: 13 }, (_, i) => {
      let d = `M${W} ${34 + i * 21}`;
      for (let x = W - 16; x >= 0; x -= 16) {
        const t = 1 - x / W;
        const env = Math.max(0, t - 0.18) ** 1.5;
        d += `L${x} ${(34 + i * 21 + env * 46 * Math.sin(t * 8 + i * 0.32)).toFixed(1)}`;
      }
      return `<path d="${d}" fill="none" stroke="${mix(bg, accent, 0.28 + 0.6 * (i / 12))}" stroke-width="2.4" stroke-linecap="round"/>`;
    }).join(""),
  moon: ({ bg, accent, ink, dark }) =>
    `<circle cx="236" cy="104" r="46" fill="${accent}"/>` +
    [[60, 40], [150, 210], [420, 62], [560, 120], [690, 48], [640, 190], [330, 40]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 2 ? 2 : 3}" fill="${mix(bg, ink, 0.6)}"/>`).join("") +
    [[214, 26, 720, 0.6, 0.2], [246, 24, 560, 2.6, 0.34], [282, 16, 640, 4.4, dark ? 0.5 : 0.55]].map(([y, a, l, p, t]) => `<path d="${wavePath(y, a, l, p, true)}" fill="${mix(bg, accent, t)}"/>`).join(""),
  stairs: ({ bg, accent }) =>
    Array.from({ length: 7 }, (_, i) => `<rect x="${W - 130 - i * 104}" y="${262 - i * 32}" width="112" height="${H}" rx="8" fill="${mix(bg, accent, 0.16 + i * 0.11)}"/>`).join("") +
    `<path d="M62 70V22l34 13-34 13" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  path: ({ bg, accent }) => {
    const d = "M700 340C640 250 760 220 600 190S330 196 330 140 520 96 420 56 250 30 250-20";
    return `<path d="${wavePath(150, 14, 900, 1, true)}" fill="${mix(bg, accent, 0.12)}"/><path d="${d}" fill="none" stroke="${mix(bg, accent, 0.5)}" stroke-width="46" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${bg}" stroke-width="4" stroke-dasharray="20 18" stroke-linecap="round"/>`;
  },
  window: ({ bg, accent }) =>
    [0, 1, 2].map((i) => {
      const x = 178 + i * 158;
      return `<path d="M${x} 320V132a64 64 0 0 1 128 0V320Z" fill="${mix(bg, accent, [0.18, 0.34, 0.24][i])}"/><path d="M${x} 236c40-26 88 18 128-8V320H${x}Z" fill="${mix(bg, accent, [0.42, 0.72, 0.52][i])}"/>`;
    }).join(""),
  stack: ({ bg, accent }) =>
    [[-11, 0.2], [6, 0.38], [-2, 0]].map(([r, t], i) => `<g transform="rotate(${r} 400 210)"><rect x="286" y="62" width="228" height="300" rx="16" fill="${i === 2 ? mix(bg, "#ffffff", 0.72) : mix(bg, accent, t)}"/>${i === 2 ? [0, 1, 2, 3, 4].map((j) => `<rect x="${j % 2 ? 354 : 318}" y="${104 + j * 36}" width="${j % 2 ? 128 : 164}" height="9" rx="4.5" fill="${mix(bg, accent, j ? 0.38 : 0.9)}"/>`).join("") : ""}</g>`).join(""),
  wave: ({ bg, accent }) =>
    [0, 1, 2, 3, 4].map((i) => `<path d="${wavePath(90 + i * 48, 22 - i * 2, 460 + i * 60, i * 1.3, true)}" fill="${mix(bg, accent, 0.14 + i * 0.17)}"/>`).join(""),
  sun: ({ bg, accent }) =>
    [210, 162, 114, 66].map((r, i) => `<path d="M${400 - r} 262a${r} ${r} 0 0 1 ${r * 2} 0Z" fill="${mix(bg, accent, 0.13 + i * 0.2)}"/>`).join("") +
    [0, 1, 2].map((i) => `<path d="M${130 + i * 70} ${278 + i * 15}H${670 - i * 70}" stroke="${mix(bg, accent, 0.62 - i * 0.16)}" stroke-width="5" stroke-linecap="round"/>`).join(""),
};

export function artSVG(kind, look, { fit = "slice" } = {}) {
  const l = LOOKS[look] || LOOKS.white;
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid ${fit}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" fill="${mix(l.bg, l.accent, l.dark ? 0.07 : 0.09)}"/>${(draw[kind] || draw.lines)(l)}</svg>`;
}
