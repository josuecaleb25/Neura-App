import { useEffect, useRef, useState } from "react";
import { SplitGlyph } from "../navigation/SplitPaneControls";
import type { IdentificationSession } from "./sessionTypes";
import type { SessionDragApi } from "./useSessionDrag";
import { panePreviewRect, type SessionDragTarget } from "./sessionDragTargets";
import { stepSpring, type SpringAxis } from "./sessionDragSpring";
import "./sessions.css";

function useSpringNumber(goal: number, initial = goal) {
  const axis = useRef<SpringAxis>({ value: initial, velocity: 0 });
  const frame = useRef<number | null>(null);
  const [value, setValue] = useState(initial);
  useEffect(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      axis.current = { value: goal, velocity: 0 };
      setValue(goal);
      return;
    }
    let last = 0;
    const tick = (now: number) => {
      const seconds = last ? Math.min((now - last) / 1000, .05) : 1 / 60;
      last = now;
      const done = stepSpring(axis.current, goal, seconds);
      setValue(axis.current.value);
      frame.current = done ? null : requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => { if (frame.current !== null) cancelAnimationFrame(frame.current); frame.current = null; };
  }, [goal]);
  return value;
}

function usePaneOpacity(visible: boolean) {
  const live = useRef(0);
  const [opacity, setOpacity] = useState(0);
  useEffect(() => {
    const target = visible ? 1 : 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || live.current === target) {
      live.current = target;
      setOpacity(target);
      return;
    }
    const from = live.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / 100, 1);
      const eased = visible ? 1 - (1 - progress) ** 3 : progress ** 2;
      live.current = from + (target - from) * eased;
      setOpacity(live.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [visible]);
  return opacity;
}

function RowPreviewSlots({ row, name }: { row: SessionDragTarget; name: string }) {
  const toLeft = useSpringNumber(row.side === "left" ? 1 : 0);
  const width = Math.max(0, (row.rect.width - 10) / 2);
  const pitch = width + 4;
  return <>
    <div className="neura-drag-preview-slot is-empty" style={{ width, transform: `translateX(${(1 - toLeft) * pitch}px)` }} />
    <div className="neura-drag-preview-slot" style={{ width, transform: `translateX(${toLeft * pitch}px)` }}><span>{name}</span></div>
  </>;
}

function RowSplitPreview({ target, sessions }: { target: SessionDragTarget | null; sessions: readonly IdentificationSession[] }) {
  const [drawn, setDrawn] = useState<SessionDragTarget | null>(target);
  useEffect(() => { if (target?.kind === "row") setDrawn(target); }, [target]);
  const row = target?.kind === "row" ? target : drawn?.kind === "row" ? drawn : null;
  const shown = useSpringNumber(target?.kind === "row" ? 1 : 0, target?.kind === "row" ? 1 : 0);
  if (!row || shown <= 0 && target?.kind !== "row") return null;
  const name = sessions.find((session) => session.id === row.sessionId)?.name ?? "";
  return <div className="neura-drag-row-preview" style={{ left: row.rect.x, top: row.rect.y, width: row.rect.width, height: row.rect.height, opacity: shown }} aria-hidden="true">
    <RowPreviewSlots key={row.sessionId} row={row} name={name} />
  </div>;
}

function PaneSplitPreview({ target }: { target: SessionDragTarget | null }) {
  const [drawn, setDrawn] = useState<SessionDragTarget | null>(target);
  useEffect(() => { if (target?.kind === "pane") setDrawn(target); }, [target]);
  const pane = target?.kind === "pane" ? target : drawn?.kind === "pane" ? drawn : null;
  const shown = usePaneOpacity(target?.kind === "pane");
  if (!pane || shown <= 0 && target?.kind !== "pane") return null;
  const rect = panePreviewRect(pane.rect, pane.side);
  return <div className="neura-drag-pane-preview" style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height, opacity: shown }} aria-hidden="true">
    <SplitGlyph size={16} />{rect.width >= 96 && rect.height >= 40 && <span>{pane.side === "left" ? "Dividir a la izquierda" : "Dividir a la derecha"}</span>}
  </div>;
}

export function SessionDragLayer({ drag, sessions }: { drag: SessionDragApi; sessions: readonly IdentificationSession[] }) {
  const visual = drag.visual;
  if (!visual) return null;
  return <div className="neura-session-drag-layer" aria-hidden="true">
    <RowSplitPreview target={visual.target} sessions={sessions} />
    <PaneSplitPreview target={visual.target} />
    <div ref={drag.ghostRef} className={"neura-session-drag-ghost" + (visual.target?.kind === "row" ? " is-slot" : "")}><span>{visual.sourceName}</span></div>
  </div>;
}
