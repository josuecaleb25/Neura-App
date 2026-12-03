import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { runtime } from "../platform/runtime";
import { peekInMotion, peekOutMotion, useMotionValue } from "./motion";
import { EDGE_REACH, EDGE_STRIP, PEEK_CLOSE_DELAY_MS } from "./tokens";
import { canShowPeek, EDGE_ARMED, edgeSeen, peekMustStayOpen, revealAfterFocus, type EdgeArm } from "./peekState";

type FocusApi = Pick<ReturnType<typeof getCurrentWindow>, "isFocused" | "onFocusChanged">;
export function useSidebarPeek(enabled: boolean, open: boolean, held = false, focusApi?: FocusApi) {
  const appWindow = useMemo(() => focusApi ?? (runtime.desktop ? getCurrentWindow() : null), [focusApi]);
  const [progress, , animate] = useMotionValue(0);
  const [peekLive, setPeekLive] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const gate = useRef({ out: false, heldBack: false, waitingForFocus: false, overlayPending: false });
  const arm = useRef<EdgeArm>({ ...EDGE_ARMED });
  const edgeOver = useRef(false);
  const stripOver = useRef(false);
  const pointer = useRef({ x: -1, y: -1, width: 0, height: 0 });
  const pointerHold = useRef(false);
  const heldRef = useRef(held);
  heldRef.current = held;
  const appFocused = useRef(document.hasFocus());
  const timer = useRef<number | undefined>(undefined);
  const clear = useCallback(() => { if (timer.current !== undefined) clearTimeout(timer.current); timer.current = undefined; }, []);
  const finishHide = useCallback(() => {
    gate.current.out = false; setLeaving(true);
    peekOutMotion(0, animate, false, () => { setPeekLive(false); setLeaving(false); });
  }, [animate]);
  const show = useCallback((appFront: boolean) => {
    clear();
    gate.current.heldBack = false;
    if (!canShowPeek(enabled, open)) return false;
    if (!gate.current.out && !appFront) { gate.current.waitingForFocus = true; return false; }
    gate.current.waitingForFocus = false;
    gate.current.out = true; setLeaving(false); setPeekLive(true);
    peekInMotion(1, animate);
    return true;
  }, [animate, clear, enabled, open]);
  const hide = useCallback((crossed = false) => {
    clear();
    if (!gate.current.out) { gate.current.waitingForFocus = false; return; }
    timer.current = window.setTimeout(() => {
      gate.current.heldBack = peekMustStayOpen(heldRef.current, pointerHold.current, edgeOver.current, stripOver.current);
      if (!gate.current.heldBack) finishHide();
    }, crossed ? 0 : PEEK_CLOSE_DELAY_MS);
  }, [clear, finishHide]);
  const recheck = useCallback(() => {
    if (!gate.current.heldBack || held) return;
    gate.current.heldBack = false; hide();
  }, [held, hide]);
  const setEdge = useCallback((source: "strip" | "native", over: boolean) => {
    if (source === "strip") stripOver.current = over; else edgeOver.current = over;
    arm.current = edgeSeen(arm.current, source, over);
    if (over && (arm.current.armed || gate.current.out)) {
      if (show(appFocused.current)) arm.current = { ...arm.current, armed: false };
    }
    else if (!edgeOver.current && !stripOver.current) {
      if (peekLive) hide();
      else gate.current.waitingForFocus = false;
    }
  }, [hide, peekLive, show]);
  const pointerMove = useCallback((event: React.PointerEvent<HTMLElement>, holdWidth: number) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const p = pointer.current;
    p.x = event.clientX - rect.left; p.y = event.clientY - rect.top; p.width = rect.width; p.height = rect.height;
    const wasHolding = pointerHold.current;
    pointerHold.current = peekLive && p.x >= 0 && p.x < holdWidth;
    if (pointerHold.current) clear();
    else if (wasHolding) {
      if (gate.current.heldBack) recheck();
      else hide();
    }
    const over = p.y >= 0 && p.y < p.height && (p.x >= -EDGE_REACH && p.x < EDGE_STRIP);
    if (over !== edgeOver.current) setEdge("native", over);
  }, [clear, hide, peekLive, recheck, setEdge]);
  const pointerLeave = useCallback(() => {
    pointerHold.current = false;
    setEdge("native", false);
  }, [setEdge]);
  const stripEnter = useCallback(() => setEdge("strip", true), [setEdge]);
  const stripLeave = useCallback(() => { setEdge("strip", false); if (!peekLive) gate.current.waitingForFocus = edgeOver.current; }, [peekLive, setEdge]);
  const reset = useCallback(() => {
    clear(); gate.current = { out: false, heldBack: false, waitingForFocus: false, overlayPending: false };
    arm.current = { ...EDGE_ARMED }; edgeOver.current = stripOver.current = false;
    animate(0, 0); setPeekLive(false); setLeaving(false);
  }, [animate, clear]);
  useEffect(() => {
    if (!enabled || open) { clear(); if (peekLive) finishHide(); gate.current.waitingForFocus = false; return; }
    if (!appWindow) {
      const updateFocus = () => {
        const focused = document.hasFocus();
        appFocused.current = focused;
        if (focused && revealAfterFocus(gate.current.waitingForFocus, stripOver.current, edgeOver.current) && show(true)) arm.current = { ...arm.current, armed: false };
        if (!focused && !edgeOver.current && !stripOver.current) gate.current.waitingForFocus = false;
      };
      window.addEventListener("focus", updateFocus);
      window.addEventListener("blur", updateFocus);
      updateFocus();
      return () => { window.removeEventListener("focus", updateFocus); window.removeEventListener("blur", updateFocus); };
    }
    let mounted = true;
    void appWindow.isFocused().then((focused) => {
      if (!mounted) return;
      appFocused.current = focused;
      if (focused && revealAfterFocus(gate.current.waitingForFocus, stripOver.current, edgeOver.current) && show(true)) arm.current = { ...arm.current, armed: false };
    }).catch(() => {});
    const focus = appWindow.onFocusChanged(({ payload: focused }) => {
      appFocused.current = focused;
      if (focused && revealAfterFocus(gate.current.waitingForFocus, stripOver.current, edgeOver.current) && show(true)) arm.current = { ...arm.current, armed: false };
      // Ardia keeps an already scheduled exit alive across app deactivation.
      if (!focused && !edgeOver.current && !stripOver.current) gate.current.waitingForFocus = false;
    });
    return () => { mounted = false; void focus.then((unlisten) => unlisten()); };
  }, [appWindow, clear, enabled, finishHide, open, peekLive, show]);
  useEffect(() => { if (open) reset(); }, [open, reset]);
  useEffect(() => () => clear(), [clear]);
  return { progress, live: peekLive, leaving, edgeWidth: EDGE_STRIP, stripEnter, stripLeave, pointerMove, pointerLeave, hide, clear, recheck, reset, setEdge };
}
