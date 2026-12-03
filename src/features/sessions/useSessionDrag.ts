import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import type { IdentificationSession } from "./sessionTypes";
import type { SplitGroup } from "../navigation/useSplitWorkspace";
import { sessionDragTarget, sidebarPreviewSlot, type DragRect, type DragSide, type SessionDragTarget } from "./sessionDragTargets";
import { stepSpring, type SpringAxis } from "./sessionDragSpring";

type Visual = { sourceId: string; sourceName: string; sourceRect: DragRect; phase: "dragging" | "settling"; target: SessionDragTarget | null };
type Hold = { sessionId: string; x: number; y: number; ready: boolean; timer: number };
type Motion = { x: SpringAxis; y: SpringAxis; width: SpringAxis; height: SpringAxis; wasDocked: boolean };
type Attempt = {
  phase: "pending" | "dragging" | "settling";
  pointerId: number; element: HTMLButtonElement; sourceId: string; sourceName: string; sourceRect: DragRect;
  startX: number; startY: number; x: number; y: number; target: SessionDragTarget | null; hold: Hold | null;
  motion: Motion; lastFrame: number; settleStarted: number; scroll: { element: HTMLElement; speed: number; timer: number } | null;
};

const axis = (value: number): SpringAxis => ({ value, velocity: 0 });
const sameTarget = (a: SessionDragTarget | null, b: SessionDragTarget | null) => a === b || !!a && !!b && a.kind === b.kind && a.sessionId === b.sessionId && a.side === b.side && a.rect.x === b.rect.x && a.rect.y === b.rect.y && a.rect.width === b.rect.width && a.rect.height === b.rect.height;

export type SessionDragApi = {
  visual: Visual | null;
  active: boolean;
  onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>, sessionId: string) => void;
  consumeClick: (sessionId: string) => boolean;
  ghostRef: (node: HTMLDivElement | null) => void;
};

