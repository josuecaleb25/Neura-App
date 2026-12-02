import { useCallback, useEffect, useRef, useState } from "react";
import { DOCK_SLIDE_MS, PEEK_IN_MS, PEEK_OUT_MS } from "./tokens";

export const cubicBezier = (x1: number, y1: number, x2: number, y2: number) => (x: number) => {
  if (x <= 0 || x >= 1) return x;
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let lo = 0, hi = 1;
  for (let i = 0; i < 32; i++) { const t = (lo + hi) / 2; if (at(x1, x2, t) < x) lo = t; else hi = t; }
  return at(y1, y2, (lo + hi) / 2);
};
export const easeOutCubic = (u: number) => 1 - (1 - u) ** 3;
export const easeInOutCubic = (u: number) => u < .5 ? 4 * u ** 3 : 1 - ((-2 * u + 2) ** 3) / 2;
const slide = cubicBezier(.42, 0, .58, 1);
export type MotionCurve = "slide" | "enter" | "peekOutArc";

export function motionAt(from: number, target: number, progress: number, curve: MotionCurve): number {
  const p = Math.min(Math.max(progress, 0), 1);
  const eased = curve === "slide" ? slide(p) : curve === "peekOutArc" ? easeInOutCubic(p) : easeOutCubic(p);
  return from + (target - from) * eased;
}

// Retargeting samples the current rendered progress before the next animation,
// matching GPUI Tween::go's continuity when a transition is interrupted.
export function useMotionValue(initial: number) {
  const [value, setValue] = useState(initial);
  const live = useRef(initial);
  const frame = useRef<number | null>(null);
  const animateTo = useCallback((target: number, duration: number, curve: MotionCurve = "slide", done?: () => void) => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    const from = live.current;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || duration <= 0 || from === target) {
      live.current = target; setValue(target); done?.(); return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const next = motionAt(from, target, progress, curve);
      live.current = next; setValue(next);
      if (progress < 1) frame.current = requestAnimationFrame(tick);
      else { frame.current = null; live.current = target; done?.(); }
    };
    frame.current = requestAnimationFrame(tick);
  }, []);
  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current); }, []);
  return [value, live, animateTo] as const;
}

export const dockMotion = (to: number, animate: ReturnType<typeof useMotionValue>[2], done?: () => void) => animate(to, DOCK_SLIDE_MS, "slide", done);
export const peekInMotion = (to: number, animate: ReturnType<typeof useMotionValue>[2], done?: () => void) => animate(to, PEEK_IN_MS, "enter", done);
export const peekOutMotion = (to: number, animate: ReturnType<typeof useMotionValue>[2], arc: boolean, done?: () => void) => animate(to, PEEK_OUT_MS, arc ? "peekOutArc" : "enter", done);
