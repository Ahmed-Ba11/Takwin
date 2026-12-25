import { useEffect, useRef } from "react";

// The background: ruled lines, as on paper, that write themselves in from the right and then move like calm water.
// It isn't marked as a glass backdrop: re-reading it every frame halves the frame rate, and Chromium bends it anyway.
// They lift slightly around the pointer. It rests when the page is hidden or motion is reduced.
const STOPS = [["#2f6b58", 0], ["#5a9b86", 0.45], ["#d3a24e", 1]];
export default function Lines() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c.getContext("2d");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w, h, dpr, stroke, raf = 0, t0 = performance.now(), last = 0;
    const p = { x: -999, y: -999, k: 0, on: 0 };
    const size = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      w = c.clientWidth;
      h = c.clientHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      stroke = ctx.createLinearGradient(w, 0, 0, h * 0.4);
      for (const [col, at] of STOPS) stroke.addColorStop(at, col);
      if (still) draw(t0 + 9000);
    };
    const draw = (now) => {
      const t = (now - t0) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = stroke;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      p.k += (p.on - p.k) * 0.08;
      const gap = w < 700 ? 30 : 36;
      const n = Math.ceil(h / gap) + 2;
      const step = w < 700 ? 14 : 20;
      for (let i = 0; i < n; i++) {
        const y0 = i * gap;
        const e = Math.min(1, Math.max(0, (t - 0.1 - i * 0.045) / 1.5));
        if (!e) continue;
        const reach = w * (1 - (1 - e) ** 3);
        ctx.globalAlpha = 0.1 + 0.3 * Math.max(0, Math.sin((i / n) * Math.PI * 1.15));
        ctx.lineWidth = i % 5 === 2 ? 2.2 : 1.3;
        ctx.beginPath();
        for (let s = 0; s <= reach + step; s += step) {
          const d = Math.min(s, reach);
          const x = w - d;
          const u = d / w;
          const env = 9 + 40 * u * u;
          let y = y0 + env * Math.sin(u * 5.2 + i * 0.21 - t * 0.33) * Math.sin(u * 2.1 + t * 0.12 + i * 0.05);
          const dx = x - p.x, dy = y - p.y, r2 = dx * dx + dy * dy;
          if (p.k > 0.01 && r2 < 40000) y += (dy >= 0 ? 1 : -1) * 20 * p.k * (1 - r2 / 40000) ** 2;
          s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 30) return; // about 30 frames a second is enough for something this slow
      last = now;
      draw(now);
    };
    const play = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !still) raf = requestAnimationFrame(loop);
    };
    const point = (e) => {
      p.x = e.clientX;
      p.y = e.clientY;
      p.on = 1;
    };
    const leave = () => (p.on = 0);
    size();
    play();
    addEventListener("resize", size);
    addEventListener("pointermove", point, { passive: true });
    addEventListener("pointerup", (e) => e.pointerType !== "mouse" && leave());
    document.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", play);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", size);
      removeEventListener("pointermove", point);
      document.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", play);
    };
  }, []);
  return <canvas ref={ref} className="lines" aria-hidden="true" />;
}
