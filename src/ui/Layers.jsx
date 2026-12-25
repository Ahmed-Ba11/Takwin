import { useRef, useState } from "react";
import { Glass } from "glisse";
import * as I from "./icons.jsx";
import { holdFocus } from "./bits.jsx";
import { CUTS, FONTS, LAYER_COLORS, LAYER_FILLS, PAGE_W } from "../lib/doc.js";
import { layerColor, layerInner, layerStyle } from "../lib/render.js";

const css = (s) => Object.fromEntries(s.split(";").map((x) => { const i = x.indexOf(":"); return [x.slice(0, i).replace(/-(\w)/g, (_, c) => c.toUpperCase()), x.slice(i + 1)]; }));

/** Free pieces over the page: drag to move; the round handle turns and resizes; two fingers do both. */
export default function Layers({ design, layers, pick, onPick, onChange, onRemove }) {
  const box = useRef(null);
  const act = useRef(null);
  const [guide, setGuide] = useState(false);
  const unit = () => box.current.clientWidth / PAGE_W;
  const begin = (e, i, mode) => {
    e.stopPropagation();
    e.preventDefault();
    onPick(i);
    const x = layers[i], u = unit(), home = box.current.getBoundingClientRect();
    if (act.current?.i === i && act.current.mode === "move" && mode === "move" && e.pointerType === "touch") {
      act.current = { ...act.current, mode: "pinch", x, second: e.pointerId, p: { [act.current.id]: act.current.now, [e.pointerId]: [e.clientX, e.clientY] } };
      const [a, b] = Object.values(act.current.p);
      Object.assign(act.current, { d0: Math.hypot(a[0] - b[0], a[1] - b[1]), a0: Math.atan2(b[1] - a[1], b[0] - a[0]) });
    } else {
      const c = [home.left + x.x * u, home.top + x.y * u];
      act.current = { i, mode, x, u, id: e.pointerId, from: [e.clientX, e.clientY], now: [e.clientX, e.clientY], c, d0: Math.hypot(e.clientX - c[0], e.clientY - c[1]), a0: Math.atan2(e.clientY - c[1], e.clientX - c[0]) };
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const turn = (a, d, ang) => {
    const k = Math.max(0.15, d / Math.max(12, a.d0));
    let r = a.x.r + ((ang - a.a0) * 180) / Math.PI;
    r = ((((r + 180) % 360) + 360) % 360) - 180;
    for (const s of [-180, -90, 0, 90, 180]) if (Math.abs(r - s) < 4) r = s;
    const w = Math.max(18, Math.min(440, a.x.w * k));
    return { w, r, ...(a.x.z && { z: Math.max(9, Math.min(150, (a.x.z * w) / a.x.w)) }) };
  };
  const move = (e) => {
    const a = act.current;
    if (!a) return;
    const p = [e.clientX, e.clientY];
    if (a.mode === "pinch") {
      a.p[e.pointerId] = p;
      const [m, n] = Object.values(a.p);
      return onChange(a.i, turn(a, Math.hypot(m[0] - n[0], m[1] - n[1]), Math.atan2(n[1] - m[1], n[0] - m[0])));
    }
    if (e.pointerId !== a.id) return;
    a.now = p;
    if (a.mode === "turn") return onChange(a.i, turn(a, Math.hypot(p[0] - a.c[0], p[1] - a.c[1]), Math.atan2(p[1] - a.c[1], p[0] - a.c[0])));
    let x = a.x.x + (p[0] - a.from[0]) / a.u;
    const y = Math.max(0, a.x.y + (p[1] - a.from[1]) / a.u);
    const mid = Math.abs(x - PAGE_W / 2) < 6;
    if (mid) x = PAGE_W / 2;
    setGuide(mid);
    onChange(a.i, { x: Math.max(-40, Math.min(PAGE_W + 40, x)), y });
  };
  const end = () => ((act.current = null), setGuide(false));
  const nudge = (e, i) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const x = layers[i];
    if (step) e.preventDefault(), onChange(i, { x: x.x + step[0] * (e.shiftKey ? 10 : 2), y: Math.max(0, x.y + step[1] * (e.shiftKey ? 10 : 2)) });
    if (e.key === "Delete" || e.key === "Backspace") e.preventDefault(), onRemove(i);
    if (e.key === "Escape") onPick(null);
  };
  return (
    <div className="p-ly live" ref={box}>
      {guide && <i className="guide" />}
      {layers.map((x, i) => (
        <div key={i} className="ly" data-t={x.t} data-on={pick === i || undefined} style={css(layerStyle(x))} role="button" tabIndex={0} aria-label={x.t === "text" ? `نص حر: ${x.s}` : "قطعة حرة"} aria-pressed={pick === i}
          onPointerDown={(e) => begin(e, i, "move")} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onKeyDown={(e) => nudge(e, i)} onFocus={() => pick !== i && onPick(i)}>
          <div className="flat" dangerouslySetInnerHTML={{ __html: layerInner(design, x) }} />
          {pick === i && (
            <>
              <span className="ly-frame" />
              <button type="button" className="ly-x" aria-label="حذف القطعة" onPointerDown={(e) => e.stopPropagation()} onClick={() => onRemove(i)}><I.Close /></button>
              <span className="ly-turn" onPointerDown={(e) => begin(e, i, "turn")} onPointerMove={move} onPointerUp={end} onPointerCancel={end}><I.Shuffle /></span>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/** Options of the chosen piece. */
export function LayerBar({ design, x, onChange, onFront, onCopy, onRemove, onDone }) {
  return (
    <Glass variant="regular" className="selbar layerbar" role="region" aria-label="خيارات القطعة">
      <div className="sel-top" {...holdFocus}>
        <strong>{x.t === "text" ? "كلام حر" : x.t === "img" ? "صورة" : "شكل"}</strong>
        <button type="button" className="mini" aria-label="انقلها للأمام" title="انقلها للأمام" onClick={onFront}><I.Front /></button>
        <button type="button" className="mini" aria-label="كرّرها" title="كرّرها" onClick={onCopy}><I.Copy /></button>
        <button type="button" className="mini danger" aria-label="احذفها" title="احذفها" onClick={onRemove}><I.Trash /></button>
        <button type="button" className="mini done" onClick={onDone}>تم</button>
      </div>
      {x.t === "text" && (
        <>
          <textarea rows={Math.min(3, x.s.split("\n").length)} aria-label="الكلام" value={x.s} onChange={(e) => onChange({ s: e.target.value })} onFocus={(e) => x.s === "اكتب هنا" && e.target.select()} />
          <div className="pick-row" {...holdFocus}>{Object.entries(FONTS).map(([k, n]) => <button type="button" className="pick" key={k} aria-pressed={x.f === k} onClick={() => onChange({ f: k })}><span data-face={k}>{n}</span></button>)}</div>
          <div className="pick-row" {...holdFocus}>{Object.entries(LAYER_FILLS).map(([k, n]) => <button type="button" className="pick" key={k} aria-pressed={(x.p || "none") === k} onClick={() => onChange({ p: k })}>{n}</button>)}</div>
        </>
      )}
      {x.t === "img" && <div className="pick-row" {...holdFocus}>{Object.entries(CUTS).map(([k, n]) => <button type="button" className="pick" key={k} aria-pressed={x.v === k} onClick={() => onChange({ v: k })}>{n}</button>)}</div>}
      {x.t !== "img" && !["tape", "glass"].includes(x.v) && (
        <div className="pick-row" {...holdFocus}>{Object.entries(LAYER_COLORS).map(([k, n]) => <button type="button" className="pick" key={k} aria-label={n} title={n} aria-pressed={x.c === k} onClick={() => onChange({ c: k })}><i className="sw" style={{ background: layerColor(design, k) }} /></button>)}</div>
      )}
    </Glass>
  );
}