export function useSessionDrag(root: RefObject<HTMLElement | null>, sessions: readonly IdentificationSession[], groups: readonly SplitGroup[], activeSessionId: string | null, activeGroupId: string | null, linkSessions: (sourceId: string, targetId: string, side: DragSide) => void, enabled: boolean): SessionDragApi {
  const [visual, setVisual] = useState<Visual | null>(null);
  const latest = useRef({ sessions, groups, activeSessionId, activeGroupId, linkSessions, enabled });
  latest.current = { sessions, groups, activeSessionId, activeGroupId, linkSessions, enabled };
  const attemptRef = useRef<Attempt | null>(null);
  const ghostNode = useRef<HTMLDivElement | null>(null);
  const frame = useRef<number | null>(null);
  const listeners = useRef<(() => void) | null>(null);
  const blockedClick = useRef<{ id: string; until: number } | null>(null);

  const clearHold = useCallback((attempt: Attempt) => {
    if (attempt.hold) window.clearTimeout(attempt.hold.timer);
    attempt.hold = null;
  }, []);
  const clearScroll = useCallback((attempt: Attempt) => {
    if (attempt.scroll) window.clearInterval(attempt.scroll.timer);
    attempt.scroll = null;
  }, []);
  const stopFrame = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);

  const paintGhost = useCallback((attempt: Attempt) => {
    const node = ghostNode.current;
    if (!node) return;
    const { x, y, width, height } = attempt.motion;
    node.style.transform = `translate3d(${x.value}px, ${y.value}px, 0)`;
    node.style.width = `${width.value}px`;
    node.style.height = `${height.value}px`;
    node.style.opacity = attempt.target?.kind === "pane" ? "0" : ".96";
    node.style.borderRadius = attempt.target?.kind === "row" ? "6px" : "8px";
  }, []);

  const animateGhost = useCallback(function animateGhost(now: number) {
    frame.current = null;
    const attempt = attemptRef.current;
    if (!attempt || attempt.phase === "pending") return;
    if (!root.current) return;
    const destination = attempt.phase === "settling" ? attempt.sourceRect : attempt.target?.kind === "row"
      ? sidebarPreviewSlot(attempt.target.rect, attempt.target.side)
      : { x: attempt.sourceRect.x + attempt.x - attempt.startX, y: attempt.sourceRect.y + attempt.y - attempt.startY, width: attempt.sourceRect.width, height: attempt.sourceRect.height };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shouldSpring = !reduced && (attempt.phase === "settling" || attempt.target?.kind === "row" || attempt.motion.wasDocked);
    const seconds = attempt.lastFrame ? Math.min((now - attempt.lastFrame) / 1000, .05) : 1 / 60;
    attempt.lastFrame = now;
    const motion = attempt.motion;
    const axes = [motion.x, motion.y, motion.width, motion.height];
    const goals = [destination.x, destination.y, destination.width, destination.height];
    const done = shouldSpring ? axes.map((item, index) => stepSpring(item, goals[index], seconds, .001, .01)).every(Boolean) : true;
    if (!shouldSpring) axes.forEach((item, index) => { item.value = goals[index]; item.velocity = 0; });
    paintGhost(attempt);
    if (attempt.phase === "settling" && (reduced || done && now - attempt.settleStarted >= 180)) {
      attemptRef.current = null;
      setVisual(null);
      return;
    }
    if (attempt.target?.kind === "row") motion.wasDocked = true;
    else if (done) motion.wasDocked = false;
    if (!done || attempt.phase === "settling") frame.current = requestAnimationFrame(animateGhost);
  }, [paintGhost, root]);
  const scheduleGhost = useCallback(() => {
    if (frame.current === null) frame.current = requestAnimationFrame(animateGhost);
  }, [animateGhost]);

  const updateTarget = useCallback((attempt: Attempt, target: SessionDragTarget | null) => {
    if (sameTarget(attempt.target, target)) return;
    attempt.target = target;
    setVisual((current) => current ? { ...current, target } : current);
    scheduleGhost();
  }, [scheduleGhost]);

  const retarget = useCallback(function retarget(attempt: Attempt) {
    const rootNode = root.current;
    if (!rootNode || attempt.phase !== "dragging") return;
    const current = latest.current;
    const available = new Set(current.sessions.filter((session) => !session.archived).map((session) => session.id));
    if (!available.has(attempt.sourceId)) { clearHold(attempt); updateTarget(attempt, null); return; }
    const candidate = sessionDragTarget(rootNode, attempt.x, attempt.y, attempt.sourceId, available, current.groups, current.activeSessionId, current.activeGroupId, attempt.target);
    if (candidate?.kind !== "row") {
      clearHold(attempt);
      updateTarget(attempt, candidate);
      return;
    }
    const hold = attempt.hold;
    if (!hold || hold.sessionId !== candidate.sessionId || !hold.ready && Math.hypot(attempt.x - hold.x, attempt.y - hold.y) > 4) {
      clearHold(attempt);
      const next: Hold = { sessionId: candidate.sessionId, x: attempt.x, y: attempt.y, ready: false, timer: 0 };
      next.timer = window.setTimeout(() => {
        if (attemptRef.current !== attempt || attempt.hold !== next || attempt.phase !== "dragging") return;
        next.ready = true;
        retarget(attempt);
      }, 250);
      attempt.hold = next;
    }
    updateTarget(attempt, attempt.hold?.ready ? candidate : null);
  }, [clearHold, root, updateTarget]);

  const autoScroll = useCallback((attempt: Attempt) => {
    const element = document.elementFromPoint(attempt.x, attempt.y)?.closest<HTMLElement>(".neura-sidebar-history");
    if (!element || !root.current?.contains(element)) { clearScroll(attempt); return; }
    const rect = element.getBoundingClientRect();
    const edge = 28;
    const speed = attempt.y < rect.top + edge ? -Math.ceil((rect.top + edge - attempt.y) / 4) : attempt.y > rect.bottom - edge ? Math.ceil((attempt.y - (rect.bottom - edge)) / 4) : 0;
    if (!speed) { clearScroll(attempt); return; }
    if (attempt.scroll?.element === element && attempt.scroll.speed === speed) return;
    clearScroll(attempt);
    const timer = window.setInterval(() => {
      if (attemptRef.current !== attempt || attempt.phase !== "dragging") return clearScroll(attempt);
      const before = element.scrollTop;
      element.scrollTop += speed;
      if (element.scrollTop === before) return clearScroll(attempt);
      retarget(attempt);
    }, 16);
    attempt.scroll = { element, speed, timer };
  }, [clearScroll, retarget, root]);

  const release = useCallback((attempt: Attempt) => {
    listeners.current?.();
    listeners.current = null;
    clearHold(attempt);
    clearScroll(attempt);
    if (attempt.element.hasPointerCapture?.(attempt.pointerId)) attempt.element.releasePointerCapture(attempt.pointerId);
  }, [clearHold, clearScroll]);

  const finish = useCallback((attempt: Attempt, commit: boolean, immediate = false) => {
    if (attemptRef.current !== attempt) return;
    if (attempt.phase === "dragging" && commit) retarget(attempt);
    const target = attempt.target;
    release(attempt);
    if (attempt.phase === "pending") { attemptRef.current = null; return; }
    const current = latest.current;
    const available = new Set(current.sessions.filter((session) => !session.archived).map((session) => session.id));
    const valid = !!target && commit && available.has(attempt.sourceId) && available.has(target.sessionId) && target.sessionId !== attempt.sourceId && !current.groups.some((group) => group.sessions.includes(target.sessionId)) && (target.kind === "row" || !current.activeGroupId && current.activeSessionId === target.sessionId);
    if (valid && target) current.linkSessions(attempt.sourceId, target.sessionId, target.side);
    if (valid || immediate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      stopFrame();
      attemptRef.current = null;
      setVisual(null);
      return;
    }
    const source = attempt.element.closest<HTMLElement>(".neura-session-row, .neura-split-sidebar-slot");
    const rootRect = root.current?.getBoundingClientRect();
    if (source?.isConnected && rootRect) {
      const rect = source.getBoundingClientRect();
      attempt.sourceRect = { x: rect.left - rootRect.left, y: rect.top - rootRect.top, width: rect.width, height: rect.height };
    }
    attempt.phase = "settling";
    attempt.target = null;
    attempt.lastFrame = 0;
    attempt.settleStarted = performance.now();
    setVisual((before) => before ? { ...before, sourceRect: attempt.sourceRect, phase: "settling", target: null } : before);
    scheduleGhost();
  }, [release, retarget, root, scheduleGhost, stopFrame]);

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLButtonElement>, sessionId: string) => {
    if (!latest.current.enabled || event.button !== 0 || event.pointerType === "touch") return;
    const session = latest.current.sessions.find((item) => item.id === sessionId && !item.archived);
    const rootNode = root.current;
    if (!session || !rootNode) return;
    if (attemptRef.current) {
      if (attemptRef.current.phase !== "settling") return;
      stopFrame();
      attemptRef.current = null;
      setVisual(null);
    }
    const row = event.currentTarget.closest<HTMLElement>(".neura-session-row, .neura-split-sidebar-slot");
    if (!row) return;
    const rect = row.getBoundingClientRect();
    const rootRect = rootNode.getBoundingClientRect();
    const sourceRect = { x: rect.left - rootRect.left, y: rect.top - rootRect.top, width: rect.width, height: rect.height };
    const attempt: Attempt = {
      phase: "pending", pointerId: event.pointerId, element: event.currentTarget, sourceId: sessionId, sourceName: session.name, sourceRect,
      startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, target: null, hold: null,
      motion: { x: axis(sourceRect.x), y: axis(sourceRect.y), width: axis(sourceRect.width), height: axis(sourceRect.height), wasDocked: false }, lastFrame: 0, settleStarted: 0, scroll: null,
    };
    attemptRef.current = attempt;
    const move = (pointer: PointerEvent) => {
      if (pointer.pointerId !== attempt.pointerId || attemptRef.current !== attempt) return;
      attempt.x = pointer.clientX; attempt.y = pointer.clientY;
      if (attempt.phase === "pending") {
        if (Math.hypot(pointer.clientX - attempt.startX, pointer.clientY - attempt.startY) <= 10) return;
        attempt.phase = "dragging";
        try { attempt.element.setPointerCapture?.(attempt.pointerId); } catch { /* Window listeners still track the drag within the WebView. */ }
        blockedClick.current = { id: sessionId, until: performance.now() + 500 };
        setVisual({ sourceId: sessionId, sourceName: attempt.sourceName, sourceRect, phase: "dragging", target: null });
      }
      pointer.preventDefault();
      retarget(attempt);
      autoScroll(attempt);
      scheduleGhost();
    };
    const up = (pointer: PointerEvent) => { if (pointer.pointerId === attempt.pointerId) { attempt.x = pointer.clientX; attempt.y = pointer.clientY; finish(attempt, true); } };
    const cancel = (pointer: PointerEvent) => { if (pointer.pointerId === attempt.pointerId) finish(attempt, false, true); };
    const lost = (pointer: PointerEvent) => { if (pointer.pointerId === attempt.pointerId) finish(attempt, false, true); };
    const key = (keyboard: KeyboardEvent) => { if (keyboard.key === "Escape") { keyboard.preventDefault(); finish(attempt, false); } };
    const blur = () => finish(attempt, false, true);
    const hidden = () => { if (document.hidden) finish(attempt, false, true); };
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", cancel, true);
    attempt.element.addEventListener("lostpointercapture", lost);
    window.addEventListener("keydown", key, true);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", hidden);
    listeners.current = () => {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", cancel, true);
      attempt.element.removeEventListener("lostpointercapture", lost);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [autoScroll, finish, retarget, root, scheduleGhost, stopFrame]);

  const consumeClick = useCallback((sessionId: string) => {
    const blocked = blockedClick.current;
    if (!blocked || blocked.id !== sessionId || performance.now() > blocked.until) return false;
    blockedClick.current = null;
    return true;
  }, []);
  const ghostRef = useCallback((node: HTMLDivElement | null) => {
    ghostNode.current = node;
    const attempt = attemptRef.current;
    if (node && attempt && attempt.phase !== "pending") paintGhost(attempt);
  }, [paintGhost]);

  useEffect(() => {
    const attempt = attemptRef.current;
    if (attempt && !enabled) finish(attempt, false, true);
  }, [enabled, finish]);
  useEffect(() => {
    const attempt = attemptRef.current;
    if (!attempt || attempt.phase !== "dragging") return;
    const current = latest.current;
    if (!current.sessions.some((item) => item.id === attempt.sourceId && !item.archived)) finish(attempt, false, true);
    else retarget(attempt);
  }, [sessions, groups, activeSessionId, activeGroupId, finish, retarget]);
  useEffect(() => () => {
    const attempt = attemptRef.current;
    if (attempt) release(attempt);
    stopFrame();
    attemptRef.current = null;
  }, [release, stopFrame]);

  return { visual, active: visual?.phase === "dragging", onPointerDown, consumeClick, ghostRef };
}
