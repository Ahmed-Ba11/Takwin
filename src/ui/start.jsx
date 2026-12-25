import { useState } from "react";
import { Sheet } from "glisse";
import { PageView, move, store } from "./bits.jsx";
import { STYLES, TEMPLATES, newDoc } from "../lib/doc.js";
import { sample } from "../lib/samples.js";

export const openDoc = (id, el) => move(`/w/${id}`, el);
/** iPhones open the keyboard only during a tap, and the editor comes later: a hidden field holds it open until then. */
function holdKeyboard() {
  const f = document.createElement("input");
  f.id = "hold-keyboard";
  f.setAttribute("aria-hidden", "true");
  f.style.cssText = "position:fixed;top:0;right:0;width:1px;height:1px;opacity:0;border:0;padding:0;font-size:16px";
  document.body.append(f);
  f.focus({ preventScroll: true });
  setTimeout(() => f.remove(), 4000);
}
export async function start(type = "blank", style, el) {
  if (type === "blank") holdKeyboard();
  navigator.storage?.persist?.().catch(() => {});
  openDoc((await store.create(newDoc(type, style))).id, el);
}
export const SAMPLES = Object.fromEntries(Object.keys(STYLES).map((k) => [k, sample(k)]));

/** Every design with real words in it. */
export function Gallery({ onPick, className = "" }) {
  return (
    <ul className={`gallery ${className}`}>
      {Object.entries(STYLES).map(([k, st], i) => (
        <li key={k} style={{ "--i": i }}>
          <button type="button" onClick={(e) => onPick(k, e.currentTarget.querySelector(".page"))}><PageView doc={SAMPLES[k]} aria-hidden="true" /><span>{st.name}</span></button>
        </li>
      ))}
    </ul>
  );
}
export function NewSheet({ open, onOpenChange }) {
  const [type, setType] = useState("blank");
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="كتابة جديدة" closeButton className="wide-sheet">
      <h3 className="step-h">ماذا ستكتب؟</h3>
      <div className="kinds">{Object.entries(TEMPLATES).map(([k, t]) => <button key={k} type="button" aria-pressed={type === k} onClick={() => setType(k)}>{t.name}</button>)}</div>
      <h3 className="step-h">اختر شكلها <small>وتستطيع تغييره لاحقًا</small></h3>
      <Gallery onPick={(style, el) => start(type, style, el)} />
    </Sheet>
  );
}
